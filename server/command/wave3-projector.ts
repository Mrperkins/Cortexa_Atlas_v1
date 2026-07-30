import { and, asc, eq, gt, sql } from "drizzle-orm";
import {
  domainEventsTable,
  eventProjectorCheckpointsTable,
} from "../../shared/schema.ts";
import {
  externalActionTransitionAllowed,
  patientReviewSignalTransitionAllowed,
  type ExternalActionState,
  type PatientReviewSignalState,
} from "../../shared/longitudinal-enterprise.ts";
import { db } from "../db.ts";
import { getDeploymentScope } from "../security/deployment-scope.ts";
import type { AtlasRequestContext } from "../../shared/security.ts";
import type { CanonicalProjectionEvent } from "./reducer.ts";

export const WAVE_3_PROJECTOR_NAME = "atlas-command-longitudinal-enterprise-v1";
const PROJECTOR_BATCH_SIZE = 100;
const WAVE_3_PREFIXES = [
  "atlas.longitudinal.",
  "atlas.enterprise.",
  "atlas.governance.",
] as const;

type ProjectorTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

function requiredString(
  payload: Record<string, unknown>,
  key: string,
): string {
  const value = payload[key];
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`wave3_projection_payload_${key}_required`);
  }
  return value;
}

function nullableString(
  payload: Record<string, unknown>,
  key: string,
): string | null {
  const value = payload[key];
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") {
    throw new Error(`wave3_projection_payload_${key}_invalid`);
  }
  return value;
}

function requiredNumber(
  payload: Record<string, unknown>,
  key: string,
): number {
  const value = payload[key];
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`wave3_projection_payload_${key}_required`);
  }
  return value;
}

function nullableNumber(
  payload: Record<string, unknown>,
  key: string,
): number | null {
  const value = payload[key];
  if (value === undefined || value === null) return null;
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`wave3_projection_payload_${key}_invalid`);
  }
  return value;
}

function requiredBoolean(
  payload: Record<string, unknown>,
  key: string,
): boolean {
  const value = payload[key];
  if (typeof value !== "boolean") {
    throw new Error(`wave3_projection_payload_${key}_required`);
  }
  return value;
}

function requiredArray(
  payload: Record<string, unknown>,
  key: string,
): unknown[] {
  const value = payload[key];
  if (!Array.isArray(value)) {
    throw new Error(`wave3_projection_payload_${key}_required`);
  }
  return value;
}

function requiredObject(
  payload: Record<string, unknown>,
  key: string,
): Record<string, unknown> {
  const value = payload[key];
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`wave3_projection_payload_${key}_required`);
  }
  return value as Record<string, unknown>;
}

function assertSyntheticEvent(event: CanonicalProjectionEvent): void {
  if (event.payload.synthetic !== true) {
    throw new Error("wave3_projection_requires_synthetic_event");
  }
  if (
    event.dataEnvironment === "production" ||
    event.dataEnvironment === "staging"
  ) {
    throw new Error("wave3_synthetic_projection_forbidden_in_production_like");
  }
}

function assertCreateEvent(
  event: CanonicalProjectionEvent,
  aggregateType: string,
  idKey: string,
): void {
  const id = requiredString(event.payload, idKey);
  if (event.streamId !== `${aggregateType}:${id}`) {
    throw new Error("wave3_projection_stream_identity_mismatch");
  }
  if (event.streamSequence !== 1) {
    throw new Error("wave3_projection_create_sequence_invalid");
  }
}

function assertTransitionEvent(
  event: CanonicalProjectionEvent,
  aggregateType: string,
  idKey: string,
): void {
  const id = requiredString(event.payload, idKey);
  if (event.streamId !== `${aggregateType}:${id}`) {
    throw new Error("wave3_projection_stream_identity_mismatch");
  }
  if (event.streamSequence <= 1) {
    throw new Error("wave3_projection_transition_sequence_invalid");
  }
}

