import {createHash} from "node:crypto";
import {sql,type SQL} from "drizzle-orm";
import {z} from "zod";
import type {AtlasRequestContext} from "../../shared/security.ts";
import {stableWorkflowJson} from "../../shared/continuous-workflow.ts";
import {sourceManifestInputSchema,sourceManifestPayloadSchema,sourceManifestVersionSchema,sourceManifestOverviewSchema,sourceManifestQuerySchema,sourceManifestIdSchema,type SourceManifestOverview} from "../../shared/source-manifests.ts";
import {assertWorldDraftAccess} from "./world-drafts.ts";
import type {SyntheticCommandInput} from "./commands.ts";
export const SOURCE_MANIFEST_EVENT="atlas.source.manifest_declaration.recorded.v1";
type Reader={execute(query:SQL):Promise<{rows:unknown[]}>};
type Payload=z.infer<typeof sourceManifestPayloadSchema>;
export function manifestFingerprint(value:unknown):string{return createHash("sha256").update(stableWorkflowJson(value)).digest("hex");}
export function sourceManifestAggregate(sourceId:string):string{return "SYN-SOURCE-MANIFEST-"+manifestFingerprint(sourceManifestIdSchema.parse(sourceId)).slice(0,32);}
function stream(sourceId:string){return "source_manifest:"+sourceManifestAggregate(sourceId);}
function iso(value:unknown):string{const n=value instanceof Date?value.getTime():typeof value==="string"?Date.parse(value):NaN;if(!Number.isFinite(n))throw Error("source_manifest_history_not_ready");return new Date(n).toISOString();}
const registryRow=z.object({id:sourceManifestIdSchema,sourceType:z.string().max(50),license:z.string().max(20000).nullable(),permittedUses:z.array(z.string().max(100)).max(100),coverage:z.unknown().nullable(),updatedAt:z.string().datetime({offset:true})}).strict();
async function registry(database:Reader,context:AtlasRequestContext,sourceId:string,lock=false,now=Date.now()){
 const result=await database.execute(sql`SELECT id,source_type AS "sourceType",license,permitted_uses AS "permittedUses",geographic_coverage AS coverage,updated_at AS "updatedAt" FROM data_sources WHERE tenant_id=${context.principal.tenantId} AND data_environment=${context.dataEnvironment} AND id=${sourceId} ${lock?sql`FOR SHARE`:sql``}`);
 if(!result.rows.length)return null;if(result.rows.length!==1)throw Error("source_manifest_registry_not_ready");
 const raw=result.rows[0] as Record<string,unknown>,parsed=registryRow.safeParse({...raw,updatedAt:iso(raw.updatedAt)});if(!parsed.success||parsed.data.id!==sourceId||Date.parse(parsed.data.updatedAt)>now)throw Error("source_manifest_registry_not_ready");
 const {updatedAt,...configuration}=parsed.data;return{updatedAt,fingerprint:manifestFingerprint(configuration)};
}
function validatePayload(candidate:unknown,context:AtlasRequestContext,sourceId:string):Payload{
 const p=sourceManifestPayloadSchema.safeParse(candidate);if(!p.success)throw Error("source_manifest_history_not_ready");const v=p.data;
 if(v.request.sourceId!==sourceId||v.requestHash!==manifestFingerprint({actorId:v.actorId,request:v.request})||
  (v.request.operation==="declare"?(!v.registryPin||v.registryPin.updatedAt!==v.request.expectedRegistryUpdatedAt||v.registryPin.fingerprint!==v.request.expectedRegistryFingerprint):v.registryPin!==null)||
  v.manifestHash!==manifestFingerprint({sourceId,manifest:v.request.operation==="declare"?v.request.manifest:null,registryPin:v.registryPin,withdrawsEventId:v.request.operation==="withdraw"?v.request.withdrawsEventId:null}))throw Error("source_manifest_history_not_ready");
 return v;
}
function decode(rows:unknown[],context:AtlasRequestContext,sourceId:string,now:number){
 return rows.map((candidate:any,i)=>{const p=validatePayload(candidate.payload,context,sourceId),recordedAt=iso(candidate.recordedAt);
 if(candidate.eventType!==SOURCE_MANIFEST_EVENT||candidate.sourceSystem!=="atlas.synthetic.command"||candidate.actorType!=="synthetic"||candidate.actorId!==p.actorId||candidate.organizationId!==context.principal.organizationId||Date.parse(recordedAt)>now||!Number.isSafeInteger(candidate.sequence)||candidate.sequence<1||candidate.sequence!==p.request.expectedSequence+1||(i>0&&(rows[i-1] as any).sequence!==candidate.sequence+1))throw Error("source_manifest_history_not_ready");
 return{payload:p,version:sourceManifestVersionSchema.parse({eventId:candidate.eventId,sequence:candidate.sequence,recordedAt,manifestHash:p.manifestHash,operation:p.request.operation,manifest:p.request.operation==="declare"?p.request.manifest:null,withdrawsEventId:p.request.operation==="withdraw"?p.request.withdrawsEventId:null})};
 });
}
async function ledger(database:Reader,context:AtlasRequestContext,sourceId:string,now:number){
 const result=await database.execute(sql`SELECT event_id AS "eventId",stream_sequence::float8 AS sequence,recorded_at AS "recordedAt",event_type AS "eventType",source_system AS "sourceSystem",actor_type AS "actorType",actor_id AS "actorId",organization_id AS "organizationId",payload FROM domain_events WHERE tenant_id=${context.principal.tenantId} AND data_environment=${context.dataEnvironment} AND stream_id=${stream(sourceId)} ORDER BY stream_sequence DESC LIMIT 21`);
 const versions=decode(result.rows,context,sourceId,now);for(let i=0;i<versions.length;i++){const v=versions[i];if(v.payload.request.operation==="withdraw"&&((versions[i+1]&&(versions[i+1].version.operation!=="declare"||versions[i+1].version.eventId!==v.payload.request.withdrawsEventId))||v.version.sequence===1))throw Error("source_manifest_history_not_ready");}if(versions.length<21&&versions.length&&versions.at(-1)!.version.sequence!==1)throw Error("source_manifest_history_not_ready");return versions;
}
export async function prepareSourceManifest(database:Reader,context:AtlasRequestContext,candidate:unknown,now=Date.now()):Promise<SyntheticCommandInput>{
 assertWorldDraftAccess(context,now);if(process.env.ATLAS_CANONICAL_WRITE!=="true")throw Error("source_manifest_write_not_enabled");const input=sourceManifestInputSchema.parse(candidate);
 const requestHash=manifestFingerprint({actorId:context.principal.actorId,request:input});
 const prior=await database.execute(sql`SELECT stream_id AS "streamId",event_type AS "eventType",payload,actor_id AS "actorId",actor_type AS "actorType",source_system AS "sourceSystem",organization_id AS "organizationId" FROM domain_events WHERE tenant_id=${context.principal.tenantId} AND data_environment=${context.dataEnvironment} AND idempotency_key=${input.idempotencyKey} LIMIT 1`);
 let payload:Payload;
 if(prior.rows.length){const row=prior.rows[0] as any;if(row.streamId!==stream(input.sourceId)||row.eventType!==SOURCE_MANIFEST_EVENT||row.sourceSystem!=="atlas.synthetic.command"||row.actorType!=="synthetic"||row.actorId!==context.principal.actorId||row.organizationId!==context.principal.organizationId)throw Error("event_idempotency_conflict");payload=validatePayload(row.payload,context,input.sourceId);if(payload.requestHash!==requestHash)throw Error("event_idempotency_conflict");}
 else{
  let registryPin:Payload["registryPin"]=null;
  if(input.operation==="declare"){registryPin=await registry(database,context,input.sourceId,true,now);if(!registryPin)throw Error("source_manifest_registry_not_found");if(registryPin.updatedAt!==input.expectedRegistryUpdatedAt||registryPin.fingerprint!==input.expectedRegistryFingerprint)throw Error("source_manifest_registry_conflict");}
  else{const versions=await ledger(database,context,input.sourceId,now);const current=versions[0];if(!current||current.version.eventId!==input.withdrawsEventId||current.version.operation!=="declare"||current.version.sequence!==input.expectedSequence)throw Error("source_manifest_withdrawal_conflict");}
  payload=sourceManifestPayloadSchema.parse({policy:"source_manifest_declaration_v1",synthetic:true,actorId:context.principal.actorId,request:input,requestHash,registryPin,manifestHash:manifestFingerprint({sourceId:input.sourceId,manifest:input.operation==="declare"?input.manifest:null,registryPin,withdrawsEventId:input.operation==="withdraw"?input.withdrawsEventId:null}),reviewState:"unreviewed",sourceAdmissionAllowed:false,liveFetchAllowed:false});
 }
 return{aggregateType:"source_manifest",aggregateId:sourceManifestAggregate(input.sourceId),eventType:SOURCE_MANIFEST_EVENT,idempotencyKey:input.idempotencyKey,expectedStreamSequence:input.expectedSequence,payload};
}
export async function readSourceManifest(database:Reader,context:AtlasRequestContext,sourceId:string,now=Date.now(),registryForEmpty=true){
 assertWorldDraftAccess(context,now);sourceManifestIdSchema.parse(sourceId);const history=await ledger(database,context,sourceId,now),current=history[0]??null;
 if(!current&&!registryForEmpty)return{current:null,history:[],historyTruncated:false,registry:null,bindingState:"no_declaration"} as const;
 const registryPin=await registry(database,context,sourceId,false,now);
 const bindingState=!current?"no_declaration":current.version.operation==="withdraw"?"withdrawn":!registryPin?"registry_unavailable":stableWorkflowJson(registryPin)!==stableWorkflowJson(current.payload.registryPin)?"registry_changed":"unreviewed";
 return{current:current?.version??null,history:history.slice(0,20).map(v=>v.version),historyTruncated:history.length>20,registry:registryPin,bindingState} as const;
}
export async function readSourceManifestOverview(database:Reader,context:AtlasRequestContext,candidate:unknown,now=Date.now()):Promise<SourceManifestOverview>{
 assertWorldDraftAccess(context,now);const input=sourceManifestQuerySchema.parse(candidate);
 const found=await database.execute(sql`SELECT id,updated_at AS "updatedAt" FROM data_sources WHERE tenant_id=${context.principal.tenantId} AND data_environment=${context.dataEnvironment} ORDER BY id LIMIT 101`);
 const sources=found.rows.map((r:any)=>({id:sourceManifestIdSchema.parse(r.id),updatedAt:iso(r.updatedAt)}));
 const selected=input.sourceId?await readSourceManifest(database,context,input.sourceId,now):{current:null,history:[],historyTruncated:false,registry:null,bindingState:"no_declaration"};
 return sourceManifestOverviewSchema.parse({sourceMode:"synthetic_declaration",reviewState:"unreviewed",sourceAdmissionAllowed:false,liveFetchAllowed:false,clinicalUseAllowed:false,publicRecordsImported:0,writeEnabled:process.env.ATLAS_CANONICAL_WRITE==="true",sources:sources.slice(0,100),sourcesTruncated:sources.length>100,selectedSourceId:input.sourceId??null,...selected});
}
