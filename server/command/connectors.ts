import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import type { AtlasRequestContext } from "../../shared/security.ts";
import {
  classifyInboxCollision,
  connectorBatchSchema,
  connectorManifestSchema,
  workflowFingerprint,
  type ConnectorBatch,
  type ConnectorClinicalEvent,
  type ConnectorManifest,
} from "../../shared/continuous-workflow.ts";
import { getClinicalConcept } from "../../shared/clinical-concepts.ts";
import { db } from "../db.ts";
import {
  appendSyntheticCommand,
  assertCommandWriteEnabled,
} from "./commands.ts";

interface ConnectorRecord {
  id: string;
  connector_key: string;
  state: string;
  authenticated: boolean;
  synthetic: boolean;
  manifest: ConnectorManifest;
}

export interface ConnectorBatchResult {
  syncRunId: string;
  batchId: string;
  status: "completed" | "completed_with_conflicts" | "duplicate_batch";
  receivedCount: number;
  acceptedCount: number;
  duplicateCount: number;
  conflictCount: number;
  rejectedCount: number;
  canonicalEventIds: string[];
  limitations: string[];
}

function assertWave2SyntheticIngest(context: AtlasRequestContext): void {
  assertCommandWriteEnabled(context);
  if (process.env.ATLAS_WAVE2_SYNTHETIC_INGEST !== "true") {
    throw new Error("ATLAS_WAVE2_SYNTHETIC_INGEST_not_enabled");
  }
  if (
    context.dataEnvironment === "production" ||
    context.dataEnvironment === "staging"
  ) {
    throw new Error("wave2_connector_ingest_forbidden_in_production_like_environment");
  }
}

function syntheticId(prefix: string): string {
  return `SYN-${prefix}-${randomUUID()}`;
}

