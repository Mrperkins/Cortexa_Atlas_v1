import {readCaseHistoryVersions} from "./case-history-versions.ts";
import {sql,type SQL} from "drizzle-orm";
import type {AtlasRequestContext} from "../../shared/security.ts";
import type {SyntheticCommandInput} from "./commands.ts";
import {CONTEXT_REFERENCE_SAVED,CONTEXT_REFERENCE_WITHDRAWN,contextReferenceWriteSchema,contextReferenceQuerySchema,contextReferencePayloadSchema,contextReferenceWithdrawalSchema,contextReferenceViewSchema,contextReferenceAckSchema,contextReferenceIdSchema,contextReferenceDiscoveryQuerySchema,contextReferenceDiscoverySchema} from "../../shared/investigation-context-references.ts";
import {readInvestigationCasePlace,readInvestigationCasePlaceForReference,readInvestigationCasePlaceParent} from "./investigation-case-place.ts";
import {assertWorldDraftAccess} from "./world-drafts.ts";
import {manifestFingerprint} from "./source-manifests.ts";
type Tx={execute(q:SQL):Promise<{rows:unknown[]}>};
type Appender=(tx:Tx,c:AtlasRequestContext,input:SyntheticCommandInput)=>Promise<{eventId:string,replayed?:boolean}>;
const failure=()=>Error("investigation_context_reference_not_ready");
const scope=(c:AtlasRequestContext)=>({tenantId:c.principal.tenantId,organizationId:c.principal.organizationId,dataEnvironment:c.dataEnvironment});
function iso(v:unknown){const n=v instanceof Date?v.getTime():typeof v==="string"?Date.parse(v):NaN;if(!Number.isFinite(n))throw failure();return new Date(n).toISOString();}
async function clock(tx:Tx,readOnly:"on"|"off"){const r=(await tx.execute(sql`SELECT current_setting('transaction_isolation') AS isolation,current_setting('transaction_read_only') AS "readOnly",clock_timestamp() AS "now"`)).rows[0] as any;if(r?.isolation!=="repeatable read"||r.readOnly!==readOnly)throw failure();return iso(r.now);}
async function rows(tx:Tx,c:AtlasRequestContext,id:string){return(await tx.execute(sql`SELECT event_id AS "eventId",event_type AS "eventType",stream_id AS "streamId",stream_sequence AS sequence,schema_version AS "schemaVersion",tenant_id AS "tenantId",organization_id AS "organizationId",data_environment AS "dataEnvironment",actor_id AS "actorId",actor_type AS "actorType",source_system AS "sourceSystem",recorded_at AS "recordedAt",payload FROM domain_events WHERE tenant_id=${c.principal.tenantId} AND organization_id=${c.principal.organizationId} AND data_environment=${c.dataEnvironment} AND stream_id=${"investigation_context_reference:"+id} ORDER BY stream_sequence LIMIT 3`)).rows as any[];}
function decode(events:any[],c:AtlasRequestContext,id:string,now:string){
 try{
  if(events.length<1||events.length>2)throw failure();
  for(let i=0;i<events.length;i++){const e=events[i];if(Number(e.sequence)!==i+1||e.schemaVersion!==1||e.streamId!=="investigation_context_reference:"+id||e.tenantId!==c.principal.tenantId||e.organizationId!==c.principal.organizationId||e.dataEnvironment!==c.dataEnvironment||e.actorId!==c.principal.actorId||e.actorType!=="synthetic"||e.sourceSystem!=="atlas.synthetic.command"||Date.parse(iso(e.recordedAt))>Date.parse(now))throw failure();}
  const save=contextReferencePayloadSchema.parse(events[0].payload),{referenceHash,...unsigned}=save;
  if(events[0].eventType!==CONTEXT_REFERENCE_SAVED||save.request.referenceId!==id||save.actorId!==c.principal.actorId||manifestFingerprint(save.scope)!==manifestFingerprint(scope(c))||save.requestHash!==manifestFingerprint({actorId:save.actorId,scope:save.scope,request:save.request})||save.pins.observationHash!==save.request.observationHash||referenceHash!==manifestFingerprint(unsigned)||Date.parse(save.pins.observedAt)>Date.parse(now)||Date.parse(save.pins.captureRecordedAt)>Date.parse(now))throw failure();
  if(events[1]){const w=contextReferenceWithdrawalSchema.parse(events[1].payload);if(events[1].eventType!==CONTEXT_REFERENCE_WITHDRAWN||w.actorId!==save.actorId||manifestFingerprint(w.scope)!==manifestFingerprint(save.scope)||w.request.referenceId!==id||w.request.investigationId!==save.request.investigationId||w.savedEventId!==events[0].eventId||w.referenceHash!==referenceHash)throw failure();}
  return save;
 }catch{throw failure();}
}
async function evaluateReference(tx:Tx,c:AtlasRequestContext,candidate:unknown,mode:"on"|"off"){
 assertWorldDraftAccess(c);const q=contextReferenceQuerySchema.parse(candidate),now=await clock(tx,mode),events=await rows(tx,c,q.referenceId);if(!events.length||events[0].actorId!==c.principal.actorId)return null;const save=decode(events,c,q.referenceId,now);if(q.investigationId!==save.request.investigationId)return null;
 // Reopen with the CURRENT workspace parent pins, preserving the original saved
 // parent separately. No saved body or earlier authorization is replayed.
 const current=await (mode==="on"?readInvestigationCasePlace:readInvestigationCasePlaceForReference)(tx,c,{...save.request.query,investigationEventId:q.investigationEventId,investigationSequence:q.investigationSequence});if(!current)return null;
 const p=save.pins,o=current.observation;if(p.openingEventId!==current.openingEventId||p.caseLinkId!==current.caseLinkId||p.captureEventId!==o.captureEventId||p.observationHash!==o.observationHash||p.observedAt!==o.observedAt||p.captureRecordedAt!==o.captureRecordedAt)throw failure();
 assertWorldDraftAccess(c,Date.parse(await clock(tx,mode)));return contextReferenceViewSchema.parse({policy:"synthetic_investigation_context_reference_view_v1",referenceId:q.referenceId,investigationId:q.investigationId,caseId:save.request.query.caseId,snapshotId:save.request.query.snapshotId,savedEventId:events[0].eventId,savedAt:iso(events[0].recordedAt),referenceHash:save.referenceHash,savedInvestigationEventId:save.request.query.investigationEventId,savedInvestigationSequence:save.request.query.investigationSequence,observedAt:p.observedAt,withdrawalEventId:events[1]?.eventId??null,state:events[1]?"withdrawn":o.context?"current_context_available":"withheld_current_dependencies_unavailable",current:events[1]?null:current,replayed:false,evidenceAttached:false,hypothesisSupportEstablished:false,outcomeCreditAllowed:false,clinicalUseAllowed:false,patientLinkAllowed:false});
}
export async function readInvestigationContextReference(tx:Tx,c:AtlasRequestContext,candidate:unknown){return evaluateReference(tx,c,candidate,"on");}
export async function readInvestigationContextReferenceForDisposition(tx:Tx,c:AtlasRequestContext,candidate:unknown){assertWorldDraftAccess(c);if(process.env.ATLAS_CANONICAL_WRITE!=="true")throw Error("context_disposition_write_not_enabled");return evaluateReference(tx,c,candidate,"off");}
export async function writeInvestigationContextReference(tx:Tx,c:AtlasRequestContext,candidate:unknown,append:Appender){
 assertWorldDraftAccess(c);if(process.env.ATLAS_CANONICAL_WRITE!=="true")throw Error("investigation_context_reference_write_not_enabled");const input=contextReferenceWriteSchema.parse(candidate),now=await clock(tx,"off"),events=await rows(tx,c,input.referenceId);let replayed=events.length>0;
 const requestHash=manifestFingerprint({actorId:c.principal.actorId,scope:scope(c),request:input});let save=events.length?decode(events,c,input.referenceId,now):null;
 if(save&&save.request.investigationId!==input.investigationId)throw failure();
 if(input.operation==="save"){
  if(save){if(save.requestHash!==requestHash)throw Error("investigation_context_reference_request_conflict");}
  else{
   const inspection=await readInvestigationCasePlaceForReference(tx,c,input.query);if(!inspection||!inspection.observation.context)throw Error("investigation_context_reference_dependencies_unavailable");const o=inspection.observation;if(o.observationHash!==input.observationHash)throw Error("investigation_context_reference_observation_conflict");
   // Deterministic metadata only. Recorded time belongs to the event envelope;
   // neither recorded time nor a bookmark attests continuing source eligibility.
   const unsigned={policy:"synthetic_investigation_context_reference_v1" as const,synthetic:true as const,actorId:c.principal.actorId,scope:scope(c),request:input,requestHash,pins:{openingEventId:inspection.openingEventId,caseLinkId:inspection.caseLinkId,captureEventId:o.captureEventId,observationHash:o.observationHash,observedAt:o.observedAt,captureRecordedAt:o.captureRecordedAt}};
   const payload=contextReferencePayloadSchema.parse({...unsigned,referenceHash:manifestFingerprint(unsigned)});assertWorldDraftAccess(c,Date.parse(await clock(tx,"off")));const result=await append(tx,c,{aggregateType:"investigation_context_reference",aggregateId:input.referenceId,eventType:CONTEXT_REFERENCE_SAVED,expectedStreamSequence:0,idempotencyKey:"investigation-context-save:"+input.referenceId,payload});replayed=Boolean(result.replayed);
  }
 }else{
  if(!save)throw failure();if(events.length===1){const payload=contextReferenceWithdrawalSchema.parse({policy:"synthetic_investigation_context_withdrawal_v1",synthetic:true,actorId:c.principal.actorId,scope:scope(c),request:input,savedEventId:events[0].eventId,referenceHash:save.referenceHash});assertWorldDraftAccess(c,Date.parse(await clock(tx,"off")));await append(tx,c,{aggregateType:"investigation_context_reference",aggregateId:input.referenceId,eventType:CONTEXT_REFERENCE_WITHDRAWN,expectedStreamSequence:1,idempotencyKey:"investigation-context-withdraw:"+input.referenceId,payload});replayed=false;}
 }
 const saved=await rows(tx,c,input.referenceId);save=decode(saved,c,input.referenceId,await clock(tx,"off"));assertWorldDraftAccess(c);return contextReferenceAckSchema.parse({referenceId:input.referenceId,investigationId:input.investigationId,operation:input.operation,eventId:input.operation==="save"?saved[0].eventId:saved[1].eventId,replayed,withdrawn:saved.length===2,evidenceAttached:false,hypothesisSupportEstablished:false,outcomeCreditAllowed:false,clinicalUseAllowed:false});
}

