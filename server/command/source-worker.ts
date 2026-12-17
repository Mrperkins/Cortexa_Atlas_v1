import {prepareSourceInbox} from "./source-inbox.ts";
import {sql,type SQL} from "drizzle-orm";
import type {AtlasRequestContext} from "../../shared/security.ts";
import type {SyntheticCommandInput} from "./commands.ts";
import {assertWorldDraftAccess} from "./world-drafts.ts";
import {manifestFingerprint,readSourceManifest} from "./source-manifests.ts";
import {normalizeSourceFixtures} from "./source-normalization.ts";
import {prepareNormalizationReceipt,readNormalizationReceipts} from "./source-normalization-receipts.ts";
import {sourceWorkerInputSchema,sourceWorkerQuerySchema,sourceWorkerStateSchema,sourceWorkerPayloadSchema,sourceWorkerVersionSchema,sourceWorkerOverviewSchema,type SourceWorkerState} from "../../shared/source-worker.ts";
type Reader={execute(query:SQL):Promise<{rows:unknown[]}>};
type Event={eventId:string;streamSequence:number;replayed:boolean};
export const SOURCE_WORKER_EVENT="atlas.source.fixture_worker.transitioned.v1";
function aggregate(sourceId:string){return "SYN-SOURCE-WORKER-"+manifestFingerprint(sourceWorkerQuerySchema.parse({sourceId}).sourceId).slice(0,32);}
function stream(sourceId:string){return "source_worker:"+aggregate(sourceId);}
async function clock(tx:Reader){const result=await tx.execute(sql`SELECT clock_timestamp() AS "now"`),r=result.rows[0] as any,n=r?.now instanceof Date?r.now.getTime():Date.parse(r?.now);if(result.rows.length!==1||!Number.isFinite(n))throw Error("source_worker_clock_not_ready");return n;}
function payload(value:unknown,sourceId:string){
 let p;try{p=sourceWorkerPayloadSchema.parse(value);}catch{throw Error("source_worker_history_not_ready");}
 if(p.request.sourceId!==sourceId||p.state.sourceId!==sourceId||p.requestHash!==manifestFingerprint({actorId:p.actorId,request:p.request})||p.stateHash!==manifestFingerprint(p.state)||(p.request.operation==="claim"&&p.state.lease&&(p.state.lease.actorId!==p.actorId||p.state.lease.token!==p.requestHash||p.state.lease.fence!==p.request.expectedSequence+1)))throw Error("source_worker_history_not_ready");return p;
}
async function history(tx:Reader,context:AtlasRequestContext,sourceId:string,now:number){
 const result=await tx.execute(sql`SELECT event_id AS "eventId",stream_sequence::float8 AS sequence,recorded_at AS "recordedAt",event_type AS "eventType",source_system AS "sourceSystem",actor_type AS "actorType",actor_id AS "actorId",organization_id AS "organizationId",payload FROM domain_events WHERE tenant_id=${context.principal.tenantId} AND data_environment=${context.dataEnvironment} AND stream_id=${stream(sourceId)} ORDER BY stream_sequence DESC LIMIT 21`);
 const versions=result.rows.map((r:any,i)=>{const p=payload(r.payload,sourceId),time=r.recordedAt instanceof Date?r.recordedAt.getTime():Date.parse(r.recordedAt);if(r.eventType!==SOURCE_WORKER_EVENT||r.sourceSystem!=="atlas.synthetic.command"||r.actorType!=="synthetic"||r.actorId!==p.actorId||r.organizationId!==context.principal.organizationId||!Number.isFinite(time)||time>now||Date.parse(p.state.updatedAt)>now||r.sequence!==p.request.expectedSequence+1||(i>0&&(result.rows[i-1] as any).sequence!==r.sequence+1))throw Error("source_worker_history_not_ready");return sourceWorkerVersionSchema.parse({eventId:r.eventId,sequence:r.sequence,recordedAt:new Date(time).toISOString(),state:p.state,stateHash:p.stateHash});});
 if(versions.length&&versions.length<21&&versions.at(-1)!.sequence!==1)throw Error("source_worker_history_not_ready");return versions;
}
// Caller owns one database transaction and supplies the actual checked event/
// outbox append. No transport callback, URL, arbitrary raw record or live adapter.
export async function advanceSourceWorker(tx:Reader,context:AtlasRequestContext,candidate:unknown,append:(input:SyntheticCommandInput)=>Promise<Event>){
 assertWorldDraftAccess(context);if(process.env.ATLAS_CANONICAL_WRITE!=="true")throw Error("source_worker_write_not_enabled");const request=sourceWorkerInputSchema.parse(candidate),requestHash=manifestFingerprint({actorId:context.principal.actorId,request});
 await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended('atlas-domain-event-global-position-v1',0))`);
 const now=await clock(tx);assertWorldDraftAccess(context,now);
 const prior=await tx.execute(sql`SELECT stream_id AS "streamId",event_type AS "eventType",source_system AS "sourceSystem",actor_type AS "actorType",actor_id AS "actorId",organization_id AS "organizationId",payload FROM domain_events WHERE tenant_id=${context.principal.tenantId} AND data_environment=${context.dataEnvironment} AND idempotency_key=${request.idempotencyKey} LIMIT 1`);
 if(prior.rows.length){const row=prior.rows[0] as any;if(prior.rows.length!==1||row.streamId!==stream(request.sourceId)||row.eventType!==SOURCE_WORKER_EVENT||row.sourceSystem!=="atlas.synthetic.command"||row.actorType!=="synthetic"||row.actorId!==context.principal.actorId||row.organizationId!==context.principal.organizationId)throw Error("event_idempotency_conflict");const p=payload(row.payload,request.sourceId);if(p.requestHash!==requestHash)throw Error("event_idempotency_conflict");const event=await append({aggregateType:"source_worker",aggregateId:aggregate(request.sourceId),eventType:SOURCE_WORKER_EVENT,idempotencyKey:request.idempotencyKey,expectedStreamSequence:request.expectedSequence,payload:p});assertWorldDraftAccess(context,await clock(tx));return{...event,sourceAdmissionAllowed:false,liveFetchAllowed:false,clinicalUseAllowed:false,publicRecordsImported:0};}
 const versions=await history(tx,context,request.sourceId,now),current=versions[0];if((current?.sequence??0)!==request.expectedSequence)throw Error("source_worker_sequence_conflict");
 let state:SourceWorkerState,runLeaseExpiry:number|null=null;
 if(request.operation==="enqueue"){
  if(current&&["queued","leased","retry_wait"].includes(current.state.status))throw Error("source_worker_active_conflict");
  const{transport,...pin}=request.target,declaration=await readSourceManifest(tx,context,request.sourceId,now);normalizeSourceFixtures(context,pin,declaration,now);if(declaration.current?.manifest?.rawRetention!=="metadata_only")throw Error("source_inbox_retention_not_ready");
  state=sourceWorkerStateSchema.parse({sourceId:request.sourceId,target:request.target,status:"queued",attempt:0,updatedAt:new Date(now).toISOString(),lease:null,nextAttemptAt:null,reason:"queued",checkpoint:current?.state.checkpoint??null});
 }else{
  if(!current)throw Error("source_worker_not_found");state=sourceWorkerStateSchema.parse(current.state);
  if(request.operation==="claim"){
   const eligible=state.status==="queued"||state.status==="retry_wait"&&Date.parse(state.nextAttemptAt!)<=now||state.status==="leased"&&Date.parse(state.lease!.expiresAt)<=now;
   if(!eligible)throw Error("source_worker_not_due_conflict");
   if(state.attempt>=3){state.status="dead_letter";state.lease=null;state.nextAttemptAt=null;state.reason="lease_attempts_exhausted";}
   else{state.attempt++;state.status="leased";state.nextAttemptAt=null;state.reason="claimed";state.lease={actorId:context.principal.actorId,token:requestHash,fence:request.expectedSequence+1,expiresAt:new Date(now+request.leaseSeconds*1000).toISOString()};}
  }else{
   const lease=state.lease;if(state.status!=="leased"||!lease||lease.actorId!==context.principal.actorId||lease.token!==request.leaseToken||lease.fence!==request.expectedSequence||Date.parse(lease.expiresAt)<=now)throw Error("source_worker_lease_conflict");
   runLeaseExpiry=Date.parse(lease.expiresAt);
   if(state.target.transport==="fail_always"||state.target.transport==="fail_once"&&state.attempt===1){state.status=state.attempt>=3?"dead_letter":"retry_wait";state.nextAttemptAt=state.status==="retry_wait"?new Date(now+Math.pow(2,state.attempt-1)*1000).toISOString():null;state.reason="transport_fixture_unavailable";}
   else{
    try{
     const saved=await readNormalizationReceipts(tx,context,{sourceId:request.sourceId},now),{transport,...pin}=state.target;
     const receipt=await prepareNormalizationReceipt(tx,context,{...pin,expectedReceiptSequence:saved.current?.sequence??0,idempotencyKey:"source-normalization-job-"+lease.token},now);
     const appended=await append(receipt),preview=(receipt.payload as any).preview;
     const inbox=await append(await prepareSourceInbox(tx,context,appended,receipt.payload,now));
     state.checkpoint={inboxEventId:inbox.eventId,inboxSequence:inbox.streamSequence,receiptEventId:appended.eventId,receiptSequence:appended.streamSequence,...preview.counts};
     state.status=preview.counts.rejected?"completed_with_rejections":"completed";state.nextAttemptAt=null;state.reason="receipt_checkpointed";
    }catch(error){const reason=error instanceof Error?error.message:"";if(!/^(source_normalization_declaration_|source_manifest_history_not_ready|normalization_receipt_history_not_ready)/.test(reason))throw error;state.status="dead_letter";state.nextAttemptAt=null;state.reason="declaration_or_receipt_unavailable";}
   }
   // Expired owners cannot commit even if their receipt append succeeded.
   if(await clock(tx)>=Date.parse(lease.expiresAt))throw Error("source_worker_lease_conflict");state.lease=null;
  }
  state.updatedAt=new Date(now).toISOString();state=sourceWorkerStateSchema.parse(state);
 }
 const p=sourceWorkerPayloadSchema.parse({policy:"synthetic_source_worker_v1",synthetic:true,actorId:context.principal.actorId,request,requestHash,state,stateHash:manifestFingerprint(state)});
 const event=await append({aggregateType:"source_worker",aggregateId:aggregate(request.sourceId),eventType:SOURCE_WORKER_EVENT,idempotencyKey:request.idempotencyKey,expectedStreamSequence:request.expectedSequence,payload:p});const finishedAt=await clock(tx);assertWorldDraftAccess(context,finishedAt);if(runLeaseExpiry!==null&&finishedAt>=runLeaseExpiry)throw Error("source_worker_lease_conflict");
 return{...event,sourceAdmissionAllowed:false,liveFetchAllowed:false,clinicalUseAllowed:false,publicRecordsImported:0};
}
export async function readSourceWorker(tx:Reader,context:AtlasRequestContext,candidate:unknown){
 assertWorldDraftAccess(context);const{sourceId}=sourceWorkerQuerySchema.parse(candidate),now=await clock(tx);assertWorldDraftAccess(context,now);const versions=await history(tx,context,sourceId,now),current=versions[0]??null,state=current?.state,leaseExpired=!!state?.lease&&Date.parse(state.lease.expiresAt)<=now;
 assertWorldDraftAccess(context);return sourceWorkerOverviewSchema.parse({sourceMode:"durable_fixture_worker",sourceId,evaluatedAt:new Date(now).toISOString(),writeEnabled:process.env.ATLAS_CANONICAL_WRITE==="true",current,history:versions.slice(0,20),historyTruncated:versions.length>20,leaseExpired,readyToClaim:!!state&&(state.status==="queued"||state.status==="retry_wait"&&Date.parse(state.nextAttemptAt!)<=now||state.status==="leased"&&leaseExpired),sourceAdmissionAllowed:false,liveFetchAllowed:false,clinicalUseAllowed:false,publicRecordsImported:0});
}
