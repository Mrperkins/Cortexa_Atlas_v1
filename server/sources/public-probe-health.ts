import {z} from "zod";
import {publicProbeHealthSchema,publicProbeHealthAuditSchema,type PublicProbeHealth,type PublicProbeHealthAudit} from "../../shared/public-probe-health.ts";
import {publicProbeResultSchema,publicJobStateSchema,type PublicProbeResult} from "../../shared/public-source-jobs.ts";
import {assertCurrentPublicResult} from "./nws-alerts.ts";
type Receipt={id:string,result:PublicProbeResult,completedAt:string,transport:"public_network"|"recorded_fixture"};
// Operational attempt journal only. Even recent successful attempts cannot
// establish publisher freshness, coverage, rights or independent clinical evidence.
function calculate(receipts:Receipt[],candidate:unknown,evaluatedAt:string,latestReceiptId:string|null,extended:boolean){
 const limit=extended?1000:100,parse=(v:any)=>extended?publicProbeHealthAuditSchema.parse({...v,version:"public_probe_health_audit_v2"}):publicProbeHealthSchema.parse(v);
 const now=Date.parse(evaluatedAt);if(!Number.isFinite(now))throw Error("public_probe_history_not_ready");
 const job=candidate===null?null:publicJobStateSchema.parse(candidate),due=!!job&&job.status!=="retired"&&Date.parse(job.nextAttemptAt)<=now,overdue=due?Math.max(0,(now-Date.parse(job!.nextAttemptAt))/1000):0;
 const base={version:"public_probe_health_v1",scope:"current_admission_only",evaluatedAt,receiptsExamined:Math.min(receipts.length,limit+1),historyComplete:true,latestReceiptId:null,latestCompletedAt:null,attemptAgeSeconds:null,dispatchDue:due,overdueSeconds:overdue,sourceFreshness:"unassessed",coverage:"unassessed",sourceIndependence:"unassessed",clinicalUseAllowed:false,publicRecordsImported:0} as const;
 if(receipts.length>limit)return parse({...base,state:"history_limit",historyComplete:false,counts:null});
 if(!job&&receipts.length)throw Error("public_probe_history_not_ready");
 const ids=new Set<string>(),valid=receipts.map(r=>{const result=publicProbeResultSchema.parse(r.result);assertCurrentPublicResult(result);const at=Date.parse(r.completedAt);if(!z.string().uuid().safeParse(r.id).success||ids.has(r.id)||!Number.isFinite(at)||at>now||!["recorded_fixture","public_network"].includes(r.transport)||result.checkpoint&&Date.parse(result.checkpoint.fetchedAt)>at||result.records.some(v=>Date.parse(v.publishedAt)>Date.parse(result.checkpoint?.fetchedAt??r.completedAt)))throw Error("public_probe_history_not_ready");ids.add(r.id);return{...r,result};});
 const latest=latestReceiptId===null?undefined:valid.find(r=>r.id===latestReceiptId);if(latestReceiptId!==null&&!latest)throw Error("public_probe_history_not_ready");
 const success=(r:Receipt)=>["data","empty","not_modified"].includes(r.result.outcome),counts={attempts:valid.length,successfulAttempts:valid.filter(success).length,failedAttempts:valid.filter(r=>!success(r)).length,rejectedRecords:valid.reduce((n,r)=>n+r.result.rejected,0),schemaDriftAttempts:valid.filter(r=>r.result.outcome==="schema_drift").length,recordedFixtureAttempts:valid.filter(r=>r.transport==="recorded_fixture").length,publicNetworkAttempts:valid.filter(r=>r.transport==="public_network").length};
 if(job&&((job.status==="leased")!==!!job.leaseExpiresAt))throw Error("public_probe_history_not_ready");
 const active=job?.status==="leased"&&Date.parse(job.leaseExpiresAt!)>now;
 const state:PublicProbeHealth["state"]=!job?"no_job":job.status==="retired"?"retired":job.status==="dead_letter"?"dead_letter":active?"lease_active":latest&&!success(latest)?"last_attempt_failed":!latest?"never_observed":due?"overdue":"recent_attempt";
 return parse({...base,state,counts,latestReceiptId:latest?.id??null,latestCompletedAt:latest?.completedAt??null,attemptAgeSeconds:latest?Math.max(0,(now-Date.parse(latest.completedAt))/1000):null});
}

export function assessPublicProbeHealth(receipts:Receipt[],candidate:unknown,evaluatedAt:string,latestReceiptId:string|null=null):PublicProbeHealth{return calculate(receipts,candidate,evaluatedAt,latestReceiptId,false) as PublicProbeHealth;}
export function auditPublicProbeHealth(receipts:Receipt[],candidate:unknown,evaluatedAt:string,latestReceiptId:string|null=null):PublicProbeHealthAudit{return calculate(receipts,candidate,evaluatedAt,latestReceiptId,true) as PublicProbeHealthAudit;}
