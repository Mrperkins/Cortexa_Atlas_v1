import { sql, type SQL } from "drizzle-orm";
import { evaluatePolicy, type AtlasRequestContext } from "../../shared/security.ts";
import { stableWorkflowJson } from "../../shared/continuous-workflow.ts";
import { worldDraftInputSchema, worldDraftPayloadSchema, worldDraftOverviewSchema, worldDraftVersionSchema, type WorldDraftOverview } from "../../shared/world-drafts.ts";
import { assertPrincipalDeploymentScope } from "../security/deployment-scope.ts";
import { worldEvidenceFixtures, assessWorldRecords } from "./world-evidence-preview.ts";
import type { SyntheticCommandInput } from "./commands.ts";

export const WORLD_DRAFT_EVENT = "atlas.world.synthetic_fixture_snapshot.saved.v1";
export const WORLD_DRAFT_STREAM = "world_fixture_snapshot:SYN-WORLD-DRAFT";
type Database = { execute(query: SQL): Promise<{ rows: unknown[] }> };

export function assertWorldDraftAccess(context: AtlasRequestContext, now = Date.now()): void {
  const p = context.principal;
  try { assertPrincipalDeploymentScope(p, context.dataEnvironment); }
  catch { throw new Error("world_draft_access_denied"); }
  if (!["demo", "synthetic_validation", "development"].includes(context.dataEnvironment) ||
      p.synthetic !== true || p.actorType !== "synthetic") throw new Error("world_draft_requires_synthetic");
  if (!Number.isFinite(Date.parse(p.expiresAt)) || Date.parse(p.expiresAt) <= now ||
      !Number.isFinite(Date.parse(p.issuedAt)) || Date.parse(p.issuedAt) > now ||
      [p.patientIds, p.facilityIds, p.regionIds, p.investigationIds].some(ids => !Array.isArray(ids) || ids.length !== 0) ||
      p.breakGlass || !evaluatePolicy(p, { permission: "administration:manage",
        allowedPurposes: ["healthcare_operations", "system_operations"],
        resource: { tenantId: p.tenantId, dataEnvironment: context.dataEnvironment } }).allowed) {
    throw new Error("world_draft_access_denied");
  }
}

export function prepareWorldDraft(context: AtlasRequestContext, candidate: unknown, now = Date.now()): SyntheticCommandInput {
  assertWorldDraftAccess(context, now);
  if (process.env.ATLAS_CANONICAL_WRITE !== "true") throw new Error("world_draft_write_not_enabled");
  const input = worldDraftInputSchema.parse(candidate);
  if (Date.parse(input.asOf) > now) throw new Error("world_draft_future_time_conflict");
  // Normalize times so semantically identical retries produce identical payloads.
  const asOf = new Date(input.asOf).toISOString();
  return { aggregateType: "world_fixture_snapshot", aggregateId: "SYN-WORLD-DRAFT", eventType: WORLD_DRAFT_EVENT,
    idempotencyKey: input.idempotencyKey, expectedStreamSequence: input.expectedSequence,
    payload: { policy: "synthetic_world_draft_v1", synthetic: true, savedByActorId: context.principal.actorId, asOf,
      records: worldEvidenceFixtures(context.principal.tenantId, context.dataEnvironment, asOf) } };
}

export async function readWorldDrafts(database: Database, context: AtlasRequestContext, now = Date.now()): Promise<WorldDraftOverview> {
  assertWorldDraftAccess(context, now);
  // Query the whole fixed stream, not only valid-looking payloads: a malformed
  // latest event must fail closed rather than reveal an older successful version.
  const result = await database.execute(sql`
    SELECT event_id AS "eventId", stream_sequence::float8 AS sequence, recorded_at AS "recordedAt",
      event_type AS "eventType", source_system AS "sourceSystem", actor_type AS "actorType", actor_id AS "actorId", organization_id AS "organizationId", payload
    FROM domain_events
    WHERE tenant_id = ${context.principal.tenantId} AND data_environment = ${context.dataEnvironment}
      AND stream_id = ${WORLD_DRAFT_STREAM}
    ORDER BY stream_sequence DESC LIMIT 21
  `);
  const versions = result.rows.map((candidate: any, i) => {
    const payload = worldDraftPayloadSchema.safeParse(candidate.payload);
    // Raw Drizzle SQL returns PostgreSQL timestamptz text; the typed mapper
    // and injected fixtures may return Date. Normalize only valid DB timestamps.
    const recordedMs = candidate.recordedAt instanceof Date ? candidate.recordedAt.getTime()
      : typeof candidate.recordedAt === "string" ? Date.parse(candidate.recordedAt) : NaN;
    const date = Number.isFinite(recordedMs) ? new Date(recordedMs).toISOString() : undefined;
    const meta = worldDraftVersionSchema.safeParse({ eventId: candidate.eventId, sequence: candidate.sequence, recordedAt: date, asOf: payload.success ? payload.data.asOf : "invalid" });
    if (!payload.success || !meta.success || candidate.eventType !== WORLD_DRAFT_EVENT ||
        candidate.sourceSystem !== "atlas.synthetic.command" || candidate.actorType !== "synthetic" ||
        payload.data.savedByActorId !== candidate.actorId || candidate.organizationId !== context.principal.organizationId ||
        Date.parse(meta.data.recordedAt) > now || Date.parse(meta.data.asOf) > Date.parse(meta.data.recordedAt) ||
        (i > 0 && (result.rows[i - 1] as any).sequence !== meta.data.sequence + 1) ||
        stableWorkflowJson(payload.data.records) !== stableWorkflowJson(worldEvidenceFixtures(context.principal.tenantId, context.dataEnvironment, payload.data.asOf))) {
      throw new Error("world_draft_history_not_ready");
    }
    return { meta: meta.data, payload: payload.data };
  });
  const current = versions[0];
  if (current && versions.length < 21 && versions.at(-1)!.meta.sequence !== 1) throw new Error("world_draft_history_not_ready");
  return worldDraftOverviewSchema.parse({ sourceMode: "saved_synthetic_fixture", clinicalUseAllowed: false,
    publicRecordsImported: 0, writeEnabled: process.env.ATLAS_CANONICAL_WRITE === "true",
    current: current?.meta ?? null, history: versions.slice(0, 20).map(v => v.meta), historyTruncated: versions.length > 20,
    records: current?.payload.records ?? [], fit: current ? assessWorldRecords(context, current.payload.records, new Date(now).toISOString(), current.payload.asOf) : null,
  // Assess persisted records at trusted read time, never regenerate new observations.
  } satisfies WorldDraftOverview);
}
