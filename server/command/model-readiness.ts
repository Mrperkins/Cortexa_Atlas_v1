import { sql } from "drizzle-orm";
import { db } from "../db.ts";
import type { AtlasRequestContext } from "../../shared/security.ts";
import { buildModelReadiness } from "../../shared/model-readiness.ts";

// Read existing model registry objects; do not invent a second registry or infer
// provider approval from a matching name/version/stage. No write/dispatch here.
export async function readModelReadiness(context: AtlasRequestContext) {
  const p = context.principal;
  if (!p.tenantId || !p.roles.includes("administrator") || !["healthcare_operations", "system_operations"].includes(p.purposeOfUse)) throw new Error("model_readiness_access_denied");
  let rows: unknown[] | null = null;
  try {
    const result = await db.execute(sql`
      SELECT id, name, model_version, workflow_version, intended_use,
        prohibited_uses, lifecycle_stage, outcome_confirmed_labels_only, production_eligible
      FROM governance_models
      WHERE tenant_id = ${p.tenantId} AND data_environment = ${context.dataEnvironment} AND synthetic = true
      ORDER BY id LIMIT 101
    `);
    rows = result.rows.map((r: any) => ({ modelId: r.id, name: r.name, modelVersion: r.model_version, workflowVersion: r.workflow_version,
      intendedUse: r.intended_use, prohibitedUses: r.prohibited_uses, stage: r.lifecycle_stage,
      outcomeConfirmedLabelsOnly: r.outcome_confirmed_labels_only, productionEligible: r.production_eligible }));
  } catch { rows = null; }
  return buildModelReadiness(context.dataEnvironment, rows);
}
