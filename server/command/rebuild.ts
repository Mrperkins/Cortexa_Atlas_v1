import {reduceCanonicalEventWithHistory as reduceCanonicalEvent} from "./case-history-reducer.ts";
import { createHash, randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import type { AtlasRequestContext } from "../../shared/security.ts";
import type {
  EventProvenance,
  VerificationState,
} from "../../shared/schema.ts";
import { stableWorkflowJson } from "../../shared/continuous-workflow.ts";
import { db } from "../db.ts";
import {
  recordSecurityAudit,
  recordSecurityAuditInTransaction,
} from "../security/audit.ts";
import {
  COMMAND_PROJECTOR_NAME,
} from "./projector.ts";
import {
  emptyCanonicalProjectionState,
  type CanonicalProjectionEvent,
  type CanonicalProjectionState,
} from "./reducer.ts";

interface StoredDomainEvent {
  event_id: string;
  event_position: string | number;
  tenant_id: string;
  organization_id: string;
  data_environment: CanonicalProjectionEvent["dataEnvironment"];
  stream_id: string;
  stream_sequence: string | number;
  event_type: string;
  actor_id: string;
  occurred_at: string | Date;
  recorded_at: string | Date;
  provenance: EventProvenance;
  verification: VerificationState;
  confidence: number | null;
  payload: Record<string, unknown>;
}

const COLLECTION_TABLES: Array<[
  keyof CanonicalProjectionState,
  string,
]> = [
  ["facilities", "facilities"],
  ["patients", "patients"],
  ["encounters", "encounters"],
  ["observations", "observations"],
  ["diagnosisAssertions", "diagnosis_assertions"],
  ["cases", "canonical_cases"],
  ["signals", "clinical_signals"],
  ["investigations", "investigations"],
  ["hypotheses", "investigation_hypotheses"],
  ["contributions", "investigation_contributions"],
  ["decisions", "investigation_decisions"],
  ["outcomes", "investigation_outcomes"],
  ["reanalysisRuns", "cold_case_reanalysis_runs"],
  ["actions", "command_actions"],
  ["savedViews", "saved_views"],
  ["subscriptions", "subscriptions"],
];

function projectionChecksum(value: unknown): string {
  return createHash("sha256")
    .update(stableWorkflowJson(value))
    .digest("hex");
}

export async function rebuildSyntheticProjection(
  context: AtlasRequestContext,
): Promise<Record<string, unknown>> {
  if (process.env.ATLAS_WAVE2_PROJECTION_REBUILD !== "true") {
    throw new Error("ATLAS_WAVE2_PROJECTION_REBUILD_not_enabled");
  }
  if (
    !context.principal.synthetic ||
    context.dataEnvironment === "production" ||
    context.dataEnvironment === "staging"
  ) {
    throw new Error("projection_rebuild_requires_synthetic_nonproduction_scope");
  }
  const generationId = `SYN-GENERATION-${randomUUID()}`;
  const startedAt = new Date();
  await db.execute(sql`
    INSERT INTO projection_generations (
      id,
      tenant_id,
      data_environment,
      projector_name,
      projector_version,
      status,
      started_at,
      synthetic
    ) VALUES (
      ${generationId},
      ${context.principal.tenantId},
      ${context.dataEnvironment},
      ${COMMAND_PROJECTOR_NAME},
      2,
      'building',
      ${startedAt.toISOString()},
      true
    )
  `);
  try {
    const result = await db.execute(sql`
      SELECT
        event_id,
        event_position,
        tenant_id,
        organization_id,
        data_environment,
        stream_id,
        stream_sequence,
        event_type,
        actor_id,
        occurred_at,
        recorded_at,
        provenance,
        verification,
        confidence,
        payload
      FROM domain_events
      WHERE tenant_id = ${context.principal.tenantId}
        AND data_environment = ${context.dataEnvironment}
        AND event_type LIKE 'atlas.command.%'
      ORDER BY event_position
    `);
    const storedEvents = result.rows as unknown as StoredDomainEvent[];
    const positionByEventId = new Map<string, number>();
    const state = storedEvents.reduce((current, event) => {
      // PostgreSQL bigint columns arrive as strings through raw SQL. Keep the
      // canonical reducer numeric without accepting lossy or invalid sequences.
      const sequence = Number(event.stream_sequence);
      if (!Number.isSafeInteger(sequence) || sequence < 1) {
        throw new Error("projection_stream_sequence_invalid");
      }
      positionByEventId.set(event.event_id, Number(event.event_position));
      return reduceCanonicalEvent(current, {
        eventId: event.event_id,
        tenantId: event.tenant_id,
        organizationId: event.organization_id,
        dataEnvironment: event.data_environment,
        streamId: event.stream_id,
        streamSequence: sequence,
        eventType: event.event_type,
        actorId: event.actor_id,
        occurredAt: new Date(event.occurred_at),
        recordedAt: new Date(event.recorded_at),
        provenance: event.provenance,
        verification: event.verification,
        confidence: event.confidence,
        payload: event.payload,
      });
    }, emptyCanonicalProjectionState());

    let rowCount = 0;
    await db.transaction(async tx => {
      for (const [collectionName] of COLLECTION_TABLES) {
        const collection = state[collectionName];
        for (const [objectId, payload] of Object.entries(collection)) {
          const sourceEventId = String(payload.sourceEventId ?? "");
          const sourcePosition = positionByEventId.get(sourceEventId);
          if (!sourceEventId || sourcePosition === undefined) {
            throw new Error(
              `projection_generation_source_event_missing:${collectionName}:${objectId}`,
            );
          }
          await tx.execute(sql`
            INSERT INTO projection_generation_rows (
              generation_id,
              tenant_id,
              data_environment,
              object_type,
              object_id,
              payload,
              source_event_id,
              source_event_position
            ) VALUES (
              ${generationId},
              ${context.principal.tenantId},
              ${context.dataEnvironment},
              ${String(collectionName)},
              ${objectId},
              ${JSON.stringify(payload)}::jsonb,
              ${sourceEventId},
              ${sourcePosition}
            )
          `);
          rowCount += 1;
        }
      }
    });

    const liveCountsResult = await db.execute(sql`
      SELECT jsonb_build_object(
        'facilities', (SELECT COUNT(*) FROM facilities
          WHERE tenant_id = ${context.principal.tenantId}
            AND data_environment = ${context.dataEnvironment}),
        'patients', (SELECT COUNT(*) FROM patients
          WHERE tenant_id = ${context.principal.tenantId}
            AND data_environment = ${context.dataEnvironment}),
        'encounters', (SELECT COUNT(*) FROM encounters
          WHERE tenant_id = ${context.principal.tenantId}
            AND data_environment = ${context.dataEnvironment}),
        'observations', (SELECT COUNT(*) FROM observations
          WHERE tenant_id = ${context.principal.tenantId}
            AND data_environment = ${context.dataEnvironment}),
        'diagnosisAssertions', (SELECT COUNT(*) FROM diagnosis_assertions
          WHERE tenant_id = ${context.principal.tenantId}
            AND data_environment = ${context.dataEnvironment}),
        'cases', (SELECT COUNT(*) FROM canonical_cases
          WHERE tenant_id = ${context.principal.tenantId}
            AND data_environment = ${context.dataEnvironment}),
        'signals', (SELECT COUNT(*) FROM clinical_signals
          WHERE tenant_id = ${context.principal.tenantId}
            AND data_environment = ${context.dataEnvironment}),
        'investigations', (SELECT COUNT(*) FROM investigations
          WHERE tenant_id = ${context.principal.tenantId}
            AND data_environment = ${context.dataEnvironment}),
        'hypotheses', (SELECT COUNT(*) FROM investigation_hypotheses
          WHERE tenant_id = ${context.principal.tenantId}
            AND data_environment = ${context.dataEnvironment}),
        'contributions', (SELECT COUNT(*) FROM investigation_contributions
          WHERE tenant_id = ${context.principal.tenantId}
            AND data_environment = ${context.dataEnvironment}),
        'decisions', (SELECT COUNT(*) FROM investigation_decisions
          WHERE tenant_id = ${context.principal.tenantId}
            AND data_environment = ${context.dataEnvironment}),
        'outcomes', (SELECT COUNT(*) FROM investigation_outcomes
          WHERE tenant_id = ${context.principal.tenantId}
            AND data_environment = ${context.dataEnvironment}),
        'reanalysisRuns', (SELECT COUNT(*) FROM cold_case_reanalysis_runs
          WHERE tenant_id = ${context.principal.tenantId}
            AND data_environment = ${context.dataEnvironment}),
        'actions', (SELECT COUNT(*) FROM command_actions
          WHERE tenant_id = ${context.principal.tenantId}
            AND data_environment = ${context.dataEnvironment}),
        'savedViews', (SELECT COUNT(*) FROM saved_views
          WHERE tenant_id = ${context.principal.tenantId}
            AND data_environment = ${context.dataEnvironment}),
        'subscriptions', (SELECT COUNT(*) FROM subscriptions
          WHERE tenant_id = ${context.principal.tenantId}
            AND data_environment = ${context.dataEnvironment})
      ) AS counts
    `);
    const liveCounts = (
      liveCountsResult.rows[0] as { counts: Record<string, number | string> }
    ).counts;
    const rebuiltCounts = Object.fromEntries(
      COLLECTION_TABLES.map(([name]) => [
        name,
        Object.keys(state[name]).length,
      ]),
    );
    const countMismatches = Object.keys(rebuiltCounts)
      .filter(
        key => Number(liveCounts[key] ?? 0) !== Number(rebuiltCounts[key]),
      )
      .map(key => ({
        objectType: key,
        live: Number(liveCounts[key] ?? 0),
        rebuilt: Number(rebuiltCounts[key]),
      }));
    const lastEventPosition =
      storedEvents.length > 0
        ? Number(storedEvents.at(-1)?.event_position)
        : null;
    const checksum = projectionChecksum(state);
    const parityReport = {
      pass: countMismatches.length === 0,
      liveCounts,
      rebuiltCounts,
      countMismatches,
      sourceCommandEventCount: storedEvents.length,
      sourceLastEventPosition: lastEventPosition,
      legacyCapabilityParity: {
        status: "machine_contract_required",
        contract: "docs/atlas-command/ATLAS_CAPABILITY_CONTRACT.json",
        note:
          "Legacy UI/API behavior remains outside the canonical projection swap and is protected by the no-loss capability contract.",
      },
    };
    await db.execute(sql`
      UPDATE projection_generations
      SET
        status = ${parityReport.pass ? "ready" : "parity_failed"},
        completed_at = NOW(),
        source_last_event_position = ${lastEventPosition},
        row_count = ${rowCount},
        checksum = ${checksum},
        parity_report = ${JSON.stringify(parityReport)}::jsonb,
        updated_at = NOW()
      WHERE tenant_id = ${context.principal.tenantId}
        AND data_environment = ${context.dataEnvironment}
        AND id = ${generationId}
    `);
    await recordSecurityAudit(context, {
      action: "projection.rebuild",
      resourceType: "projection_generation",
      resourceId: generationId,
      decision: parityReport.pass ? "allow" : "deny",
      reason: parityReport.pass
        ? "parallel_rebuild_matches_live_projection_counts"
        : "parallel_rebuild_parity_failed",
      metadata: {
        checksum,
        rowCount,
        countMismatches,
        sourceLastEventPosition: lastEventPosition,
      },
    });
    return {
      generationId,
      status: parityReport.pass ? "ready" : "parity_failed",
      checksum,
      rowCount,
      parityReport,
    };
  } catch (error) {
    const reason =
      error instanceof Error ? error.message.slice(0, 1_000) : "rebuild_failed";
    await db.execute(sql`
      UPDATE projection_generations
      SET
        status = 'failed',
        completed_at = NOW(),
        parity_report = ${JSON.stringify({ pass: false, reason })}::jsonb,
        updated_at = NOW()
      WHERE tenant_id = ${context.principal.tenantId}
        AND data_environment = ${context.dataEnvironment}
        AND id = ${generationId}
    `);
    throw error;
  }
}

export async function activateProjectionGeneration(
  context: AtlasRequestContext,
  generationId: string,
): Promise<Record<string, unknown>> {
  if (
    !context.principal.synthetic ||
    context.dataEnvironment === "production" ||
    context.dataEnvironment === "staging"
  ) {
    throw new Error("projection_generation_activation_requires_synthetic_scope");
  }
  return db.transaction(async tx => {
    const generationResult = await tx.execute(sql`
      SELECT
        status,
        source_last_event_position,
        parity_report,
        checksum
      FROM projection_generations
      WHERE tenant_id = ${context.principal.tenantId}
        AND data_environment = ${context.dataEnvironment}
        AND id = ${generationId}
      FOR UPDATE
    `);
    const generation = generationResult.rows[0] as
      | Record<string, unknown>
      | undefined;
    if (!generation) throw new Error("projection_generation_not_found");
    if (
      generation.status !== "ready" ||
      !generation.parity_report ||
      typeof generation.parity_report !== "object" ||
      (generation.parity_report as Record<string, unknown>).pass !== true
    ) {
      throw new Error("projection_generation_not_ready");
    }
    const headResult = await tx.execute(sql`
      SELECT MAX(event_position) AS event_position
      FROM domain_events
      WHERE tenant_id = ${context.principal.tenantId}
        AND data_environment = ${context.dataEnvironment}
        AND event_type LIKE 'atlas.command.%'
    `);
    const currentHead = Number(
      (headResult.rows[0] as Record<string, unknown>).event_position ?? 0,
    );
    if (currentHead !== Number(generation.source_last_event_position ?? 0)) {
      throw new Error("projection_generation_stale");
    }
    await tx.execute(sql`
      UPDATE projection_generations
      SET
        status = CASE WHEN id = ${generationId} THEN 'active' ELSE
          CASE WHEN status = 'active' THEN 'superseded' ELSE status END
        END,
        activated_at = CASE WHEN id = ${generationId} THEN NOW() ELSE activated_at END,
        activated_by = CASE
          WHEN id = ${generationId} THEN ${context.principal.actorId}
          ELSE activated_by
        END,
        updated_at = NOW()
      WHERE tenant_id = ${context.principal.tenantId}
        AND data_environment = ${context.dataEnvironment}
        AND projector_name = ${COMMAND_PROJECTOR_NAME}
    `);
    await tx.execute(sql`
      INSERT INTO projection_aliases (
        tenant_id,
        data_environment,
        projector_name,
        active_generation_id,
        updated_at
      ) VALUES (
        ${context.principal.tenantId},
        ${context.dataEnvironment},
        ${COMMAND_PROJECTOR_NAME},
        ${generationId},
        NOW()
      )
      ON CONFLICT (tenant_id, data_environment, projector_name)
      DO UPDATE SET
        active_generation_id = EXCLUDED.active_generation_id,
        updated_at = NOW()
    `);
    const auditId = await recordSecurityAuditInTransaction(tx, context, {
      action: "projection.generation.activate",
      resourceType: "projection_generation",
      resourceId: generationId,
      decision: "allow",
      reason: "atomic_alias_swap_after_current_head_parity",
      metadata: {
        currentHead,
        checksum: generation.checksum,
      },
    });
    return {
      generationId,
      status: "active",
      currentHead,
      auditId,
      atomicAliasSwap: true,
    };
  });
}
