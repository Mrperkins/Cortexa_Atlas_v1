import { sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import type { AtlasRequestContext } from "../../shared/security.ts";
import type { ReputationReconciliation } from "../../shared/reputation-reconciliation.ts";
import { assertSyntheticActorLinkAccess } from "./clinician-actor-links.ts";

type Database = { execute(query: SQL): Promise<{ rows: unknown[] }> };
type CanonicalReader = (context: AtlasRequestContext, asOf: string) => Promise<Record<string, unknown>[]>;
const sourceId = z.string().min(1);
const currentSchema = z.object({
  clinicianId: sourceId, synthetic: z.literal(true),
  reputation: z.object({ policy: z.literal("verified_outcomes_v1"),
    score: z.number().int().positive().nullable(), evidenceIds: z.array(sourceId), sourceEventIds: z.array(sourceId),
  }).superRefine((value, ctx) => {
    if ((value.score === null) !== (value.evidenceIds.length === 0) ||
        value.evidenceIds.length !== value.sourceEventIds.length ||
        new Set(value.sourceEventIds).size !== value.sourceEventIds.length) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Inconsistent evidence snapshot" });
    }
  }),
});

// Deliberately no historical identity join, replacement calculation or write.
// Similar names/IDs cannot establish that legacy and canonical people match.
export async function readReputationReconciliation(database: Database, context: AtlasRequestContext,
  readCanonical: CanonicalReader): Promise<ReputationReconciliation> {
  assertSyntheticActorLinkAccess(context);
  const calculatedAt = new Date().toISOString();
  const result = await database.execute(sql`
    SELECT id, reputation_score FROM specialists
    WHERE tenant_id = ${context.principal.tenantId}
      AND data_environment = ${context.dataEnvironment}
    ORDER BY id LIMIT 201
  `);
  const current = await readCanonical(context, calculatedAt);
  const limit = 200;
  return {
    policy: "reputation_reconciliation_dry_run_v1", calculatedAt,
    historicalReconstruction: "unavailable_without_reviewed_lineage",
    legacy: result.rows.slice(0, limit).map(raw => {
      const row = raw as Record<string, unknown>;
      const parsedId = sourceId.safeParse(row.id);
      if (!parsedId.success) throw new Error("reputation_reconciliation_source_unavailable");
      const specialistId = parsedId.data;
      const valid = typeof row.reputation_score === "number" && Number.isSafeInteger(row.reputation_score) && row.reputation_score >= 0;
      return { specialistId, storedScore: valid ? row.reputation_score as number : null,
        valueState: valid ? "recorded_unverified" : "invalid_unavailable",
        replacementScore: null, disposition: "preserve_unresolved" };
    }),
    currentSyntheticEvidence: current.slice(0, limit).map(raw => {
      const parsed = currentSchema.safeParse(raw);
      if (!parsed.success) throw new Error("reputation_reconciliation_source_unavailable");
      const value = parsed.data;
      return { clinicianId: value.clinicianId, score: value.reputation.score,
        evidenceIds: value.reputation.evidenceIds, sourceEventIds: value.reputation.sourceEventIds };
    }),
    truncated: { legacy: result.rows.length > limit, currentSyntheticEvidence: current.length > limit },
    changesApplied: false, identityMappingEstablished: false, clinicalRoutingAllowed: false,
  };
}
