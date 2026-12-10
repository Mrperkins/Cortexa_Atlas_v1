import type {AtlasRequestContext} from "../../shared/security.ts";
import {publicDispatchResultSchema,type PublicDispatchResult} from "../../shared/public-source-dispatch.ts";
import {readPublicSourceJob,executePublicSourceJob} from "./public-source-jobs.ts";
import {publicFingerprint} from "./nws-alerts.ts";
type Database=Parameters<typeof readPublicSourceJob>[0];
export function publicDispatchKey(c:AtlasRequestContext,manifestHash:string,version:number,operation:"enqueue"|"run"){
 return "public-probe-due-"+operation+"-"+publicFingerprint({policy:"public_source_due_dispatch_v1",tenantId:c.principal.tenantId,organizationId:c.principal.organizationId,dataEnvironment:c.dataEnvironment,actorId:c.principal.actorId,manifestHash,version,operation}).slice(0,40);
}
// One bounded pass; persistent job state/claim budget, not a process-local timer,
// owns scheduling, lease exclusion, restart recovery and publisher cadence.
export async function dispatchDuePublicSourceJob(db:Database,c:AtlasRequestContext,options:Parameters<typeof executePublicSourceJob>[3]={}):Promise<PublicDispatchResult>{
 const view=await readPublicSourceJob(db,c),state=view.state;
 let attemptedRun=false,runRequestVersion:number|null=null;
 const done=(status:PublicDispatchResult["status"],receiptId:string|null=null)=>publicDispatchResultSchema.parse({policy:"public_source_due_dispatch_v1",adapter:view.adapter,manifestHash:view.manifestHash,parserVersion:view.parserVersion,dataEnvironment:c.dataEnvironment,evaluatedAt:view.evaluatedAt,admission:view.admission,status,observedVersion:state?.version??null,observedNextAttemptAt:state?.nextAttemptAt??null,runRequestVersion,attemptedRun,receiptId,networkDispatchConfirmed:false,publicRecordsImported:0,publisherContentRetained:false,clinicalUseAllowed:false});
 if(!view.dispatchAllowed||view.admission!=="configured_external_evidence")return done("admission_unavailable");
 if(!state)return done("job_unregistered");
 if(view.health?.historyComplete===false||view.lineage?.state==="history_limit"||view.revisionPreview?.state==="history_limit")return done("recovery_required");
 if(state.status==="retired"||state.status==="dead_letter"||view.recovery?.reason==="admission_changed")return done("recovery_required");
 const now=Date.parse(view.evaluatedAt);if(!Number.isFinite(now))throw Error("public_probe_clock_not_ready");
 if(state.status==="leased"&&state.leaseExpiresAt&&Date.parse(state.leaseExpiresAt)>now)return done("active_lease");
 if(Date.parse(state.nextAttemptAt)>now)return done("not_due");
 let version=state.version;
 try{
  if(state.status==="completed"){
   const queued=await executePublicSourceJob(db,c,{operation:"enqueue",expectedVersion:version,requestKey:publicDispatchKey(c,view.manifestHash,version,"enqueue")},options);
   // A competing pass may have already completed this same queue request.
   if(!("status" in queued)||queued.status!=="queued"||!("version" in queued)||typeof queued.version!=="number")return done("concurrent_change");version=queued.version;
  }
  attemptedRun=true;runRequestVersion=version;
  const result=await executePublicSourceJob(db,c,{operation:"run",expectedVersion:version,requestKey:publicDispatchKey(c,view.manifestHash,version,"run")},options);
  if("exhausted" in result)return done("attempts_exhausted");
  if(!("receiptId" in result)||typeof result.receiptId!=="string")throw Error("public_probe_dispatch_not_ready");
  return done(result.replayed?"receipt_replayed":"receipt_recorded",result.receiptId);
 }catch(error){
  // Only expected contention/deadline races are skips. Admission, corruption,
  // transport/storage errors remain failures; no healthy-empty substitution.
  if(error instanceof Error&&/^(public_probe_sequence_conflict|public_probe_not_due_conflict|public_probe_lease_conflict)$/.test(error.message))return done("concurrent_change");throw error;
 }
}
