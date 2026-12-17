import {caseHistoryRevisionPayloadSchema,CASE_HISTORY_REVISED} from "../../shared/case-history-revisions.ts";
import {manifestFingerprint} from "./source-manifests.ts";
import {sql,type SQL} from "drizzle-orm";
import type {AtlasRequestContext} from "../../shared/security.ts";
import {evaluatePolicy} from "../../shared/security.ts";
import {caseHistoryQuerySchema,caseHistoryOverviewSchema,structuredCaseHistorySchema} from "../../shared/case-history.ts";
import {assertWorldDraftAccess} from "./world-drafts.ts";
// Scoped synthetic deidentified inspection only. This does not read patient cases,
// legacy narratives, identifiers, titles, diagnoses or other capsule fields.
export async function readCaseHistory(db:{execute(q:SQL):Promise<{rows:unknown[]}>},c:AtlasRequestContext,candidate:unknown){
 assertWorldDraftAccess(c);if(!evaluatePolicy(c.principal,{permission:"case:read",allowedPurposes:["healthcare_operations","system_operations"],resource:{tenantId:c.principal.tenantId,dataEnvironment:c.dataEnvironment}}).allowed)throw Error("case_history_access_denied");
 const {caseId}=caseHistoryQuerySchema.parse(candidate);
 const result=await db.execute(sql`SELECT c.id AS "caseId",c.projection_version AS "projectionVersion",c.source_event_id AS "sourceEventId",c.capsule->'structuredHistory' AS history,c.capsule ? 'structuredHistory' AS "historyPresent",e.event_type AS "eventType",CASE WHEN e.event_type='atlas.command.case.history_revised.v1' THEN e.payload ELSE NULL END AS "eventPayload",e.actor_id AS "eventActorId",
 COALESCE((e.event_type='atlas.command.case.opened.v1' OR e.event_type='atlas.command.case.history_revised.v1') AND e.schema_version=1 AND e.source_system='atlas.synthetic.command' AND e.actor_type='synthetic' AND e.stream_id='case:'||c.id AND e.stream_sequence=c.projection_version AND ((e.event_type='atlas.command.case.opened.v1' AND e.payload->>'caseId'=c.id AND e.payload->>'subjectType'='deidentified_subject' AND e.payload->>'patientId' IS NULL) OR (e.event_type='atlas.command.case.history_revised.v1' AND e.payload->'request'->>'caseId'=c.id)) AND e.payload->>'synthetic'='true' AND e.recorded_at<=clock_timestamp(),false) AS "eventMatches",
 CASE WHEN e.event_type='atlas.command.case.history_revised.v1' THEN (c.capsule->'structuredHistory' IS NOT DISTINCT FROM e.payload->'request'->'history') AND c.capsule ? 'structuredHistory' ELSE (c.capsule->'structuredHistory' IS NOT DISTINCT FROM e.payload->'capsule'->'structuredHistory') AND (c.capsule ? 'structuredHistory') IS NOT DISTINCT FROM (e.payload->'capsule' ? 'structuredHistory') END AS "historyMatches"
 FROM canonical_cases c LEFT JOIN domain_events e ON e.event_id=c.source_event_id AND e.tenant_id=c.tenant_id AND e.organization_id=c.organization_id AND e.data_environment=c.data_environment
 WHERE c.id=${caseId} AND c.tenant_id=${c.principal.tenantId} AND c.organization_id=${c.principal.organizationId} AND c.data_environment=${c.dataEnvironment} AND c.synthetic=true AND c.subject_type='deidentified_subject' AND c.patient_id IS NULL LIMIT 2`);
 if(result.rows.length>1)throw Error("case_history_not_ready");if(!result.rows.length)return null;
 const row=result.rows[0] as any;if(row.eventMatches!==true||row.historyMatches!==true)throw Error("case_history_not_ready");let availability:"available"|"not_recorded"|"unsupported"="not_recorded",history=null;
 if(row.eventType===CASE_HISTORY_REVISED){
  const parsedRevision=caseHistoryRevisionPayloadSchema.safeParse(row.eventPayload);if(!parsedRevision.success)throw Error("case_history_not_ready");const p=parsedRevision.data;
  if(p.actorId!==row.eventActorId||p.scope.tenantId!==c.principal.tenantId||p.scope.organizationId!==c.principal.organizationId||p.scope.dataEnvironment!==c.dataEnvironment||p.request.prior.sequence+1!==row.projectionVersion||p.requestHash!==manifestFingerprint({actorId:p.actorId,scope:p.scope,request:p.request})||p.historyHash!==manifestFingerprint(p.request.history)||p.historyHash===p.request.prior.historyHash)throw Error("case_history_not_ready");
 }
 if(row.caseId!==caseId)throw Error("case_history_not_ready");
 if(row.historyPresent){if(!row.history||typeof row.history!=="object"||Array.isArray(row.history))throw Error("case_history_not_ready");if(row.history.version!=="case_history_v1")availability="unsupported";else{const parsed=structuredCaseHistorySchema.safeParse(row.history);if(!parsed.success)throw Error("case_history_not_ready");history=parsed.data;availability="available";}}
 assertWorldDraftAccess(c);return caseHistoryOverviewSchema.parse({dataEnvironment:c.dataEnvironment,synthetic:true,caseId:row.caseId,projectionVersion:row.projectionVersion,sourceEventId:row.sourceEventId,...(history?{historyHash:manifestFingerprint(history)}:{}),availability,history,clinicalUseAllowed:false,patientLinkAllowed:false});
}