async function applyBaseline(
  tx: ProjectorTransaction,
  event: CanonicalProjectionEvent,
): Promise<void> {
  const payload = event.payload;
  const available = requiredBoolean(payload, "available");
  await tx.execute(sql`
    INSERT INTO patient_baselines (
      id, tenant_id, organization_id, data_environment, patient_id,
      observation_code, unit, method, method_version, available, sample_count,
      sample_observation_ids, independent_source_count, source_ids,
      median_value, median_absolute_deviation,
      first_observed_at, last_observed_at, as_of, fingerprint, limitations,
      synthetic, provenance, verification, source_event_id, projection_version,
      created_at, updated_at
    ) VALUES (
      ${requiredString(payload, "baselineId")},
      ${event.tenantId},
      ${event.organizationId},
      ${event.dataEnvironment},
      ${requiredString(payload, "patientId")},
      ${requiredString(payload, "observationCode")},
      ${requiredString(payload, "unit")},
      ${requiredString(payload, "method")},
      ${requiredString(payload, "definitionVersion")},
      ${available},
      ${requiredNumber(payload, "sampleCount")},
      ${JSON.stringify(requiredArray(payload, "sampleObservationIds"))}::jsonb,
      ${requiredNumber(payload, "independentSourceCount")},
      ${JSON.stringify(requiredArray(payload, "sourceIds"))}::jsonb,
      ${available ? requiredNumber(payload, "median") : null},
      ${available ? requiredNumber(payload, "medianAbsoluteDeviation") : null},
      ${nullableString(payload, "firstObservedAt")},
      ${nullableString(payload, "lastObservedAt")},
      ${requiredString(payload, "asOf")},
      ${requiredString(payload, "fingerprint")},
      ${JSON.stringify(requiredArray(payload, "limitations"))}::jsonb,
      true,
      ${JSON.stringify(event.provenance)}::jsonb,
      ${event.verification},
      ${event.eventId},
      ${event.streamSequence},
      ${event.recordedAt},
      ${event.recordedAt}
    )
    ON CONFLICT (tenant_id, data_environment, id) DO UPDATE SET
      available = EXCLUDED.available,
      sample_count = EXCLUDED.sample_count,
      sample_observation_ids = EXCLUDED.sample_observation_ids,
      independent_source_count = EXCLUDED.independent_source_count,
      source_ids = EXCLUDED.source_ids,
      median_value = EXCLUDED.median_value,
      median_absolute_deviation = EXCLUDED.median_absolute_deviation,
      first_observed_at = EXCLUDED.first_observed_at,
      last_observed_at = EXCLUDED.last_observed_at,
      as_of = EXCLUDED.as_of,
      fingerprint = EXCLUDED.fingerprint,
      limitations = EXCLUDED.limitations,
      provenance = EXCLUDED.provenance,
      verification = EXCLUDED.verification,
      source_event_id = EXCLUDED.source_event_id,
      projection_version = EXCLUDED.projection_version,
      updated_at = EXCLUDED.updated_at
    WHERE patient_baselines.projection_version < EXCLUDED.projection_version
  `);
}

async function applyPatientReviewSignal(
  tx: ProjectorTransaction,
  event: CanonicalProjectionEvent,
): Promise<void> {
  const payload = event.payload;
  if (requiredString(payload, "state") !== "detected") {
    throw new Error("wave3_patient_review_initial_state_invalid");
  }
  if (payload.confidence !== null) {
    throw new Error("wave3_uncalibrated_review_confidence_must_be_null");
  }
  if (payload.productionEligible !== false) {
    throw new Error("wave3_review_signal_production_gate_invalid");
  }
  await tx.execute(sql`
    INSERT INTO patient_review_signals (
      id, tenant_id, organization_id, data_environment, patient_id, module_id,
      baseline_id, state, title, what_changed, compared_with, review_question,
      possible_explanations, contradictions, evidence, data_quality_limitations,
      limitations, review_priority, confidence, clinical_review_status,
      production_eligible, detected_at, synthetic, provenance, verification,
      source_event_id, projection_version, created_at, updated_at
    ) VALUES (
      ${requiredString(payload, "signalId")},
      ${event.tenantId},
      ${event.organizationId},
      ${event.dataEnvironment},
      ${requiredString(payload, "patientId")},
      ${requiredString(payload, "moduleId")},
      ${requiredString(payload, "baselineId")},
      'detected',
      ${requiredString(payload, "title")},
      ${JSON.stringify(requiredArray(payload, "whatChanged"))}::jsonb,
      ${requiredString(payload, "comparedWith")},
      ${requiredString(payload, "reviewQuestion")},
      ${JSON.stringify(requiredArray(payload, "possibleExplanations"))}::jsonb,
      ${JSON.stringify(requiredArray(payload, "contradictions"))}::jsonb,
      ${JSON.stringify(requiredArray(payload, "changeEvidence"))}::jsonb,
      ${JSON.stringify(requiredArray(payload, "dataQualityLimitations"))}::jsonb,
      ${JSON.stringify(requiredArray(payload, "limitations"))}::jsonb,
      ${requiredString(payload, "reviewPriority")},
      NULL,
      ${requiredString(payload, "clinicalReviewStatus")},
      false,
      ${requiredString(payload, "detectedAt")},
      true,
      ${JSON.stringify(event.provenance)}::jsonb,
      ${event.verification},
      ${event.eventId},
      ${event.streamSequence},
      ${event.recordedAt},
      ${event.recordedAt}
    )
    ON CONFLICT (tenant_id, data_environment, id) DO NOTHING
  `);
}

