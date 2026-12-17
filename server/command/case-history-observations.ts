import {sql,type SQL} from "drizzle-orm";
import type {AtlasRequestContext} from "../../shared/security.ts";
import {CASE_HISTORY_OBSERVED,caseHistoryObservationInputSchema,caseHistoryObservationQuerySchema,caseHistoryObservationPayloadSchema,caseHistoryObservationSchema} from "../../shared/case-history-observations.ts";
import {readCaseHistoryVersions} from "./case-history-versions.ts";
import {assertWorldDraftAccess} from "./world-drafts.ts";
import {manifestFingerprint} from "./source-manifests.ts";
import type {SyntheticCommandInput} from "./commands.ts";
type Tx={execute(q:SQL):Promise<{rows:unknown[]}>};
type Appender=(tx:Tx,c:AtlasRequestContext,input:SyntheticCommandInput)=>Promise<{eventId:string}>;
const iso=(v:unknown)=>{const n=v instanceof Date?v.getTime():typeof v==="string"?Date.parse(v):NaN;if(!Number.isFinite(n))throw Error("case_history_observation_not_ready");return new Date(n).toISOString();};
async function transactionClock(tx:Tx){const r=(await tx.execute(sql`SELECT current_setting('transaction_isolation') AS isolation,clock_timestamp() AS "now"`)).rows[0] as any;if(r?.isolation!=="repeatable read")throw Error("case_history_observation_transaction_not_ready");return iso(r.now);}
async function lookup(tx:Tx,c:AtlasRequestContext,id:string){return(await tx.execute(sql`SELECT event_id AS "eventId",event_type AS "eventType",stream_id AS "streamId",stream_sequence AS sequence,schema_version AS "schemaVersion",tenant_id AS "tenantId",organization_id AS "organizationId",data_environment AS "dataEnvironment",source_system AS "sourceSystem",actor_id AS "actorId",actor_type AS "actorType",recorded_at AS "recordedAt",payload FROM domain_events WHERE tenant_id=${c.principal.tenantId} AND data_environment=${c.dataEnvironment} AND stream_id=${"case_history_observation:"+id} ORDER BY stream_sequence LIMIT 2`)).rows;}
function decode(row:any,c:AtlasRequestContext,query:{caseId:string,snapshotId:string},now:string){
 try{const p=caseHistoryObservationPayloadSchema.parse(row.payload),{observationHash,...unsigned}=p;
  if(row.eventType!==CASE_HISTORY_OBSERVED||row.streamId!=="case_history_observation:"+query.snapshotId||Number(row.sequence)!==1||row.schemaVersion!==1||row.sourceSystem!=="atlas.synthetic.command"||row.actorType!=="synthetic"||row.tenantId!==c.principal.tenantId||row.organizationId!==c.principal.organizationId||row.dataEnvironment!==c.dataEnvironment||row.actorId!==c.principal.actorId||p.actorId!==row.actorId||p.scope.tenantId!==row.tenantId||p.scope.organizationId!==row.organizationId||p.scope.dataEnvironment!==row.dataEnvironment||p.request.caseId!==query.caseId||p.request.snapshotId!==query.snapshotId||Date.parse(p.observedAt)>Date.parse(now)||Date.parse(iso(row.recordedAt))>Date.parse(now)||p.requestHash!==manifestFingerprint({actorId:p.actorId,scope:p.scope,request:p.request})||observationHash!==manifestFingerprint(unsigned))throw Error();return p;
 }catch{throw Error("case_history_observation_not_ready");}
}
async function reopen(tx:Tx,c:AtlasRequestContext,query:{caseId:string,snapshotId:string},rows:unknown[],now:string,replayed:boolean){
 if(rows.length!==1)throw Error("case_history_observation_not_ready");const row=rows[0] as any,p=decode(row,c,query,now);
 // Current eligibility is checked afresh; an observation cannot bypass a later
 // patient link/revocation or bless a poisoned current immutable stream.
 const current=await readCaseHistoryVersions(tx,c,{caseId:query.caseId,sequence:p.request.prior.sequence});if(!current)return null;
 if(manifestFingerprint(current.versions.slice(0,p.history.versions.length))!==manifestFingerprint(p.history.versions)||manifestFingerprint(current.selected)!==manifestFingerprint(p.history.selected))throw Error("case_history_observation_not_ready");
 assertWorldDraftAccess(c);return caseHistoryObservationSchema.parse({basis:"observed_repeatable_read_transaction",snapshotId:query.snapshotId,caseId:query.caseId,observedAt:p.observedAt,captureEventId:row.eventId,captureRecordedAt:iso(row.recordedAt),observationHash:p.observationHash,history:p.history,replayed,arbitraryAsOfSupported:false,clinicalUseAllowed:false,patientLinkAllowed:false});
}
export async function readCaseHistoryObservation(tx:Tx,c:AtlasRequestContext,candidate:unknown){assertWorldDraftAccess(c);const q=caseHistoryObservationQuerySchema.parse(candidate),now=await transactionClock(tx),rows=await lookup(tx,c,q.snapshotId);if(!rows.length)return null;return reopen(tx,c,q,rows,now,false);}
export async function captureCaseHistoryObservation(tx:Tx,c:AtlasRequestContext,candidate:unknown,append:Appender){
 assertWorldDraftAccess(c);if(process.env.ATLAS_CANONICAL_WRITE!=="true")throw Error("case_history_observation_write_not_enabled");const request=caseHistoryObservationInputSchema.parse(candidate);await transactionClock(tx);const scope={tenantId:c.principal.tenantId,organizationId:c.principal.organizationId,dataEnvironment:c.dataEnvironment},actorId=c.principal.actorId,requestHash=manifestFingerprint({actorId,scope,request}),existing=await lookup(tx,c,request.snapshotId);
 if(existing.length){const p=decode(existing[0],c,request,await transactionClock(tx));if(p.requestHash!==requestHash)throw Error("case_history_observation_request_conflict");return reopen(tx,c,request,existing,await transactionClock(tx),true);}
 const history=await readCaseHistoryVersions(tx,c,{caseId:request.caseId});if(!history)return null;
 if(history.current.sequence!==request.prior.sequence||history.current.eventId!==request.prior.eventId||(history.selected.historyHash??null)!==request.prior.historyHash)throw Error("case_history_observation_prior_conflict");
 const unsigned={policy:"synthetic_case_history_observation_v1" as const,synthetic:true as const,actorId,scope,request,requestHash,observedAt:await transactionClock(tx),history},payload=caseHistoryObservationPayloadSchema.parse({...unsigned,observationHash:manifestFingerprint(unsigned)});
 assertWorldDraftAccess(c);await append(tx,c,{aggregateType:"case_history_observation",aggregateId:request.snapshotId,eventType:CASE_HISTORY_OBSERVED,expectedStreamSequence:0,idempotencyKey:"case-history-observation:"+request.snapshotId,payload});assertWorldDraftAccess(c);
 return reopen(tx,c,request,await lookup(tx,c,request.snapshotId),await transactionClock(tx),false);
}
