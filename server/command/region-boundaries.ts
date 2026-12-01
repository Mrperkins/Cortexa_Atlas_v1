import {sql,type SQL} from "drizzle-orm";
import type {AtlasRequestContext} from "../../shared/security.ts";
import {regionBoundaryPinSchema,regionBoundaryInputSchema,regionBoundaryQuerySchema,regionBoundaryShapeSchema,regionBoundaryPayloadSchema,regionBoundaryVersionSchema,regionBoundaryOverviewSchema} from "../../shared/region-boundaries.ts";
import {manifestFingerprint} from "./source-manifests.ts";
import {assertWorldDraftAccess} from "./world-drafts.ts";
import type {SyntheticCommandInput} from "./commands.ts";
type Reader={execute(query:SQL):Promise<{rows:unknown[]}>};
export const REGION_BOUNDARY_EVENT="atlas.world.region_fixture_boundary.saved.v1";
export const regionBoundaryAggregate=(id:string)=>"SYN-REGION-BOUNDARY-"+manifestFingerprint(regionBoundaryQuerySchema.parse({regionId:id}).regionId).slice(0,32);
const stream=(id:string)=>"region_boundary:"+regionBoundaryAggregate(id);
const scope=(c:AtlasRequestContext)=>({tenantId:c.principal.tenantId,organizationId:c.principal.organizationId,dataEnvironment:c.dataEnvironment});
function payload(candidate:unknown,id:string,context:AtlasRequestContext){
 try{const p=regionBoundaryPayloadSchema.parse(candidate),b=p.boundary;
  if(p.request.regionId!==id||b.regionId!==id||manifestFingerprint(p.scope)!==manifestFingerprint(scope(context))||p.requestHash!==manifestFingerprint({actorId:p.actorId,request:p.request})||p.boundaryHash!==manifestFingerprint(b)||p.request.expectedFingerprint!==p.boundaryHash||b.ewkbHex.length!==b.byteSize*2||Date.parse(b.updatedAt)>Date.parse(p.capturedAt))throw Error("invalid");return p;
 }catch{throw Error("region_boundary_history_not_ready");}
}
async function current(tx:Reader,c:AtlasRequestContext,id:string,now:number){
 const q=await tx.execute(sql`SELECT id AS "regionId",updated_at AS "updatedAt",source,region_type AS "regionType",ST_SRID(boundary) AS srid,ST_GeometryType(boundary) AS "geometryType",ST_IsValid(boundary) AS valid,ST_IsEmpty(boundary) AS empty,octet_length(ST_AsEWKB(boundary)) AS "byteSize",CASE WHEN octet_length(ST_AsEWKB(boundary))<=65536 THEN encode(ST_AsEWKB(boundary),'hex') ELSE NULL END AS "ewkbHex" FROM regions WHERE tenant_id=${c.principal.tenantId} AND organization_id=${c.principal.organizationId} AND data_environment=${c.dataEnvironment} AND synthetic=true AND review_state='synthetic_verified' AND id=${id} LIMIT 2`);
 if(q.rows.length>1)throw Error("region_boundary_not_ready");if(!q.rows.length)return null;
 const raw={...(q.rows[0] as any)},at=raw.updatedAt instanceof Date?raw.updatedAt.getTime():typeof raw.updatedAt==="string"?Date.parse(raw.updatedAt):NaN;
 if(!Number.isFinite(at)||at>now)throw Error("region_boundary_not_ready");raw.updatedAt=new Date(at).toISOString();
 const parsed=regionBoundaryShapeSchema.safeParse(raw);if(!parsed.success)throw Error("region_boundary_unusable");const b=parsed.data;
 if(b.regionId!==id||b.ewkbHex.length!==b.byteSize*2)throw Error("region_boundary_not_ready");return b;
}
function version(row:any,id:string,c:AtlasRequestContext,now:number){
 try{const p=payload(row.payload,id,c),at=row.recordedAt instanceof Date?row.recordedAt.getTime():typeof row.recordedAt==="string"?Date.parse(row.recordedAt):NaN;
  if(row.eventType!==REGION_BOUNDARY_EVENT||row.sourceSystem!=="atlas.synthetic.command"||row.actorType!=="synthetic"||row.actorId!==p.actorId||row.organizationId!==c.principal.organizationId||row.sequence!==p.request.expectedSequence+1||!Number.isFinite(at)||at>now||Date.parse(p.capturedAt)>at)throw Error("invalid");
  const{regionId,source,regionType,srid,geometryType,byteSize}=p.boundary;
  return regionBoundaryVersionSchema.parse({eventId:row.eventId,sequence:row.sequence,recordedAt:new Date(at).toISOString(),actorId:p.actorId,requestHash:p.requestHash,capturedAt:p.capturedAt,boundaryHash:p.boundaryHash,regionId,source,regionType,srid,geometryType,byteSize,authorityState:p.authorityState});
 }catch{throw Error("region_boundary_history_not_ready");}
}
export async function prepareRegionBoundary(tx:Reader,c:AtlasRequestContext,candidate:unknown,now=Date.now()):Promise<SyntheticCommandInput>{
 assertWorldDraftAccess(c,now);if(process.env.ATLAS_CANONICAL_WRITE!=="true")throw Error("region_boundary_write_not_enabled");
 const request=regionBoundaryInputSchema.parse(candidate),id=request.regionId,requestHash=manifestFingerprint({actorId:c.principal.actorId,request});
 await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended('atlas-domain-event-global-position-v1',0))`);
 const prior=await tx.execute(sql`SELECT event_id AS "eventId",stream_sequence::float8 AS sequence,recorded_at AS "recordedAt",stream_id AS "streamId",event_type AS "eventType",payload,actor_id AS "actorId",actor_type AS "actorType",source_system AS "sourceSystem",organization_id AS "organizationId" FROM domain_events WHERE tenant_id=${c.principal.tenantId} AND data_environment=${c.dataEnvironment} AND idempotency_key=${request.idempotencyKey} LIMIT 2`);let p;
 // A concurrent identical append may commit while this request waits on the
 // canonical append lock. Validate replay metadata against the post-wait clock.
 if(prior.rows.length){const r=prior.rows[0] as any;if(prior.rows.length!==1||r.streamId!==stream(id)||r.eventType!==REGION_BOUNDARY_EVENT||r.sourceSystem!=="atlas.synthetic.command"||r.actorType!=="synthetic"||r.actorId!==c.principal.actorId||r.organizationId!==c.principal.organizationId)throw Error("event_idempotency_conflict");version(r,id,c,Date.now());p=payload(r.payload,id,c);if(p.requestHash!==requestHash)throw Error("event_idempotency_conflict");}
 else{await tx.execute(sql`SELECT id FROM regions WHERE tenant_id=${c.principal.tenantId} AND organization_id=${c.principal.organizationId} AND data_environment=${c.dataEnvironment} AND synthetic=true AND review_state='synthetic_verified' AND id=${id} FOR SHARE`);
  const boundary=await current(tx,c,id,now);if(!boundary)throw Error("region_boundary_unavailable");const boundaryHash=manifestFingerprint(boundary);if(boundaryHash!==request.expectedFingerprint)throw Error("region_boundary_fingerprint_conflict");
  p=regionBoundaryPayloadSchema.parse({policy:"synthetic_region_boundary_v1",synthetic:true,actorId:c.principal.actorId,scope:scope(c),request,requestHash,capturedAt:new Date(now).toISOString(),boundary,boundaryHash,authorityState:"unreviewed_registry_declaration"});}
 assertWorldDraftAccess(c);return{aggregateType:"region_boundary",aggregateId:regionBoundaryAggregate(id),eventType:REGION_BOUNDARY_EVENT,idempotencyKey:request.idempotencyKey,expectedStreamSequence:request.expectedSequence,payload:p};
}
// Caller owns read-only repeatable-read. History is retained when current shape
// is removed/unusable; a SQL or malformed-history failure never uses stale data.
export async function readRegionBoundaries(tx:Reader,c:AtlasRequestContext,candidate:unknown,now=Date.now()){
 assertWorldDraftAccess(c,now);const{regionId:id}=regionBoundaryQuerySchema.parse(candidate);
 const q=await tx.execute(sql`SELECT event_id AS "eventId",stream_sequence::float8 AS sequence,recorded_at AS "recordedAt",event_type AS "eventType",source_system AS "sourceSystem",actor_type AS "actorType",actor_id AS "actorId",organization_id AS "organizationId",payload FROM domain_events WHERE tenant_id=${c.principal.tenantId} AND organization_id=${c.principal.organizationId} AND data_environment=${c.dataEnvironment} AND stream_id=${stream(id)} ORDER BY stream_sequence DESC LIMIT 21`);
 const versions=q.rows.map(r=>version(r,id,c,now));if(versions.some((v,i)=>i>0&&versions[i-1].sequence!==v.sequence+1)||(versions.length&&versions.length<21&&versions.at(-1)!.sequence!==1))throw Error("region_boundary_history_not_ready");
 const latest=versions[0]??null,reasons:string[]=[];let boundary=null;
 try{boundary=await current(tx,c,id,now);}catch(e){if((e as Error).message!=="region_boundary_unusable")throw e;reasons.push("current_boundary_unusable");}
 const currentFingerprint=boundary?manifestFingerprint(boundary):null,currentBindingMatches=!!latest&&currentFingerprint===latest.boundaryHash;
 if(!latest)reasons.push("no_saved_boundary");if(!currentFingerprint)reasons.push("current_boundary_unavailable");if(latest&&!currentBindingMatches)reasons.push("boundary_registry_changed");reasons.push("authority_rights_containment_and_patient_exposure_unreviewed");assertWorldDraftAccess(c);
 return regionBoundaryOverviewSchema.parse({policy:"synthetic_region_boundary_history_v1",regionId:id,evaluatedAt:new Date(now).toISOString(),writeEnabled:process.env.ATLAS_CANONICAL_WRITE==="true",currentFingerprint,latest,history:versions.slice(0,20),historyTruncated:versions.length>20,currentBindingMatches,reasons,authorityApproved:false,spatialContainmentEstablished:false,clinicalUseAllowed:false,patientLinkAllowed:false,publicRecordsImported:0});
}

// A matching object ID alone cannot establish current geometry or authority.
// The caller's transaction/region lock binds this exact immutable version.
export async function requireCurrentRegionBoundaryPin(tx:Reader,c:AtlasRequestContext,regionId:string,candidate:unknown,now=Date.now(),availableAt=now){
 const pin=regionBoundaryPinSchema.parse(candidate),view=await readRegionBoundaries(tx,c,{regionId},now),latest=view.latest;
 if(!latest||!view.currentBindingMatches||latest.eventId!==pin.eventId||latest.sequence!==pin.sequence||latest.boundaryHash!==pin.boundaryHash)throw Error("place_draft_boundary_conflict");
 if(Date.parse(latest.recordedAt)>availableAt||Date.parse(latest.capturedAt)>availableAt)throw Error("place_draft_boundary_not_ready");
 return latest;
}