async function applyPatientReview(
  tx: ProjectorTransaction,
  event: CanonicalProjectionEvent,
): Promise<void> {
  const payload = event.payload;
  const signalId = requiredString(payload, "signalId");
  const current = await tx.execute(sql`
    SELECT state, projection_version
    FROM patient_review_signals
    WHERE tenant_id = ${event.tenantId}
      AND data_environment = ${event.dataEnvironment}
      AND id = ${signalId}
    FOR UPDATE
  `);
  const row = current.rows[0] as
    | { state?: string; projection_version?: number }
    | undefined;
  if (!row?.state || row.projection_version === undefined) {
    throw new Error("wave3_patient_review_signal_not_found");
  }
  const previous = requiredString(payload, "previousState") as PatientReviewSignalState;
  const next = requiredString(payload, "decision") as PatientReviewSignalState;
  if (row.state !== previous) {
    throw new Error("wave3_patient_review_previous_state_mismatch");
  }
  if (Number(row.projection_version) !== event.streamSequence - 1) {
    throw new Error("wave3_patient_review_projection_stale");
  }
  if (!patientReviewSignalTransitionAllowed(previous, next)) {
    throw new Error(`wave3_patient_review_transition_invalid:${previous}:${next}`);
  }
  const reviewId = requiredString(payload, "reviewId");
  await tx.execute(sql`
    INSERT INTO patient_review_signal_reviews (
      id, tenant_id, organization_id, data_environment, signal_id,
      previous_state, decision, reason, reviewed_by, reviewed_at, action_id,
      outcome_id, synthetic, provenance, source_event_id, created_at
    ) VALUES (
      ${reviewId},
      ${event.tenantId},
      ${event.organizationId},
      ${event.dataEnvironment},
      ${signalId},
      ${previous},
      ${next},
      ${requiredString(payload, "reason")},
      ${event.actorId},
      ${requiredString(payload, "reviewedAt")},
      ${nullableString(payload, "actionId")},
      ${nullableString(payload, "outcomeId")},
      true,
      ${JSON.stringify(event.provenance)}::jsonb,
      ${event.eventId},
      ${event.recordedAt}
    )
    ON CONFLICT (tenant_id, data_environment, id) DO NOTHING
  `);
  const updated = await tx.execute(sql`
    UPDATE patient_review_signals
    SET
      state = ${next},
      last_reviewed_at = ${requiredString(payload, "reviewedAt")},
      last_reviewed_by = ${event.actorId},
      source_event_id = ${event.eventId},
      projection_version = ${event.streamSequence},
      updated_at = ${event.recordedAt}
    WHERE tenant_id = ${event.tenantId}
      AND data_environment = ${event.dataEnvironment}
      AND id = ${signalId}
      AND projection_version = ${event.streamSequence - 1}
  `);
  if (updated.rowCount !== 1) {
    throw new Error("wave3_patient_review_projection_stale");
  }
}

