import {sql,type SQL} from "drizzle-orm";
import {z} from "zod";
import type {AtlasRequestContext} from "../../shared/security.ts";
import {INVESTIGATION_STATES} from "../../shared/command.ts";
import {investigationCasePlaceQuerySchema,investigationCasePlaceSchema} from "../../shared/investigation-case-place.ts";
import {readCasePlaceObservation,readCasePlaceObservationForReference} from "./case-place-observations.ts";
import {assertWorldDraftAccess} from "./world-drafts.ts";
import {manifestFingerprint} from "./source-manifests.ts";
type Reader={execute(q:SQL):Promise<{rows:unknown[]}>};
const ids=z.array(z.string().min(1).max(200)).max(100);
const scopeSchema=z.object({patientIds:ids,caseIds:ids,signalIds:ids,facilityIds:ids,regionIds:ids}).strict();
const unavailable=()=>Error("investigation_case_place_not_ready");
async function inspectionClock(tx:Reader,readOnly:"on"|"off"){
 const r=(await tx.execute(sql`SELECT current_setting('transaction_isolation') AS isolation,current_setting('transaction_read_only') AS "readOnly",clock_timestamp() AS "now"`)).rows[0] as any;
 const stamp=r?.now instanceof Date?r.now.toISOString():r?.now;
 if(r?.isolation!=="repeatable read"||r.readOnly!==readOnly||typeof stamp!=="string"||!Number.isFinite(Date.parse(stamp)))throw unavailable();return new Date(stamp).toISOString();
}
async function inspectParent(tx:Reader,c:AtlasRequestContext,candidate:unknown,readOnly:"on"|"off"){
 assertWorldDraftAccess(c);const q=investigationCasePlaceQuerySchema.omit({snapshotId:true}).parse(candidate),now=await inspectionClock(tx,readOnly);assertWorldDraftAccess(c,Date.parse(now));
 // Case membership comes from the canonical opening event AND existing in_scope
 // projection, never from an arbitrary receipt/case ID or UI selection alone.
 const rows=(await tx.execute(sql`
  SELECT i.scope,i.state,i.source_event_id AS "currentEventId",i.projection_version AS sequence,
   l.id AS "caseLinkId",opening.event_id AS "openingEventId",opening.payload AS "openingPayload",
   opening.schema_version AS "openingSchema",opening.actor_type AS "openingActorType",opening.source_system AS "openingSource",opening.recorded_at AS "openingRecordedAt",opening.occurred_at AS "openingOccurredAt",
   current.payload AS "currentPayload",current.event_type AS "currentType",current.schema_version AS "currentSchema",current.actor_type AS "currentActorType",current.source_system AS "currentSource",current.recorded_at AS "currentRecordedAt",current.occurred_at AS "currentOccurredAt"
  FROM investigations AS i
  JOIN investigation_links AS l ON l.tenant_id=i.tenant_id AND l.data_environment=i.data_environment AND l.investigation_id=i.id
  JOIN domain_events AS opening ON opening.event_id=l.source_event_id AND opening.tenant_id=i.tenant_id AND opening.organization_id=i.organization_id AND opening.data_environment=i.data_environment
  JOIN domain_events AS current ON current.event_id=i.source_event_id AND current.tenant_id=i.tenant_id AND current.organization_id=i.organization_id AND current.data_environment=i.data_environment
  JOIN event_stream_heads AS head ON head.tenant_id=i.tenant_id AND head.data_environment=i.data_environment AND head.stream_id=current.stream_id AND head.last_sequence=i.projection_version
  WHERE i.tenant_id=${c.principal.tenantId} AND i.organization_id=${c.principal.organizationId} AND i.data_environment=${c.dataEnvironment} AND i.synthetic=true AND i.id=${q.investigationId}
   AND i.source_event_id=${q.investigationEventId} AND i.projection_version=${q.investigationSequence}
   AND l.target_type='case' AND l.target_id=${q.caseId} AND l.relationship='in_scope'
   AND opening.stream_id=${"investigation:"+q.investigationId} AND opening.stream_sequence=1 AND opening.event_type='atlas.command.investigation.opened.v1'
   AND current.stream_id=opening.stream_id AND current.stream_sequence=i.projection_version
   AND NOT EXISTS (SELECT 1 FROM domain_events AS later WHERE later.tenant_id=i.tenant_id AND later.data_environment=i.data_environment AND later.stream_id=current.stream_id AND later.stream_sequence>i.projection_version)
  LIMIT 2
 `)).rows as any[];
 if(!rows.length)return null;if(rows.length!==1)throw unavailable();const r=rows[0];
 try{
  const opening=r.openingPayload,current=r.currentPayload,scope=scopeSchema.parse(r.scope),original=scopeSchema.parse(opening.scope);
  if(scope.patientIds.length||!scope.caseIds.includes(q.caseId)||manifestFingerprint(scope)!==manifestFingerprint(original)||opening.investigationId!==q.investigationId||current.investigationId!==q.investigationId||opening.synthetic!==true||opening.state!=="open"||current.synthetic!==true||current.state!==r.state||!INVESTIGATION_STATES.includes(r.state)||!["atlas.command.investigation.opened.v1","atlas.command.investigation.transitioned.v1"].includes(r.currentType)||r.currentType!==(q.investigationSequence===1?"atlas.command.investigation.opened.v1":"atlas.command.investigation.transitioned.v1")||r.currentEventId!==q.investigationEventId||Number(r.sequence)!==q.investigationSequence)throw unavailable();
  for(const prefix of ["opening","current"]){const occurred=r[prefix+"OccurredAt"] instanceof Date?r[prefix+"OccurredAt"].getTime():Date.parse(r[prefix+"OccurredAt"]);if(!Number.isFinite(occurred)||occurred>Date.parse(now))throw unavailable();const stamp=r[prefix+"RecordedAt"] instanceof Date?r[prefix+"RecordedAt"].getTime():Date.parse(r[prefix+"RecordedAt"]);if(r[prefix+"Schema"]!==1||r[prefix+"ActorType"]!=="synthetic"||r[prefix+"Source"]!=="atlas.synthetic.command"||!Number.isFinite(stamp)||stamp>Date.parse(now))throw unavailable();}
 }catch{throw unavailable();}
 return {openingEventId:r.openingEventId,caseLinkId:r.caseLinkId};
}
export async function readInvestigationCasePlaceParent(tx:Reader,c:AtlasRequestContext,candidate:unknown){return inspectParent(tx,c,candidate,"on");}
async function evaluateInvestigationCasePlace(tx:Reader,c:AtlasRequestContext,candidate:unknown,readOnly:"on"|"off"){
 const q=investigationCasePlaceQuerySchema.parse(candidate),{snapshotId,...parentQuery}=q;
 const parent=await inspectParent(tx,c,parentQuery,readOnly);if(!parent)return null;
 // Keep the original actor binding: an investigator cannot borrow the receipt
 // author's identity. Reopen independently enforces current case/source policy.
 const observation=await (readOnly==="on"?readCasePlaceObservation:readCasePlaceObservationForReference)(tx,c,{caseId:q.caseId,snapshotId:q.snapshotId});if(!observation)return null;
 const evaluatedAt=await inspectionClock(tx,readOnly);assertWorldDraftAccess(c,Date.parse(evaluatedAt));return investigationCasePlaceSchema.parse({policy:"synthetic_investigation_case_place_inspection_v1",query:q,evaluatedAt,openingEventId:parent.openingEventId,caseLinkId:parent.caseLinkId,relationship:"context_only_unreviewed",observation,evidenceAttached:false,hypothesisSupportEstablished:false,outcomeCreditAllowed:false,clinicalUseAllowed:false,patientLinkAllowed:false});
}

export async function readInvestigationCasePlace(tx:Reader,c:AtlasRequestContext,candidate:unknown){return evaluateInvestigationCasePlace(tx,c,candidate,"on");}
export async function readInvestigationCasePlaceForReference(tx:Reader,c:AtlasRequestContext,candidate:unknown){assertWorldDraftAccess(c);if(process.env.ATLAS_CANONICAL_WRITE!=="true")throw Error("investigation_case_place_write_not_enabled");return evaluateInvestigationCasePlace(tx,c,candidate,"off");}
