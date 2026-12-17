import { z } from "zod";
import { worldDraftVersionSchema } from "./world-drafts.ts";
const eventId = z.string().regex(/^[A-Za-z0-9_-]{1,100}$/);
export const worldReferencePinSchema = z.object({ eventId, sequence: z.number().int().positive().max(Number.MAX_SAFE_INTEGER) }).strict();
export const worldReferenceQuerySchema = z.object({ eventId, sequence: z.string().regex(/^[1-9][0-9]{0,15}$/).transform(Number).refine(Number.isSafeInteger) }).strict();
export const worldReferenceEdgeSchema = z.object({
  fromId: z.string().min(1).max(160), relation: z.enum(["source", "region", "boundary", "case", "place", "evidence", "forecast_input", "card", "clinical_review", "model_validation", "permit", "release", "supersedes"]),
  targetId: z.string().min(1).max(160).nullable(),
  state: z.enum(["snapshot_match", "registry_match_unversioned", "declaration_match_unreviewed", "unavailable"]),
  reasons: z.array(z.string().min(1).max(100)).min(1).max(20),
  declarationPin: z.object({eventId:z.string(),sequence:z.number().int().positive(),manifestHash:z.string().regex(/^[a-f0-9]{64}$/)}).strict().nullable().default(null),
  targetVersion: z.object({ eventId, sequence: z.number().int().positive().max(Number.MAX_SAFE_INTEGER), sourceVersion: z.string().min(1), rawSnapshotHash: z.string().regex(/^[a-f0-9]{64}$/) }).strict().nullable(),
}).strict();
export type WorldReferenceEdge = z.infer<typeof worldReferenceEdgeSchema>;
export const worldReferenceAuditSchema = z.object({
  policy: z.literal("world_reference_audit_v1"), sourceMode: z.literal("saved_synthetic_fixture"),
  snapshot: worldDraftVersionSchema, evaluatedAt: z.string().datetime({offset:true}),
  clinicalUseAllowed: z.literal(false), sourceAdmissionAllowed: z.literal(false),
  referencesFullyResolved: z.literal(false), publicRecordsImported: z.literal(0),
  edges: z.array(worldReferenceEdgeSchema).max(1000), limitations: z.array(z.string()).min(1),
}).strict();
export type WorldReferenceAudit = z.infer<typeof worldReferenceAuditSchema>;
