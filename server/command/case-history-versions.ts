import {sql,type SQL} from "drizzle-orm";
import type {AtlasRequestContext} from "../../shared/security.ts";
import {structuredCaseHistorySchema,caseHistoryOverviewSchema} from "../../shared/case-history.ts";
import {caseHistoryVersionsQuerySchema,caseHistoryVersionsSchema} from "../../shared/case-history-versions.ts";
import {readCaseHistory} from "./case-history.ts";
import {assertWorldDraftAccess} from "./world-drafts.ts";
import {emptyCanonicalProjectionState} from "./reducer.ts";
import {reduceCanonicalEventWithHistory} from "./case-history-reducer.ts";
import {manifestFingerprint} from "./source-manifests.ts";
type Reader={execute(q:SQL):Promise<{rows:unknown[]}>};
function historyValue(capsule:any){
 if(!capsule||typeof capsule!=="object"||Array.isArray(capsule))throw Error("case_history_versions_not_ready");
 if(!Object.hasOwn(capsule,"structuredHistory"))return{availability:"not_recorded" as const,history:null};
 const h=capsule.structuredHistory;if(!h||typeof h!=="object"||Array.isArray(h))throw Error("case_history_versions_not_ready");
 if(h.version!=="case_history_v1")return{availability:"unsupported" as const,history:null};
 const history=structuredCaseHistorySchema.parse(h);return{availability:"available" as const,history,historyHash:manifestFingerprint(history)};
}
// Caller owns a read-only repeatable-read snapshot. recorded_at is displayed as
// recording metadata; it does not prove commit availability at a past cutoff.
export async function readCaseHistoryVersions(tx:Reader,c:AtlasRequestContext,candidate:unknown){
 assertWorldDraftAccess(c);const query=caseHistoryVersionsQuerySchema.parse(candidate),current=await readCaseHistory(tx,c,{caseId:query.caseId});if(!current)return null;
 const found=await tx.execute(sql`SELECT event_id AS "eventId",stream_id AS "streamId",stream_sequence AS "streamSequence",event_type AS "eventType",schema_version AS "schemaVersion",source_system AS "sourceSystem",actor_type AS "actorType",actor_id AS "actorId",tenant_id AS "tenantId",organization_id AS "organizationId",data_environment AS "dataEnvironment",recorded_at AS "recordedAt",occurred_at AS "occurredAt",payload,provenance,verification,confidence FROM domain_events WHERE tenant_id=${c.principal.tenantId} AND data_environment=${c.dataEnvironment} AND stream_id=${"case:"+query.caseId} ORDER BY stream_sequence LIMIT 101`);
 const clock=await tx.execute(sql`SELECT clock_timestamp() AS "now"`),rawNow=(clock.rows[0] as any)?.now,now=rawNow instanceof Date?rawNow.getTime():typeof rawNow==="string"?Date.parse(rawNow):NaN;
 if(!Number.isFinite(now)||found.rows.length<1||found.rows.length>100)throw Error("case_history_versions_not_ready");
 try{
  let state=emptyCanonicalProjectionState(),selected=null,previousAt=-Infinity;const versions=[];
  for(let i=0;i<found.rows.length;i++){
   const row=found.rows[i] as any,event={...row,streamSequence:Number(row.streamSequence),recordedAt:new Date(row.recordedAt),occurredAt:new Date(row.occurredAt)},at=event.recordedAt.getTime();
   if(event.tenantId!==c.principal.tenantId||event.organizationId!==c.principal.organizationId||event.dataEnvironment!==c.dataEnvironment||event.streamId!=="case:"+query.caseId||event.streamSequence!==i+1||row.schemaVersion!==1||row.sourceSystem!=="atlas.synthetic.command"||row.actorType!=="synthetic"||!Number.isFinite(at)||at>now||at<previousAt||!Number.isFinite(event.occurredAt.getTime()))throw Error("invalid_history");
   if(i===0){if(event.eventType!=="atlas.command.case.opened.v1"||event.payload.caseId!==query.caseId||event.payload.subjectType!=="deidentified_subject"||event.payload.patientId!=null)throw Error("invalid_opening");}
   else if(event.eventType!=="atlas.command.case.history_revised.v1"||historyValue(state.cases[query.caseId]?.capsule).availability!=="available")throw Error("invalid_revision");
   state=reduceCanonicalEventWithHistory(state,event);const value=historyValue(state.cases[query.caseId]?.capsule);
   versions.push({sequence:event.streamSequence,eventId:event.eventId,recordedAt:event.recordedAt.toISOString(),actorId:event.actorId,reason:i===0?null:event.payload.request.reason,availability:value.availability,historyHash:value.historyHash??null});
   if(event.streamSequence===(query.sequence??current.projectionVersion))selected=caseHistoryOverviewSchema.parse({dataEnvironment:c.dataEnvironment,synthetic:true,caseId:query.caseId,projectionVersion:event.streamSequence,sourceEventId:event.eventId,...value,clinicalUseAllowed:false,patientLinkAllowed:false});
   previousAt=at;
  }
  const last=versions.at(-1)!,latest=historyValue(state.cases[query.caseId]?.capsule);
  if(!selected||last.sequence!==current.projectionVersion||last.eventId!==current.sourceEventId||latest.availability!==current.availability||(latest.historyHash??null)!==(current.historyHash??null))throw Error("projection_or_selection_mismatch");
  assertWorldDraftAccess(c);return caseHistoryVersionsSchema.parse({policy:"synthetic_case_history_versions_v1",basis:"recorded_event_versions",caseId:query.caseId,dataEnvironment:c.dataEnvironment,synthetic:true,complete:true,versions,selected,current:{sequence:current.projectionVersion,eventId:current.sourceEventId},informationTimeEstablished:false,clinicalUseAllowed:false,patientLinkAllowed:false});
 }catch{throw Error("case_history_versions_not_ready");}
}
