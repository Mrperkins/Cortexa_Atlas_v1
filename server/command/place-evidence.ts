import {sql,type SQL} from "drizzle-orm";
import {z} from "zod";
import type {AtlasRequestContext} from "../../shared/security.ts";
import {placeEvidenceQuerySchema,placeEvidenceAssessmentSchema,placeBoundaryDiagnosticSchema} from "../../shared/place-evidence.ts";
import {readPlaceDrafts} from "./place-drafts.ts";
import {manifestFingerprint} from "./source-manifests.ts";
import {assertWorldDraftAccess} from "./world-drafts.ts";
type Reader={execute(query:SQL):Promise<{rows:unknown[]}>};
const boundaryRow=z.object({id:z.string(),updatedAt:z.string().datetime({offset:true}),source:z.string(),regionType:z.string(),srid:z.number().int(),geometryType:z.string(),valid:z.boolean(),empty:z.boolean(),byteSize:z.number().int().nonnegative(),ewkbHex:z.string().regex(/^[a-f0-9]*$/).max(131072).nullable()}).strict();
// Caller owns a read-only repeatable snapshot. This inspects saved structured
// fields, never claims publisher text entailment or patient/geometric exposure.
export async function readPlaceEvidence(tx:Reader,context:AtlasRequestContext,candidate:unknown,now=Date.now()){
 assertWorldDraftAccess(context,now);const pin=placeEvidenceQuerySchema.parse(candidate),saved=await readPlaceDrafts(tx,context,{regionId:pin.regionId,use:pin.use},now),latest=saved.latest;
 if(!latest||latest.eventId!==pin.eventId||latest.sequence!==pin.sequence||latest.resultHash!==pin.resultHash)throw Error("place_evidence_draft_conflict");
 const reasons=["structured_fixture_fields_are_not_publisher_claim_spans","rights_boundary_authority_entailment_and_patient_exposure_unresolved"];let boundary=null;
 if(!saved.currentFixtureFit)reasons.push("place_evidence_dependencies_unavailable");
 else{
  const result=await tx.execute(sql`SELECT id,updated_at AS "updatedAt",source,region_type AS "regionType",ST_SRID(boundary) AS srid,ST_GeometryType(boundary) AS "geometryType",ST_IsValid(boundary) AS valid,ST_IsEmpty(boundary) AS empty,octet_length(ST_AsEWKB(boundary)) AS "byteSize",CASE WHEN octet_length(ST_AsEWKB(boundary))<=65536 THEN encode(ST_AsEWKB(boundary),'hex') ELSE NULL END AS "ewkbHex"
   FROM regions WHERE tenant_id=${context.principal.tenantId} AND organization_id=${context.principal.organizationId} AND data_environment=${context.dataEnvironment} AND synthetic=true AND review_state='synthetic_verified' AND id=${pin.regionId} LIMIT 2`);
  if(result.rows.length>1)throw Error("place_evidence_boundary_not_ready");
  if(!result.rows.length)reasons.push("boundary_missing_or_policy_ineligible");
  else{const raw={...(result.rows[0] as any)},at=raw.updatedAt instanceof Date?raw.updatedAt.getTime():typeof raw.updatedAt==="string"?Date.parse(raw.updatedAt):NaN;
   if(!Number.isFinite(at))throw Error("place_evidence_boundary_not_ready");raw.updatedAt=new Date(at).toISOString();const parsed=boundaryRow.safeParse(raw);if(!parsed.success)throw Error("place_evidence_boundary_not_ready");const r=parsed.data;
   if(r.id!==pin.regionId||at>now||at>Date.parse(latest.recordedAt))throw Error("place_evidence_boundary_not_ready");
   if(r.byteSize<=65536&&(r.ewkbHex===null||r.ewkbHex.length!==r.byteSize*2)||r.byteSize>65536&&r.ewkbHex!==null)throw Error("place_evidence_boundary_not_ready");
   const{ewkbHex,id,...metadata}=r;boundary=placeBoundaryDiagnosticSchema.parse({regionId:id,...metadata,currentGeometryFingerprint:ewkbHex===null?null:manifestFingerprint({id,...metadata,ewkbHex}),state:"current_registry_unversioned",immutableBoundaryPin:null,spatialContainmentEstablished:false});
   reasons.push("boundary_geometry_is_current_registry_metadata_not_capture_time_authority");
   if(!r.valid||r.empty||r.srid!==4326||!["ST_MultiPolygon","ST_Polygon"].includes(r.geometryType)||!r.ewkbHex)reasons.push("boundary_geometry_unusable");
  }
 }
 const rows=saved.currentCards.map(c=>{
  const record=c.observation.record;if(record.kind!=="environmental_observation")throw Error("place_evidence_record_not_ready");const t=record.times,q=latest.request;
  const availableAtCapture=!!t.publishedAt&&Date.parse(t.publishedAt)<=Date.parse(latest.recordedAt)&&Date.parse(t.ingestedAt)<=Date.parse(latest.recordedAt);
  const overlapsRequestedWindow=!!t.event.start&&!!t.event.end&&Date.parse(t.event.end)>=Date.parse(q.windowStart)&&Date.parse(t.event.start)<=Date.parse(q.windowEnd);
  return{recordId:record.id,sourcePin:c.observation.pin,evidenceState:record.evidenceState,verification:record.verification,measurement:record.payload.quantity&&{parameter:record.payload.parameter,...record.payload.quantity},
   structuredSupport:{kind:"normalized_fixture_metadata",paths:["/payload/parameter","/payload/quantity/value","/payload/quantity/unit"],state:"exact_saved_fields_only"},publisherSpan:null,publisherEntailment:"unavailable",
   temporal:{eventStart:t.event.start,eventEnd:t.event.end,publishedAt:t.publishedAt,ingestedAt:t.ingestedAt,windowStart:q.windowStart,windowEnd:q.windowEnd,availableAtCapture,overlapsRequestedWindow},
   reasons:["unreviewed_synthetic_source","no_publisher_span_or_semantic_entailment",...(latest.boundary?["immutable_boundary_pin_present_authority_and_spatial_support_unreviewed"]:["no_immutable_boundary_or_spatial_support"]),"not_patient_exposure_or_rare_diagnosis"],clinicalUseAllowed:false,patientLinkAllowed:false};
 });
 assertWorldDraftAccess(context);return placeEvidenceAssessmentSchema.parse({policy:"place_evidence_assessment_v1",evaluatedAt:new Date(now).toISOString(),draft:pin,currentFixtureFit:saved.currentFixtureFit,boundary,...(latest.boundary?{capturedBoundary:latest.boundary}:{}),rows,reasons,sourceAdmissionAllowed:false,clinicalUseAllowed:false,patientLinkAllowed:false,publicRecordsImported:0});
}
