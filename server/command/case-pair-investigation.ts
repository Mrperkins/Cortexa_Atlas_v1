import {sql,type SQL} from "drizzle-orm";
import {evaluatePolicy,type AtlasRequestContext} from "../../shared/security.ts";
import {casePairRequestSchema,casePairOriginSchema,type CasePairRequest} from "../../shared/case-pair-investigation.ts";
import {compareReportedFindings} from "../../shared/reported-case-comparison.ts";
import {investigationOpenedCommandSchema} from "./contracts.ts";
import {readCaseHistoryVersions} from "./case-history-versions.ts";
import {caseInvestigationClock} from "./case-investigation-start.ts";
import {manifestFingerprint} from "./source-manifests.ts";
import {assertWorldDraftAccess} from "./world-drafts.ts";
import type {SyntheticCommandInput} from "./commands.ts";
type Reader={execute(q:SQL):Promise<{rows:unknown[]}>};
async function pinnedPairHistory(tx:Reader,c:AtlasRequestContext,pin:CasePairRequest["anchor"],replay:boolean){
 const current=(await readCaseHistoryVersions(tx,c,{caseId:pin.caseId}))?.selected;
 if(!current||current.availability!=="available"||!current.history||!current.historyHash)throw Error("case_pair_not_registered");
 if(current.caseId!==pin.caseId||current.dataEnvironment!==c.dataEnvironment||current.synthetic!==true||current.patientLinkAllowed!==false||current.clinicalUseAllowed!==false||manifestFingerprint(current.history)!==current.historyHash)throw Error("case_pair_not_ready");
 const head=(await tx.execute(sql`SELECT last_sequence AS sequence FROM event_stream_heads WHERE tenant_id=${c.principal.tenantId} AND data_environment=${c.dataEnvironment} AND stream_id=${"case:"+pin.caseId}`)).rows as any[];
 if(head.length!==1||Number(head[0].sequence)!==current.projectionVersion)throw Error("case_pair_not_ready");
 if(!replay&&(current.projectionVersion!==pin.sequence||current.sourceEventId!==pin.eventId||current.historyHash!==pin.historyHash))throw Error("case_pair_prior_conflict");
 const selected=current.projectionVersion===pin.sequence?current:(await readCaseHistoryVersions(tx,c,{caseId:pin.caseId,sequence:pin.sequence}))?.selected;
 if(!selected||selected.availability!=="available"||!selected.history||selected.caseId!==pin.caseId||selected.dataEnvironment!==c.dataEnvironment||selected.synthetic!==true||selected.patientLinkAllowed!==false||selected.clinicalUseAllowed!==false||selected.projectionVersion!==pin.sequence||selected.sourceEventId!==pin.eventId||selected.historyHash!==pin.historyHash||manifestFingerprint(selected.history)!==pin.historyHash)throw Error("case_pair_prior_conflict");return selected.history;
}
function pairOpeningPayload(request:CasePairRequest,actorId:string,scope:any,openedAt:string,comparisonKeys:string[]){
 const parsed=investigationOpenedCommandSchema.parse({idempotencyKey:request.idempotencyKey,investigationId:request.investigationId,investigationType:"mystery_patient",title:request.title,state:"open",ownerId:actorId,priority:"routine",detectionSummary:request.question,scope:{patientIds:[],caseIds:[request.anchor.caseId,request.candidate.caseId],signalIds:[],facilityIds:[],regionIds:[]},openedAt,verification:"unverified"});
 const{idempotencyKey,verification,...body}=parsed,caseComparisonOrigin=casePairOriginSchema.parse({policy:"synthetic_case_pair_investigation_v1",actorId,scope,request,requestHash:manifestFingerprint({actorId,scope,request}),comparisonKeys,sourceIndependence:"unassessed",clusterEstablished:false});return{...body,caseComparisonOrigin,synthetic:true};
}
export async function prepareCasePairInvestigation(tx:Reader,c:AtlasRequestContext,candidate:unknown):Promise<SyntheticCommandInput>{
 assertWorldDraftAccess(c);if(process.env.ATLAS_CANONICAL_WRITE!=="true")throw Error("case_pair_write_not_enabled");for(const permission of ["case:read","investigation:write"] as const)if(!evaluatePolicy(c.principal,{permission,allowedPurposes:["healthcare_operations","system_operations"],resource:{tenantId:c.principal.tenantId,dataEnvironment:c.dataEnvironment}}).allowed)throw Error("case_pair_access_denied");
 const request=casePairRequestSchema.parse(candidate),scope={tenantId:c.principal.tenantId,organizationId:c.principal.organizationId,dataEnvironment:c.dataEnvironment};await caseInvestigationClock(tx,c);
 // Fresh reads after the global lock are required, so READ COMMITTED is used.
 await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended('atlas-domain-event-global-position-v1',0))`);
 const locked=(await tx.execute(sql`SELECT id FROM canonical_cases WHERE id IN (${request.anchor.caseId},${request.candidate.caseId}) AND tenant_id=${scope.tenantId} AND organization_id=${scope.organizationId} AND data_environment=${scope.dataEnvironment} AND synthetic=true AND subject_type='deidentified_subject' AND patient_id IS NULL ORDER BY id COLLATE "C" FOR SHARE`)).rows as any[];
 if(locked.length!==2||new Set(locked.map(r=>r.id)).size!==2||locked.some(r=>![request.anchor.caseId,request.candidate.caseId].includes(r.id)))throw Error("case_pair_not_registered");
 const prior=(await tx.execute(sql`SELECT event_id AS "eventId",stream_id AS "streamId",stream_sequence AS sequence,event_type AS "eventType",schema_version AS "schemaVersion",source_system AS "sourceSystem",actor_type AS "actorType",actor_id AS "actorId",organization_id AS "organizationId",recorded_at AS "recordedAt",occurred_at AS "occurredAt",verification,payload FROM domain_events WHERE tenant_id=${scope.tenantId} AND data_environment=${scope.dataEnvironment} AND idempotency_key=${request.idempotencyKey} LIMIT 2`)).rows as any[];
 if(prior.length){const r=prior[0];if(prior.length!==1||r.streamId!=="investigation:"+request.investigationId||Number(r.sequence)!==1||r.eventType!=="atlas.command.investigation.opened.v1"||r.schemaVersion!==1||r.sourceSystem!=="atlas.synthetic.command"||r.actorType!=="synthetic"||r.actorId!==c.principal.actorId||r.organizationId!==scope.organizationId||r.verification!=="unverified")throw Error("event_idempotency_conflict");}
 const anchor=await pinnedPairHistory(tx,c,request.anchor,!!prior.length),other=await pinnedPairHistory(tx,c,request.candidate,!!prior.length),keys=compareReportedFindings(anchor,other).map(p=>p.key);if(!keys.length)throw Error("case_pair_comparison_not_ready");
 const now=await caseInvestigationClock(tx,c);let payload;
 if(prior.length){const r=prior[0],recorded=r.recordedAt instanceof Date?r.recordedAt.getTime():Date.parse(r.recordedAt),occurred=r.occurredAt instanceof Date?r.occurredAt.getTime():Date.parse(r.occurredAt);try{payload=pairOpeningPayload(request,c.principal.actorId,scope,r.payload?.openedAt,keys);}catch{throw Error("event_idempotency_conflict");}if(manifestFingerprint(payload)!==manifestFingerprint(r.payload)||!Number.isFinite(recorded)||!Number.isFinite(occurred)||recorded>Date.parse(now)||occurred!==Date.parse(payload.openedAt)||Date.parse(payload.openedAt)>recorded)throw Error("event_idempotency_conflict");}
 else payload=pairOpeningPayload(request,c.principal.actorId,scope,now,keys);
 return{aggregateType:"investigation",aggregateId:request.investigationId,eventType:"atlas.command.investigation.opened.v1",idempotencyKey:request.idempotencyKey,expectedStreamSequence:0,occurredAt:payload.openedAt,payload};
}