async function applyCapacity(
  tx: ProjectorTransaction,
  event: CanonicalProjectionEvent,
): Promise<void> {
  const payload = event.payload;
  await tx.execute(sql`
    INSERT INTO facility_capacity_snapshots (
      id, tenant_id, organization_id, data_environment, facility_id, metric,
      observed_at, value, unit, availability, source_id, verified, limitations,
      synthetic, provenance, source_event_id, projection_version, created_at,
      updated_at
    ) VALUES (
      ${requiredString(payload, "snapshotId")},
      ${event.tenantId},
      ${event.organizationId},
      ${event.dataEnvironment},
      ${requiredString(payload, "facilityId")},
      ${requiredString(payload, "metric")},
      ${requiredString(payload, "observedAt")},
      ${nullableNumber(payload, "value")},
      ${nullableString(payload, "unit")},
      ${requiredString(payload, "availability")},
      ${requiredString(payload, "sourceId")},
      ${requiredBoolean(payload, "verified")},
      ${JSON.stringify(requiredArray(payload, "limitations"))}::jsonb,
      true,
      ${JSON.stringify(event.provenance)}::jsonb,
      ${event.eventId},
      ${event.streamSequence},
      ${event.recordedAt},
      ${event.recordedAt}
    )
    ON CONFLICT (tenant_id, data_environment, id) DO NOTHING
  `);
}

async function applyTransfer(
  tx: ProjectorTransaction,
  event: CanonicalProjectionEvent,
): Promise<void> {
  const payload = event.payload;
  await tx.execute(sql`
    INSERT INTO transfer_episodes (
      id, tenant_id, organization_id, data_environment, patient_id,
      origin_facility_id, destination_facility_id, requested_at, accepted_at,
      departed_at, arrived_at, status, reason, delay_reason, synthetic,
      provenance, source_event_id, projection_version, created_at, updated_at
    ) VALUES (
      ${requiredString(payload, "transferId")},
      ${event.tenantId},
      ${event.organizationId},
      ${event.dataEnvironment},
      ${nullableString(payload, "patientId")},
      ${requiredString(payload, "originFacilityId")},
      ${nullableString(payload, "destinationFacilityId")},
      ${requiredString(payload, "requestedAt")},
      ${nullableString(payload, "acceptedAt")},
      ${nullableString(payload, "departedAt")},
      ${nullableString(payload, "arrivedAt")},
      ${requiredString(payload, "status")},
      ${requiredString(payload, "reason")},
      ${nullableString(payload, "delayReason")},
      true,
      ${JSON.stringify(event.provenance)}::jsonb,
      ${event.eventId},
      ${event.streamSequence},
      ${event.recordedAt},
      ${event.recordedAt}
    )
    ON CONFLICT (tenant_id, data_environment, id) DO NOTHING
  `);
}

async function applyConnectorRecovery(
  tx: ProjectorTransaction,
  event: CanonicalProjectionEvent,
): Promise<void> {
  const payload = event.payload;
  await tx.execute(sql`
    INSERT INTO connector_recovery_attempts (
      id, tenant_id, organization_id, data_environment, connector_instance_id,
      attempt_number, state, reason, scheduled_at, next_attempt_at, synthetic,
      provenance, source_event_id, projection_version, created_at, updated_at
    ) VALUES (
      ${requiredString(payload, "recoveryId")},
      ${event.tenantId},
      ${event.organizationId},
      ${event.dataEnvironment},
      ${requiredString(payload, "connectorInstanceId")},
      ${requiredNumber(payload, "attemptNumber")},
      ${requiredString(payload, "state")},
      ${requiredString(payload, "reason")},
      ${requiredString(payload, "scheduledAt")},
      ${nullableString(payload, "nextAttemptAt")},
      true,
      ${JSON.stringify(event.provenance)}::jsonb,
      ${event.eventId},
      ${event.streamSequence},
      ${event.recordedAt},
      ${event.recordedAt}
    )
    ON CONFLICT (tenant_id, data_environment, id) DO NOTHING
  `);
}

