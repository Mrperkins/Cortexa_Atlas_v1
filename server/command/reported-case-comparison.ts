import {sql,type SQL} from "drizzle-orm";
import {evaluatePolicy,type AtlasRequestContext} from "../../shared/security.ts";
import {reportedComparisonQuerySchema,reportedComparisonSchema,compareReportedFindings} from "../../shared/reported-case-comparison.ts";
import {readCaseHistoryVersions} from "./case-history-versions.ts";
import {manifestFingerprint} from "./source-manifests.ts";
import {assertWorldDraftAccess} from "./world-drafts.ts";
type Reader={execute(q:SQL):Promise<{rows:unknown[]}>};
async function comparisonClock(tx:Reader,c:AtlasRequestContext){const r=(await tx.execute(sql`SELECT current_setting('transaction_isolation') AS isolation,current_setting('transaction_read_only') AS "readOnly",clock_timestamp() AS "now"`)).rows[0] as any;const at=r?.now instanceof Date?r.now.toISOString():r?.now;if(r?.isolation!=="repeatable read"||r?.readOnly!=="on"||typeof at!=="string"||!Number.isFinite(Date.parse(at)))throw Error("reported_comparison_not_ready");assertWorldDraftAccess(c,Date.parse(at));return new Date(at).toISOString();}
async function currentReportedCase(tx:Reader,c:AtlasRequestContext,caseId:string){
 const v=(await readCaseHistoryVersions(tx,c,{caseId}))?.selected;if(!v||v.availability!=="available"||!v.history||!v.historyHash)return null;
 if(v.caseId!==caseId||v.dataEnvironment!==c.dataEnvironment||v.synthetic!==true||v.patientLinkAllowed!==false||v.clinicalUseAllowed!==false||manifestFingerprint(v.history)!==v.historyHash)throw Error("reported_comparison_not_ready");
 const heads=(await tx.execute(sql`SELECT last_sequence AS sequence FROM event_stream_heads WHERE tenant_id=${c.principal.tenantId} AND data_environment=${c.dataEnvironment} AND stream_id=${"case:"+caseId}`)).rows as any[];
 if(heads.length!==1||Number(heads[0].sequence)!==v.projectionVersion)throw Error("reported_comparison_not_ready");return v;
}
export async function readReportedCaseComparison(tx:Reader,c:AtlasRequestContext,candidate:unknown){
 assertWorldDraftAccess(c);if(!evaluatePolicy(c.principal,{permission:"case:read",allowedPurposes:["healthcare_operations","system_operations"],resource:{tenantId:c.principal.tenantId,dataEnvironment:c.dataEnvironment}}).allowed)throw Error("reported_comparison_access_denied");
 const q=reportedComparisonQuerySchema.parse(candidate);await comparisonClock(tx,c);const anchor=await currentReportedCase(tx,c,q.caseId);if(!anchor)return null;
 if(anchor.projectionVersion!==q.sequence||anchor.sourceEventId!==q.eventId||anchor.historyHash!==q.historyHash)throw Error("reported_comparison_prior_conflict");
 const found=(await tx.execute(sql`SELECT id FROM canonical_cases WHERE tenant_id=${c.principal.tenantId} AND organization_id=${c.principal.organizationId} AND data_environment=${c.dataEnvironment} AND synthetic=true AND subject_type='deidentified_subject' AND patient_id IS NULL AND id<>${q.caseId} AND id COLLATE "C">${q.after??""} ORDER BY id COLLATE "C" LIMIT 26`)).rows as {id:string}[];
 if(found.length>26||new Set(found.map(x=>x.id)).size!==found.length)throw Error("reported_comparison_not_ready");const scanned=found.slice(0,25),rows=[];let withheld=0;
 for(const row of scanned){let other;try{other=await currentReportedCase(tx,c,row.id);}catch(e){if(e instanceof Error&&/^(case_history(?:_versions)?_not_ready|reported_comparison_not_ready)$/.test(e.message)){withheld++;continue;}throw e;}if(!other){withheld++;continue;}const pairs=compareReportedFindings(anchor.history!,other.history!);if(pairs.length)rows.push({candidate:{caseId:other.caseId,sequence:other.projectionVersion,eventId:other.sourceEventId,historyHash:other.historyHash},pairs});}
 // This is deterministic ordering within one inspected ID window, not a global
 // retrieval score, incidence denominator, independent case count or diagnosis.
 rows.sort((a,b)=>b.pairs.filter(p=>p.relationship==="same_reported_state").length-a.pairs.filter(p=>p.relationship==="same_reported_state").length||(a.candidate.caseId<b.candidate.caseId?-1:1));
 return reportedComparisonSchema.parse({policy:"synthetic_reported_finding_comparison_v1",query:q,dataEnvironment:c.dataEnvironment,synthetic:true,evaluatedAt:await comparisonClock(tx,c),window:{limit:25,scanned:scanned.length,withheld,hasMore:found.length>25,nextAfter:found.length>25?scanned.at(-1)!.id:null,basis:"case_id_window_not_global_ranking"},rows,sourceIndependence:"unassessed",terminologyMapped:false,clusterEstablished:false,clinicalUseAllowed:false,patientLinkAllowed:false});
}