function commandDefinition(event: ConnectorClinicalEvent): {
  aggregateType: string;
  eventType: string;
  payload: Record<string, unknown>;
  verification: "source_verified" | "unverified";
  confidence?: number;
} {
  switch (event.kind) {
    case "facility":
      return {
        aggregateType: "facility",
        eventType: "atlas.command.facility.registered.v1",
        verification: "source_verified",
        payload: {
          facilityId: event.resourceId,
          displayName: event.payload.displayName,
          facilityType: event.payload.facilityType,
          status: event.payload.status,
          location: {
            countryCode: event.payload.countryCode,
            regionIds: [event.payload.regionId],
            geometryRef: event.payload.locationId,
          },
          geographicPrecision: event.payload.geographicPrecision,
          capabilities: event.payload.capabilities,
        },
      };
    case "patient":
      return {
        aggregateType: "patient",
        eventType: "atlas.command.patient.registered.v1",
        verification: "unverified",
        payload: {
          patientId: event.resourceId,
          pseudonym: event.payload.pseudonym,
          demographics: {
            ageBand: event.payload.demographics.ageBand ?? "unknown",
            biologicalSex:
              event.payload.demographics.biologicalSex ?? "unknown",
            pregnancy: "unknown",
          },
          linkageState: event.payload.linkageState,
        },
      };
    case "encounter":
      return {
        aggregateType: "encounter",
        eventType: "atlas.command.encounter.recorded.v1",
        verification: "source_verified",
        payload: {
          encounterId: event.resourceId,
          patientId: event.payload.patientId,
          facilityId: event.facilityId,
          encounterType: event.payload.encounterType,
          encounterClass:
            event.payload.encounterClass === "ed"
              ? "emergency_department"
              : event.payload.encounterClass === "icu"
                ? "inpatient"
                : event.payload.encounterClass,
          status: event.payload.status,
          serviceLine: event.payload.serviceLine,
          startedAt: event.payload.startedAt,
          endedAt: event.payload.endedAt,
          sourceId: event.facilityId,
        },
      };
    case "observation": {
      const concept = getClinicalConcept(event.payload.phenotypeConceptId);
      if (!concept || concept.kind !== "phenotype") {
        throw new Error(
          `connector_unknown_phenotype:${event.payload.phenotypeConceptId}`,
        );
      }
      return {
        aggregateType: "observation",
        eventType: "atlas.command.observation.recorded.v1",
        verification:
          event.payload.dataQuality === "complete"
            ? "source_verified"
            : "unverified",
        payload: {
          observationId: event.resourceId,
          patientId: event.payload.patientId,
          encounterId: event.payload.encounterId,
          phenotypeConceptId: event.payload.phenotypeConceptId,
          originalText: event.payload.originalText,
          canonicalValue: event.payload.canonicalValue,
          unit: event.payload.unit,
          interpretation: event.payload.interpretation,
          method: event.payload.method,
          status:
            event.payload.status === "final"
              ? "final"
              : event.payload.status,
          observedAt: event.payload.observedAt,
          dataQuality:
            event.payload.dataQuality === "complete"
              ? "verified"
              : event.payload.dataQuality === "incomplete"
                ? "incomplete"
                : event.payload.dataQuality,
        },
      };
    }
    case "diagnosis_assertion": {
      const concept = getClinicalConcept(event.payload.diseaseConceptId);
      if (!concept || concept.kind !== "disease") {
        throw new Error(
          `connector_unknown_disease:${event.payload.diseaseConceptId}`,
        );
      }
      const method = {
        clinician: "clinician_assessment",
        laboratory: "laboratory",
        pathology: "pathology",
        genetic: "genetic",
        imported: "historical_record",
      }[event.payload.assertionMethod];
      return {
        aggregateType: "diagnosis-assertion",
        eventType: "atlas.command.diagnosis.asserted.v1",
        verification:
          event.payload.assertionMethod === "imported"
            ? "unverified"
            : "source_verified",
        confidence: event.payload.certainty,
        payload: {
          assertionId: event.resourceId,
          patientId: event.payload.patientId,
          encounterId: event.payload.encounterId,
          diseaseConceptId: event.payload.diseaseConceptId,
          originalWording: event.payload.originalWording,
          assertionState: event.payload.assertionState,
          certainty: event.payload.certainty,
          assertionMethod: method,
          effectiveAt: event.payload.effectiveAt,
        },
      };
    }
    case "case":
      return {
        aggregateType: "case",
        eventType: "atlas.command.case.opened.v1",
        verification: "unverified",
        payload: {
          caseId: event.resourceId,
          patientId: event.payload.patientId,
          subjectType: event.payload.subjectType,
          title: event.payload.title,
          unresolvedQuestion: event.payload.unresolvedQuestion,
          capsule: event.payload.capsule,
        },
      };
  }
}

async function connectorRecord(
  context: AtlasRequestContext,
  connectorInstanceId: string,
): Promise<ConnectorRecord> {
  const result = await db.execute(sql`
    SELECT
      instance.id,
      instance.connector_key,
      instance.state,
      instance.authenticated,
      instance.synthetic,
      definition.manifest
    FROM connector_instances AS instance
    JOIN connector_definitions AS definition
      ON definition.tenant_id = instance.tenant_id
      AND definition.data_environment = instance.data_environment
      AND definition.connector_key = instance.connector_key
    WHERE instance.tenant_id = ${context.principal.tenantId}
      AND instance.data_environment = ${context.dataEnvironment}
      AND instance.id = ${connectorInstanceId}
    LIMIT 1
  `);
  const row = result.rows[0] as unknown as ConnectorRecord | undefined;
  if (!row) throw new Error("connector_instance_not_registered");
  row.manifest = connectorManifestSchema.parse(row.manifest);
  if (
    !row.synthetic ||
    !row.manifest.syntheticTestAdapter ||
    !row.authenticated ||
    row.state !== "healthy"
  ) {
    throw new Error("synthetic_connector_not_healthy");
  }
  return row;
}

