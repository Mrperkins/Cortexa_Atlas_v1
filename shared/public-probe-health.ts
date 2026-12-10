import {z} from "zod";
const stamp=z.string().datetime({offset:true});
function healthSchema<V extends string>(version:V,limit:number){const count=z.number().int().nonnegative().max(limit*250);return z.object({
 version:z.literal(version),scope:z.literal("current_admission_only"),evaluatedAt:stamp,
 state:z.enum(["no_job","never_observed","retired","lease_active","dead_letter","last_attempt_failed","overdue","recent_attempt","history_limit"]),
 receiptsExamined:z.number().int().min(0).max(limit+1),historyComplete:z.boolean(),
 latestReceiptId:z.string().uuid().nullable(),latestCompletedAt:stamp.nullable(),attemptAgeSeconds:z.number().finite().nonnegative().nullable(),
 dispatchDue:z.boolean(),overdueSeconds:z.number().finite().nonnegative(),
 counts:z.object({attempts:z.number().int().min(0).max(limit),successfulAttempts:z.number().int().min(0).max(limit),failedAttempts:z.number().int().min(0).max(limit),rejectedRecords:count,schemaDriftAttempts:z.number().int().min(0).max(limit),recordedFixtureAttempts:z.number().int().min(0).max(limit),publicNetworkAttempts:z.number().int().min(0).max(limit)}).strict().nullable(),
 sourceFreshness:z.literal("unassessed"),coverage:z.literal("unassessed"),sourceIndependence:z.literal("unassessed"),clinicalUseAllowed:z.literal(false),publicRecordsImported:z.literal(0),
}).strict().superRefine((v,c)=>{const n=v.counts;if((v.state==="history_limit")!==(!v.historyComplete)||!v.historyComplete&&(n!==null||v.latestReceiptId!==null||v.latestCompletedAt!==null||v.attemptAgeSeconds!==null)||v.historyComplete&&(!n||n.attempts!==v.receiptsExamined||n.successfulAttempts+n.failedAttempts!==n.attempts||n.recordedFixtureAttempts+n.publicNetworkAttempts!==n.attempts||n.schemaDriftAttempts>n.failedAttempts)||(v.latestReceiptId===null)!==(v.latestCompletedAt===null)||(v.latestReceiptId===null)!==(v.attemptAgeSeconds===null)||v.overdueSeconds>0&&!v.dispatchDue)c.addIssue({code:"custom",message:"Health bounds/counts/receipt evidence mismatch"});});
}
export const publicProbeHealthSchema=healthSchema("public_probe_health_v1",100);
export const publicProbeHealthAuditSchema=healthSchema("public_probe_health_audit_v2",1000);
export type PublicProbeHealthAudit=z.infer<typeof publicProbeHealthAuditSchema>;
export type PublicProbeHealth=z.infer<typeof publicProbeHealthSchema>;