async function applyExternalActionPreview(
  tx: ProjectorTransaction,
  event: CanonicalProjectionEvent,
): Promise<void> {
  const payload = event.payload;
  await tx.execute(sql`
    INSERT INTO external_action_transactions (
      id, tenant_id, organization_id, data_environment, action_type,
      target_system, target_resource_id, reason, payload_summary,
      idempotency_key, state, previewed_by, previewed_at, synthetic,
      production_eligible, provenance, source_event_id, projection_version,
      created_at, updated_at
    ) VALUES (
      ${requiredString(payload, "transactionId")},
      ${event.tenantId},
      ${event.organizationId},
      ${event.dataEnvironment},
      ${requiredString(payload, "actionType")},
      ${requiredString(payload, "targetSystem")},
      ${requiredString(payload, "targetResourceId")},
      ${requiredString(payload, "reason")},
      ${JSON.stringify(requiredObject(payload, "payloadSummary"))}::jsonb,
      ${requiredString(payload, "idempotencyKey")},
      'preview',
      ${event.actorId},
      ${requiredString(payload, "previewedAt")},
      true,
      false,
      ${JSON.stringify(event.provenance)}::jsonb,
      ${event.eventId},
      ${event.streamSequence},
      ${event.recordedAt},
      ${event.recordedAt}
    )
    ON CONFLICT (tenant_id, data_environment, id) DO NOTHING
  `);
}

async function applyExternalActionTransition(
  tx: ProjectorTransaction,
  event: CanonicalProjectionEvent,
): Promise<void> {
  const payload = event.payload;
  const transactionId = requiredString(payload, "transactionId");
  const current = await tx.execute(sql`
    SELECT state, projection_version, production_eligible, target_system
    FROM external_action_transactions
    WHERE tenant_id = ${event.tenantId}
      AND data_environment = ${event.dataEnvironment}
      AND id = ${transactionId}
    FOR UPDATE
  `);
  const row = current.rows[0] as
    | {
        state?: ExternalActionState;
        projection_version?: number;
        production_eligible?: boolean;
        target_system?: string;
      }
    | undefined;
  if (!row?.state || row.projection_version === undefined) {
    throw new Error("wave3_external_action_not_found");
  }
  const previous = requiredString(payload, "previousState") as ExternalActionState;
  const next = requiredString(payload, "state") as ExternalActionState;
  if (row.state !== previous) {
    throw new Error("wave3_external_action_previous_state_mismatch");
  }
  if (Number(row.projection_version) !== event.streamSequence - 1) {
    throw new Error("wave3_external_action_projection_stale");
  }
  if (!externalActionTransitionAllowed(previous, next)) {
    throw new Error(`wave3_external_action_transition_invalid:${previous}:${next}`);
  }
  if (
    row.production_eligible === true ||
    (
      next === "committing" &&
      !String(row.target_system ?? "").startsWith("Synthetic ")
    )
  ) {
    throw new Error("wave3_external_delivery_not_activated");
  }
  const transitionedAt = requiredString(payload, "transitionedAt");
  const updated = await tx.execute(sql`
    UPDATE external_action_transactions
    SET
      state = ${next},
      approved_by = CASE
        WHEN ${next} = 'approved' THEN ${event.actorId}
        ELSE approved_by
      END,
      approved_at = CASE
        WHEN ${next} = 'approved' THEN ${transitionedAt}::timestamptz
        ELSE approved_at
      END,
      committed_at = CASE
        WHEN ${next} = 'committed' THEN ${transitionedAt}::timestamptz
        ELSE committed_at
      END,
      confirmed_at = CASE
        WHEN ${next} = 'confirmed' THEN ${transitionedAt}::timestamptz
        ELSE confirmed_at
      END,
      reconciliation = CASE
        WHEN ${next} IN ('confirmed', 'reconciled')
          THEN ${JSON.stringify(payload.reconciliation ?? {
            adapter: "synthetic_no_network",
            externalDelivery: false,
          })}::jsonb
        ELSE reconciliation
      END,
      failure_reason = CASE
        WHEN ${next} = 'failed' THEN ${nullableString(payload, "reason")}
        ELSE failure_reason
      END,
      source_event_id = ${event.eventId},
      projection_version = ${event.streamSequence},
      updated_at = ${event.recordedAt}
    WHERE tenant_id = ${event.tenantId}
      AND data_environment = ${event.dataEnvironment}
      AND id = ${transactionId}
      AND projection_version = ${event.streamSequence - 1}
  `);
  if (updated.rowCount !== 1) {
    throw new Error("wave3_external_action_projection_stale");
  }
}

