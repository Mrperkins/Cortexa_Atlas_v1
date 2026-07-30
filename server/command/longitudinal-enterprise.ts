import { sql } from "drizzle-orm";
import {
  EXTERNAL_ACTION_STATES,
  PATIENT_REVIEW_SIGNAL_STATES,
  SYNTHETIC_CONNECTOR_SANDBOXES,
  externalActionTransitionAllowed,
  facilityCapacitySnapshotSchema,
  longitudinalFingerprint,
  patientReviewDecisionSchema,
  patientReviewSignalTransitionAllowed,
  roleNavigation,
  transferEpisodeSchema,
  type ExternalActionState,
  type PatientReviewSignalState,
} from "../../shared/longitudinal-enterprise.ts";
import type { AtlasRequestContext } from "../../shared/security.ts";
import { db } from "../db.ts";
import {
  appendSyntheticCommand,
  appendSyntheticCommandsTransaction,
  commandWriteStatus,
  type SyntheticCommandInput,
} from "./commands.ts";
import {
  buildSyntheticLongitudinalEnterpriseScenario,
} from "./synthetic-wave3-fixtures.ts";
import {
  projectWave3UntilCaughtUp,
  WAVE_3_PROJECTOR_NAME,
} from "./wave3-projector.ts";

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asDateTime(value: unknown): string | null {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string" && Number.isFinite(Date.parse(value))) {
    return new Date(value).toISOString();
  }
  return null;
}

function commonSource(limitations: string[]) {
  return {
    sourceId: "atlas:source:synthetic-wave3-scenario",
    sourceSystem: "atlas.synthetic.wave3",
    extractionMethod: "validated_structured_synthetic_fixture",
    permittedUses: ["synthetic_validation", "development_testing"],
    limitations: [
      "SYNTHETIC DATA: no real patient, facility, connector, federation peer, or external delivery.",
      "Excluded from export, federation, production model evaluation, and clinical use.",
      ...limitations,
    ],
  };
}

