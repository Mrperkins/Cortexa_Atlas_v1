import {sql,type SQL} from "drizzle-orm";
import type {AtlasRequestContext} from "../../shared/security.ts";
import {placeDraftQuerySchema} from "../../shared/place-drafts.ts";
import {placeClaimContentInputSchema,placeClaimContentPayloadSchema,placeClaimContentVersionSchema,placeClaimContentOverviewSchema,type PlaceClaimContentInput} from "../../shared/place-claim-content.ts";
import {manifestFingerprint} from "./source-manifests.ts";
import {assertWorldDraftAccess} from "./world-drafts.ts";
import {readPlaceDrafts} from "./place-drafts.ts";
import {readPlaceClaimPreview,assessStructuredClaim,fixtureClaimDocument} from "./place-claims.ts";
import type {SyntheticCommandInput} from "./commands.ts";
type Reader={execute(query:SQL):Promise<{rows:unknown[]}>};
type Payload=ReturnType<typeof placeClaimContentPayloadSchema.parse>;
export const PLACE_CLAIM_CONTENT_EVENT="atlas.world.place_claim_content.recorded.v1";
export const placeClaimContentAggregate=(q:unknown)=>"SYN-PLACE-CLAIM-CONTENT-"+manifestFingerprint(placeDraftQuerySchema.parse(q)).slice(0,32);
const stream=(q:unknown)=>"place_claim_content:"+placeClaimContentAggregate(q);
const queryOf=(r:PlaceClaimContentInput)=>r.operation==="capture"?{regionId:r.pin.regionId,use:r.pin.use}:r.query;
async function databaseTime(tx:Reader){
 const result=await tx.execute(sql`SELECT clock_timestamp() AS now`),raw=(result.rows[0] as {now?:unknown}|undefined)?.now;
 const time=raw instanceof Date?raw.getTime():typeof raw==="string"?Date.parse(raw):NaN;
 if(!Number.isFinite(time))throw Error("place_claim_content_clock_not_ready");return time;
}
function payload(raw:unknown,context:AtlasRequestContext){
 const p=placeClaimContentPayloadSchema.parse(raw),q=queryOf(p.request);
 if(p.tenantId!==context.principal.tenantId||p.organizationId!==context.principal.organizationId||p.dataEnvironment!==context.dataEnvironment||p.requestHash!==manifestFingerprint({actorId:p.actorId,request:p.request}))throw Error("place_claim_content_history_not_ready");
 if(p.request.operation==="withdraw"){
  if(p.preview!==null||p.validUntil!==null||p.contentHash!==manifestFingerprint({withdrawsEventId:p.request.withdrawsEventId,reason:p.request.reason}))throw Error("place_claim_content_history_not_ready");
 }else{
  const v=p.preview;if(!v||!v.currentFixtureFit||!v.rows.length||v.evaluatedAt!==p.evaluatedAt||manifestFingerprint(v.query)!==manifestFingerprint({...p.request.pin,scenario:"exact"})||(!p.validUntil||Date.parse(p.validUntil)<=Date.parse(p.evaluatedAt))||p.contentHash!==manifestFingerprint({rows:v.rows,validUntil:p.validUntil}))throw Error("place_claim_content_history_not_ready");
  const{resultHash,...body}=v;if(resultHash!==manifestFingerprint(body))throw Error("place_claim_content_history_not_ready");
  if(new Set(v.rows.map(r=>r.recordId)).size!==v.rows.length)throw Error("place_claim_content_history_not_ready");
  for(const r of v.rows){
   if(!r.document||!r.span||r.state!=="supported_fixture")throw Error("place_claim_content_history_not_ready");
   const source={recordId:r.recordId,sourcePin:r.sourcePin,measurement:{parameter:r.claim.parameter,value:r.claim.value,unit:r.claim.unit},evidenceState:r.claim.evidenceState,temporal:{eventStart:r.claim.eventAt,publishedAt:r.document.publishedAt,availableAtCapture:true,overlapsRequestedWindow:true}};
   const assessed=assessStructuredClaim(source,q.regionId,q.use,p.evaluatedAt,r.document,r.span);
   if(assessed.state!=="supported_fixture"||manifestFingerprint(assessed)!==manifestFingerprint(r))throw Error("place_claim_content_history_not_ready");
   // Retention is only for our exact, bounded fixture document grammar. Extra
   // text cannot be laundered into immutable storage by claiming fixture origin.
   const expected=fixtureClaimDocument(source,q.regionId,"exact");
   if(manifestFingerprint(expected)!==manifestFingerprint({document:r.document,span:r.span}))throw Error("place_claim_content_history_not_ready");
  }
 }
 return p;
}
function decode(row:any,context:AtlasRequestContext,now:number){try{
 const p=payload(row.payload,context),at=row.recordedAt instanceof Date?row.recordedAt.getTime():Date.parse(row.recordedAt);
 if(row.eventType!==PLACE_CLAIM_CONTENT_EVENT||row.sourceSystem!=="atlas.synthetic.command"||row.actorType!=="synthetic"||row.actorId!==p.actorId||row.organizationId!==context.principal.organizationId||row.sequence!==p.request.expectedSequence+1||!Number.isFinite(at)||at>now||Date.parse(p.evaluatedAt)>at)throw Error("invalid");
 const version=placeClaimContentVersionSchema.parse({eventId:row.eventId,sequence:row.sequence,recordedAt:new Date(at).toISOString(),actorId:p.actorId,operation:p.request.operation,validUntil:p.validUntil,pin:p.request.operation==="capture"?p.request.pin:null,withdrawsEventId:p.request.operation==="withdraw"?p.request.withdrawsEventId:null,requestHash:p.requestHash,contentHash:p.contentHash,documentCount:p.preview?.rows.length??0,documentHashes:p.preview?.rows.map(r=>r.document!.documentHash)??[]});
 return{payload:p,version};
 }catch{throw Error("place_claim_content_history_not_ready");}}