async function applyFederationPeer(
  tx: ProjectorTransaction,
  event: CanonicalProjectionEvent,
): Promise<void> {
  const payload = event.payload;
  await tx.execute(sql`
    INSERT INTO federation_peers (
      id, tenant_id, organization_id, data_environment, peer_organization_id,
      display_name, state, capabilities, permitted_uses,
      data_environment_policy, minimum_cell_size, minimum_organizations,
      synthetic, provenance, source_event_id, projection_version, created_at,
      updated_at
    ) VALUES (
      ${requiredString(payload, "peerId")},
      ${event.tenantId},
      ${event.organizationId},
      ${event.dataEnvironment},
      ${requiredString(payload, "peerOrganizationId")},
      ${requiredString(payload, "displayName")},
      ${requiredString(payload, "state")},
      ${JSON.stringify(requiredArray(payload, "capabilities"))}::jsonb,
      ${JSON.stringify(requiredArray(payload, "permittedUses"))}::jsonb,
      '{"syntheticOnly":true,"realRecordsAllowed":false}'::jsonb,
      ${requiredNumber(payload, "minimumCellSize")},
      ${requiredNumber(payload, "minimumOrganizations")},
      true,
      ${JSON.stringify(event.provenance)}::jsonb,
      ${event.eventId},
      ${event.streamSequence},
      ${event.recordedAt},
      ${event.recordedAt}
    )
    ON CONFLICT (tenant_id, data_environment, id) DO NOTHING
  `);
}

async function applyResearchCohort(
  tx: ProjectorTransaction,
  event: CanonicalProjectionEvent,
): Promise<void> {
  const payload = event.payload;
  await tx.execute(sql`
    INSERT INTO research_cohort_requests (
      id, tenant_id, organization_id, data_environment, requested_by, name,
      purpose, query_fingerprint, registry_version, projection_version, as_of,
      requested_at, expires_at, minimum_cell_size, permitted_uses, license_ids,
      review_state, synthetic, export_eligible, provenance, source_event_id,
      projection_sequence, created_at, updated_at
    ) VALUES (
      ${requiredString(payload, "cohortId")},
      ${event.tenantId},
      ${event.organizationId},
      ${event.dataEnvironment},
      ${event.actorId},
      ${requiredString(payload, "name")},
      ${requiredString(payload, "purpose")},
      ${requiredString(payload, "queryFingerprint")},
      ${requiredString(payload, "registryVersion")},
      ${requiredString(payload, "projectionVersion")},
      ${requiredString(payload, "asOf")},
      ${requiredString(payload, "requestedAt")},
      ${requiredString(payload, "expiresAt")},
      ${requiredNumber(payload, "minimumCellSize")},
      ${JSON.stringify(requiredArray(payload, "permittedUses"))}::jsonb,
      ${JSON.stringify(requiredArray(payload, "licenseIds"))}::jsonb,
      'privacy_review_required',
      true,
      false,
      ${JSON.stringify(event.provenance)}::jsonb,
      ${event.eventId},
      ${event.streamSequence},
      ${event.recordedAt},
      ${event.recordedAt}
    )
    ON CONFLICT (tenant_id, data_environment, id) DO NOTHING
  `);
}

async function applyGovernedModel(
  tx: ProjectorTransaction,
  event: CanonicalProjectionEvent,
): Promise<void> {
  const payload = event.payload;
  if (
    payload.outcomeConfirmedLabelsOnly !== true ||
    payload.productionEligible !== false
  ) {
    throw new Error("wave3_governed_model_gate_invalid");
  }
  await tx.execute(sql`
    INSERT INTO governance_models (
      id, tenant_id, organization_id, data_environment, name, model_version,
      workflow_version, intended_use, prohibited_uses, lifecycle_stage,
      outcome_confirmed_labels_only, production_eligible, owner_id, synthetic,
      provenance, source_event_id, projection_version, created_at, updated_at
    ) VALUES (
      ${requiredString(payload, "modelId")},
      ${event.tenantId},
      ${event.organizationId},
      ${event.dataEnvironment},
      ${requiredString(payload, "name")},
      ${requiredString(payload, "modelVersion")},
      ${requiredString(payload, "workflowVersion")},
      ${requiredString(payload, "intendedUse")},
      ${JSON.stringify(requiredArray(payload, "prohibitedUses"))}::jsonb,
      ${requiredString(payload, "stage")},
      true,
      false,
      ${event.actorId},
      true,
      ${JSON.stringify(event.provenance)}::jsonb,
      ${event.eventId},
      ${event.streamSequence},
      ${event.recordedAt},
      ${event.recordedAt}
    )
    ON CONFLICT (tenant_id, data_environment, id) DO NOTHING
  `);
}