export async function discoverInvestigationContextReferences(tx:Tx,c:AtlasRequestContext,candidate:unknown){
 assertWorldDraftAccess(c);const q=contextReferenceDiscoveryQuerySchema.parse(candidate);await clock(tx,"on");
 const {after,limit,...parent}=q;if(!await readInvestigationCasePlaceParent(tx,c,parent))return null;
 if(!await readCaseHistoryVersions(tx,c,{caseId:q.caseId}))return null;
 // The cursor bounds scanned own streams, not returned eligible rows. No total
 // or other-actor identifiers are exposed; every candidate is reopened below.
 const candidates=(await tx.execute(sql`SELECT stream_id AS "streamId" FROM domain_events
 WHERE tenant_id=${c.principal.tenantId} AND organization_id=${c.principal.organizationId} AND data_environment=${c.dataEnvironment}
 AND actor_id=${c.principal.actorId} AND event_type=${CONTEXT_REFERENCE_SAVED} AND stream_sequence=1
 AND payload->'request'->>'investigationId'=${q.investigationId} AND payload->'request'->'query'->>'caseId'=${q.caseId}
 AND stream_id COLLATE "C">${"investigation_context_reference:"+(after??"")}
 ORDER BY stream_id COLLATE "C" LIMIT ${limit+1}`)).rows as {streamId:string}[];
 const ids=candidates.map(r=>{if(!r.streamId.startsWith("investigation_context_reference:"))throw failure();return contextReferenceIdSchema.parse(r.streamId.slice("investigation_context_reference:".length));});
 if(ids.length>limit+1||new Set(ids).size!==ids.length||ids.some((id,i)=>id<=(i?ids[i-1]:after??"")))throw failure();
 const result=[];for(const referenceId of ids.slice(0,limit)){
  const v=await readInvestigationContextReference(tx,c,{referenceId,investigationId:q.investigationId,investigationEventId:q.investigationEventId,investigationSequence:q.investigationSequence});
  if(v){if(v.caseId!==q.caseId)throw failure();result.push({referenceId:v.referenceId,savedEventId:v.savedEventId,savedAt:v.savedAt,observedAt:v.observedAt,state:v.state});}
 }
 const evaluatedAt=await clock(tx,"on");assertWorldDraftAccess(c,Date.parse(evaluatedAt));
 return contextReferenceDiscoverySchema.parse({policy:"synthetic_investigation_context_reference_discovery_v1",query:q,evaluatedAt,rows:result,nextCursor:ids.length>limit?ids[limit-1]:null,evidenceAttached:false,hypothesisSupportEstablished:false,outcomeCreditAllowed:false,clinicalUseAllowed:false});
}