export async function registerSyntheticConnector(
  context: AtlasRequestContext,
  manifestInput: unknown,
  instanceId: string,
): Promise<void> {
  assertWave2SyntheticIngest(context);
  const manifest = connectorManifestSchema.parse(manifestInput);
  if (!instanceId.startsWith("SYN-")) {
    throw new Error("synthetic_connector_instance_id_required");
  }
  await db.transaction(async tx => {
    await tx.execute(sql`
      INSERT INTO connector_definitions (
        connector_key,
        tenant_id,
        data_environment,
        manifest_version,
        connector_version,
        display_name,
        manifest,
        synthetic_test_adapter,
        active
      ) VALUES (
        ${manifest.connectorKey},
        ${context.principal.tenantId},
        ${context.dataEnvironment},
        ${manifest.manifestVersion},
        ${manifest.connectorVersion},
        ${manifest.displayName},
        ${JSON.stringify(manifest)}::jsonb,
        true,
        true
      )
      ON CONFLICT (tenant_id, data_environment, connector_key)
      DO UPDATE SET
        connector_version = EXCLUDED.connector_version,
        display_name = EXCLUDED.display_name,
        manifest = EXCLUDED.manifest,
        synthetic_test_adapter = true,
        active = true,
        updated_at = NOW()
    `);
    await tx.execute(sql`
      INSERT INTO connector_instances (
        id,
        tenant_id,
        organization_id,
        data_environment,
        connector_key,
        service_principal_id,
        state,
        authenticated,
        license,
        permitted_uses,
        data_quality,
        geographic_coverage,
        synthetic
      ) VALUES (
        ${instanceId},
        ${context.principal.tenantId},
        ${context.principal.organizationId},
        ${context.dataEnvironment},
        ${manifest.connectorKey},
        ${context.principal.actorId},
        'healthy',
        true,
        ${JSON.stringify(manifest.license)}::jsonb,
        ${JSON.stringify(manifest.permittedUses)}::jsonb,
        'synthetic_verified',
        ${JSON.stringify({
          type: "synthetic_fixture",
          liveCoverage: false,
        })}::jsonb,
        true
      )
      ON CONFLICT (tenant_id, data_environment, id)
      DO UPDATE SET
        connector_key = EXCLUDED.connector_key,
        service_principal_id = EXCLUDED.service_principal_id,
        state = 'healthy',
        authenticated = true,
        license = EXCLUDED.license,
        permitted_uses = EXCLUDED.permitted_uses,
        data_quality = 'synthetic_verified',
        geographic_coverage = EXCLUDED.geographic_coverage,
        revoked_at = NULL,
        updated_at = NOW()
    `);
  });
}

async function writeSyntheticLocation(
  context: AtlasRequestContext,
  event: Extract<ConnectorClinicalEvent, { kind: "facility" }>,
): Promise<void> {
  await db.execute(sql`
    INSERT INTO locations (
      id,
      tenant_id,
      organization_id,
      data_environment,
      location_type,
      display_name,
      country_code,
      region_id,
      precision,
      point,
      source,
      source_record_id,
      review_state,
      reviewed_by,
      reviewed_at,
      synthetic,
      provenance
    ) VALUES (
      ${event.payload.locationId},
      ${context.principal.tenantId},
      ${context.principal.organizationId},
      ${context.dataEnvironment},
      'facility',
      ${event.payload.displayName},
      ${event.payload.countryCode},
      ${event.payload.regionId},
      ${event.payload.geographicPrecision},
      ST_SetSRID(
        ST_MakePoint(
          ${event.payload.longitude},
          ${event.payload.latitude}
        ),
        4326
      )::geography,
      ${event.payload.locationSource},
      ${event.sourceEventId},
      'synthetic_verified',
      ${context.principal.actorId},
      NOW(),
      true,
      ${JSON.stringify({
        sourceId: event.facilityId ?? event.resourceId,
        sourceSystem: "atlas.synthetic.connector",
        sourceRecordId: event.sourceEventId,
        permittedUses: ["synthetic_validation", "development_testing"],
        limitations: [
          "Synthetic facility coordinate; not a real patient or event location.",
        ],
      })}::jsonb
    )
    ON CONFLICT (tenant_id, data_environment, id)
    DO UPDATE SET
      display_name = EXCLUDED.display_name,
      point = EXCLUDED.point,
      source = EXCLUDED.source,
      source_record_id = EXCLUDED.source_record_id,
      review_state = 'synthetic_verified',
      reviewed_by = EXCLUDED.reviewed_by,
      reviewed_at = EXCLUDED.reviewed_at,
      updated_at = NOW()
  `);
}

