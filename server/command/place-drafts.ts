import {sql,type SQL} from "drizzle-orm";
import {requireCurrentRegionBoundaryPin} from "./region-boundaries.ts";
import {evaluatePolicy,type AtlasRequestContext} from "../../shared/security.ts";
import {placeDraftInputSchema,placeDraftPayloadSchema,placeDraftOverviewSchema,placeDraftQuerySchema,placeDraftVersionSchema,type PlaceDraftInput} from "../../shared/place-drafts.ts";
import {manifestFingerprint} from "./source-manifests.ts";
import {readSourceWorldSnapshots} from "./source-world-snapshots.ts";
import {readSourceWorldReferences} from "./source-world-references.ts";
import {assertWorldDraftAccess} from "./world-drafts.ts";
import type {SyntheticCommandInput} from "./commands.ts";
type Reader={execute(query:SQL):Promise<{rows:unknown[]}>};
export const PLACE_DRAFT_EVENT="atlas.world.place_fixture_draft.saved.v1";
export const placeDraftAggregate=(query:unknown)=>"SYN-PLACE-DRAFT-"+manifestFingerprint(placeDraftQuerySchema.parse(query)).slice(0,32);
const stream=(q:unknown)=>"place_draft:"+placeDraftAggregate(q);
const queryOf=(r:PlaceDraftInput)=>({regionId:r.regionId,use:r.use});
async function compose(tx:Reader,context:AtlasRequestContext,request:PlaceDraftInput,now:number){
 const cards=[];
 for(const pin of request.pins){
  const saved=await readSourceWorldSnapshots(tx,context,{sourceId:pin.sourceId},now),snapshot=saved.latestSnapshot;
  const reference=await readSourceWorldReferences(tx,context,{...pin,...(request.caseId?{caseId:request.caseId}:{})},now);
  if(!snapshot||!reference.sourceCurrent||!reference.regionReference||(request.caseId&&!reference.caseReference))throw Error("place_draft_reference_not_ready");
  const q=snapshot.view.query;
  if(q.regionId!==request.regionId||q.use!==request.use||q.windowStart!==request.windowStart||q.windowEnd!==request.windowEnd)throw Error("place_draft_scope_conflict");
  const observation=saved.currentRows.find(r=>r.record.id===pin.recordId);
  if(!observation)throw Error("place_draft_reference_not_ready");
  cards.push({pin,observation,reference});
 }
 return cards;
}
type Payload=ReturnType<typeof placeDraftPayloadSchema.parse>;
function payload(raw:unknown){
 const p=placeDraftPayloadSchema.parse(raw);
 const boundaryBound=p.policy==="synthetic_place_draft_v2";
 if(boundaryBound){const pin=p.request.boundaryPin,b=p.boundary;if(!pin||!b||b.regionId!==p.request.regionId||b.eventId!==pin.eventId||b.sequence!==pin.sequence||b.boundaryHash!==pin.boundaryHash||Date.parse(b.recordedAt)>Date.parse(p.evaluatedAt)||Date.parse(b.capturedAt)>Date.parse(p.evaluatedAt))throw Error("place_draft_history_not_ready");}
 else if(p.request.boundaryPin!==undefined||p.boundary!==undefined)throw Error("place_draft_history_not_ready");
 if(p.requestHash!==manifestFingerprint({actorId:p.actorId,request:p.request})||p.resultHash!==manifestFingerprint({evaluatedAt:p.evaluatedAt,cards:p.cards,...(boundaryBound?{boundary:p.boundary}:{})})||p.cards.length!==p.request.pins.length)throw Error("place_draft_history_not_ready");
 for(const[c,i]of p.cards.map((c,i)=>[c,i] as const)){
  if(manifestFingerprint(c.pin)!==manifestFingerprint(p.request.pins[i])||manifestFingerprint(c.reference.snapshot)!==manifestFingerprint({eventId:c.pin.eventId,sequence:c.pin.sequence,resultHash:c.pin.resultHash,recordId:c.pin.recordId})||!c.reference.sourceCurrent||!c.reference.regionReference||c.reference.regionReference.id!==p.request.regionId||c.observation.record.id!==c.pin.recordId||c.observation.pin.sourceId!==c.pin.sourceId||manifestFingerprint(c.observation.pin)!==manifestFingerprint(c.reference.sourcePin)||Date.parse(c.reference.evaluatedAt)>Date.parse(p.evaluatedAt)||(p.request.caseId?c.reference.caseReference?.id!==p.request.caseId:c.reference.caseReference!==null))throw Error("place_draft_history_not_ready");
 }
 return p;
}
function version(row:any,context:AtlasRequestContext,now:number){try{
 const p=payload(row.payload),at=row.recordedAt instanceof Date?row.recordedAt.getTime():Date.parse(row.recordedAt);
 if(row.eventType!==PLACE_DRAFT_EVENT||row.sourceSystem!=="atlas.synthetic.command"||row.actorType!=="synthetic"||row.actorId!==p.actorId||row.organizationId!==context.principal.organizationId||row.sequence!==p.request.expectedSequence+1||!Number.isFinite(at)||at>now||Date.parse(p.evaluatedAt)>at||p.cards.some(c=>c.observation.record.tenantId!==context.principal.tenantId||c.observation.record.dataEnvironment!==context.dataEnvironment))throw Error("invalid");
 return{payload:p,version:placeDraftVersionSchema.parse({eventId:row.eventId,sequence:row.sequence,recordedAt:new Date(at).toISOString(),actorId:p.actorId,request:p.request,requestHash:p.requestHash,resultHash:p.resultHash,cardCount:p.cards.length,...(p.boundary?{boundary:p.boundary}:{})})};
 }catch{throw Error("place_draft_history_not_ready");}}
