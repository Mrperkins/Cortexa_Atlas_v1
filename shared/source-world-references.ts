import {z} from "zod";
import {sourceManifestIdSchema} from "./source-manifests.ts";
import {sourceWorldPinSchema} from "./source-world.ts";
const stamp=z.string().datetime({offset:true}),hash=z.string().regex(/^[a-f0-9]{64}$/);
export const sourceWorldReferenceQuerySchema=z.object({
 sourceId:sourceManifestIdSchema,eventId:z.string().regex(/^[A-Za-z0-9_-]{1,100}$/),
 sequence:z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER),
 resultHash:hash,recordId:sourceManifestIdSchema,caseId:sourceManifestIdSchema.optional(),
}).strict();
export const sourceWorldReferenceAuditSchema=z.object({
 policy:z.literal("source_world_reference_audit_v1"),evaluatedAt:stamp,
 snapshot:z.object({eventId:z.string(),sequence:z.number().int().positive(),resultHash:hash,recordId:sourceManifestIdSchema}).strict(),
 sourcePin:sourceWorldPinSchema,sourceCurrent:z.boolean(),
 regionReference:z.object({id:z.string(),updatedAt:stamp,state:z.literal("registry_match_unversioned")}).strict().nullable(),
 caseReference:z.object({id:z.string(),projectionVersion:z.number().int().positive(),sourceEventId:z.string(),sourceRecordedAt:stamp,updatedAt:stamp,historyHash:hash.optional(),state:z.literal("current_metadata_only")}).strict().nullable(),
 reasons:z.array(z.string()).min(1),clinicalUseAllowed:z.literal(false),sourceAdmissionAllowed:z.literal(false),
 patientLinkAllowed:z.literal(false),referencesFullyResolved:z.literal(false),publicRecordsImported:z.literal(0),
}).strict();
export type SourceWorldReferenceAudit=z.infer<typeof sourceWorldReferenceAuditSchema>;