async function existingBatch(
  context: AtlasRequestContext,
  batch: ConnectorBatch,
): Promise<ConnectorBatchResult | null> {
  const result = await db.execute(sql`
    SELECT
      id,
      status,
      received_count,
      accepted_count,
      duplicate_count,
      conflict_count,
      rejected_count
    FROM connector_sync_runs
    WHERE tenant_id = ${context.principal.tenantId}
      AND data_environment = ${context.dataEnvironment}
      AND connector_instance_id = ${batch.connectorInstanceId}
      AND batch_id = ${batch.batchId}
    LIMIT 1
  `);
  const row = result.rows[0] as Record<string, unknown> | undefined;
  if (!row) return null;
  if (
    row.status !== "completed" &&
    row.status !== "completed_with_conflicts"
  ) {
    throw new Error(
      `connector_batch_${String(row.status)}_requires_recovery`,
    );
  }
  return {
    syncRunId: String(row.id),
    batchId: batch.batchId,
    status: "duplicate_batch",
    receivedCount: Number(row.received_count),
    acceptedCount: Number(row.accepted_count),
    duplicateCount: Number(row.duplicate_count),
    conflictCount: Number(row.conflict_count),
    rejectedCount: Number(row.rejected_count),
    canonicalEventIds: [],
    limitations: [
      "The previously recorded sync result was returned; no event was processed twice.",
    ],
  };
}