async function applyWave3Event(
  tx: ProjectorTransaction,
  event: CanonicalProjectionEvent,
): Promise<void> {
  if (!WAVE_3_PREFIXES.some(prefix => event.eventType.startsWith(prefix))) {
    return;
  }
  assertSyntheticEvent(event);
  switch (event.eventType) {
    case "atlas.longitudinal.baseline.computed.v1":
      assertCreateEvent(event, "patient-baseline", "baselineId");
      return applyBaseline(tx, event);
    case "atlas.longitudinal.review_signal.detected.v1":
      assertCreateEvent(event, "patient-review-signal", "signalId");
      return applyPatientReviewSignal(tx, event);
    case "atlas.longitudinal.review_signal.reviewed.v1":
      assertTransitionEvent(event, "patient-review-signal", "signalId");
      return applyPatientReview(tx, event);
    case "atlas.enterprise.capacity.observed.v1":
      assertCreateEvent(event, "facility-capacity", "snapshotId");
      return applyCapacity(tx, event);
    case "atlas.enterprise.transfer.recorded.v1":
      assertCreateEvent(event, "transfer-episode", "transferId");
      return applyTransfer(tx, event);
    case "atlas.enterprise.connector_recovery.scheduled.v1":
      assertCreateEvent(event, "connector-recovery", "recoveryId");
      return applyConnectorRecovery(tx, event);
    case "atlas.enterprise.external_action.previewed.v1":
      assertCreateEvent(event, "external-action", "transactionId");
      return applyExternalActionPreview(tx, event);
    case "atlas.enterprise.external_action.transitioned.v1":
      assertTransitionEvent(event, "external-action", "transactionId");
      return applyExternalActionTransition(tx, event);
    case "atlas.enterprise.federation_peer.registered.v1":
      assertCreateEvent(event, "federation-peer", "peerId");
      return applyFederationPeer(tx, event);
    case "atlas.enterprise.research_cohort.requested.v1":
      assertCreateEvent(event, "research-cohort", "cohortId");
      return applyResearchCohort(tx, event);
    case "atlas.governance.model.registered.v1":
      assertCreateEvent(event, "governance-model", "modelId");
      return applyGovernedModel(tx, event);
    default:
      throw new Error(`unsupported_wave3_event_type:${event.eventType}`);
  }
}

