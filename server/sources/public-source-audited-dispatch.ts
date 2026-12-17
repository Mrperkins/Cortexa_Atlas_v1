import {publicHistoryAuditSchema} from "../../shared/public-source-history-audit.ts";
import type {AtlasRequestContext} from '../../shared/security.ts';
import {PUBLIC_ADAPTER} from '../../shared/public-source-jobs.ts';
import {publicAuditedDispatchResultSchema,type PublicAuditedDispatchResult} from '../../shared/public-source-audited-dispatch.ts';
import {publicDispatchResultSchema,type PublicDispatchResult} from '../../shared/public-source-dispatch.ts';
import {publicAdmission,readPublicSourceHistoryAudit,executePublicSourceJob} from './public-source-jobs.ts';
import {publicDispatchKey} from './public-source-dispatch.ts';
import {PUBLIC_MANIFEST_HASH} from './nws-alerts.ts';
type Database=Parameters<typeof readPublicSourceHistoryAudit>[0];
// New protocol is separately disabled by default. The legacy protocol is unchanged.
// Audit is a bounded dispatch preflight; the durable engine still owns every claim,
// cadence budget, retry, receipt and checkpoint. No cached audit authorizes a run.
export async function dispatchAuditedPublicSourceJob(db:Database,c:AtlasRequestContext,options:Parameters<typeof executePublicSourceJob>[3]={}):Promise<PublicAuditedDispatchResult>{
 const admission=publicAdmission(c),base={policy:'public_source_audited_due_dispatch_v2',adapter:PUBLIC_ADAPTER.id,manifestHash:PUBLIC_MANIFEST_HASH,parserVersion:PUBLIC_ADAPTER.parserVersion,dataEnvironment:c.dataEnvironment,evaluatedAt:new Date().toISOString(),admission:admission.state,sourceFreshness:'unassessed',sourceIndependence:'unassessed',publicRecordsImported:0,publisherContentRetained:false,clinicalUseAllowed:false} as const;
 if(process.env.ATLAS_PUBLIC_SOURCE_AUDITED_DISPATCH_ENABLED!=='true')return publicAuditedDispatchResultSchema.parse({...base,state:'mode_disabled',audit:null,result:null});
 if(!admission.grant)return publicAuditedDispatchResultSchema.parse({...base,state:'admission_unavailable',audit:null,result:null});
 const history=publicHistoryAuditSchema.parse(await readPublicSourceHistoryAudit(db,c,{})),parent={...base,evaluatedAt:history.evaluatedAt,admission:history.admission};
 if(history.state==='admission_unavailable'||history.state==='no_job')return publicAuditedDispatchResultSchema.parse({...parent,state:history.state==='no_job'?'job_unregistered':'admission_unavailable',audit:null,result:null});
 const audit={...(history.resources?{resources:history.resources}:{}),pin:history.pin!,evaluatedAt:history.evaluatedAt,complete:history.complete,receiptsScanned:history.receiptsScanned,recordsScanned:history.recordsScanned,pagesRead:history.pagesRead,limitReason:history.limitReason};
 if(!history.complete)return publicAuditedDispatchResultSchema.parse({...parent,state:'history_limit',audit,result:null});
 const state=history.job!;let attemptedRun=false,runRequestVersion:number|null=null;
 const done=(status:PublicDispatchResult['status'],receiptId:string|null=null)=>publicAuditedDispatchResultSchema.parse({...parent,state:'evaluated',audit,result:publicDispatchResultSchema.parse({policy:'public_source_due_dispatch_v1',adapter:base.adapter,manifestHash:base.manifestHash,parserVersion:base.parserVersion,dataEnvironment:c.dataEnvironment,evaluatedAt:history.evaluatedAt,admission:history.admission,status,observedVersion:state.version,observedNextAttemptAt:state.nextAttemptAt,runRequestVersion,attemptedRun,receiptId,networkDispatchConfirmed:false,publicRecordsImported:0,publisherContentRetained:false,clinicalUseAllowed:false})});
 if(['retired','dead_letter'].includes(state.status))return done('recovery_required');
 const now=Date.parse(history.evaluatedAt);if(!Number.isFinite(now))throw Error('public_probe_clock_not_ready');
 if(state.status==='leased'&&state.leaseExpiresAt&&Date.parse(state.leaseExpiresAt)>now)return done('active_lease');
 if(Date.parse(state.nextAttemptAt)>now)return done('not_due');
 const checkMode=()=>{if(process.env.ATLAS_PUBLIC_SOURCE_AUDITED_DISPATCH_ENABLED!=="true")throw Error("public_probe_audited_dispatch_not_enabled");},guarded={...options,beforeDispatch:()=>{checkMode();options.beforeDispatch?.();checkMode();}};
 let version=state.version;
 try{
  checkMode();
  if(state.status==='completed'){
   const queued=await executePublicSourceJob(db,c,{operation:'enqueue',expectedVersion:version,requestKey:publicDispatchKey(c,base.manifestHash,version,'enqueue')},guarded);
   if(!('status' in queued)||queued.status!=='queued'||!('version' in queued)||typeof queued.version!=='number')return done('concurrent_change');version=queued.version;
  }
  checkMode();attemptedRun=true;runRequestVersion=version;
  const result=await executePublicSourceJob(db,c,{operation:'run',expectedVersion:version,requestKey:publicDispatchKey(c,base.manifestHash,version,'run')},guarded);
  if('exhausted' in result)return done('attempts_exhausted');
  if(!('receiptId' in result)||typeof result.receiptId!=='string')throw Error('public_probe_dispatch_not_ready');
  return done(result.replayed?'receipt_replayed':'receipt_recorded',result.receiptId);
 }catch(error){if(error instanceof Error&&/^(public_probe_sequence_conflict|public_probe_not_due_conflict|public_probe_lease_conflict)$/.test(error.message))return done('concurrent_change');throw error;}
}
