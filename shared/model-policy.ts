// Inventory and deny boundary, not model approval. Provider IDs/index space stay
// unchanged until evaluated registry bindings and clinical gates exist.
export const LEGACY_REASONING_MODEL = "claude-sonnet-4-6";
export const LEGACY_EMBEDDING_MODEL = "voyage-medical-2";
export const LEGACY_EMBEDDING_DIMENSIONS = 1024;
export const LEGACY_MODEL_POLICY_VERSION = "legacy_unbound_inference_v1";
export const LEGACY_MODEL_PROFILES = Object.freeze({
  reasoning_shared: Object.freeze({ provider: "anthropic", modelId: LEGACY_REASONING_MODEL, workflowVersion: "legacy_shared_reasoning_v1", dimensions: null, mounted: true }),
  ddx_stream: Object.freeze({ provider: "anthropic", modelId: LEGACY_REASONING_MODEL, workflowVersion: "legacy_ddx_stream_v1", dimensions: null, mounted: true }),
  dormant_chat: Object.freeze({ provider: "anthropic", modelId: LEGACY_REASONING_MODEL, workflowVersion: "legacy_unmounted_chat_v1", dimensions: null, mounted: false }),
  embedding_query: Object.freeze({ provider: "voyage", modelId: LEGACY_EMBEDDING_MODEL, workflowVersion: "legacy_embedding_query_v1", dimensions: LEGACY_EMBEDDING_DIMENSIONS, mounted: true }),
  embedding_document: Object.freeze({ provider: "voyage", modelId: LEGACY_EMBEDDING_MODEL, workflowVersion: "legacy_embedding_document_v1", dimensions: LEGACY_EMBEDDING_DIMENSIONS, mounted: true }),
});
export type LegacyModelWorkflow = keyof typeof LEGACY_MODEL_PROFILES;

export function assessLegacyModelInvocation(workflow: string, environment: string) {
  if (!Object.hasOwn(LEGACY_MODEL_PROFILES, workflow)) throw new Error("unknown_model_workflow");
  const profile = LEGACY_MODEL_PROFILES[workflow as LegacyModelWorkflow];
  const development = ["demo", "synthetic_validation", "development"].includes(environment);
  const known = development || ["staging", "production"].includes(environment);
  return { policyVersion: LEGACY_MODEL_POLICY_VERSION, workflowId: workflow as LegacyModelWorkflow, ...profile,
    registryBound: false as const, productionEligible: false as const, clinicalValidation: false as const,
    allowed: development, reason: development ? "unadmitted_development_compatibility" as const : known ? "registry_binding_required" as const : "invalid_environment" as const };
}
