import {sql,type SQL} from "drizzle-orm";
import type {AtlasRequestContext} from "../../shared/security.ts";
import type {SyntheticCommandInput} from "./commands.ts";
import {sourceInboxPayloadSchema,sourceInboxQuerySchema,sourceInboxOverviewSchema,type SourceInboxPayload,type SourceInboxRecord} from "../../shared/source-inbox.ts";
import {normalizationReceiptPayloadSchema} from "../../shared/source-normalization-receipts.ts";
import {NORMALIZATION_RECEIPT_EVENT,normalizationReceiptAggregate,validateNormalizationReceiptPayload,validateNormalizationReceiptRow} from "./source-normalization-receipts.ts";
import {readSourceManifest,manifestFingerprint} from "./source-manifests.ts";
import {assertWorldDraftAccess} from "./world-drafts.ts";
type Reader={execute(query:SQL):Promise<{rows:unknown[]}>};
export const SOURCE_INBOX_EVENT="atlas.source.fixture_inbox.received.v1";
const aggregate=(id:string)=>"SYN-SOURCE-INBOX-"+manifestFingerprint(id).slice(0,32);
const entries=(p:any)=>p.preview.rows.map(({index,rawSnapshotHash,normalized,reasons}:any)=>({index,rawSnapshotHash,normalized,reasons}));
// Immutable metadata only. Raw publisher bodies are never accepted or stored.
// A strict bounded replay fails closed rather than returning a truncated current view.
export function projectSourceInbox(batches:{eventId:string;payload:SourceInboxPayload}[]){
 const records:SourceInboxRecord[]=[],counts={receipts:batches.length,duplicates:0,conflicts:0,rejected:0};
 for(const batch of batches)for(const row of batch.payload.entries){
  const n=row.normalized;if(!n){counts.rejected++;continue;}
  const version=n.recordVersion??"1",same=records.find(r=>r.externalId===n.externalId&&r.recordVersion===version);
  if(same){if(same.rawSnapshotHash===row.rawSnapshotHash)counts.duplicates++;else{counts.conflicts++;same.status="quarantined";same.reason="same_version_content_conflict";const disputed=new Set([version]);for(const descendant of records.filter(r=>r.externalId===n.externalId)){if(descendant.normalized.supersedesVersion&&disputed.has(descendant.normalized.supersedesVersion)){disputed.add(descendant.recordVersion);descendant.status="quarantined";descendant.reason="revision_ancestor_conflict";}}}continue;}
  const prior=records.find(r=>r.externalId===n.externalId&&r.status==="current_unreviewed"),latest=records.filter(r=>r.externalId===n.externalId).at(-1);
  const r:SourceInboxRecord={externalId:n.externalId,recordVersion:version,rawSnapshotHash:row.rawSnapshotHash,receiptEventId:batch.payload.receipt.eventId,receiptSequence:batch.payload.receipt.sequence,receivedByActorId:batch.payload.actorId,inboxEventId:batch.eventId,declarationEventId:batch.payload.declaration.eventId,normalized:n,status:"current_unreviewed",reason:null};
  if(n.supersedesVersion){
   if(!prior||prior.recordVersion!==n.supersedesVersion||prior.normalized.eventAt!==n.eventAt||Date.parse(n.publishedAt)<Date.parse(prior.normalized.publishedAt)){r.status="quarantined";r.reason="revision_parent_unavailable_or_time_mismatch";if(prior){prior.status="quarantined";prior.reason="unresolved_revision_conflict";}counts.conflicts++;}
   else{prior.status="superseded";if(n.recordOperation==="retract"){r.status="retracted";r.reason="publisher_fixture_retraction";}}
  }else if(latest||n.recordOperation==="retract"){r.status="quarantined";r.reason="revision_parent_required";counts.conflicts++;}
  records.push(r);
 }
 return{records,counts};
}
export async function readSourceInbox(tx:Reader,context:AtlasRequestContext,candidate:unknown,now=Date.now()){
 assertWorldDraftAccess(context,now);const{sourceId}=sourceInboxQuerySchema.parse(candidate);
 const result=await tx.execute(sql`SELECT e.event_id AS "eventId",e.stream_sequence::float8 AS sequence,e.recorded_at AS "recordedAt",e.actor_id AS "actorId",e.actor_type AS "actorType",e.source_system AS "sourceSystem",e.organization_id AS "organizationId",e.event_type AS "eventType",e.payload,r.payload AS "receiptPayload",r.event_type AS "receiptType",r.stream_sequence::float8 AS "receiptSequence",r.stream_id AS "receiptStream",r.actor_id AS "receiptActorId",r.actor_type AS "receiptActorType",r.source_system AS "receiptSourceSystem",r.recorded_at AS "receiptRecordedAt",r.organization_id AS "receiptOrganizationId" FROM domain_events e LEFT JOIN domain_events r ON r.event_id=e.payload->'receipt'->>'eventId' AND r.tenant_id=e.tenant_id AND r.data_environment=e.data_environment WHERE e.tenant_id=${context.principal.tenantId} AND e.data_environment=${context.dataEnvironment} AND e.stream_id=${"source_inbox:"+aggregate(sourceId)} ORDER BY e.stream_sequence ASC LIMIT 1001`);
 if(result.rows.length>1000)throw Error("source_inbox_history_not_ready");
 const batches=result.rows.map((r:any,i)=>{
  try{
   const p=sourceInboxPayloadSchema.parse(r.payload),receipt=validateNormalizationReceiptPayload(r.receiptPayload,sourceId),time=r.recordedAt instanceof Date?r.recordedAt.getTime():Date.parse(r.recordedAt);
   validateNormalizationReceiptRow({eventId:p.receipt.eventId,sequence:r.receiptSequence,recordedAt:r.receiptRecordedAt,eventType:r.receiptType,sourceSystem:r.receiptSourceSystem,actorType:r.receiptActorType,actorId:r.receiptActorId,organizationId:r.receiptOrganizationId,payload:r.receiptPayload},sourceId,context,now);
   if(r.sequence!==i+1||r.eventType!==SOURCE_INBOX_EVENT||r.sourceSystem!=="atlas.synthetic.command"||r.actorType!=="synthetic"||r.actorId!==p.actorId||r.organizationId!==context.principal.organizationId||!Number.isFinite(time)||time>now||p.sourceId!==sourceId||p.entriesHash!==manifestFingerprint(p.entries)||p.entriesHash!==manifestFingerprint(entries(receipt))||p.receipt.resultHash!==receipt.resultHash||receipt.resultHash!==manifestFingerprint(receipt.preview)||receipt.requestHash!==manifestFingerprint({actorId:receipt.actorId,request:receipt.request})||receipt.actorId!==p.actorId||receipt.preview.sourceId!==sourceId||r.receiptActorId!==p.actorId||r.receiptOrganizationId!==context.principal.organizationId||r.receiptStream!=="source_normalization:"+normalizationReceiptAggregate(sourceId)||r.receiptType!==NORMALIZATION_RECEIPT_EVENT||r.receiptSequence!==p.receipt.sequence||r.receiptActorType!=="synthetic"||r.receiptSourceSystem!=="atlas.synthetic.command"||!Number.isFinite(new Date(r.receiptRecordedAt).getTime())||new Date(r.receiptRecordedAt).getTime()>time||Date.parse(receipt.preview.evaluatedAt)>time||p.declaration.eventId!==receipt.preview.declarationPin.eventId||p.declaration.manifestHash!==receipt.preview.declarationPin.manifestHash)throw Error("invalid");
   return{eventId:r.eventId,payload:p};
  }catch{throw Error("source_inbox_history_not_ready");}
 });
 const projected=projectSourceInbox(batches);if(projected.records.length>1000)throw Error("source_inbox_history_not_ready");const d=await readSourceManifest(tx,context,sourceId,now),reasons:string[]=[];
 if(d.bindingState!=="unreviewed"||!d.current?.manifest||d.current.manifest.rawRetention!=="metadata_only")reasons.push("declaration_or_retention_unavailable");
 for(const r of projected.records.filter(r=>r.status==="current_unreviewed")){
  if(r.declarationEventId!==d.current?.eventId||r.normalized.declarationHash!==d.current?.manifestHash)reasons.push("declaration_superseded_or_unavailable");
  const stale=d.current?.manifest?.cadence.staleAfterSeconds;if(stale==null||now-Date.parse(r.normalized.publishedAt)>stale*1000)reasons.push("record_stale_or_policy_unknown");
 }
 if(projected.records.some(r=>r.status==="quarantined"))reasons.push("unresolved_version_conflict");
 if(!projected.records.some(r=>r.status==="current_unreviewed"))reasons.push("no_current_record");
 const currentFixtureFit=!reasons.length;reasons.push("fixture_metadata_only_rights_unreviewed");assertWorldDraftAccess(context);
 return sourceInboxOverviewSchema.parse({sourceMode:"versioned_fixture_inbox",sourceId,retention:"metadata_only",rawContentRetained:false,lastSequence:batches.length,...projected,currentFixtureFit,reasons:[...new Set(reasons)],sourceAdmissionAllowed:false,liveFetchAllowed:false,clinicalUseAllowed:false,publicRecordsImported:0});
}
export async function prepareSourceInbox(tx:Reader,context:AtlasRequestContext,receiptEvent:{eventId:string;streamSequence:number},receiptPayload:unknown,now=Date.now()):Promise<SyntheticCommandInput>{
 assertWorldDraftAccess(context,now);if(process.env.ATLAS_CANONICAL_WRITE!=="true")throw Error("source_inbox_write_not_enabled");
 const sourceId=normalizationReceiptPayloadSchema.parse(receiptPayload).preview.sourceId,receipt=validateNormalizationReceiptPayload(receiptPayload,sourceId);
 if(receipt.actorId!==context.principal.actorId||receipt.resultHash!==manifestFingerprint(receipt.preview))throw Error("source_inbox_receipt_conflict");
 const declaration=await readSourceManifest(tx,context,sourceId,now);
 if(declaration.bindingState!=="unreviewed"||declaration.current?.manifest?.rawRetention!=="metadata_only"||declaration.current.eventId!==receipt.preview.declarationPin.eventId||declaration.current.manifestHash!==receipt.preview.declarationPin.manifestHash)throw Error("source_inbox_retention_not_ready");
 const prior=await readSourceInbox(tx,context,{sourceId},now),rows=entries(receipt),p=sourceInboxPayloadSchema.parse({policy:"synthetic_source_inbox_v1",synthetic:true,sourceId,actorId:context.principal.actorId,receipt:{eventId:receiptEvent.eventId,sequence:receiptEvent.streamSequence,resultHash:receipt.resultHash},declaration:{eventId:declaration.current.eventId,manifestHash:declaration.current.manifestHash},retention:"metadata_only",rawContentRetained:false,entries:rows,entriesHash:manifestFingerprint(rows)});
 return{aggregateType:"source_inbox",aggregateId:aggregate(sourceId),eventType:SOURCE_INBOX_EVENT,idempotencyKey:"source-inbox-"+receiptEvent.eventId,expectedStreamSequence:prior.lastSequence,payload:p};
}
