import {sql,type SQL} from "drizzle-orm";
import type {AtlasRequestContext} from "../../shared/security.ts";
import {evaluatePolicy} from "../../shared/security.ts";
import {CASE_HISTORY_REVISED,caseHistoryRevisionSchema,caseHistoryRevisionPayloadSchema} from "../../shared/case-history-revisions.ts";
import {manifestFingerprint} from "./source-manifests.ts";
import {assertWorldDraftAccess} from "./world-drafts.ts";
import {readCaseHistory} from "./case-history.ts";
import type {SyntheticCommandInput} from "./commands.ts";
type Reader={execute(q:SQL):Promise<{rows:unknown[]}>};
export function validateCaseHistoryRevision(candidate:unknown){
 const p=caseHistoryRevisionPayloadSchema.parse(candidate);
 if(p.requestHash!==manifestFingerprint({actorId:p.actorId,scope:p.scope,request:p.request})||p.historyHash!==manifestFingerprint(p.request.history)||p.historyHash===p.request.prior.historyHash)throw Error("case_history_revision_not_ready");
 return p;
}
export async function prepareCaseHistoryRevision(tx:Reader,c:AtlasRequestContext,candidate:unknown):Promise<SyntheticCommandInput>{
 assertWorldDraftAccess(c);if(process.env.ATLAS_CANONICAL_WRITE!=="true")throw Error("case_history_write_not_enabled");
 if(!evaluatePolicy(c.principal,{permission:"case:write",allowedPurposes:["healthcare_operations","system_operations"],resource:{tenantId:c.principal.tenantId,dataEnvironment:c.dataEnvironment}}).allowed)throw Error("case_history_access_denied");
 const request=caseHistoryRevisionSchema.parse(candidate),scope={tenantId:c.principal.tenantId,organizationId:c.principal.organizationId,dataEnvironment:c.dataEnvironment},requestHash=manifestFingerprint({actorId:c.principal.actorId,scope,request});
 // Same global lock and order as the canonical appender: no competing append can
 // pass the checked prior head while this transaction prepares the correction.
 await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended('atlas-domain-event-global-position-v1',0))`);
 const prior=await tx.execute(sql`SELECT event_id AS "eventId",stream_id AS "streamId",stream_sequence AS sequence,event_type AS "eventType",source_system AS "sourceSystem",actor_type AS "actorType",actor_id AS "actorId",organization_id AS "organizationId",payload FROM domain_events WHERE tenant_id=${scope.tenantId} AND data_environment=${scope.dataEnvironment} AND idempotency_key=${request.idempotencyKey} LIMIT 2`);
 let payload;
 if(prior.rows.length){
  const r=prior.rows[0] as any;
  if(prior.rows.length!==1||r.streamId!=="case:"+request.caseId||r.eventType!==CASE_HISTORY_REVISED||r.sourceSystem!=="atlas.synthetic.command"||r.actorType!=="synthetic"||r.actorId!==c.principal.actorId||r.organizationId!==scope.organizationId)throw Error("event_idempotency_conflict");
  payload=validateCaseHistoryRevision(r.payload);
  if(payload.requestHash!==requestHash||Number(r.sequence)!==request.prior.sequence+1)throw Error("event_idempotency_conflict");
 }else{
  const view=await readCaseHistory(tx,c,{caseId:request.caseId});
  if(!view||view.availability!=="available")throw Error("case_history_not_registered");
  if(view.projectionVersion!==request.prior.sequence||view.sourceEventId!==request.prior.eventId||manifestFingerprint(view.history)!==request.prior.historyHash)throw Error("case_history_prior_conflict");
  if(manifestFingerprint(request.history)===request.prior.historyHash)throw Error("case_history_revision_no_change_conflict");
  payload=validateCaseHistoryRevision({policy:"synthetic_case_history_revision_v1",synthetic:true,actorId:c.principal.actorId,scope,request,requestHash,historyHash:manifestFingerprint(request.history)});
 }
 assertWorldDraftAccess(c);return{aggregateType:"case",aggregateId:request.caseId,eventType:CASE_HISTORY_REVISED,idempotencyKey:request.idempotencyKey,expectedStreamSequence:request.prior.sequence,payload};
}

export function validateCaseHistoryRevisionEvent(event:{payload:unknown,actorId:string,tenantId:string,organizationId:string,dataEnvironment:string,streamId:string,streamSequence:number}){
 const p=validateCaseHistoryRevision(event.payload);
 if(p.actorId!==event.actorId||p.scope.tenantId!==event.tenantId||p.scope.organizationId!==event.organizationId||p.scope.dataEnvironment!==event.dataEnvironment||event.streamId!=="case:"+p.request.caseId||event.streamSequence!==p.request.prior.sequence+1)throw Error("case_history_revision_event_not_ready");
 return p;
}

// Event self-consistency cannot authorize a different prior case. Both replay
// and the live projector enforce this parent binding before any replacement.
export function assertCaseHistoryRevisionCaseScope(p:ReturnType<typeof validateCaseHistoryRevision>,current:Record<string,unknown>){
 if(current.caseId!==p.request.caseId||current.tenantId!==p.scope.tenantId||current.organizationId!==p.scope.organizationId||current.dataEnvironment!==p.scope.dataEnvironment||current.synthetic!==true||current.subjectType!=="deidentified_subject"||current.patientId!=null)throw Error("case_history_revision_prior_scope_conflict");
}
