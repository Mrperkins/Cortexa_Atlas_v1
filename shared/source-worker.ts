import {z} from "zod";
import {sourceNormalizationInputSchema} from "./source-normalization.ts";
import {sourceManifestIdSchema} from "./source-manifests.ts";
const hash=z.string().regex(/^[a-f0-9]{64}$/),stamp=z.string().datetime({offset:true}),seq=z.number().int().min(0).max(Number.MAX_SAFE_INTEGER-1);
export const sourceWorkerTargetSchema=sourceNormalizationInputSchema.extend({transport:z.enum(["fixture","fail_once","fail_always"])}).strict();
const base={sourceId:sourceManifestIdSchema,expectedSequence:seq,idempotencyKey:z.string().regex(/^source-worker-[A-Za-z0-9-]{8,100}$/)};
export const sourceWorkerInputSchema=z.discriminatedUnion("operation",[
 z.object({...base,operation:z.literal("enqueue"),target:sourceWorkerTargetSchema}).strict(),
 z.object({...base,operation:z.literal("claim"),leaseSeconds:z.number().int().min(1).max(120)}).strict(),
 z.object({...base,operation:z.literal("run"),leaseToken:hash}).strict(),
]).superRefine((r,ctx)=>{if(r.operation==="enqueue"&&r.sourceId!==r.target.sourceId)ctx.addIssue({code:z.ZodIssueCode.custom,path:["target","sourceId"],message:"Target source must match job source"});});
export type SourceWorkerInput=z.infer<typeof sourceWorkerInputSchema>;
export const sourceWorkerStateSchema=z.object({sourceId:sourceManifestIdSchema,target:sourceWorkerTargetSchema,status:z.enum(["queued","leased","retry_wait","completed","completed_with_rejections","dead_letter"]),attempt:z.number().int().min(0).max(3),updatedAt:stamp,
 lease:z.object({actorId:z.string(),token:hash,fence:z.number().int().positive(),expiresAt:stamp}).strict().nullable(),nextAttemptAt:stamp.nullable(),reason:z.enum(["queued","claimed","transport_fixture_unavailable","lease_attempts_exhausted","declaration_or_receipt_unavailable","receipt_checkpointed"]).nullable(),
 checkpoint:z.object({inboxEventId:z.string().optional(),inboxSequence:z.number().int().positive().optional(),receiptEventId:z.string(),receiptSequence:z.number().int().positive(),received:z.number().int().nonnegative(),normalized:z.number().int().nonnegative(),rejected:z.number().int().nonnegative()}).strict().nullable(),
}).strict().superRefine((s,ctx)=>{if(s.sourceId!==s.target.sourceId||(s.status==="leased")!==(s.lease!==null)||(s.status==="retry_wait")!==(s.nextAttemptAt!==null)||s.checkpoint&&s.checkpoint.received!==s.checkpoint.normalized+s.checkpoint.rejected||["completed","completed_with_rejections"].includes(s.status)&&!s.checkpoint)ctx.addIssue({code:z.ZodIssueCode.custom,message:"Inconsistent durable worker state"});});
export type SourceWorkerState=z.infer<typeof sourceWorkerStateSchema>;
export const sourceWorkerPayloadSchema=z.object({policy:z.literal("synthetic_source_worker_v1"),synthetic:z.literal(true),actorId:z.string().min(1).max(100),request:sourceWorkerInputSchema,requestHash:hash,state:sourceWorkerStateSchema,stateHash:hash}).strict();
export const sourceWorkerVersionSchema=z.object({eventId:z.string(),sequence:z.number().int().positive().max(Number.MAX_SAFE_INTEGER),recordedAt:stamp,state:sourceWorkerStateSchema,stateHash:hash}).strict();
export const sourceWorkerOverviewSchema=z.object({sourceMode:z.literal("durable_fixture_worker"),sourceId:sourceManifestIdSchema,evaluatedAt:stamp,writeEnabled:z.boolean(),current:sourceWorkerVersionSchema.nullable(),history:z.array(sourceWorkerVersionSchema).max(20),historyTruncated:z.boolean(),leaseExpired:z.boolean(),readyToClaim:z.boolean(),sourceAdmissionAllowed:z.literal(false),liveFetchAllowed:z.literal(false),clinicalUseAllowed:z.literal(false),publicRecordsImported:z.literal(0)}).strict();
export type SourceWorkerOverview=z.infer<typeof sourceWorkerOverviewSchema>;
export const sourceWorkerQuerySchema=z.object({sourceId:sourceManifestIdSchema}).strict();