export async function ingestSyntheticConnectorBatch(
  context: AtlasRequestContext,
  batchInput: unknown,
): Promise<ConnectorBatchResult> {
  assertWave2SyntheticIngest(context);
  const batch = connectorBatchSchema.parse(batchInput);
  const prior = await existingBatch(context, batch);
  if (prior) return prior;
  const connector = await connectorRecord(
    context,
    batch.connectorInstanceId,
  );
  const unsupported = batch.events.find(
    event => !connector.manifest.capabilities.includes(event.kind),
  );
  if (unsupported) {
    throw new Error(`connector_capability_not_declared:${unsupported.kind}`);
  }
  if (Date.parse(batch.generatedAt) > Date.now() + 60_000) {
    throw new Error("connector_batch_generated_in_future");
  }

  const syncRunId = `SYN-SYNC-${workflowFingerprint({
    instanceId: batch.connectorInstanceId,
    batchId: batch.batchId,
  })}`;
  await db.execute(sql`
    INSERT INTO connector_sync_runs (
      id,
      tenant_id,
      data_environment,
      connector_instance_id,
      batch_id,
      status,
      cursor_before,
      attempted_at,
      received_count,
      synthetic
    ) VALUES (
      ${syncRunId},
      ${context.principal.tenantId},
      ${context.dataEnvironment},
      ${batch.connectorInstanceId},
      ${batch.batchId},
      'processing',
      ${null},
      NOW(),
      ${batch.events.length},
      true
    )
  `);

  let acceptedCount = 0;
  let duplicateCount = 0;
  let conflictCount = 0;
  let rejectedCount = 0;
  const canonicalEventIds: string[] = [];
  const conflicts: string[] = [];
  for (const event of batch.events) {
    const payloadFingerprint = workflowFingerprint(event);
    const inboxId = syntheticId("INBOX");
    const inserted = await db.execute(sql`
      INSERT INTO connector_inbox (
        inbox_id,
        tenant_id,
        organization_id,
        data_environment,
        connector_instance_id,
        sync_run_id,
        source_event_id,
        resource_kind,
        resource_id,
        occurred_at,
        recorded_at,
        received_at,
        payload,
        payload_fingerprint,
        processing_status,
        synthetic
      ) VALUES (
        ${inboxId},
        ${context.principal.tenantId},
        ${context.principal.organizationId},
        ${context.dataEnvironment},
        ${batch.connectorInstanceId},
        ${syncRunId},
        ${event.sourceEventId},
        ${event.kind},
        ${event.resourceId},
        ${event.occurredAt},
        ${event.recordedAt},
        NOW(),
        ${JSON.stringify(event)}::jsonb,
        ${payloadFingerprint},
        'received',
        true
      )
      ON CONFLICT (
        tenant_id,
        data_environment,
        connector_instance_id,
        source_event_id
      ) DO NOTHING
      RETURNING inbox_id
    `);
    if (!inserted.rows[0]) {
      const existing = await db.execute(sql`
        SELECT inbox_id, payload_fingerprint
        FROM connector_inbox
        WHERE tenant_id = ${context.principal.tenantId}
          AND data_environment = ${context.dataEnvironment}
          AND connector_instance_id = ${batch.connectorInstanceId}
          AND source_event_id = ${event.sourceEventId}
        LIMIT 1
      `);
      const row = existing.rows[0] as
        | { inbox_id: string; payload_fingerprint: string }
        | undefined;
      const decision = classifyInboxCollision(
        row?.payload_fingerprint ?? null,
        payloadFingerprint,
      );
      if (decision === "duplicate") {
        duplicateCount += 1;
      } else {
        conflictCount += 1;
        conflicts.push(event.sourceEventId);
      }
      continue;
    }

    try {
      if (event.kind === "facility") {
        await writeSyntheticLocation(context, event);
      }
      const command = commandDefinition(event);
      const appended = await appendSyntheticCommand(context, {
        aggregateType: command.aggregateType,
        aggregateId: event.resourceId,
        eventType: command.eventType,
        idempotencyKey: `connector:${workflowFingerprint({
          instanceId: batch.connectorInstanceId,
          sourceEventId: event.sourceEventId,
        })}`,
        expectedStreamSequence: 0,
        occurredAt: event.occurredAt,
        sourceRecordId: event.sourceEventId,
        verification: command.verification,
        confidence: command.confidence,
        payload: command.payload,
        source: {
          sourceId: batch.connectorInstanceId,
          sourceSystem: `atlas.synthetic.connector.${connector.connector_key}`,
          extractionMethod: "validated_connector_contract",
          permittedUses: connector.manifest.permittedUses,
          limitations: [
            "SYNTHETIC CONNECTOR DATA: excluded from federation, governed export, and model evaluation.",
            "The connector health record validates a test adapter only; no real source is live.",
          ],
        },
      });
      await db.execute(sql`
        UPDATE connector_inbox
        SET
          processing_status = 'projectable',
          canonical_event_id = ${appended.eventId},
          canonical_stream_id = ${appended.streamId},
          processed_at = NOW(),
          updated_at = NOW()
        WHERE tenant_id = ${context.principal.tenantId}
          AND data_environment = ${context.dataEnvironment}
          AND inbox_id = ${inboxId}
      `);
      canonicalEventIds.push(appended.eventId);
      acceptedCount += 1;
    } catch (error) {
      rejectedCount += 1;
      const reason =
        error instanceof Error ? error.message.slice(0, 1_000) : "processing_failed";
      await db.execute(sql`
        UPDATE connector_inbox
        SET
          processing_status = 'rejected',
          conflict_reason = ${reason},
          processed_at = NOW(),
          updated_at = NOW()
        WHERE tenant_id = ${context.principal.tenantId}
          AND data_environment = ${context.dataEnvironment}
          AND inbox_id = ${inboxId}
      `);
    }
  }

  const status =
    conflictCount > 0 || rejectedCount > 0
      ? "completed_with_conflicts"
      : "completed";
  const lagSeconds = Math.max(
    0,
    Math.floor((Date.now() - Date.parse(batch.generatedAt)) / 1_000),
  );
  await db.transaction(async tx => {
    await tx.execute(sql`
      UPDATE connector_sync_runs
      SET
        status = ${status},
        cursor_after = ${batch.cursor},
        completed_at = NOW(),
        accepted_count = ${acceptedCount},
        duplicate_count = ${duplicateCount},
        conflict_count = ${conflictCount},
        rejected_count = ${rejectedCount},
        error_state = ${
          conflicts.length > 0
            ? `source_event_conflicts:${conflicts.join(",")}`
            : null
        },
        updated_at = NOW()
      WHERE tenant_id = ${context.principal.tenantId}
        AND data_environment = ${context.dataEnvironment}
        AND id = ${syncRunId}
    `);
    await tx.execute(sql`
      UPDATE connector_instances
      SET
        state = ${
          conflictCount > 0 || rejectedCount > 0 ? "degraded" : "healthy"
        },
        last_attempted_sync_at = NOW(),
        last_successful_sync_at = ${
          rejectedCount === 0 ? sql`NOW()` : sql`last_successful_sync_at`
        },
        records_imported = records_imported + ${acceptedCount},
        current_lag_seconds = ${lagSeconds},
        error_state = ${
          conflictCount > 0 || rejectedCount > 0
            ? `${conflictCount} conflict(s), ${rejectedCount} rejection(s)`
            : null
        },
        cursor = ${batch.cursor},
        updated_at = NOW()
      WHERE tenant_id = ${context.principal.tenantId}
        AND data_environment = ${context.dataEnvironment}
        AND id = ${batch.connectorInstanceId}
    `);
  });

  return {
    syncRunId,
    batchId: batch.batchId,
    status,
    receivedCount: batch.events.length,
    acceptedCount,
    duplicateCount,
    conflictCount,
    rejectedCount,
    canonicalEventIds,
    limitations: [
      "Synthetic validation adapter only; no production connector is configured.",
      "Accepted events are immutable and projector-backed; conflicts require review.",
    ],
  };
}