export async function projectWave3EventsOnce(): Promise<number> {
  const scope = getDeploymentScope();
  return db.transaction(async tx => {
    await tx.execute(sql`
      SELECT pg_advisory_xact_lock(hashtextextended(${WAVE_3_PROJECTOR_NAME}, 0))
    `);
    const checkpoint = await tx
      .select({
        lastEventPosition: eventProjectorCheckpointsTable.lastEventPosition,
      })
      .from(eventProjectorCheckpointsTable)
      .where(
        and(
          eq(eventProjectorCheckpointsTable.tenantId, scope.tenantId),
          eq(eventProjectorCheckpointsTable.dataEnvironment, scope.dataEnvironment),
          eq(eventProjectorCheckpointsTable.projectorName, WAVE_3_PROJECTOR_NAME),
        ),
      )
      .limit(1);
    const cursorFilter = checkpoint[0]?.lastEventPosition
      ? gt(domainEventsTable.eventPosition, checkpoint[0].lastEventPosition)
      : undefined;
    const rows = await tx
      .select()
      .from(domainEventsTable)
      .where(
        and(
          eq(domainEventsTable.tenantId, scope.tenantId),
          eq(domainEventsTable.dataEnvironment, scope.dataEnvironment),
          cursorFilter,
        ),
      )
      .orderBy(asc(domainEventsTable.eventPosition))
      .limit(PROJECTOR_BATCH_SIZE);
    for (const row of rows) {
      await applyWave3Event(tx, {
        eventId: row.eventId,
        tenantId: row.tenantId,
        organizationId: row.organizationId,
        dataEnvironment: row.dataEnvironment,
        streamId: row.streamId,
        streamSequence: row.streamSequence,
        eventType: row.eventType,
        actorId: row.actorId,
        occurredAt: row.occurredAt,
        recordedAt: row.recordedAt,
        provenance: row.provenance,
        verification: row.verification,
        confidence: row.confidence ?? null,
        payload: row.payload,
      });
    }
    const last = rows.at(-1);
    if (last) {
      await tx
        .insert(eventProjectorCheckpointsTable)
        .values({
          tenantId: scope.tenantId,
          dataEnvironment: scope.dataEnvironment,
          projectorName: WAVE_3_PROJECTOR_NAME,
          lastEventPosition: last.eventPosition,
          lastEventId: last.eventId,
          lastRecordedAt: last.recordedAt,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [
            eventProjectorCheckpointsTable.tenantId,
            eventProjectorCheckpointsTable.dataEnvironment,
            eventProjectorCheckpointsTable.projectorName,
          ],
          set: {
            lastEventPosition: last.eventPosition,
            lastEventId: last.eventId,
            lastRecordedAt: last.recordedAt,
            updatedAt: new Date(),
          },
        });
    }
    return rows.length;
  });
}

export async function projectWave3UntilCaughtUp(): Promise<number> {
  let total = 0;
  let projected = await projectWave3EventsOnce();
  total += projected;
  while (projected === PROJECTOR_BATCH_SIZE) {
    projected = await projectWave3EventsOnce();
    total += projected;
  }
  return total;
}

export async function rebuildSyntheticWave3Projection(
  context: AtlasRequestContext,
): Promise<{ projectedEvents: number; projector: string }> {
  if (
    !context.principal.synthetic ||
    ["production", "staging"].includes(context.dataEnvironment)
  ) {
    throw new Error("wave3_projection_rebuild_requires_synthetic_context");
  }
  const tables = [
    "patient_review_signal_reviews",
    "patient_review_signals",
    "patient_baselines",
    "connector_recovery_attempts",
    "facility_capacity_snapshots",
    "transfer_episodes",
    "external_action_transactions",
    "federation_peers",
    "research_cohort_requests",
    "governance_models",
  ];
  await db.transaction(async tx => {
    for (const table of tables) {
      await tx.execute(sql`
        DELETE FROM ${sql.raw(table)}
        WHERE tenant_id = ${context.principal.tenantId}
          AND data_environment = ${context.dataEnvironment}
          AND synthetic = true
      `);
    }
    await tx
      .delete(eventProjectorCheckpointsTable)
      .where(
        and(
          eq(eventProjectorCheckpointsTable.tenantId, context.principal.tenantId),
          eq(eventProjectorCheckpointsTable.dataEnvironment, context.dataEnvironment),
          eq(eventProjectorCheckpointsTable.projectorName, WAVE_3_PROJECTOR_NAME),
        ),
      );
  });
  return {
    projectedEvents: await projectWave3UntilCaughtUp(),
    projector: WAVE_3_PROJECTOR_NAME,
  };
}

export function startWave3ProjectorWorker(options?: {
  intervalMs?: number;
}): () => void {
  const intervalMs = Math.max(1_000, options?.intervalMs ?? 2_500);
  let active = true;
  let running = false;
  const run = async () => {
    if (!active || running) return;
    running = true;
    try {
      await projectWave3UntilCaughtUp();
    } catch (error) {
      console.error("[wave3-projector] batch failed", {
        error: error instanceof Error ? error.message : "projection_failed",
      });
    } finally {
      running = false;
    }
  };
  const timer = setInterval(run, intervalMs);
  timer.unref?.();
  void run();
  return () => {
    active = false;
    clearInterval(timer);
  };
}
