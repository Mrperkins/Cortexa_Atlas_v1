import { z } from "zod";
import { DATA_ENVIRONMENTS } from "./runtime.ts";
import { governedModelSchema } from "./model-governance-schema.ts";
import { LEGACY_MODEL_POLICY_VERSION, LEGACY_MODEL_PROFILES, assessLegacyModelInvocation } from "./model-policy.ts";

export const modelReadinessSchema = z.object({
  policyVersion: z.literal(LEGACY_MODEL_POLICY_VERSION), asOf: z.string().datetime(),
  dataEnvironment: z.enum(DATA_ENVIRONMENTS),
  registryScope: z.literal("synthetic_evaluation_records"),
  registryState: z.enum(["available", "unavailable", "invalid", "limited"]),
  registryModels: z.array(governedModelSchema).max(100),
  profiles: z.array(z.object({
    policyVersion: z.literal(LEGACY_MODEL_POLICY_VERSION),
    workflowId: z.enum(["reasoning_shared", "ddx_stream", "dormant_chat", "embedding_query", "embedding_document"]),
    provider: z.enum(["anthropic", "voyage"]), modelId: z.string().min(1), workflowVersion: z.string().min(1),
    dimensions: z.number().int().positive().nullable(), mounted: z.boolean(),
    registryBound: z.literal(false), productionEligible: z.literal(false), clinicalValidation: z.literal(false),
    allowed: z.boolean(), reason: z.enum(["unadmitted_development_compatibility", "registry_binding_required", "invalid_environment"]),
  }).strict()).length(5),
  productionModelUse: z.literal(false), remoteCallsPerformed: z.literal(0),
}).strict().superRefine((r, ctx) => {
  const expected = Object.keys(LEGACY_MODEL_PROFILES).map(id => assessLegacyModelInvocation(id, r.dataEnvironment));
  if (JSON.stringify(r.profiles) !== JSON.stringify(expected) || (r.registryState !== "available" && r.registryModels.length)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Model readiness does not match the runtime boundary" });
  }
});
export type ModelReadiness = z.infer<typeof modelReadinessSchema>;

export function buildModelReadiness(environment: ModelReadiness["dataEnvironment"], rows: unknown[] | null, asOf = new Date().toISOString()): ModelReadiness {
  let registryState: ModelReadiness["registryState"] = rows === null ? "unavailable" : rows.length > 100 ? "limited" : "available";
  let registryModels: ModelReadiness["registryModels"] = [];
  if (registryState === "available") {
    const parsed = z.array(governedModelSchema).safeParse(rows);
    if (parsed.success) registryModels = parsed.data; else registryState = "invalid";
  }
  return modelReadinessSchema.parse({ registryScope: "synthetic_evaluation_records", policyVersion: LEGACY_MODEL_POLICY_VERSION, asOf, dataEnvironment: environment, registryState, registryModels,
    profiles: Object.keys(LEGACY_MODEL_PROFILES).map(id => assessLegacyModelInvocation(id, environment)), productionModelUse: false, remoteCallsPerformed: 0 });
}