function scenarioEvents(anchor: Date): SyntheticCommandInput[] {
  const scenario = buildSyntheticLongitudinalEnterpriseScenario(anchor);
  const events: SyntheticCommandInput[] = [];
  for (const patient of scenario.patients) {
    events.push({
      aggregateType: "patient-baseline",
      aggregateId: patient.baselineId,
      eventType: "atlas.longitudinal.baseline.computed.v1",
      idempotencyKey: `wave3:baseline:${patient.baselineId}:v1`,
      expectedStreamSequence: 0,
      occurredAt: anchor.toISOString(),
      verification: "system_verified",
      payload: {
        baselineId: patient.baselineId,
        ...patient.baseline,
      },
      source: commonSource([
        "Personalized baseline is calculated from deterministic synthetic samples.",
      ]),
    });
    events.push({
      aggregateType: "patient-review-signal",
      aggregateId: patient.signal.signalId,
      eventType: "atlas.longitudinal.review_signal.detected.v1",
      idempotencyKey: `wave3:patient-review:${patient.signal.signalId}:v1`,
      expectedStreamSequence: 0,
      occurredAt: anchor.toISOString(),
      verification: "system_verified",
      payload: {
        ...patient.signal,
        pseudonym: patient.pseudonym,
      },
      source: commonSource([
        "Uncalibrated mathematical review signal; diagnosis and treatment inference are prohibited.",
      ]),
    });
  }
  for (const snapshot of scenario.capacity) {
    facilityCapacitySnapshotSchema.parse(snapshot);
    events.push({
      aggregateType: "facility-capacity",
      aggregateId: snapshot.snapshotId,
      eventType: "atlas.enterprise.capacity.observed.v1",
      idempotencyKey: `wave3:capacity:${snapshot.snapshotId}:v1`,
      expectedStreamSequence: 0,
      occurredAt: snapshot.observedAt,
      verification: "system_verified",
      payload: snapshot,
      source: commonSource(["Not a live operational census."]),
    });
  }
  for (const transfer of scenario.transfers) {
    transferEpisodeSchema.parse(transfer);
    events.push({
      aggregateType: "transfer-episode",
      aggregateId: transfer.transferId,
      eventType: "atlas.enterprise.transfer.recorded.v1",
      idempotencyKey: `wave3:transfer:${transfer.transferId}:v1`,
      expectedStreamSequence: 0,
      occurredAt: transfer.requestedAt,
      verification: "system_verified",
      payload: transfer,
      source: commonSource(["No transfer request was sent."]),
    });
  }
  for (const recovery of scenario.recovery) {
    events.push({
      aggregateType: "connector-recovery",
      aggregateId: recovery.recoveryId,
      eventType: "atlas.enterprise.connector_recovery.scheduled.v1",
      idempotencyKey: `wave3:recovery:${recovery.recoveryId}:v1`,
      expectedStreamSequence: 0,
      occurredAt: recovery.scheduledAt,
      verification: "system_verified",
      payload: recovery,
      source: commonSource(["Retry schedule is a sandbox proof; no remote system is contacted."]),
    });
  }
  events.push(
    {
      aggregateType: "external-action",
      aggregateId: scenario.externalAction.transactionId,
      eventType: "atlas.enterprise.external_action.previewed.v1",
      idempotencyKey: "wave3:external-action:preview:v1",
      expectedStreamSequence: 0,
      occurredAt: scenario.externalAction.previewedAt,
      verification: "system_verified",
      payload: scenario.externalAction,
      source: commonSource([
        "Preview targets an in-process synthetic adapter and cannot perform network I/O.",
      ]),
    },
    {
      aggregateType: "federation-peer",
      aggregateId: scenario.federationPeer.peerId,
      eventType: "atlas.enterprise.federation_peer.registered.v1",
      idempotencyKey: "wave3:federation-peer:synthetic:v1",
      expectedStreamSequence: 0,
      occurredAt: anchor.toISOString(),
      verification: "system_verified",
      payload: scenario.federationPeer,
      source: commonSource([
        "Sandbox metadata only; federation transport and credentials are not configured.",
      ]),
    },
    {
      aggregateType: "research-cohort",
      aggregateId: scenario.research.cohortId,
      eventType: "atlas.enterprise.research_cohort.requested.v1",
      idempotencyKey: "wave3:research-cohort:synthetic:v1",
      expectedStreamSequence: 0,
      occurredAt: scenario.research.requestedAt,
      verification: "system_verified",
      payload: scenario.research,
      source: commonSource([
        "Cohort remains privacy-review-required and export-ineligible.",
      ]),
    },
    {
      aggregateType: "governance-model",
      aggregateId: scenario.model.modelId,
      eventType: "atlas.governance.model.registered.v1",
      idempotencyKey: "wave3:governance-model:synthetic:v1",
      expectedStreamSequence: 0,
      occurredAt: anchor.toISOString(),
      verification: "system_verified",
      payload: scenario.model,
      source: commonSource([
        "Offline synthetic validation only; production eligibility is false.",
      ]),
    },
  );
  return events;
}

export async function installSyntheticWave3Scenario(
  context: AtlasRequestContext,
  anchor: Date,
): Promise<{
  anchor: string;
  appendedEvents: number;
  replayedEvents: number;
  projectedEvents: number;
  projector: string;
}> {
  if (!Number.isFinite(anchor.getTime())) {
    throw new Error("wave3_anchor_invalid");
  }
  const existingAnchor = await db.execute(sql`
    SELECT occurred_at
    FROM domain_events
    WHERE tenant_id = ${context.principal.tenantId}
      AND data_environment = ${context.dataEnvironment}
      AND idempotency_key = 'wave3:baseline:SYN-BASELINE-HEART_FAILURE:v1'
    LIMIT 1
  `);
  const persistedAnchor = asDateTime(
    record(existingAnchor.rows[0]).occurred_at,
  );
  const scenarioAnchor = persistedAnchor ? new Date(persistedAnchor) : anchor;
  const events = await appendSyntheticCommandsTransaction(
    context,
    scenarioEvents(scenarioAnchor),
  );
  return {
    anchor: scenarioAnchor.toISOString(),
    appendedEvents: events.filter(event => !event.replayed).length,
    replayedEvents: events.filter(event => event.replayed).length,
    projectedEvents: await projectWave3UntilCaughtUp(),
    projector: WAVE_3_PROJECTOR_NAME,
  };
}

