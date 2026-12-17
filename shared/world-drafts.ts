import { z } from "zod";
import { worldRecordSchema, worldPreviewResponseSchema } from "./world-evidence.ts";

// No caller-supplied source records, actor, tenant, rights or clinical assertions.
export const worldDraftInputSchema = z.object({
  idempotencyKey: z.string().regex(/^world-draft-[A-Za-z0-9-]{8,100}$/),
  expectedSequence: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  asOf: z.string().datetime({ offset: true }),
}).strict();
export type WorldDraftInput = z.infer<typeof worldDraftInputSchema>;
export const worldDraftPayloadSchema = z.object({
  policy: z.literal("synthetic_world_draft_v1"), synthetic: z.literal(true),
  savedByActorId: z.string().min(1).max(100),
  asOf: z.string().datetime({ offset: true }),
  records: z.array(worldRecordSchema).length(10),
}).strict();
export const worldDraftVersionSchema = z.object({
  eventId: z.string().min(1), sequence: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  recordedAt: z.string().datetime({ offset: true }), asOf: z.string().datetime({ offset: true }),
}).strict();
export const worldDraftOverviewSchema = z.object({
  sourceMode: z.literal("saved_synthetic_fixture"), clinicalUseAllowed: z.literal(false),
  publicRecordsImported: z.literal(0), writeEnabled: z.boolean(),
  current: worldDraftVersionSchema.nullable(), history: z.array(worldDraftVersionSchema).max(20),
  historyTruncated: z.boolean(), records: z.array(worldRecordSchema).max(10),
  fit: worldPreviewResponseSchema.nullable(),
}).strict();
export type WorldDraftOverview = z.infer<typeof worldDraftOverviewSchema>;
