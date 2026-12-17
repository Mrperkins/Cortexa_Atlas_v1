import {sql,type SQL} from "drizzle-orm";
import type {AtlasRequestContext} from "../../shared/security.ts";
import type {SyntheticCommandInput} from "./commands.ts";
import {CONTEXT_DISPOSITION_EVENT,contextDispositionInputSchema,contextDispositionPayloadSchema,contextDispositionAckSchema,contextDispositionViewSchema} from "../../shared/investigation-context-dispositions.ts";
import {contextReferenceQuerySchema} from "../../shared/investigation-context-references.ts";
import {readInvestigationContextReference,readInvestigationContextReferenceForDisposition} from "./investigation-context-references.ts";
import {assertWorldDraftAccess} from "./world-drafts.ts";
import {manifestFingerprint} from "./source-manifests.ts";
type Tx={execute(q:SQL):Promise<{rows:unknown[]}>};
type Appender=(tx:Tx,c:AtlasRequestContext,input:SyntheticCommandInput)=>Promise<{eventId:string,replayed?:boolean}>;
const fail=()=>Error("context_disposition_not_ready");
const scope=(c:AtlasRequestContext)=>({tenantId:c.principal.tenantId,organizationId:c.principal.organizationId,dataEnvironment:c.dataEnvironment});
const iso=(v:unknown)=>{const n=v instanceof Date?v.getTime():typeof v==="string"?Date.parse(v):NaN;if(!Number.isFinite(n))throw fail();return new Date(n).toISOString();};
async function dispositionClock(tx:Tx,mode:"on"|"off"){const r=(await tx.execute(sql`SELECT current_setting('transaction_isolation') AS isolation,current_setting('transaction_read_only') AS "readOnly",clock_timestamp() AS "now"`)).rows[0] as any;if(r?.isolation!=="repeatable read"||r.readOnly!==mode)throw fail();return iso(r.now);}
async function dispositionRows(tx:Tx,c:AtlasRequestContext,id:string){return(await tx.execute(sql`SELECT event_id AS "eventId",event_type AS "eventType",stream_id AS "streamId",stream_sequence AS sequence,schema_version AS "schemaVersion",tenant_id AS "tenantId",organization_id AS "organizationId",data_environment AS "dataEnvironment",actor_id AS "actorId",actor_type AS "actorType",source_system AS "sourceSystem",recorded_at AS "recordedAt",payload FROM domain_events WHERE tenant_id=${c.principal.tenantId} AND organization_id=${c.principal.organizationId} AND data_environment=${c.dataEnvironment} AND stream_id=${"investigation_context_disposition:"+id} ORDER BY stream_sequence LIMIT 51`)).rows as any[];}
function decodeDispositions(events:any[],c:AtlasRequestContext,q:{referenceId:string,investigationId:string},now:string){
 if(events.length>50)throw fail();const operations=new Set();let savedId:string|undefined,referenceHash:string|undefined,previous=-Infinity;
 return events.map((e,i)=>{try{
  const p=contextDispositionPayloadSchema.parse(e.payload),at=Date.parse(iso(e.recordedAt));
  if(e.eventType!==CONTEXT_DISPOSITION_EVENT||e.streamId!=="investigation_context_disposition:"+q.referenceId||Number(e.sequence)!==i+1||e.schemaVersion!==1||e.tenantId!==c.principal.tenantId||e.organizationId!==c.principal.organizationId||e.dataEnvironment!==c.dataEnvironment||e.actorId!==c.principal.actorId||e.actorType!=="synthetic"||e.sourceSystem!=="atlas.synthetic.command"||p.actorId!==c.principal.actorId||manifestFingerprint(p.scope)!==manifestFingerprint(scope(c))||p.request.query.referenceId!==q.referenceId||p.request.query.investigationId!==q.investigationId||p.request.expectedSequence!==i||p.requestHash!==manifestFingerprint({actorId:p.actorId,scope:p.scope,request:p.request})||at>Date.parse(now)||at<previous||operations.has(p.request.operationId)||savedId&&savedId!==p.referenceSavedEventId||referenceHash&&referenceHash!==p.request.referenceHash)throw fail();
  savedId=p.referenceSavedEventId;referenceHash=p.request.referenceHash;previous=at;operations.add(p.request.operationId);return{event:e,payload:p};
 }catch{throw fail();}});
}
export async function readContextDisposition(tx:Tx,c:AtlasRequestContext,candidate:unknown){
 assertWorldDraftAccess(c);const q=contextReferenceQuerySchema.parse(candidate);await dispositionClock(tx,"on");
 const ref=await readInvestigationContextReference(tx,c,q);if(!ref)return null;
 const events=await dispositionRows(tx,c,q.referenceId),decoded=decodeDispositions(events,c,q,await dispositionClock(tx,"on")),latest=decoded.at(-1);
 if(latest&&(latest.payload.referenceSavedEventId!==ref.savedEventId||latest.payload.request.referenceHash!==ref.referenceHash))throw fail();
 let state:"not_recorded"|"current"|"needs_reassessment"|"cleared"|"reference_withheld"|"reference_withdrawn"=ref.state==="withdrawn"?"reference_withdrawn":ref.state!=="current_context_available"?"reference_withheld":!latest?"not_recorded":latest.payload.request.operation==="clear"?"cleared":manifestFingerprint(latest.payload.request.query)===manifestFingerprint(q)?"current":"needs_reassessment";
 const request=latest?.payload.request,evaluatedAt=await dispositionClock(tx,"on");assertWorldDraftAccess(c,Date.parse(evaluatedAt));
 return contextDispositionViewSchema.parse({policy:"synthetic_context_disposition_view_v1",query:q,evaluatedAt,referenceHash:ref.referenceHash,referenceSavedEventId:ref.savedEventId,sequence:events.length,latestEventId:latest?.event.eventId??null,latestRecordedAt:latest?iso(latest.event.recordedAt):null,state,disposition:state==="current"&&request?.operation==="set"?request.disposition:null,reason:state==="current"&&request?.operation==="set"?request.reason:null,hypothesisSupportEstablished:false,outcomeCreditAllowed:false,clinicalUseAllowed:false,patientLinkAllowed:false});
}
export async function writeContextDisposition(tx:Tx,c:AtlasRequestContext,candidate:unknown,append:Appender){
 assertWorldDraftAccess(c);if(process.env.ATLAS_CANONICAL_WRITE!=="true")throw Error("context_disposition_write_not_enabled");
 const input=contextDispositionInputSchema.parse(candidate),now=await dispositionClock(tx,"off");assertWorldDraftAccess(c,Date.parse(now));const events=await dispositionRows(tx,c,input.query.referenceId),decoded=decodeDispositions(events,c,input.query,now),requestHash=manifestFingerprint({actorId:c.principal.actorId,scope:scope(c),request:input});
 const prior=decoded.find(e=>e.payload.request.operationId===input.operationId);
 if(prior){if(prior.payload.requestHash!==requestHash)throw Error("context_disposition_request_conflict");return contextDispositionAckSchema.parse({operationId:input.operationId,referenceId:input.query.referenceId,investigationId:input.query.investigationId,eventId:prior.event.eventId,sequence:Number(prior.event.sequence),replayed:true,hypothesisSupportEstablished:false,outcomeCreditAllowed:false,clinicalUseAllowed:false,patientLinkAllowed:false});}
 if(events.length!==input.expectedSequence||events.length>=50)throw Error("context_disposition_sequence_conflict");
 const ref=await readInvestigationContextReferenceForDisposition(tx,c,input.query);if(!ref||ref.referenceHash!==input.referenceHash||input.operation==="set"&&ref.state!=="current_context_available")throw Error("context_disposition_dependencies_unavailable");
 const latest=decoded.at(-1);if(latest&&(latest.payload.referenceSavedEventId!==ref.savedEventId||latest.payload.request.referenceHash!==ref.referenceHash))throw fail();
 const payload=contextDispositionPayloadSchema.parse({policy:"synthetic_context_disposition_v1",synthetic:true,actorId:c.principal.actorId,scope:scope(c),request:input,requestHash,referenceSavedEventId:ref.savedEventId});
 assertWorldDraftAccess(c,Date.parse(await dispositionClock(tx,"off")));const ack=await append(tx,c,{aggregateType:"investigation_context_disposition",aggregateId:input.query.referenceId,eventType:CONTEXT_DISPOSITION_EVENT,expectedStreamSequence:input.expectedSequence,idempotencyKey:"context-disposition:"+input.operationId,payload});assertWorldDraftAccess(c,Date.parse(await dispositionClock(tx,"off")));
 return contextDispositionAckSchema.parse({operationId:input.operationId,referenceId:input.query.referenceId,investigationId:input.query.investigationId,eventId:ack.eventId,sequence:input.expectedSequence+1,replayed:!!ack.replayed,hypothesisSupportEstablished:false,outcomeCreditAllowed:false,clinicalUseAllowed:false,patientLinkAllowed:false});
}
