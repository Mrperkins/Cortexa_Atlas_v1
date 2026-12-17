import {sql,type SQL} from "drizzle-orm";
import type {AtlasRequestContext} from "../../shared/security.ts";
import {normalizationReceiptInputSchema,normalizationReceiptPayloadSchema,normalizationReceiptVersionSchema,normalizationReceiptOverviewSchema,normalizationReceiptQuerySchema} from "../../shared/source-normalization-receipts.ts";
import {readSourceManifest,sourceManifestAggregate,manifestFingerprint} from "./source-manifests.ts";
import {normalizeSourceFixtures} from "./source-normalization.ts";
import {assertWorldDraftAccess} from "./world-drafts.ts";
import type {SyntheticCommandInput} from "./commands.ts";
type Reader={execute(query:SQL):Promise<{rows:unknown[]}>};
export const NORMALIZATION_RECEIPT_EVENT="atlas.source.normalization_receipt.recorded.v1";
export function normalizationReceiptAggregate(sourceId:string){return "SYN-NORMALIZATION-"+manifestFingerprint(normalizationReceiptQuerySchema.parse({sourceId}).sourceId).slice(0,32);}
function stream(sourceId:string){return "source_normalization:"+normalizationReceiptAggregate(sourceId);}
export function validateNormalizationReceiptPayload(candidate:unknown,sourceId:string){
 const p=normalizationReceiptPayloadSchema.parse(candidate),r=p.request,v=p.preview;
 if(r.sourceId!==sourceId||p.requestHash!==manifestFingerprint({actorId:p.actorId,request:r})||p.resultHash!==manifestFingerprint(v)||v.sourceId!==sourceId||v.scenario!==r.scenario||v.declarationPin.eventId!==r.eventId||v.declarationPin.sequence!==r.sequence||v.declarationPin.manifestHash!==r.manifestHash||v.counts.received!==v.rows.length||v.counts.normalized!==v.rows.filter(x=>x.normalized!==null).length||v.counts.rejected!==v.rows.filter(x=>x.normalized===null).length||v.rows.some((x,i)=>x.index!==i||(x.normalized===null?x.state!=="rejected"||!x.reasons.length:x.state!=="normalized_unreviewed"||x.reasons.length>0||x.normalized.ingestedAt!==v.evaluatedAt||x.normalized.declarationEventId!==r.eventId||x.normalized.declarationHash!==r.manifestHash)))throw Error("normalization_receipt_history_not_ready");
 return p;
}
export function validateNormalizationReceiptRow(row:any,sourceId:string,context:AtlasRequestContext,now:number){
 let p;try{p=validateNormalizationReceiptPayload(row.payload,sourceId);}catch{throw Error("normalization_receipt_history_not_ready");}
 const time=row.recordedAt instanceof Date?row.recordedAt.getTime():typeof row.recordedAt==="string"?Date.parse(row.recordedAt):NaN;
 if(row.eventType!==NORMALIZATION_RECEIPT_EVENT||row.sourceSystem!=="atlas.synthetic.command"||row.actorType!=="synthetic"||row.actorId!==p.actorId||row.organizationId!==context.principal.organizationId||!Number.isFinite(time)||time>now||Date.parse(p.preview.evaluatedAt)>time||row.sequence!==p.request.expectedReceiptSequence+1)throw Error("normalization_receipt_history_not_ready");
 return normalizationReceiptVersionSchema.parse({eventId:row.eventId,sequence:row.sequence,recordedAt:new Date(time).toISOString(),actorId:p.actorId,requestHash:p.requestHash,resultHash:p.resultHash,preview:p.preview});
}
export async function prepareNormalizationReceipt(database:Reader,context:AtlasRequestContext,candidate:unknown,now=Date.now()):Promise<SyntheticCommandInput>{
 assertWorldDraftAccess(context,now);if(process.env.ATLAS_CANONICAL_WRITE!=="true")throw Error("normalization_receipt_write_not_enabled");
 const request=normalizationReceiptInputSchema.parse(candidate),requestHash=manifestFingerprint({actorId:context.principal.actorId,request});
 // Match the canonical writer's global-position lock order before row locks.
 // Recheck idempotency after that lock: concurrent identical retries must use
 // the saved result/time, never regenerate a conflicting ingestion timestamp.
 await database.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended('atlas-domain-event-global-position-v1',0))`);
 const prior=await database.execute(sql`SELECT stream_id AS "streamId",event_type AS "eventType",payload,actor_id AS "actorId",actor_type AS "actorType",source_system AS "sourceSystem",organization_id AS "organizationId" FROM domain_events WHERE tenant_id=${context.principal.tenantId} AND data_environment=${context.dataEnvironment} AND idempotency_key=${request.idempotencyKey} LIMIT 1`);
 let p;
 if(prior.rows.length){const row=prior.rows[0] as any;if(prior.rows.length!==1||row.streamId!==stream(request.sourceId)||row.eventType!==NORMALIZATION_RECEIPT_EVENT||row.sourceSystem!=="atlas.synthetic.command"||row.actorType!=="synthetic"||row.actorId!==context.principal.actorId||row.organizationId!==context.principal.organizationId)throw Error("event_idempotency_conflict");p=validateNormalizationReceiptPayload(row.payload,request.sourceId);if(p.requestHash!==requestHash)throw Error("event_idempotency_conflict");}
 else{
  // Same lock order as declaration writes: registry before declaration head.
  // Holding both through atomic append prevents registry/declaration TOCTOU.
  await database.execute(sql`SELECT id FROM data_sources WHERE tenant_id=${context.principal.tenantId} AND data_environment=${context.dataEnvironment} AND id=${request.sourceId} FOR SHARE`);
  await database.execute(sql`SELECT stream_id FROM event_stream_heads WHERE tenant_id=${context.principal.tenantId} AND data_environment=${context.dataEnvironment} AND stream_id=${"source_manifest:"+sourceManifestAggregate(request.sourceId)} FOR SHARE`);
  const {idempotencyKey,expectedReceiptSequence,...input}=request;
  const preview=normalizeSourceFixtures(context,input,await readSourceManifest(database,context,request.sourceId,now),now);
  p=normalizationReceiptPayloadSchema.parse({policy:"synthetic_normalization_receipt_v1",synthetic:true,actorId:context.principal.actorId,request,requestHash,preview,resultHash:manifestFingerprint(preview),sourceAdmissionAllowed:false,liveFetchAllowed:false,clinicalUseAllowed:false});
 }
 assertWorldDraftAccess(context);
 return{aggregateType:"source_normalization",aggregateId:normalizationReceiptAggregate(request.sourceId),eventType:NORMALIZATION_RECEIPT_EVENT,idempotencyKey:request.idempotencyKey,expectedStreamSequence:request.expectedReceiptSequence,payload:p};
}
export async function readNormalizationReceipts(database:Reader,context:AtlasRequestContext,candidate:unknown,now=Date.now()){
 assertWorldDraftAccess(context,now);const{sourceId}=normalizationReceiptQuerySchema.parse(candidate);
 const result=await database.execute(sql`SELECT event_id AS "eventId",stream_sequence::float8 AS sequence,recorded_at AS "recordedAt",event_type AS "eventType",source_system AS "sourceSystem",actor_type AS "actorType",actor_id AS "actorId",organization_id AS "organizationId",payload FROM domain_events WHERE tenant_id=${context.principal.tenantId} AND data_environment=${context.dataEnvironment} AND stream_id=${stream(sourceId)} ORDER BY stream_sequence DESC LIMIT 21`);
 const versions=result.rows.map(r=>validateNormalizationReceiptRow(r,sourceId,context,now));
 if(versions.some((v,i)=>i>0&&versions[i-1].sequence!==v.sequence+1)||(versions.length&&versions.length<21&&versions.at(-1)!.sequence!==1))throw Error("normalization_receipt_history_not_ready");
 const declaration=await readSourceManifest(database,context,sourceId,now),current=versions[0]??null,reasons:string[]=[];
 if(!current)reasons.push("no_receipt");
 else{
  if(declaration.bindingState!=="unreviewed")reasons.push("declaration_"+declaration.bindingState);
  const pin=current.preview.declarationPin,d=declaration.current;
  if(!d||d.eventId!==pin.eventId||d.sequence!==pin.sequence||d.manifestHash!==pin.manifestHash)reasons.push("declaration_superseded_or_unavailable");
  if(!current.preview.counts.normalized)reasons.push("receipt_has_no_normalized_fixture");
  if(current.preview.rows.some(r=>r.normalized?.recordOperation==="retract"))reasons.push("receipt_has_retraction");
  const stale=d?.manifest?.cadence.staleAfterSeconds;
  if(stale==null||current.preview.rows.some(r=>r.normalized&&now-Date.parse(r.normalized.publishedAt)>stale*1000))reasons.push("saved_fixture_stale_or_policy_unknown");
 }
 const currentFixtureFit=!!current&&!reasons.length;reasons.push("fixture_receipt_only_rights_unreviewed");assertWorldDraftAccess(context);
 return normalizationReceiptOverviewSchema.parse({sourceMode:"saved_synthetic_normalization",sourceId,writeEnabled:process.env.ATLAS_CANONICAL_WRITE==="true",sourceAdmissionAllowed:false,liveFetchAllowed:false,clinicalUseAllowed:false,publicRecordsImported:0,current,history:versions.slice(0,20),historyTruncated:versions.length>20,currentFixtureFit,reasons});
}