export async function listPatientReviewSignals(
  context: AtlasRequestContext,
) {
  const result = await db.execute(sql`
    SELECT
      signal.id,
      signal.patient_id,
      signal.module_id,
      signal.baseline_id,
      signal.state,
      signal.title,
      signal.what_changed,
      signal.compared_with,
      signal.review_question,
      signal.possible_explanations,
      signal.contradictions,
      signal.evidence,
      signal.data_quality_limitations,
      signal.limitations,
      signal.review_priority,
      signal.confidence,
      signal.clinical_review_status,
      signal.production_eligible,
      signal.detected_at,
      signal.last_reviewed_at,
      signal.last_reviewed_by,
      signal.verification,
      signal.projection_version,
      baseline.observation_code,
      baseline.unit,
      baseline.sample_count,
      baseline.sample_observation_ids,
      baseline.independent_source_count,
      baseline.source_ids,
      baseline.median_value,
      baseline.median_absolute_deviation,
      baseline.fingerprint,
      baseline.as_of,
      (
        SELECT COUNT(*)::integer
        FROM patient_review_signal_reviews review
        WHERE review.tenant_id = signal.tenant_id
          AND review.data_environment = signal.data_environment
          AND review.signal_id = signal.id
      ) AS review_count
    FROM patient_review_signals signal
    JOIN patient_baselines baseline
      ON baseline.tenant_id = signal.tenant_id
      AND baseline.data_environment = signal.data_environment
      AND baseline.id = signal.baseline_id
    WHERE signal.tenant_id = ${context.principal.tenantId}
      AND signal.data_environment = ${context.dataEnvironment}
      AND signal.synthetic = true
      AND (
        ${context.principal.patientIds.length === 0}
        OR signal.patient_id = ANY(${context.principal.patientIds}::text[])
      )
    ORDER BY
      CASE signal.review_priority WHEN 'prompt' THEN 0 ELSE 1 END,
      signal.detected_at DESC,
      signal.id
  `);
  return result.rows.map(raw => {
    const row = record(raw);
    return {
      id: String(row.id),
      patientId: String(row.patient_id),
      moduleId: String(row.module_id),
      baselineId: String(row.baseline_id),
      state: String(row.state),
      title: String(row.title),
      whatChanged: asArray(row.what_changed),
      comparedWith: String(row.compared_with),
      reviewQuestion: String(row.review_question),
      possibleExplanations: asArray(row.possible_explanations),
      contradictions: asArray(row.contradictions),
      evidence: asArray(row.evidence),
      dataQualityLimitations: asArray(row.data_quality_limitations),
      limitations: asArray(row.limitations),
      reviewPriority: String(row.review_priority),
      confidence:
        typeof row.confidence === "number" ? row.confidence : null,
      clinicalReviewStatus: String(row.clinical_review_status),
      productionEligible: row.production_eligible === true,
      detectedAt: asDateTime(row.detected_at),
      lastReviewedAt: asDateTime(row.last_reviewed_at),
      lastReviewedBy:
        typeof row.last_reviewed_by === "string" ? row.last_reviewed_by : null,
      verification: String(row.verification),
      projectionVersion: Number(row.projection_version),
      reviewCount: Number(row.review_count),
      baseline: {
        observationCode: String(row.observation_code),
        unit: String(row.unit),
        sampleCount: Number(row.sample_count),
        sampleObservationIds: asArray(row.sample_observation_ids),
        independentSourceCount: Number(row.independent_source_count),
        sourceIds: asArray(row.source_ids),
        median: Number(row.median_value),
        medianAbsoluteDeviation: Number(row.median_absolute_deviation),
        fingerprint: String(row.fingerprint),
        asOf: asDateTime(row.as_of),
      },
    };
  });
}

