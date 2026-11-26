import { z } from "zod";
const syntheticId = z.string().trim().regex(/^SYN-[A-Za-z0-9._:-]{1,120}$/);

export const MODEL_LIFECYCLE_STAGES = [
  "registered",
  "offline_evaluation",
  "retrospective_evaluation",
  "shadow",
  "reviewer_only",
  "canary",
  "approved",
  "disabled",
  "rolled_back",
] as const;
export type ModelLifecycleStage = (typeof MODEL_LIFECYCLE_STAGES)[number];

export const governedModelSchema = z.object({
  modelId: syntheticId,
  name: z.string().trim().min(1).max(160),
  modelVersion: z.string().trim().min(1).max(80),
  workflowVersion: z.string().trim().min(1).max(80),
  intendedUse: z.string().trim().min(10).max(2_000),
  prohibitedUses: z.array(z.string().trim().min(1).max(500)).min(1).max(30),
  stage: z.enum(MODEL_LIFECYCLE_STAGES),
  outcomeConfirmedLabelsOnly: z.literal(true),
  productionEligible: z.literal(false),
}).strict();

