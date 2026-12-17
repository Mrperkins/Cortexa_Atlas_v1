import {readCaseHistory} from "./case-history.ts";
import {sql,type SQL} from "drizzle-orm";
import {z} from "zod";
import {evaluatePolicy,type AtlasRequestContext} from "../../shared/security.ts";
import {sourceWorldReferenceQuerySchema,sourceWorldReferenceAuditSchema} from "../../shared/source-world-references.ts";
import {readSourceWorldSnapshots} from "./source-world-snapshots.ts";
import {assertWorldDraftAccess} from "./world-drafts.ts";
type Reader={execute(query:SQL):Promise<{rows:unknown[]}>};
const stamp=z.string().datetime({offset:true});
const regionSchema=z.object({id:z.string(),updatedAt:stamp}).strict();
const caseSchema=z.object({id:z.string(),projectionVersion:z.number().int().positive(),sourceEventId:z.string(),sourceRecordedAt:stamp,updatedAt:stamp}).strict();
function normalized(row:unknown){
 const value={...(row as Record<string,unknown>)};
 for(const key of ["updatedAt","sourceRecordedAt"])if(key in value){const raw=value[key],n=raw instanceof Date?raw.getTime():typeof raw==="string"?Date.parse(raw):NaN;if(!Number.isFinite(n))throw Error("source_world_reference_registry_not_ready");value[key]=new Date(n).toISOString();}
 return value;
}
// Caller owns a read-only repeatable snapshot. No case content, patient IDs or
// clinical content is returned or linked. Revised history is validated internally;
// metadata/hash matches never admit exposure, source rights or clinical use.
export async function readSourceWorldReferences(tx:Reader,context:AtlasRequestContext,candidate:unknown,now=Date.now()){
 assertWorldDraftAccess(context,now);const request=sourceWorldReferenceQuerySchema.parse(candidate);
 const saved=await readSourceWorldSnapshots(tx,context,{sourceId:request.sourceId},now),snapshot=saved.latestSnapshot;
 if(!snapshot||snapshot.eventId!==request.eventId||snapshot.sequence!==request.sequence||snapshot.resultHash!==request.resultHash)throw Error("source_world_reference_snapshot_conflict");
 const historical=snapshot.view.rows.find(r=>r.record.id===request.recordId);
 if(!historical)throw Error("source_world_reference_record_conflict");
 const sourceCurrent=saved.currentFixtureFit&&saved.currentRows.some(r=>r.record.id===request.recordId);
 const reasons=["immutable_source_lineage_only_rights_unreviewed","geometry_and_entailment_unresolved","patient_exposure_and_rare_case_relevance_unresolved"];
 let regionReference=null,caseReference=null;
 if(!sourceCurrent)reasons.push("source_not_current",...saved.reasons);
 else{
  const rows=await tx.execute(sql`SELECT id,updated_at AS "updatedAt" FROM regions WHERE tenant_id=${context.principal.tenantId} AND organization_id=${context.principal.organizationId} AND data_environment=${context.dataEnvironment} AND synthetic=true AND review_state='synthetic_verified' AND id=${snapshot.view.query.regionId} LIMIT 2`);
  if(rows.rows.length>1)throw Error("source_world_reference_registry_not_ready");
  if(rows.rows.length){const region=regionSchema.parse(normalized(rows.rows[0]));if(Date.parse(region.updatedAt)>Date.parse(snapshot.view.evaluatedAt)||Date.parse(region.updatedAt)>now)reasons.push("region_changed_after_snapshot");else regionReference={...region,state:"registry_match_unversioned" as const};}
  if(!regionReference)reasons.push("region_missing_or_unversioned_boundary_unavailable");
  else reasons.push("region_boundary_version_unavailable");
 }
 if(request.caseId){
  const allowed=sourceCurrent&&snapshot.view.query.use==="case_context"&&evaluatePolicy(context.principal,{permission:"case:read",allowedPurposes:["healthcare_operations","system_operations"],resource:{tenantId:context.principal.tenantId,dataEnvironment:context.dataEnvironment,regionId:snapshot.view.query.regionId}}).allowed;
  if(!allowed)reasons.push("case_reference_unavailable_or_policy_denied");
  else{
   const rows=await tx.execute(sql`SELECT c.id,c.projection_version AS "projectionVersion",c.source_event_id AS "sourceEventId",c.updated_at AS "updatedAt",e.recorded_at AS "sourceRecordedAt",e.event_type AS "eventType"
    FROM canonical_cases c JOIN domain_events e ON e.event_id=c.source_event_id AND e.tenant_id=c.tenant_id AND e.organization_id=c.organization_id AND e.data_environment=c.data_environment
    WHERE c.tenant_id=${context.principal.tenantId} AND c.organization_id=${context.principal.organizationId} AND c.data_environment=${context.dataEnvironment}
      AND c.synthetic=true AND c.subject_type='deidentified_subject' AND c.patient_id IS NULL AND c.id=${request.caseId}
      AND e.actor_type='synthetic' AND e.source_system='atlas.synthetic.command'
      AND e.payload->>'synthetic'='true' AND ((e.event_type='atlas.command.case.opened.v1' AND e.payload->>'caseId'=c.id) OR (e.event_type='atlas.command.case.history_revised.v1' AND e.schema_version=1 AND e.stream_id='case:'||c.id AND e.stream_sequence=c.projection_version AND e.payload->'request'->>'caseId'=c.id)) AND e.recorded_at<=${new Date(now)}
    LIMIT 2`);
   if(rows.rows.length>1)throw Error("source_world_reference_registry_not_ready");
   if(rows.rows.length){const {eventType,...metadata}=normalized(rows.rows[0]);if(!['atlas.command.case.opened.v1','atlas.command.case.history_revised.v1'].includes(String(eventType)))throw Error('source_world_reference_registry_not_ready');const row=caseSchema.parse(metadata);
    if(Date.parse(row.updatedAt)>Date.parse(snapshot.view.evaluatedAt)||Date.parse(row.sourceRecordedAt)>Date.parse(snapshot.view.evaluatedAt)||(eventType==="atlas.command.case.history_revised.v1"&&Math.max(Date.parse(row.updatedAt),Date.parse(row.sourceRecordedAt))>=Date.parse(snapshot.view.evaluatedAt))||Date.parse(row.updatedAt)<Date.parse(row.sourceRecordedAt))reasons.push("case_metadata_not_available_at_snapshot");
    else if(eventType==="atlas.command.case.history_revised.v1"){
     // Do not infer revised eligibility merely from an object ID or event type.
     // The existing reader verifies actor/scope/request/prior/history hashes and
     // exact immutable-event/current-capsule agreement, without exposing content.
     let history;try{history=await readCaseHistory(tx,context,{caseId:request.caseId});}catch{throw Error("source_world_reference_case_history_not_ready");}
     if(!history||history.availability!=="available"||!history.historyHash||history.sourceEventId!==row.sourceEventId||history.projectionVersion!==row.projectionVersion)throw Error("source_world_reference_case_history_not_ready");
     caseReference={...row,state:"current_metadata_only" as const,historyHash:history.historyHash};
    }else caseReference={...row,state:"current_metadata_only" as const};
   }
   if(!caseReference)reasons.push("case_missing_or_policy_ineligible");else reasons.push("case_projection_metadata_not_exposure_or_evidence");
  }
 }else reasons.push("case_reference_not_requested");
 assertWorldDraftAccess(context);
 return sourceWorldReferenceAuditSchema.parse({policy:"source_world_reference_audit_v1",evaluatedAt:new Date(now).toISOString(),snapshot:{eventId:snapshot.eventId,sequence:snapshot.sequence,resultHash:snapshot.resultHash,recordId:request.recordId},sourcePin:historical.pin,sourceCurrent,regionReference,caseReference,reasons,clinicalUseAllowed:false,sourceAdmissionAllowed:false,patientLinkAllowed:false,referencesFullyResolved:false,publicRecordsImported:0});
}