export async function reviewSyntheticPatientSignal(
  context: AtlasRequestContext,
  input: {
    signalId: string;
    patientId: string;
    decision: PatientReviewSignalState;
    reason: string;
    reviewedAt: string;
    actionId?: string;
    outcomeId?: string;
    idempotencyKey: string;
  },
) {
  if (!PATIENT_REVIEW_SIGNAL_STATES.includes(input.decision)) {
    throw new Error("wave3_patient_review_decision_invalid");
  }
  const current = await db.execute(sql`
    SELECT state, projection_version
    FROM patient_review_signals
    WHERE tenant_id = ${context.principal.tenantId}
      AND data_environment = ${context.dataEnvironment}
      AND id = ${input.signalId}
      AND patient_id = ${input.patientId}
      AND synthetic = true
    LIMIT 1
  `);
  const row = record(current.rows[0]);
  if (!row.state) throw new Error("wave3_patient_review_signal_not_found");
  const previous = String(row.state) as PatientReviewSignalState;
  if (!patientReviewSignalTransitionAllowed(previous, input.decision)) {
    throw new Error(
      `wave3_patient_review_transition_invalid:${previous}:${input.decision}`,
    );
  }
  const parsed = patientReviewDecisionSchema.parse({
    signalId: input.signalId,
    decision: input.decision,
    reason: input.reason,
    reviewedAt: input.reviewedAt,
    actionId: input.actionId,
    outcomeId: input.outcomeId,
  });
  const reviewId =
    `SYN-REVIEW-${longitudinalFingerprint({
      signalId: input.signalId,
      decision: input.decision,
      idempotencyKey: input.idempotencyKey,
    }).slice(4, 20).toUpperCase()}`;
  const event = await appendSyntheticCommand(context, {
    aggregateType: "patient-review-signal",
    aggregateId: input.signalId,
    eventType: "atlas.longitudinal.review_signal.reviewed.v1",
    idempotencyKey: input.idempotencyKey,
    expectedStreamSequence: Number(row.projection_version),
    occurredAt: input.reviewedAt,
    verification: "clinician_verified",
    payload: {
      reviewId,
      previousState: previous,
      ...parsed,
    },
    source: commonSource([
      "Synthetic clinician review decision; no real clinical action is created.",
    ]),
  });
  await projectWave3UntilCaughtUp();
  return {
    event,
    reviewId,
    signalId: input.signalId,
    previousState: previous,
    state: input.decision,
  };
}

export async function transitionSyntheticExternalAction(
  context: AtlasRequestContext,
  input: {
    transactionId: string;
    targetResourceId: string;
    state: ExternalActionState;
    transitionedAt: string;
    reason: string;
    idempotencyKey: string;
    reconciliation?: Record<string, unknown>;
  },
) {
  if (!EXTERNAL_ACTION_STATES.includes(input.state)) {
    throw new Error("wave3_external_action_state_invalid");
  }
  const current = await db.execute(sql`
    SELECT state, projection_version, target_system, production_eligible
    FROM external_action_transactions
    WHERE tenant_id = ${context.principal.tenantId}
      AND data_environment = ${context.dataEnvironment}
      AND id = ${input.transactionId}
      AND target_resource_id = ${input.targetResourceId}
      AND synthetic = true
    LIMIT 1
  `);
  const row = record(current.rows[0]);
  if (!row.state) throw new Error("wave3_external_action_not_found");
  const previous = String(row.state) as ExternalActionState;
  if (!externalActionTransitionAllowed(previous, input.state)) {
    throw new Error(
      `wave3_external_action_transition_invalid:${previous}:${input.state}`,
    );
  }
  if (
    row.production_eligible === true ||
    !String(row.target_system).startsWith("Synthetic ")
  ) {
    throw new Error("wave3_external_delivery_not_activated");
  }
  const event = await appendSyntheticCommand(context, {
    aggregateType: "external-action",
    aggregateId: input.transactionId,
    eventType: "atlas.enterprise.external_action.transitioned.v1",
    idempotencyKey: input.idempotencyKey,
    expectedStreamSequence: Number(row.projection_version),
    occurredAt: input.transitionedAt,
    verification: "clinician_verified",
    payload: {
      transactionId: input.transactionId,
      previousState: previous,
      state: input.state,
      transitionedAt: input.transitionedAt,
      reason: input.reason,
      reconciliation: input.reconciliation ?? {
        adapter: "synthetic_no_network",
        externalDelivery: false,
      },
    },
    source: commonSource([
      "Synthetic adapter transition only; no external network request is permitted.",
    ]),
  });
  await projectWave3UntilCaughtUp();
  return {
    event,
    transactionId: input.transactionId,
    previousState: previous,
    state: input.state,
    externalDelivery: false,
  };
}