export async function preparePlaceDraft(tx:Reader,context:AtlasRequestContext,candidate:unknown,now=Date.now()):Promise<SyntheticCommandInput>{
 assertWorldDraftAccess(context,now);if(process.env.ATLAS_CANONICAL_WRITE!=="true")throw Error("place_draft_write_not_enabled");const request=placeDraftInputSchema.parse(candidate),query=queryOf(request),requestHash=manifestFingerprint({actorId:context.principal.actorId,request});
 await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended('atlas-domain-event-global-position-v1',0))`);
 const prior=await tx.execute(sql`SELECT event_id AS "eventId",stream_sequence::float8 AS sequence,recorded_at AS "recordedAt",stream_id AS "streamId",event_type AS "eventType",payload,actor_id AS "actorId",actor_type AS "actorType",source_system AS "sourceSystem",organization_id AS "organizationId" FROM domain_events WHERE tenant_id=${context.principal.tenantId} AND data_environment=${context.dataEnvironment} AND idempotency_key=${request.idempotencyKey} LIMIT 2`);let p:Payload;
 if(prior.rows.length){const r=prior.rows[0] as any;if(prior.rows.length!==1||r.streamId!==stream(query)||r.eventType!==PLACE_DRAFT_EVENT||r.sourceSystem!=="atlas.synthetic.command"||r.actorType!=="synthetic"||r.actorId!==context.principal.actorId||r.organizationId!==context.principal.organizationId)throw Error("event_idempotency_conflict");p=payload(r.payload);if(p.policy==="synthetic_place_draft_v2")version(r,context,Date.now());if(p.requestHash!==requestHash)throw Error("event_idempotency_conflict");}
 else{
  const sourceIds=[...new Set(request.pins.map(p=>p.sourceId))].sort(),list=sql.join(sourceIds.map(id=>sql`${id}`),sql`, `);
  // Global canonical lock precedes mutable source/region/case locks.
  await tx.execute(sql`SELECT id FROM data_sources WHERE tenant_id=${context.principal.tenantId} AND data_environment=${context.dataEnvironment} AND id IN (${list}) ORDER BY id FOR SHARE`);
  await tx.execute(sql`SELECT id FROM regions WHERE tenant_id=${context.principal.tenantId} AND organization_id=${context.principal.organizationId} AND data_environment=${context.dataEnvironment} AND id=${request.regionId} FOR SHARE`);
  if(request.caseId&&!evaluatePolicy(context.principal,{permission:"case:read",allowedPurposes:["healthcare_operations","system_operations"],resource:{tenantId:context.principal.tenantId,dataEnvironment:context.dataEnvironment,regionId:request.regionId}}).allowed)throw Error("place_draft_case_access_denied");
  if(request.caseId)await tx.execute(sql`SELECT c.id FROM canonical_cases c WHERE c.tenant_id=${context.principal.tenantId} AND c.organization_id=${context.principal.organizationId} AND c.data_environment=${context.dataEnvironment} AND c.synthetic=true AND c.subject_type='deidentified_subject' AND c.patient_id IS NULL AND c.id=${request.caseId} FOR SHARE`);
  const boundary=request.boundaryPin?await requireCurrentRegionBoundaryPin(tx,context,request.regionId,request.boundaryPin,now):undefined;
  const cards=await compose(tx,context,request,now),evaluatedAt=new Date(now).toISOString(),bound=boundary?{boundary}:{};p=payload({policy:boundary?"synthetic_place_draft_v2":"synthetic_place_draft_v1",synthetic:true,actorId:context.principal.actorId,request,requestHash,evaluatedAt,cards,...bound,resultHash:manifestFingerprint({evaluatedAt,cards,...bound})});
 }
 assertWorldDraftAccess(context);return{aggregateType:"place_draft",aggregateId:placeDraftAggregate(query),eventType:PLACE_DRAFT_EVENT,idempotencyKey:request.idempotencyKey,expectedStreamSequence:request.expectedSequence,payload:p};
}
function binding(cards:Payload["cards"]){return manifestFingerprint(cards.map(c=>{const{evaluatedAt,...reference}=c.reference;return{...c,reference};}));}
// The route owns a read-only repeatable snapshot. Invalid latest history never
// falls back. Legitimate dependency conflicts retain history but no current cards.
export async function readPlaceDrafts(tx:Reader,context:AtlasRequestContext,candidate:unknown,now=Date.now()){
 assertWorldDraftAccess(context,now);const query=placeDraftQuerySchema.parse(candidate);
 const result=await tx.execute(sql`SELECT event_id AS "eventId",stream_sequence::float8 AS sequence,recorded_at AS "recordedAt",event_type AS "eventType",source_system AS "sourceSystem",actor_type AS "actorType",actor_id AS "actorId",organization_id AS "organizationId",payload FROM domain_events WHERE tenant_id=${context.principal.tenantId} AND data_environment=${context.dataEnvironment} AND stream_id=${stream(query)} ORDER BY stream_sequence DESC LIMIT 21`);
 const saved=result.rows.map(r=>version(r,context,now));if(saved.some((s,i)=>manifestFingerprint(queryOf(s.payload.request))!==manifestFingerprint(query)||(i>0&&saved[i-1].version.sequence!==s.version.sequence+1))||(saved.length&&saved.length<21&&saved.at(-1)!.version.sequence!==1))throw Error("place_draft_history_not_ready");
 const latest=saved[0];let currentFixtureFit=false,currentCards:Payload["cards"]=[];const reasons=["synthetic_draft_only_rights_geometry_entailment_patient_and_clinical_use_blocked"];
 if(!latest)reasons.push("no_saved_place_draft");else{try{
  if(latest.payload.request.boundaryPin){const currentBoundary=await requireCurrentRegionBoundaryPin(tx,context,query.regionId,latest.payload.request.boundaryPin,now,Date.parse(latest.payload.evaluatedAt));if(manifestFingerprint(currentBoundary)!==manifestFingerprint(latest.payload.boundary))throw Error("place_draft_boundary_conflict");reasons.push("immutable_boundary_binding_only_authority_unreviewed");}else reasons.push("legacy_place_boundary_unbound");
  const current=await compose(tx,context,latest.payload.request,now);if(binding(current)===binding(latest.payload.cards)){currentFixtureFit=true;currentCards=latest.payload.cards;}else reasons.push("place_draft_dependency_changed");
 }catch(e){const message=(e as Error).message;if(["source_world_reference_snapshot_conflict","source_world_reference_record_conflict","place_draft_reference_not_ready","place_draft_scope_conflict","place_draft_boundary_conflict","place_draft_boundary_not_ready"].includes(message))reasons.push("place_draft_dependency_unavailable",message);else throw e;}}
 assertWorldDraftAccess(context);return placeDraftOverviewSchema.parse({policy:"saved_synthetic_place_drafts_v1",query,evaluatedAt:new Date(now).toISOString(),writeEnabled:process.env.ATLAS_CANONICAL_WRITE==="true",latest:latest?.version??null,history:saved.slice(0,20).map(s=>s.version),historyTruncated:saved.length>20,currentFixtureFit,currentCards,reasons,clinicalUseAllowed:false,sourceAdmissionAllowed:false,patientLinkAllowed:false,publicRecordsImported:0});
}
