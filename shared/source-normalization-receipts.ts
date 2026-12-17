import {z} from "zod";
import {sourceNormalizationInputSchema,sourceNormalizationPreviewSchema} from "./source-normalization.ts";
import {sourceManifestIdSchema} from "./source-manifests.ts";
const hash=z.string().regex(/^[a-f0-9]{64}$/),stamp=z.string().datetime({offset:true});
export const normalizationReceiptInputSchema=sourceNormalizationInputSchema.extend({
 idempotencyKey:z.string().regex(/^source-normalization-[A-Za-z0-9-]{8,100}$/),expectedReceiptSequence:z.number().int().min(0).max(Number.MAX_SAFE_INTEGER-1),
}).strict();
export type NormalizationReceiptInput=z.infer<typeof normalizationReceiptInputSchema>;
export const normalizationReceiptPayloadSchema=z.object({
 policy:z.literal("synthetic_normalization_receipt_v1"),synthetic:z.literal(true),actorId:z.string().min(1).max(100),request:normalizationReceiptInputSchema,requestHash:hash,
 preview:sourceNormalizationPreviewSchema,resultHash:hash,sourceAdmissionAllowed:z.literal(false),liveFetchAllowed:z.literal(false),clinicalUseAllowed:z.literal(false),
}).strict();
export const normalizationReceiptVersionSchema=z.object({eventId:z.string().regex(/^[A-Za-z0-9_-]{1,100}$/),sequence:z.number().int().positive().max(Number.MAX_SAFE_INTEGER),recordedAt:stamp,actorId:z.string(),requestHash:hash,resultHash:hash,preview:sourceNormalizationPreviewSchema}).strict();
export const normalizationReceiptQuerySchema=z.object({sourceId:sourceManifestIdSchema}).strict();
export const normalizationReceiptOverviewSchema=z.object({sourceMode:z.literal("saved_synthetic_normalization"),sourceId:sourceManifestIdSchema,writeEnabled:z.boolean(),sourceAdmissionAllowed:z.literal(false),liveFetchAllowed:z.literal(false),clinicalUseAllowed:z.literal(false),publicRecordsImported:z.literal(0),
 current:normalizationReceiptVersionSchema.nullable(),history:z.array(normalizationReceiptVersionSchema).max(20),historyTruncated:z.boolean(),currentFixtureFit:z.boolean(),reasons:z.array(z.string()).min(1).max(10),
}).strict();
export type NormalizationReceiptOverview=z.infer<typeof normalizationReceiptOverviewSchema>;
