import {sql,type SQL} from "drizzle-orm";
import type {AtlasRequestContext} from "../../shared/security.ts";
import {sourceWorldSnapshotInputSchema,sourceWorldSnapshotPayloadSchema,sourceWorldSnapshotVersionSchema,sourceWorldSnapshotOverviewSchema,sourceWorldSnapshotQuerySchema} from "../../shared/source-world-snapshots.ts";
import type {SourceWorldOverview} from "../../shared/source-world.ts";
import type {SyntheticCommandInput} from "./commands.ts";
import {manifestFingerprint,sourceManifestAggregate} from "./source-manifests.ts";
import {readSourceInbox} from "./source-inbox.ts";
import {readSourceWorld} from "./source-world.ts";
import {assertWorldDraftAccess} from "./world-drafts.ts";
type Reader={execute(query:SQL):Promise<{rows:unknown[]}>};
export const SOURCE_WORLD_SNAPSHOT_EVENT="atlas.world.source_fixture_snapshot.saved.v1";
export const sourceWorldSnapshotAggregate=(id:string)=>"SYN-SOURCE-WORLD-SNAPSHOT-"+manifestFingerprint(sourceWorldSnapshotQuerySchema.parse({sourceId:id}).sourceId).slice(0,32);
const stream=(id:string)=>"source_world_snapshot:"+sourceWorldSnapshotAggregate(id);
// Request correlation belongs to the current read, not the persisted source
// binding. All source measurements, times, actors and version pins participate.
function binding(view:SourceWorldOverview){return manifestFingerprint({query:view.query,rows:view.rows.map(({pin,record})=>{const{correlationId,...evidence}=record;return{pin,record:evidence};})});}
function payload(candidate:unknown,sourceId:string){
 const p=sourceWorldSnapshotPayloadSchema.parse(candidate),q=p.request.query,v=p.view;
 if(q.sourceId!==sourceId||p.requestHash!==manifestFingerprint({actorId:p.actorId,request:p.request})||p.resultHash!==manifestFingerprint(v)||manifestFingerprint(q)!==manifestFingerprint(v.query)||q.inboxSequence!==v.inboxSequence||v.rows.some(({pin,record})=>pin.sourceId!==sourceId||pin.inboxSequence!==q.inboxSequence||record.source.sourceId!==sourceId||record.source.recordId!==pin.externalId||record.source.version!==pin.recordVersion||record.source.rawSnapshotHash!==pin.rawSnapshotHash||record.provenanceId!==pin.receiptEventId||record.retentionPolicyRef!==pin.declarationEventId||record.createdAt!==record.times.ingestedAt||Date.parse(record.times.ingestedAt)>Date.parse(v.evaluatedAt)))throw Error("source_world_snapshot_history_not_ready");return p;
}
function meta(row:any,sourceId:string,context:AtlasRequestContext,now:number){
 try{const p=payload(row.payload,sourceId),time=row.recordedAt instanceof Date?row.recordedAt.getTime():typeof row.recordedAt==="string"?Date.parse(row.recordedAt):NaN;
 if(row.eventType!==SOURCE_WORLD_SNAPSHOT_EVENT||row.sourceSystem!=="atlas.synthetic.command"||row.actorType!=="synthetic"||row.actorId!==p.actorId||row.organizationId!==context.principal.organizationId||!Number.isFinite(time)||time>now||Date.parse(p.view.evaluatedAt)>time||row.sequence!==p.request.expectedSequence+1||p.view.rows.some(r=>r.record.tenantId!==context.principal.tenantId||r.record.dataEnvironment!==context.dataEnvironment))throw Error("invalid");
 return sourceWorldSnapshotVersionSchema.parse({eventId:row.eventId,sequence:row.sequence,recordedAt:new Date(time).toISOString(),actorId:p.actorId,requestHash:p.requestHash,resultHash:p.resultHash,view:p.view});}catch{throw Error("source_world_snapshot_history_not_ready");}
}
export async function prepareSourceWorldSnapshot(tx:Reader,context:AtlasRequestContext,candidate:unknown,now=Date.now()):Promise<SyntheticCommandInput>{
 assertWorldDraftAccess(context,now);if(process.env.ATLAS_CANONICAL_WRITE!=="true")throw Error("source_world_snapshot_write_not_enabled");const request=sourceWorldSnapshotInputSchema.parse(candidate),sourceId=request.query.sourceId,requestHash=manifestFingerprint({actorId:context.principal.actorId,request});
 await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended('atlas-domain-event-global-position-v1',0))`);
 const prior=await tx.execute(sql`SELECT stream_id AS "streamId",event_type AS "eventType",payload,actor_id AS "actorId",actor_type AS "actorType",source_system AS "sourceSystem",organization_id AS "organizationId" FROM domain_events WHERE tenant_id=${context.principal.tenantId} AND data_environment=${context.dataEnvironment} AND idempotency_key=${request.idempotencyKey} LIMIT 1`);let p;
 if(prior.rows.length){const r=prior.rows[0] as any;if(prior.rows.length!==1||r.streamId!==stream(sourceId)||r.eventType!==SOURCE_WORLD_SNAPSHOT_EVENT||r.sourceSystem!=="atlas.synthetic.command"||r.actorType!=="synthetic"||r.actorId!==context.principal.actorId||r.organizationId!==context.principal.organizationId)throw Error("event_idempotency_conflict");p=payload(r.payload,sourceId);if(p.requestHash!==requestHash)throw Error("event_idempotency_conflict");}
 else{
  // Canonical lock order: global append position, registry, declaration head.
  await tx.execute(sql`SELECT id FROM data_sources WHERE tenant_id=${context.principal.tenantId} AND data_environment=${context.dataEnvironment} AND id=${sourceId} FOR SHARE`);
  await tx.execute(sql`SELECT stream_id FROM event_stream_heads WHERE tenant_id=${context.principal.tenantId} AND data_environment=${context.dataEnvironment} AND stream_id=${"source_manifest:"+sourceManifestAggregate(sourceId)} FOR SHARE`);
  const view=await readSourceWorld(tx,context,request.query,now);p=sourceWorldSnapshotPayloadSchema.parse({policy:"synthetic_source_world_snapshot_v1",synthetic:true,actorId:context.principal.actorId,request,requestHash,view,resultHash:manifestFingerprint(view)});
 }
 assertWorldDraftAccess(context);return{aggregateType:"source_world_snapshot",aggregateId:sourceWorldSnapshotAggregate(sourceId),eventType:SOURCE_WORLD_SNAPSHOT_EVENT,idempotencyKey:request.idempotencyKey,expectedStreamSequence:request.expectedSequence,payload:p};
}
// The route owns a read-only repeatable snapshot. Historical payload stays
// immutable; currentRows is independently denied when source bindings change.
export async function readSourceWorldSnapshots(tx:Reader,context:AtlasRequestContext,candidate:unknown,now=Date.now()){
 assertWorldDraftAccess(context,now);const{sourceId}=sourceWorldSnapshotQuerySchema.parse(candidate),result=await tx.execute(sql`SELECT event_id AS "eventId",stream_sequence::float8 AS sequence,recorded_at AS "recordedAt",event_type AS "eventType",source_system AS "sourceSystem",actor_type AS "actorType",actor_id AS "actorId",organization_id AS "organizationId",payload FROM domain_events WHERE tenant_id=${context.principal.tenantId} AND data_environment=${context.dataEnvironment} AND stream_id=${stream(sourceId)} ORDER BY stream_sequence DESC LIMIT 21`);
 const versions=result.rows.map(r=>meta(r,sourceId,context,now));if(versions.some((v,i)=>i>0&&versions[i-1].sequence!==v.sequence+1)||(versions.length&&versions.length<21&&versions.at(-1)!.sequence!==1))throw Error("source_world_snapshot_history_not_ready");
 const latestSnapshot=versions[0]??null,reasons:string[]=[];
 if(!latestSnapshot)reasons.push("no_saved_snapshot");
 else{
  const inbox=await readSourceInbox(tx,context,{sourceId},now),current=await readSourceWorld(tx,context,{...latestSnapshot.view.query,inboxSequence:inbox.lastSequence},now);
  if(inbox.lastSequence!==latestSnapshot.view.inboxSequence)reasons.push("source_inbox_advanced");
  if(!latestSnapshot.view.rows.length)reasons.push("saved_snapshot_has_no_matching_record");
  if(!current.rows.length)reasons.push("current_source_unavailable");
  if(binding(current)!==binding(latestSnapshot.view))reasons.push("saved_source_binding_changed");
 }
 const currentFixtureFit=!!latestSnapshot&&!reasons.length;reasons.push("saved_fixture_snapshot_only_rights_unreviewed");assertWorldDraftAccess(context);
 return sourceWorldSnapshotOverviewSchema.parse({sourceMode:"saved_source_world_snapshots",sourceId,evaluatedAt:new Date(now).toISOString(),writeEnabled:process.env.ATLAS_CANONICAL_WRITE==="true",latestSnapshot,history:versions.slice(0,20).map(({view,...v})=>({...v,inboxSequence:view.inboxSequence,rowCount:view.rows.length})),historyTruncated:versions.length>20,currentFixtureFit,currentRows:currentFixtureFit?latestSnapshot!.view.rows:[],reasons,sourceAdmissionAllowed:false,liveFetchAllowed:false,clinicalUseAllowed:false,publicRecordsImported:0});
}