async function history(tx:Reader,context:AtlasRequestContext,q:unknown,now:number){
 const query=placeDraftQuerySchema.parse(q),r=await tx.execute(sql`SELECT event_id AS "eventId",stream_sequence::float8 AS sequence,recorded_at AS "recordedAt",event_type AS "eventType",source_system AS "sourceSystem",actor_type AS "actorType",actor_id AS "actorId",organization_id AS "organizationId",payload FROM domain_events WHERE tenant_id=${context.principal.tenantId} AND data_environment=${context.dataEnvironment} AND stream_id=${stream(query)} ORDER BY stream_sequence DESC LIMIT 21`);
 const saved=r.rows.map(row=>decode(row,context,now));
 if(saved.some((s,i)=>manifestFingerprint(queryOf(s.payload.request))!==manifestFingerprint(query)||(i>0&&saved[i-1].version.sequence!==s.version.sequence+1))||(saved.length&&saved.length<21&&saved.at(-1)!.version.sequence!==1))throw Error("place_claim_content_history_not_ready");
 for(let i=0;i<saved.length-1;i++)if(saved[i].version.operation==="withdraw"&&(saved[i].version.withdrawsEventId!==saved[i+1].version.eventId||saved[i+1].version.operation!=="capture"))throw Error("place_claim_content_history_not_ready");
 return saved;
}
export async function preparePlaceClaimContent(tx:Reader,context:AtlasRequestContext,candidate:unknown,now=Date.now()):Promise<SyntheticCommandInput>{
 assertWorldDraftAccess(context,now);if(process.env.ATLAS_CANONICAL_WRITE!=="true")throw Error("place_claim_content_write_not_enabled");const request=placeClaimContentInputSchema.parse(candidate),query=queryOf(request),requestHash=manifestFingerprint({actorId:context.principal.actorId,request});
 await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended('atlas-domain-event-global-position-v1',0))`);
 // A contender may wait while another writer commits a newer head. Validate
 // history, expiry and capture time against the database clock after the lock,
 // never the contender's earlier request-start timestamp.
 now=await databaseTime(tx);assertWorldDraftAccess(context,now);
 const prior=await tx.execute(sql`SELECT event_id AS "eventId",stream_sequence::float8 AS sequence,recorded_at AS "recordedAt",stream_id AS "streamId",event_type AS "eventType",payload,actor_id AS "actorId",actor_type AS "actorType",source_system AS "sourceSystem",organization_id AS "organizationId" FROM domain_events WHERE tenant_id=${context.principal.tenantId} AND data_environment=${context.dataEnvironment} AND idempotency_key=${request.idempotencyKey} LIMIT 2`);let p:Payload;
 if(prior.rows.length){const r=prior.rows[0] as any;if(prior.rows.length!==1||r.streamId!==stream(query))throw Error("event_idempotency_conflict");const old=decode(r,context,now);if(old.payload.requestHash!==requestHash)throw Error("event_idempotency_conflict");p=old.payload;}
 else{
  const saved=await history(tx,context,query,now),latest=saved[0];if((latest?.version.sequence??0)!==request.expectedSequence)throw Error("place_claim_content_sequence_conflict");
  let preview=null,validUntil:string|null=null;
  if(request.operation==="withdraw"){
   if(latest?.version.operation!=="capture"||latest.version.eventId!==request.withdrawsEventId)throw Error("place_claim_content_withdrawal_conflict");
  }else{
   const place=await readPlaceDrafts(tx,context,query,now),r=place.latest?.request;if(!r)throw Error("place_claim_content_place_not_ready");
   // Global append lock, then the same sorted source/region/case row locks as
   // Place capture. Re-read after locking before sealing retained content.
   const ids=[...new Set(r.pins.map(p=>p.sourceId))].sort(),list=sql.join(ids.map(id=>sql`${id}`),sql`, `);
   await tx.execute(sql`SELECT id FROM data_sources WHERE tenant_id=${context.principal.tenantId} AND data_environment=${context.dataEnvironment} AND id IN (${list}) ORDER BY id FOR SHARE`);
   await tx.execute(sql`SELECT id FROM regions WHERE tenant_id=${context.principal.tenantId} AND organization_id=${context.principal.organizationId} AND data_environment=${context.dataEnvironment} AND id=${query.regionId} FOR SHARE`);
   if(r.caseId)await tx.execute(sql`SELECT c.id FROM canonical_cases c WHERE c.tenant_id=${context.principal.tenantId} AND c.organization_id=${context.principal.organizationId} AND c.data_environment=${context.dataEnvironment} AND c.synthetic=true AND c.subject_type='deidentified_subject' AND c.patient_id IS NULL AND c.id=${r.caseId} FOR SHARE`);
   now=await databaseTime(tx);assertWorldDraftAccess(context,now);
   const freshPlace=await readPlaceDrafts(tx,context,query,now),deadlines=freshPlace.currentCards.map(c=>c.observation.record.times.expiresAt);
   if(!freshPlace.currentFixtureFit||!deadlines.length||deadlines.some(t=>!t||Date.parse(t)<=now))throw Error("place_claim_content_capture_not_ready");
   validUntil=new Date(Math.min(...deadlines.map(t=>Date.parse(t!)))).toISOString();
   preview=await readPlaceClaimPreview(tx,context,{...request.pin,scenario:"exact"},now);
   if(!preview.currentFixtureFit||!preview.rows.length||preview.rows.some(r=>r.state!=="supported_fixture"||!r.document||!r.span))throw Error("place_claim_content_capture_not_ready");
  }
  p=payload({policy:"synthetic_place_claim_content_v1",synthetic:true,tenantId:context.principal.tenantId,organizationId:context.principal.organizationId,dataEnvironment:context.dataEnvironment,actorId:context.principal.actorId,request,requestHash,evaluatedAt:new Date(now).toISOString(),validUntil,preview,contentHash:preview?manifestFingerprint({rows:preview.rows,validUntil}):manifestFingerprint({withdrawsEventId:request.operation==="withdraw"?request.withdrawsEventId:null,reason:request.operation==="withdraw"?request.reason:null})},context);
 }
 assertWorldDraftAccess(context);return{aggregateType:"place_claim_content",aggregateId:placeClaimContentAggregate(query),eventType:PLACE_CLAIM_CONTENT_EVENT,idempotencyKey:request.idempotencyKey,expectedStreamSequence:request.expectedSequence,payload:p};
}
export async function readPlaceClaimContent(tx:Reader,context:AtlasRequestContext,candidate:unknown,now?:number){
 assertWorldDraftAccess(context,now??Date.now());const query=placeDraftQuerySchema.parse(candidate);
 // The first statement establishes the caller's repeatable-read snapshot. Its
 // database time cannot predate a visible concurrently committed head. Explicit
 // time is an internal deterministic-test seam, never a route/query parameter.
 now=now??await databaseTime(tx);if(!Number.isFinite(now))throw Error("place_claim_content_clock_not_ready");assertWorldDraftAccess(context,now);
 const saved=await history(tx,context,query,now),latest=saved[0],reasons=["retained_server_authored_fixture_only_not_publisher_content"],currentRows=[];
 if(!latest)reasons.push("no_retained_claim_content");
 else if(latest.payload.request.operation==="withdraw")reasons.push("retained_claim_content_withdrawn");
 else if(!latest.payload.validUntil||Date.parse(latest.payload.validUntil)<=now)reasons.push("retained_claim_content_expired");
 else{try{
  const current=await readPlaceClaimPreview(tx,context,{...latest.payload.request.pin,scenario:"exact"},now);
  const currentPlace=await readPlaceDrafts(tx,context,query,now),deadlines=currentPlace.currentCards.map(c=>c.observation.record.times.expiresAt),validUntil=deadlines.length&&deadlines.every(t=>!!t&&Date.parse(t)>now)?new Date(Math.min(...deadlines.map(t=>Date.parse(t!)))).toISOString():null;
  if(current.currentFixtureFit&&currentPlace.currentFixtureFit&&current.rows.length&&validUntil===latest.payload.validUntil&&manifestFingerprint({rows:current.rows,validUntil})===latest.payload.contentHash)currentRows.push(...latest.payload.preview!.rows);
  else reasons.push("retained_claim_content_dependencies_changed");
 }catch(e){if(["place_evidence_draft_conflict","place_evidence_boundary_not_ready"].includes((e as Error).message))reasons.push("retained_claim_content_dependencies_unavailable");else throw e;}}
 assertWorldDraftAccess(context);return placeClaimContentOverviewSchema.parse({policy:"saved_place_claim_content_v1",query,evaluatedAt:new Date(now).toISOString(),writeEnabled:process.env.ATLAS_CANONICAL_WRITE==="true",latest:latest?.version??null,history:saved.slice(0,20).map(s=>s.version),historyTruncated:saved.length>20,currentFixtureFit:currentRows.length>0,currentRows,reasons,publisherContentRetained:false,sourceIndependence:"unassessed",sourceAdmissionAllowed:false,clinicalUseAllowed:false,patientLinkAllowed:false,publicRecordsImported:0});
}