export async function enterpriseGovernanceOverview(
  context: AtlasRequestContext,
  view: "operations" | "administration" | "research",
) {
  const [
    capacityResult,
    transferResult,
    recoveryResult,
    externalResult,
    federationResult,
    researchResult,
    modelsResult,
  ] = await Promise.all([
    db.execute(sql`
      SELECT id, facility_id, metric, observed_at, value, unit, availability,
        source_id, verified, limitations
      FROM facility_capacity_snapshots
      WHERE tenant_id = ${context.principal.tenantId}
        AND data_environment = ${context.dataEnvironment}
        AND synthetic = true
        AND (
          ${context.principal.facilityIds.length === 0}
          OR facility_id = ANY(${context.principal.facilityIds}::text[])
        )
      ORDER BY observed_at DESC, id
    `),
    db.execute(sql`
      SELECT id, patient_id, origin_facility_id, destination_facility_id,
        requested_at, accepted_at, departed_at, arrived_at, status, reason,
        delay_reason
      FROM transfer_episodes
      WHERE tenant_id = ${context.principal.tenantId}
        AND data_environment = ${context.dataEnvironment}
        AND synthetic = true
        AND (
          ${context.principal.facilityIds.length === 0}
          OR origin_facility_id = ANY(${context.principal.facilityIds}::text[])
          OR destination_facility_id = ANY(${context.principal.facilityIds}::text[])
        )
      ORDER BY requested_at DESC, id
    `),
    db.execute(sql`
      SELECT id, connector_instance_id, attempt_number, state, reason,
        scheduled_at, started_at, completed_at, next_attempt_at, error_state
      FROM connector_recovery_attempts
      WHERE tenant_id = ${context.principal.tenantId}
        AND data_environment = ${context.dataEnvironment}
        AND synthetic = true
      ORDER BY scheduled_at DESC, id
    `),
    db.execute(sql`
      SELECT id, action_type, target_system, target_resource_id, reason,
        payload_summary, state, previewed_by, previewed_at, approved_by,
        approved_at, committed_at, confirmed_at, reconciliation,
        production_eligible, projection_version
      FROM external_action_transactions
      WHERE tenant_id = ${context.principal.tenantId}
        AND data_environment = ${context.dataEnvironment}
        AND synthetic = true
      ORDER BY previewed_at DESC, id
    `),
    db.execute(sql`
      SELECT id, peer_organization_id, display_name, state, capabilities,
        permitted_uses, minimum_cell_size, minimum_organizations,
        last_verified_at, revoked_at
      FROM federation_peers
      WHERE tenant_id = ${context.principal.tenantId}
        AND data_environment = ${context.dataEnvironment}
        AND synthetic = true
      ORDER BY id
    `),
    db.execute(sql`
      SELECT id, requested_by, name, purpose, query_fingerprint,
        registry_version, projection_version, as_of, requested_at, expires_at,
        minimum_cell_size, permitted_uses, license_ids, review_state,
        reviewed_by, reviewed_at, denial_reason, export_eligible
      FROM research_cohort_requests
      WHERE tenant_id = ${context.principal.tenantId}
        AND data_environment = ${context.dataEnvironment}
        AND synthetic = true
      ORDER BY requested_at DESC, id
    `),
    db.execute(sql`
      SELECT id, name, model_version, workflow_version, intended_use,
        prohibited_uses, lifecycle_stage, outcome_confirmed_labels_only,
        production_eligible, owner_id
      FROM governance_models
      WHERE tenant_id = ${context.principal.tenantId}
        AND data_environment = ${context.dataEnvironment}
        AND synthetic = true
      ORDER BY id
    `),
  ]);
  const scenario = buildSyntheticLongitudinalEnterpriseScenario(
    new Date("2026-07-30T12:00:00.000Z"),
  );
  const showOperations = view === "operations";
  const showAdministration = view === "administration";
  const showResearchGovernance =
    view === "administration" || view === "research";
  return {
    capacity: (showOperations ? capacityResult.rows : []).map(raw => {
      const row = record(raw);
      return {
        id: String(row.id),
        facilityId: String(row.facility_id),
        metric: String(row.metric),
        observedAt: asDateTime(row.observed_at),
        value: typeof row.value === "number" ? row.value : null,
        unit: typeof row.unit === "string" ? row.unit : null,
        availability: String(row.availability),
        sourceId: String(row.source_id),
        verified: row.verified === true,
        limitations: asArray(row.limitations),
      };
    }),
    transfers: (showOperations ? transferResult.rows : []).map(raw => {
      const row = record(raw);
      return {
        id: String(row.id),
        patientId: typeof row.patient_id === "string" ? row.patient_id : null,
        originFacilityId: String(row.origin_facility_id),
        destinationFacilityId:
          typeof row.destination_facility_id === "string"
            ? row.destination_facility_id
            : null,
        requestedAt: asDateTime(row.requested_at),
        acceptedAt: asDateTime(row.accepted_at),
        departedAt: asDateTime(row.departed_at),
        arrivedAt: asDateTime(row.arrived_at),
        status: String(row.status),
        reason: String(row.reason),
        delayReason:
          typeof row.delay_reason === "string" ? row.delay_reason : null,
      };
    }),
    connectorRecovery: (showOperations ? recoveryResult.rows : []).map(raw => {
      const row = record(raw);
      return {
        id: String(row.id),
        connectorInstanceId: String(row.connector_instance_id),
        attemptNumber: Number(row.attempt_number),
        state: String(row.state),
        reason: String(row.reason),
        scheduledAt: asDateTime(row.scheduled_at),
        startedAt: asDateTime(row.started_at),
        completedAt: asDateTime(row.completed_at),
        nextAttemptAt: asDateTime(row.next_attempt_at),
        errorState:
          typeof row.error_state === "string" ? row.error_state : null,
      };
    }),
    connectorSandboxes: showOperations ? SYNTHETIC_CONNECTOR_SANDBOXES : [],
    externalActions: (showAdministration ? externalResult.rows : []).map(raw => {
      const row = record(raw);
      return {
        id: String(row.id),
        actionType: String(row.action_type),
        targetSystem: String(row.target_system),
        targetResourceId: String(row.target_resource_id),
        reason: String(row.reason),
        payloadSummary: record(row.payload_summary),
        state: String(row.state),
        previewedBy: String(row.previewed_by),
        previewedAt: asDateTime(row.previewed_at),
        approvedBy:
          typeof row.approved_by === "string" ? row.approved_by : null,
        approvedAt: asDateTime(row.approved_at),
        committedAt: asDateTime(row.committed_at),
        confirmedAt: asDateTime(row.confirmed_at),
        reconciliation: row.reconciliation
          ? record(row.reconciliation)
          : null,
        productionEligible: row.production_eligible === true,
        projectionVersion: Number(row.projection_version),
      };
    }),
    federationPeers: (
      showResearchGovernance ? federationResult.rows : []
    ).map(raw => {
      const row = record(raw);
      return {
        id: String(row.id),
        peerOrganizationId: String(row.peer_organization_id),
        displayName: String(row.display_name),
        state: String(row.state),
        capabilities: asArray(row.capabilities),
        permittedUses: asArray(row.permitted_uses),
        minimumCellSize: Number(row.minimum_cell_size),
        minimumOrganizations: Number(row.minimum_organizations),
        lastVerifiedAt: asDateTime(row.last_verified_at),
        revokedAt: asDateTime(row.revoked_at),
      };
    }),
    federatedPrivacyPreview:
      showResearchGovernance ? scenario.federatedPrivacyPreview : [],
    researchCohorts: (
      showResearchGovernance ? researchResult.rows : []
    ).map(raw => {
      const row = record(raw);
      return {
        id: String(row.id),
        requestedBy: String(row.requested_by),
        name: String(row.name),
        purpose: String(row.purpose),
        queryFingerprint: String(row.query_fingerprint),
        registryVersion: String(row.registry_version),
        projectionVersion: String(row.projection_version),
        asOf: asDateTime(row.as_of),
        requestedAt: asDateTime(row.requested_at),
        expiresAt: asDateTime(row.expires_at),
        minimumCellSize: Number(row.minimum_cell_size),
        permittedUses: asArray(row.permitted_uses),
        licenseIds: asArray(row.license_ids),
        reviewState: String(row.review_state),
        reviewedBy:
          typeof row.reviewed_by === "string" ? row.reviewed_by : null,
        reviewedAt: asDateTime(row.reviewed_at),
        denialReason:
          typeof row.denial_reason === "string" ? row.denial_reason : null,
        exportEligible: row.export_eligible === true,
      };
    }),
    models: (showResearchGovernance ? modelsResult.rows : []).map(raw => {
      const row = record(raw);
      return {
        id: String(row.id),
        name: String(row.name),
        modelVersion: String(row.model_version),
        workflowVersion: String(row.workflow_version),
        intendedUse: String(row.intended_use),
        prohibitedUses: asArray(row.prohibited_uses),
        lifecycleStage: String(row.lifecycle_stage),
        outcomeConfirmedLabelsOnly:
          row.outcome_confirmed_labels_only === true,
        productionEligible: row.production_eligible === true,
        ownerId: String(row.owner_id),
      };
    }),
    boundaries: {
      realConnectors: false,
      realPatientData: false,
      externalNetworkDelivery: false,
      productionWriteBack: false,
      federationTransport: false,
      researchExport: false,
      productionModelUse: false,
    } as const,
  };
}

