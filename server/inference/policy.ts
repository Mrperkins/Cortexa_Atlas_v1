import { assessLegacyModelInvocation, type LegacyModelWorkflow } from "../../shared/model-policy.ts";
import { DATA_ENVIRONMENTS } from "../../shared/runtime.ts";
import { getRuntimeInfo } from "../safety/truth.ts";

/** Environment is server-owned, never selected by a request or model. Existing
 * synthetic registry rows do not bind/approve any remote provider invocation.
 */
export function assertLegacyModelInvocation(workflow: LegacyModelWorkflow) {
  const configured = process.env.ATLAS_DATA_ENVIRONMENT;
  const environment = configured && !DATA_ENVIRONMENTS.includes(configured as any) ? "invalid" : getRuntimeInfo().dataEnvironment;
  const decision = assessLegacyModelInvocation(workflow, environment);
  if (!decision.allowed) throw new Error("model_admission_unavailable");
  return decision;
}
