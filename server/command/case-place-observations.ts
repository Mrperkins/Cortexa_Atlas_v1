import {sql,type SQL} from "drizzle-orm";
import type {AtlasRequestContext} from "../../shared/security.ts";
import type {SyntheticCommandInput} from "./commands.ts";
import {CASE_PLACE_OBSERVED,casePlaceObservationInputSchema,casePlaceObservationQuerySchema,casePlaceObservationPayloadSchema,casePlaceObservationSchema} from "../../shared/case-place-observations.ts";
import {readCaseHistoryVersions} from "./case-history-versions.ts";
import {readCasePlaceContext,readCasePlaceContextForObservation} from "./case-place-context.ts";
import {assertWorldDraftAccess} from "./world-drafts.ts";
import {manifestFingerprint} from "./source-manifests.ts";
type Tx={execute(q:SQL):Promise<{rows:unknown[]}>};
type Appender=(tx:Tx,c:AtlasRequestContext,input:SyntheticCommandInput)=>Promise<{eventId:string}>;
const iso=(v:unknown)=>{const n=v instanceof Date?v.getTime():typeof v==="string"?Date.parse(v):NaN;if(!Number.isFinite(n))throw Error("case_place_observation_not_ready");return new Date(n).toISOString();};
async function observationClock(tx:Tx,readOnly:"on"|"off"){const r=(await tx.execute(sql`SELECT current_setting('transaction_isolation') AS isolation,current_setting('transaction_read_only') AS "readOnly",clock_timestamp() AS "now"`)).rows[0] as any;if(r?.isolation!=="repeatable read"||r.readOnly!==readOnly)throw Error("case_place_observation_transaction_not_ready");return iso(r.now);}
async function observationRows(tx:Tx,c:AtlasRequestContext,id:string){return(await tx.execute(sql`SELECT event_id AS "eventId",event_type AS "eventType",stream_id AS "streamId",stream_sequence AS sequence,schema_version AS "schemaVersion",tenant_id AS "tenantId",organization_id AS "organizationId",data_environment AS "dataEnvironment",source_system AS "sourceSystem",actor_id AS "actorId",actor_type AS "actorType",recorded_at AS "recordedAt",payload FROM domain_events WHERE tenant_id=${c.principal.tenantId} AND organization_id=${c.principal.organizationId} AND data_environment=${c.dataEnvironment} AND stream_id=${"case_place_observation:"+id} ORDER BY stream_sequence LIMIT 2`)).rows;}
function decodeObservation(row:any,c:AtlasRequestContext,q:{caseId:string,snapshotId:string},now:string){
 try{const p=casePlaceObservationPayloadSchema.parse(row.payload),{observationHash,...unsigned}=p;
  if(row.eventType!==CASE_PLACE_OBSERVED||row.streamId!=="case_place_observation:"+q.snapshotId||Number(row.sequence)!==1||row.schemaVersion!==1||row.sourceSystem!=="atlas.synthetic.command"||row.actorType!=="synthetic"||row.tenantId!==c.principal.tenantId||row.organizationId!==c.principal.organizationId||row.dataEnvironment!==c.dataEnvironment||row.actorId!==c.principal.actorId||p.actorId!==row.actorId||p.scope.tenantId!==row.tenantId||p.scope.organizationId!==row.organizationId||p.scope.dataEnvironment!==row.dataEnvironment||p.request.query.caseId!==q.caseId||p.request.snapshotId!==q.snapshotId||Date.parse(p.observedAt)>Date.parse(now)||Date.parse(iso(row.recordedAt))>Date.parse(now)||p.requestHash!==manifestFingerprint({actorId:p.actorId,scope:p.scope,request:p.request})||p.contextHash!==manifestFingerprint(p.context)||manifestFingerprint(p.context.query)!==manifestFingerprint(p.request.query)||observationHash!==manifestFingerprint(unsigned))throw Error();return p;
 }catch{throw Error("case_place_observation_not_ready");}
}
function comparisonBody(value:any){const{evaluatedAt,...body}=value;return manifestFingerprint(body);}
async function reopenObservation(tx:Tx,c:AtlasRequestContext,q:{caseId:string,snapshotId:string},rows:unknown[],now:string,replayed:boolean,readOnly:"on"|"off"){
 if(rows.length!==1)throw Error("case_place_observation_not_ready");const row=rows[0] as any,p=decodeObservation(row,c,q,now),query=p.request.query;
 // Revalidate the complete current immutable chain and current patient/scope
 // eligibility before exposing even this actor's saved comparison.
 const history=await readCaseHistoryVersions(tx,c,{caseId:q.caseId,sequence:query.caseSequence});if(!history)return null;
 const selected=history.selected,episode=selected.history?.episodes.find(x=>x.id===query.episodeId);
 if(selected.availability!=="available"||selected.sourceEventId!==query.caseEventId||selected.historyHash!==query.caseHistoryHash||!episode||manifestFingerprint(episode)!==manifestFingerprint(p.context.episode))throw Error("case_place_observation_not_ready");
 let context=null;
 try{const current=await (readOnly==="on"?readCasePlaceContext:readCasePlaceContextForObservation)(tx,c,query);if(current&&comparisonBody(current)===comparisonBody(p.context))context=p.context;}catch(error){if(!(error instanceof Error&&error.message.startsWith("case_place_context_")))throw error;}
 const evaluatedAt=await observationClock(tx,readOnly);assertWorldDraftAccess(c);return casePlaceObservationSchema.parse({basis:"joint_case_place_repeatable_read",jointSnapshotWitnessed:true,snapshotId:q.snapshotId,caseId:q.caseId,query,observedAt:p.observedAt,evaluatedAt,captureEventId:row.eventId,captureRecordedAt:iso(row.recordedAt),observationHash:p.observationHash,state:context?"current_context_available":"withheld_current_dependencies_unavailable",context,replayed,arbitraryAsOfSupported:false,clinicalUseAllowed:false,patientLinkAllowed:false});
}
async function readObservation(tx:Tx,c:AtlasRequestContext,candidate:unknown,readOnly:"on"|"off"){assertWorldDraftAccess(c);const q=casePlaceObservationQuerySchema.parse(candidate),now=await observationClock(tx,readOnly),rows=await observationRows(tx,c,q.snapshotId);if(!rows.length)return null;return reopenObservation(tx,c,q,rows,now,false,readOnly);}
export async function readCasePlaceObservation(tx:Tx,c:AtlasRequestContext,candidate:unknown){return readObservation(tx,c,candidate,"on");}
export async function readCasePlaceObservationForReference(tx:Tx,c:AtlasRequestContext,candidate:unknown){assertWorldDraftAccess(c);if(process.env.ATLAS_CANONICAL_WRITE!=="true")throw Error("case_place_observation_write_not_enabled");return readObservation(tx,c,candidate,"off");}
export async function captureCasePlaceObservation(tx:Tx,c:AtlasRequestContext,candidate:unknown,append:Appender){
 assertWorldDraftAccess(c);if(process.env.ATLAS_CANONICAL_WRITE!=="true")throw Error("case_place_observation_write_not_enabled");const request=casePlaceObservationInputSchema.parse(candidate),q={caseId:request.query.caseId,snapshotId:request.snapshotId};await observationClock(tx,"off");const actorId=c.principal.actorId,scope={tenantId:c.principal.tenantId,organizationId:c.principal.organizationId,dataEnvironment:c.dataEnvironment},requestHash=manifestFingerprint({actorId,scope,request}),existing=await observationRows(tx,c,request.snapshotId);
 if(existing.length){const p=decodeObservation(existing[0],c,q,await observationClock(tx,"off"));if(p.requestHash!==requestHash)throw Error("case_place_observation_request_conflict");return reopenObservation(tx,c,q,existing,await observationClock(tx,"off"),true,"off");}
 const context=await readCasePlaceContextForObservation(tx,c,request.query);if(!context)return null;
 // Both the case and source/Place state were evaluated inside this transaction,
 // not reconstructed from a recorded_at cutoff. The receipt never blesses an
 // arbitrary historical time, publisher rights, exposure or clinical meaning.
 const unsigned={policy:"synthetic_joint_case_place_observation_v1" as const,synthetic:true as const,actorId,scope,request,requestHash,observedAt:await observationClock(tx,"off"),context,contextHash:manifestFingerprint(context)},payload=casePlaceObservationPayloadSchema.parse({...unsigned,observationHash:manifestFingerprint(unsigned)});
 assertWorldDraftAccess(c);await append(tx,c,{aggregateType:"case_place_observation",aggregateId:request.snapshotId,eventType:CASE_PLACE_OBSERVED,expectedStreamSequence:0,idempotencyKey:"case-place-observation:"+request.snapshotId,payload});assertWorldDraftAccess(c);
 return reopenObservation(tx,c,q,await observationRows(tx,c,request.snapshotId),await observationClock(tx,"off"),false,"off");
}