export async function listConnectorHealth(
  context: AtlasRequestContext,
): Promise<Record<string, unknown>[]> {
  const result = await db.execute(sql`
    SELECT
      instance.id,
      instance.connector_key AS "connectorKey",
      definition.display_name AS "displayName",
      instance.state,
      instance.authenticated,
      instance.last_successful_sync_at AS "lastSuccessfulSyncAt",
      instance.last_attempted_sync_at AS "lastAttemptedSyncAt",
      instance.records_imported AS "recordsImported",
      instance.current_lag_seconds AS "currentLagSeconds",
      instance.error_state AS "errorState",
      instance.license,
      instance.permitted_uses AS "permittedUses",
      instance.data_quality AS "dataQuality",
      instance.geographic_coverage AS "geographicCoverage",
      instance.synthetic,
      definition.synthetic_test_adapter AS "syntheticTestAdapter"
    FROM connector_instances AS instance
    JOIN connector_definitions AS definition
      ON definition.tenant_id = instance.tenant_id
      AND definition.data_environment = instance.data_environment
      AND definition.connector_key = instance.connector_key
    WHERE instance.tenant_id = ${context.principal.tenantId}
      AND instance.data_environment = ${context.dataEnvironment}
    ORDER BY definition.display_name
  `);
  return result.rows as Record<string, unknown>[];
}
