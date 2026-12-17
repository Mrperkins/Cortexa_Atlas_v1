import {readCaseHistoryObservation} from "./case-history-observations.ts";
import {sql,type SQL} from "drizzle-orm";
import type {AtlasRequestContext} from "../../shared/security.ts";
import {casePlaceContextQuerySchema,casePlaceContextSchema,casePlaceIntervalFit} from "../../shared/case-place-context.ts";
import {readCaseHistory} from "./case-history.ts";
import {readPlaceDrafts} from "./place-drafts.ts";
import {readPlaceEvidence} from "./place-evidence.ts";
import {assertWorldDraftAccess} from "./world-drafts.ts";
type Reader={execute(q:SQL):Promise<{rows:unknown[]}>};
// A present comparison of reported metadata, never retrospective source
// availability, spatial containment, clinical relevance or patient exposure.
async function evaluateCasePlaceContextTransaction(tx:Reader,c:AtlasRequestContext,candidate:unknown,readOnly:"on"|"off"){
 assertWorldDraftAccess(c);const query=casePlaceContextQuerySchema.parse(candidate);
 const clock=(await tx.execute(sql`SELECT current_setting('transaction_isolation') AS isolation,current_setting('transaction_read_only') AS "readOnly",clock_timestamp() AS "now"`)).rows[0] as any;
 const now=clock?.now instanceof Date?clock.now.getTime():typeof clock?.now==="string"?Date.parse(clock.now):NaN;
 if(clock?.isolation!=="repeatable read"||clock.readOnly!==readOnly||!Number.isFinite(now))throw Error("case_place_context_transaction_not_ready");
 try{
  // A saved receipt selects only the witnessed case version. Place evidence is
  // still evaluated now; receipt time cannot establish past source availability.
  let caseObservation;let history;
  if(query.caseObservationSnapshotId){
   const receipt=await readCaseHistoryObservation(tx,c,{caseId:query.caseId,snapshotId:query.caseObservationSnapshotId});
   if(!receipt||receipt.observationHash!==query.caseObservationHash||Date.parse(receipt.observedAt)>now||Date.parse(receipt.captureRecordedAt)>now)throw Error("case_place_context_observation_conflict");
   history=receipt.history.selected;
   caseObservation={basis:"observed_history_compared_with_current_place" as const,snapshotId:receipt.snapshotId,observationHash:receipt.observationHash,observedAt:receipt.observedAt,captureEventId:receipt.captureEventId,captureRecordedAt:receipt.captureRecordedAt,sourceAvailabilityAtObservationEstablished:false as const};
  }else history=await readCaseHistory(tx,c,{caseId:query.caseId});
  if(!history)return null;
  if(history.availability!=="available"||!history.history||history.sourceEventId!==query.caseEventId||history.projectionVersion!==query.caseSequence||history.historyHash!==query.caseHistoryHash)throw Error("case_place_context_history_conflict");
  const episode=history.history.episodes.find(x=>x.id===query.episodeId);if(!episode)throw Error("case_place_context_episode_conflict");
  const {regionId,use,eventId,sequence,resultHash}=query,pin={regionId,use,eventId,sequence,resultHash},saved=await readPlaceDrafts(tx,c,{regionId,use},now);
  if(!saved.latest||saved.latest.eventId!==eventId||saved.latest.sequence!==sequence||saved.latest.resultHash!==resultHash||!saved.currentFixtureFit)throw Error("case_place_context_place_conflict");
  if(saved.latest.request.caseId&&saved.latest.request.caseId!==query.caseId)throw Error("case_place_context_case_binding_conflict");
  const evidence=await readPlaceEvidence(tx,c,pin,now);if(!evidence.currentFixtureFit||!evidence.rows.length)throw Error("case_place_context_evidence_not_ready");
  assertWorldDraftAccess(c);return casePlaceContextSchema.parse({policy:"synthetic_case_place_context_v1",query,evaluatedAt:new Date(now).toISOString(),...(caseObservation?{caseObservation}:{}),episode,reportedPlaceFit:episode.placeRef===undefined?"reported_reference_not_recorded":episode.placeRef===regionId?"reported_reference_equal_only":"reported_reference_differs",rows:evidence.rows.map(r=>({...r,intervalFit:casePlaceIntervalFit(episode,r.temporal.eventStart,r.temporal.eventEnd)})),geographicContainmentEstablished:false,exposureEstablished:false,clinicalRelevanceEstablished:false,sourceAuthorityEstablished:false,clinicalUseAllowed:false,patientLinkAllowed:false,publicRecordsImported:0});
 }catch(error){if(error instanceof Error&&error.message.startsWith("case_place_context_"))throw error;throw Error("case_place_context_not_ready");}
}

export async function readCasePlaceContext(tx:Reader,c:AtlasRequestContext,candidate:unknown){return evaluateCasePlaceContextTransaction(tx,c,candidate,"on");}
// Internal capture entry point: callers cannot select it through the GET API.
// Only canonical synthetic writers inside a read-write repeatable transaction.
export async function readCasePlaceContextForObservation(tx:Reader,c:AtlasRequestContext,candidate:unknown){
 assertWorldDraftAccess(c);if(process.env.ATLAS_CANONICAL_WRITE!=="true")throw Error("case_place_context_capture_write_not_enabled");
 const query=casePlaceContextQuerySchema.parse(candidate);if(query.caseObservationSnapshotId)throw Error("case_place_context_capture_requires_current");
 return evaluateCasePlaceContextTransaction(tx,c,query,"off");
}
