import {z} from "zod";
import {investigationCasePlaceQuerySchema,investigationCasePlaceSchema} from "./investigation-case-place.ts";
export const CONTEXT_REFERENCE_SAVED="atlas.context.investigation_reference.saved.v1";
export const CONTEXT_REFERENCE_WITHDRAWN="atlas.context.investigation_reference.withdrawn.v1";
const id=z.string().min(1).max(100),hash=z.string().regex(/^[a-f0-9]{64}$/);
export const contextReferenceIdSchema=z.string().regex(/^SYN-CONTEXT-REF-[a-f0-9-]{36}$/);
const common={referenceId:contextReferenceIdSchema,investigationId:investigationCasePlaceQuerySchema.shape.investigationId};
export const saveContextReferenceSchema=z.object({...common,operation:z.literal("save"),query:investigationCasePlaceQuerySchema,observationHash:hash}).strict().superRefine((v,c)=>{if(v.investigationId!==v.query.investigationId)c.addIssue({code:"custom",message:"Investigation mismatch"});});
export const withdrawContextReferenceSchema=z.object({...common,operation:z.literal("withdraw"),reason:z.literal("operator_withdrawal")}).strict();
export const contextReferenceWriteSchema=z.discriminatedUnion("operation",[saveContextReferenceSchema,withdrawContextReferenceSchema]);
export const contextReferenceQuerySchema=z.object({...common,investigationEventId:investigationCasePlaceQuerySchema.shape.investigationEventId,investigationSequence:investigationCasePlaceQuerySchema.shape.investigationSequence}).strict();
const scope=z.object({tenantId:id,organizationId:id,dataEnvironment:z.enum(["demo","synthetic_validation","development"])}).strict();
export const contextReferencePayloadSchema=z.object({policy:z.literal("synthetic_investigation_context_reference_v1"),synthetic:z.literal(true),actorId:id,scope,request:saveContextReferenceSchema,requestHash:hash,pins:z.object({openingEventId:id,caseLinkId:id,captureEventId:id,observationHash:hash,observedAt:z.string().datetime(),captureRecordedAt:z.string().datetime()}).strict(),referenceHash:hash}).strict();
export const contextReferenceWithdrawalSchema=z.object({policy:z.literal("synthetic_investigation_context_withdrawal_v1"),synthetic:z.literal(true),actorId:id,scope,request:withdrawContextReferenceSchema,savedEventId:id,referenceHash:hash}).strict();
export const contextReferenceViewSchema=z.object({policy:z.literal("synthetic_investigation_context_reference_view_v1"),referenceId:contextReferenceIdSchema,investigationId:common.investigationId,caseId:investigationCasePlaceQuerySchema.shape.caseId,snapshotId:investigationCasePlaceQuerySchema.shape.snapshotId,savedEventId:id,savedAt:z.string().datetime(),referenceHash:hash,savedInvestigationEventId:id,savedInvestigationSequence:z.number().int().positive(),observedAt:z.string().datetime(),withdrawalEventId:id.nullable(),state:z.enum(["current_context_available","withheld_current_dependencies_unavailable","withdrawn"]),current:investigationCasePlaceSchema.nullable(),replayed:z.boolean(),evidenceAttached:z.literal(false),hypothesisSupportEstablished:z.literal(false),outcomeCreditAllowed:z.literal(false),clinicalUseAllowed:z.literal(false),patientLinkAllowed:z.literal(false)}).strict().superRefine((v,c)=>{if((v.state==="withdrawn")!==(v.withdrawalEventId!==null)||v.state==="withdrawn"&&v.current!==null||v.state!=="withdrawn"&&!v.current||v.current&&(v.current.query.caseId!==v.caseId||v.current.query.snapshotId!==v.snapshotId||v.current.query.investigationId!==v.investigationId||(v.state==="current_context_available")!==(v.current.observation.context!==null)))c.addIssue({code:"custom",message:"Reference state/pins mismatch"});});
export type ContextReferenceView=z.infer<typeof contextReferenceViewSchema>;
export const contextReferenceAckSchema=z.object({referenceId:contextReferenceIdSchema,investigationId:common.investigationId,operation:z.enum(["save","withdraw"]),eventId:id,replayed:z.boolean(),withdrawn:z.boolean(),evidenceAttached:z.literal(false),hypothesisSupportEstablished:z.literal(false),outcomeCreditAllowed:z.literal(false),clinicalUseAllowed:z.literal(false)}).strict();

export const contextReferenceDiscoveryQuerySchema=investigationCasePlaceQuerySchema.omit({snapshotId:true}).extend({
 after:contextReferenceIdSchema.optional(),
 limit:z.union([z.number(),z.string().regex(/^(?:[1-9]|10)$/).transform(Number)]).pipe(z.number().int().min(1).max(10)).default(10),
}).strict();
export const contextReferenceDiscoverySchema=z.object({
 policy:z.literal("synthetic_investigation_context_reference_discovery_v1"),query:contextReferenceDiscoveryQuerySchema,
 evaluatedAt:z.string().datetime(),rows:z.array(z.object({referenceId:contextReferenceIdSchema,savedEventId:id,savedAt:z.string().datetime(),observedAt:z.string().datetime(),state:z.enum(["current_context_available","withheld_current_dependencies_unavailable","withdrawn"])}).strict()).max(10),
 nextCursor:contextReferenceIdSchema.nullable(),evidenceAttached:z.literal(false),hypothesisSupportEstablished:z.literal(false),outcomeCreditAllowed:z.literal(false),clinicalUseAllowed:z.literal(false),
}).strict().superRefine((v,c)=>{if(v.rows.length>v.query.limit||new Set(v.rows.map(r=>r.referenceId)).size!==v.rows.length||v.rows.some((r,i)=>r.referenceId<=(i?v.rows[i-1].referenceId:v.query.after??""))||v.nextCursor!==null&&(v.nextCursor<=(v.query.after??"")||v.rows.some(r=>r.referenceId>v.nextCursor!)))c.addIssue({code:"custom",message:"Discovery order/cursor mismatch"});});
export type ContextReferenceDiscovery=z.infer<typeof contextReferenceDiscoverySchema>;