export async function verifiedPatientSummary(
  context: AtlasRequestContext,
  patientId: string,
) {
  const baselineResult = await db.execute(sql`
    SELECT observation_code, unit, available, sample_count, as_of,
      verification, limitations
    FROM patient_baselines
    WHERE tenant_id = ${context.principal.tenantId}
      AND data_environment = ${context.dataEnvironment}
      AND patient_id = ${patientId}
      AND synthetic = true
      AND verification IN ('source_verified', 'clinician_verified', 'system_verified')
    ORDER BY as_of DESC, observation_code
  `);
  return {
    patientId,
    verifiedBaselines: baselineResult.rows,
    verifiedFindings: [],
    reviewSignals: [],
    limitations: [
      "Synthetic patient-access projection.",
      "Unreviewed patient-review signals, hypotheses, and speculative diagnoses are intentionally excluded.",
      "A baseline is a data summary, not a reference range, finding, or diagnosis.",
    ],
  };
}

export function wave3RuntimeStatus(context: AtlasRequestContext) {
  const writeStatus = commandWriteStatus(context);
  return {
    phase: "longitudinal_enterprise" as const,
    projector: WAVE_3_PROJECTOR_NAME,
    featureFlags: {
      syntheticLongitudinalScenario: writeStatus.enabled,
      patientReviewSignals: writeStatus.enabled,
      enterpriseOperations: writeStatus.enabled,
      federationPrivacyPreview: writeStatus.enabled,
      sandboxActionLifecycle: writeStatus.enabled,
      projectionReplay: writeStatus.enabled,
    },
    roles: context.principal.roles,
    navigation: roleNavigation(context.principal.roles),
    patientSelfScopeCount:
      context.principal.roles.length === 1 &&
      context.principal.roles[0] === "patient"
        ? context.principal.patientIds.length
        : 0,
    boundaries: {
      syntheticOnly: true,
      reviewSignalsAreDiagnoses: false,
      realConnectors: false,
      realPatientData: false,
      externalNetworkDelivery: false,
      productionWriteBack: false,
      federationTransport: false,
      researchExport: false,
      productionModelUse: false,
      patientSpeculation: false,
    } as const,
    activationRequirements: [
      "Production IdP and tenant provisioning",
      "Consent and purpose-of-use policy approval",
      "Clinical governance and calibrated outcome evaluation",
      "Connector credentials, contracts, and licensed terminology",
      "Federation and research governance agreements",
      "Approved write-back adapter plus separation-of-duty policy",
      "Load, accessibility, security, recovery, and migration evidence",
    ],
  };
}
