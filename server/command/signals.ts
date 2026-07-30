import { sql } from "drizzle-orm";
import type { AtlasRequestContext } from "../../shared/security.ts";
import {
  enforceAggregatePrivacy,
  evaluateBaselineDeviation,
  workflowFingerprint,
  type PrivacyAggregateCell,
} from "../../shared/continuous-workflow.ts";
import { signalTransitionAllowed } from "../../shared/workflow-transitions.ts";
import type { SignalLifecycleState } from "../../shared/command.ts";
import { db } from "../db.ts";
import { appendSyntheticCommand, assertCommandWriteEnabled } from "./commands.ts";
import { projectCommandEventsOnce } from "./projector.ts";
import {
  SYNTHETIC_BASELINE_ID,
  SYNTHETIC_REGION_ID,
} from "./synthetic-scenario.ts";
import {
  evaluateSyntheticSignalSubscriptions,
} from "./notifications.ts";

const GI_PHENOTYPE_IDS = [
  "atlas:phenotype:high-volume-diarrhea",
  "atlas:phenotype:vomiting",
  "atlas:phenotype:acute-abdominal-pain",
] as const;

interface ObservationAggregateRow {
  observed_count: string | number;
  independent_source_count: string | number;
  earliest_observation_at: string | Date | null;
  latest_observation_at: string | Date | null;
  facility_ids: string[];
  early_count: string | number;
  recent_count: string | number;
}

interface BaselineRow {
  sample_window_counts: number[];
  method: string;
  method_version: string;
  source_ids: string[];
}

interface MembershipRow {
  observation_id: string;
  patient_id: string;
  encounter_id: string;
  facility_id: string;
  source_id: string;
}

export async function drainCommandProjector(
  maximumBatches = 50,
): Promise<number> {
  let total = 0;
  for (let batch = 0; batch < maximumBatches; batch += 1) {
    const projected = await projectCommandEventsOnce();
    total += projected;
    if (projected < 100) return total;
  }
  throw new Error("command_projector_drain_limit_exceeded");
}

function toIso(value: string | Date | null): string | undefined {
  if (!value) return undefined;
  return (value instanceof Date ? value : new Date(value)).toISOString();
}

async function feedConfounders(
  context: AtlasRequestContext,
  start: Date,
  end: Date,
): Promise<string[]> {
  const result = await db.execute(sql`
    SELECT
      instance.connector_key,
      instance.state,
      instance.error_state,
      COALESCE(SUM(run.conflict_count), 0) AS conflict_count,
      COALESCE(SUM(run.rejected_count), 0) AS rejected_count
    FROM connector_instances AS instance
    LEFT JOIN connector_sync_runs AS run
      ON run.tenant_id = instance.tenant_id
      AND run.data_environment = instance.data_environment
      AND run.connector_instance_id = instance.id
      AND run.attempted_at BETWEEN ${start.toISOString()} AND ${end.toISOString()}
    WHERE instance.tenant_id = ${context.principal.tenantId}
      AND instance.data_environment = ${context.dataEnvironment}
      AND instance.synthetic = true
    GROUP BY
      instance.connector_key,
      instance.state,
      instance.error_state
    ORDER BY instance.connector_key
  `);
  const confounders: string[] = [];
  for (const value of result.rows as Record<string, unknown>[]) {
    const conflicts = Number(value.conflict_count);
    const rejected = Number(value.rejected_count);
    if (value.state !== "healthy") {
      confounders.push(
        `Connector ${String(value.connector_key)} state is ${String(value.state)}.`,
      );
    }
    if (conflicts > 0 || rejected > 0) {
      confounders.push(
        `Connector ${String(value.connector_key)} recorded ${conflicts} conflict(s) and ${rejected} rejection(s) in the signal window.`,
      );
    }
  }
  return confounders;
}

export async function detectSyntheticGastrointestinalSignal(
  context: AtlasRequestContext,
  windowEndInput = new Date(),
): Promise<Record<string, unknown>> {
  assertCommandWriteEnabled(context);
  if (process.env.ATLAS_WAVE2_SIGNAL_PIPELINE !== "true") {
    throw new Error("ATLAS_WAVE2_SIGNAL_PIPELINE_not_enabled");
  }
  if (
    context.dataEnvironment === "production" ||
    context.dataEnvironment === "staging"
  ) {
    throw new Error("wave2_signal_pipeline_forbidden_in_production_like_environment");
  }
  await drainCommandProjector();
  const windowEnd = windowEndInput;
  const windowStart = new Date(windowEnd.getTime() - 36 * 60 * 60_000);
  const aggregate = await db.execute(sql`
    SELECT
      COUNT(DISTINCT observation.encounter_id) AS observed_count,
      COUNT(DISTINCT observation.provenance ->> 'sourceId')
        AS independent_source_count,
      MIN(observation.observed_at) AS earliest_observation_at,
      MAX(observation.observed_at) AS latest_observation_at,
      ARRAY_AGG(DISTINCT encounter.facility_id)
        FILTER (WHERE encounter.facility_id IS NOT NULL) AS facility_ids,
      COUNT(DISTINCT observation.encounter_id) FILTER (
        WHERE observation.observed_at < ${
          new Date((windowStart.getTime() + windowEnd.getTime()) / 2).toISOString()
        }
      ) AS early_count,
      COUNT(DISTINCT observation.encounter_id) FILTER (
        WHERE observation.observed_at >= ${
          new Date((windowStart.getTime() + windowEnd.getTime()) / 2).toISOString()
        }
      ) AS recent_count
    FROM observations AS observation
    JOIN encounters AS encounter
      ON encounter.tenant_id = observation.tenant_id
      AND encounter.data_environment = observation.data_environment
      AND encounter.id = observation.encounter_id
    WHERE observation.tenant_id = ${context.principal.tenantId}
      AND observation.data_environment = ${context.dataEnvironment}
      AND observation.synthetic = true
      AND observation.status <> 'entered_in_error'
      AND observation.phenotype_concept_id IN (
        'atlas:phenotype:high-volume-diarrhea',
        'atlas:phenotype:vomiting',
        'atlas:phenotype:acute-abdominal-pain'
      )
      AND observation.observed_at >= ${windowStart.toISOString()}
      AND observation.observed_at <= ${windowEnd.toISOString()}
  `);
  const observation = aggregate.rows[0] as unknown as ObservationAggregateRow;
  const baselineResult = await db.execute(sql`
    SELECT
      sample_window_counts,
      method,
      method_version,
      source_ids
    FROM syndromic_baselines
    WHERE tenant_id = ${context.principal.tenantId}
      AND data_environment = ${context.dataEnvironment}
      AND id = ${SYNTHETIC_BASELINE_ID}
      AND synthetic = true
    LIMIT 1
  `);
  const baseline = baselineResult.rows[0] as unknown as BaselineRow | undefined;
  const observed = Number(observation?.observed_count ?? 0);
  const independentSourceCount = Number(
    observation?.independent_source_count ?? 0,
  );
  const facilityIds = observation?.facility_ids ?? [];
  const earlyCount = Number(observation?.early_count ?? 0);
  const recentCount = Number(observation?.recent_count ?? 0);
  const growthRate =
    earlyCount === 0 ? undefined : (recentCount - earlyCount) / earlyCount;
  const deviation = evaluateBaselineDeviation({
    observed,
    baselineSamples: baseline?.sample_window_counts ?? [],
    independentSourceCount,
    facilityCount: facilityIds.length,
    minimumObserved: 15,
    minimumIndependentSources: 2,
    minimumRelativeIncrease: 0.75,
    minimumStandardDeviations: 2,
  });
  const confounders = await feedConfounders(context, windowStart, windowEnd);
  if (!deviation.detected) {
    return {
      detected: false,
      deviation,
      confounders,
      limitations: [
        ...deviation.limitations,
        "No signal was created because the versioned detection criteria were not met.",
      ],
    };
  }

  const signalId = `SYN-SIGNAL-GI-${workflowFingerprint({
    regionId: SYNTHETIC_REGION_ID,
    windowStart: windowStart.toISOString(),
    windowEnd: windowEnd.toISOString(),
    methodVersion: deviation.methodVersion,
  })}`;
  const appended = await appendSyntheticCommand(context, {
    aggregateType: "signal",
    aggregateId: signalId,
    eventType: "atlas.command.signal.detected.v1",
    idempotencyKey: `detector:${workflowFingerprint({
      signalId,
      observed,
      expected: deviation.expected,
    })}`,
    expectedStreamSequence: 0,
    occurredAt: windowEnd.toISOString(),
    sourceRecordId: SYNTHETIC_BASELINE_ID,
    verification: "system_verified",
    payload: {
      signalId,
      signalType: "symptom_anomaly",
      lifecycleState: "detected",
      title: "Acute gastrointestinal syndrome watch",
      subjectScope: {
        subject: "region",
        facilityIds,
        regionIds: [SYNTHETIC_REGION_ID],
        phenotypeConceptIds: [
          "atlas:phenotype:gastrointestinal",
          ...GI_PHENOTYPE_IDS,
        ],
        diseaseConceptIds: [],
      },
      observed: { availability: "available", value: deviation.observed },
      expected: {
        availability:
          deviation.expected === null ? "unavailable" : "available",
        value: deviation.expected,
      },
      absoluteDifference: deviation.absoluteDifference,
      relativeIncrease: deviation.relativeIncrease,
      timeWindowStart: windowStart.toISOString(),
      timeWindowEnd: windowEnd.toISOString(),
      geography: {
        countryCode: "US",
        regionIds: [SYNTHETIC_REGION_ID],
        geometryRef: SYNTHETIC_REGION_ID,
      },
      geographicPrecision: "multi_region",
      independentSourceCount,
      earliestObservationAt: toIso(observation.earliest_observation_at),
      latestObservationAt: toIso(observation.latest_observation_at),
      growthRate,
      severityIndicators: {
        hospitalizations: null,
        icuAdmissions: null,
        deaths: null,
        availability: "unknown",
      },
      sourceDependence: {
        independentSourceCount,
        sharedInfrastructureKnown: false,
        note:
          "Three synthetic connector instances are treated as independent fixtures; shared real-world infrastructure has not been evaluated.",
      },
      method: deviation.method,
      methodVersion: deviation.methodVersion,
      confidence: undefined,
      limitations: [
        ...deviation.limitations,
        "Etiology unconfirmed.",
        "Synthetic validation event; not a real outbreak or public-health alert.",
      ],
      confounders,
    },
    source: {
      sourceId: "SYN-SOURCE-DETECTOR",
      sourceSystem: "atlas.synthetic.signal-detector",
      extractionMethod: deviation.method,
      permittedUses: ["synthetic_validation", "development_testing"],
      limitations: [
        "Synthetic detector output; excluded from production analytics and external notification.",
      ],
    },
  });

  const membershipResult = await db.execute(sql`
    SELECT
      observation.id AS observation_id,
      observation.patient_id,
      observation.encounter_id,
      encounter.facility_id,
      observation.provenance ->> 'sourceId' AS source_id
    FROM observations AS observation
    JOIN encounters AS encounter
      ON encounter.tenant_id = observation.tenant_id
      AND encounter.data_environment = observation.data_environment
      AND encounter.id = observation.encounter_id
    WHERE observation.tenant_id = ${context.principal.tenantId}
      AND observation.data_environment = ${context.dataEnvironment}
      AND observation.synthetic = true
      AND observation.status <> 'entered_in_error'
      AND observation.phenotype_concept_id IN (
        'atlas:phenotype:high-volume-diarrhea',
        'atlas:phenotype:vomiting',
        'atlas:phenotype:acute-abdominal-pain'
      )
      AND observation.observed_at >= ${windowStart.toISOString()}
      AND observation.observed_at <= ${windowEnd.toISOString()}
  `);
  for (const row of membershipResult.rows as unknown as MembershipRow[]) {
    await db.execute(sql`
      INSERT INTO signal_memberships (
        id,
        tenant_id,
        data_environment,
        signal_id,
        patient_id,
        encounter_id,
        observation_id,
        facility_id,
        source_id,
        membership_reason,
        source_event_id
      ) VALUES (
        ${`SYN-MEMBER-${row.observation_id.replace(/^SYN-/, "")}`},
        ${context.principal.tenantId},
        ${context.dataEnvironment},
        ${signalId},
        ${row.patient_id},
        ${row.encounter_id},
        ${row.observation_id},
        ${row.facility_id},
        ${row.source_id},
        'Matched the governed acute gastrointestinal phenotype set in the signal window.',
        ${appended.eventId}
      )
      ON CONFLICT (tenant_id, data_environment, id)
      DO NOTHING
    `);
  }
  await drainCommandProjector();
  const notificationCount = await evaluateSyntheticSignalSubscriptions(
    context,
    signalId,
  );
  return {
    detected: true,
    signalId,
    canonicalEventId: appended.eventId,
    deviation,
    windowStart: windowStart.toISOString(),
    windowEnd: windowEnd.toISOString(),
    facilityIds,
    independentSourceCount,
    confounders,
    notificationCount,
    etiology: "unconfirmed",
    confidence: null,
    limitations: [
      "Synthetic validation signal; no real event, patient, or outbreak is represented.",
      "Human review is required before any lifecycle escalation.",
    ],
  };
}

export async function transitionSyntheticSignal(
  context: AtlasRequestContext,
  signalId: string,
  input: {
    idempotencyKey: string;
    expectedStreamSequence: number;
    state: SignalLifecycleState;
    reason: string;
    reviewerId: string;
    reviewedAt: string;
    verification: "unverified" | "source_verified" | "clinician_verified" | "system_verified";
    confounders: string[];
  },
): Promise<Record<string, unknown>> {
  assertCommandWriteEnabled(context);
  if (input.reviewerId !== context.principal.actorId) {
    throw new Error("signal_reviewer_must_match_authenticated_actor");
  }
  const current = await db.execute(sql`
    SELECT
      lifecycle_state,
      source_event_id
    FROM clinical_signals
    WHERE tenant_id = ${context.principal.tenantId}
      AND data_environment = ${context.dataEnvironment}
      AND id = ${signalId}
      AND synthetic = true
    LIMIT 1
  `);
  const row = current.rows[0] as
    | { lifecycle_state: SignalLifecycleState; source_event_id: string }
    | undefined;
  if (!row) throw new Error("signal_not_registered");
  if (!signalTransitionAllowed(row.lifecycle_state, input.state)) {
    throw new Error(
      `invalid_signal_transition:${row.lifecycle_state}:${input.state}`,
    );
  }
  const appended = await appendSyntheticCommand(context, {
    aggregateType: "signal",
    aggregateId: signalId,
    eventType: "atlas.command.signal.transitioned.v1",
    idempotencyKey: input.idempotencyKey,
    expectedStreamSequence: input.expectedStreamSequence,
    occurredAt: input.reviewedAt,
    verification: input.verification,
    payload: {
      signalId,
      lifecycleState: input.state,
      previousLifecycleState: row.lifecycle_state,
      reason: input.reason,
      reviewerId: input.reviewerId,
      reviewedAt: input.reviewedAt,
      confounders: input.confounders,
    },
  });
  await drainCommandProjector();
  const notificationCount = await evaluateSyntheticSignalSubscriptions(
    context,
    signalId,
  );
  return {
    signalId,
    previousState: row.lifecycle_state,
    state: input.state,
    canonicalEventId: appended.eventId,
    notificationCount,
  };
}

export async function listSyntheticSignals(
  context: AtlasRequestContext,
): Promise<Record<string, unknown>[]> {
  const result = await db.execute(sql`
    SELECT
      signal.id,
      signal.signal_type AS "signalType",
      signal.lifecycle_state AS "lifecycleState",
      signal.title,
      signal.observed_value AS "observedCount",
      signal.observed_availability AS "observedAvailability",
      signal.expected_value AS "expectedCount",
      signal.expected_availability AS "expectedAvailability",
      signal.absolute_difference AS "absoluteDifference",
      signal.relative_increase AS "relativeIncrease",
      signal.time_window_start AS "timeWindowStart",
      signal.time_window_end AS "timeWindowEnd",
      signal.geography,
      signal.geographic_precision AS "geographicPrecision",
      signal.facility_ids AS "facilityIds",
      signal.independent_source_count AS "independentSourceCount",
      signal.earliest_observation_at AS "earliestObservationAt",
      signal.latest_observation_at AS "latestObservationAt",
      signal.method,
      signal.method_version AS "methodVersion",
      signal.growth_rate AS "growthRate",
      signal.severity_indicators AS "severityIndicators",
      signal.source_dependence AS "sourceDependence",
      signal.confidence,
      signal.limitations,
      signal.confounders,
      signal.reviewer_id AS "reviewerId",
      signal.investigation_id AS "investigationId",
      signal.verification,
      signal.synthetic,
      COUNT(DISTINCT membership.patient_id)::integer AS "affectedPatientCount",
      COUNT(DISTINCT membership.encounter_id)::integer AS "affectedEncounterCount"
    FROM clinical_signals AS signal
    LEFT JOIN signal_memberships AS membership
      ON membership.tenant_id = signal.tenant_id
      AND membership.data_environment = signal.data_environment
      AND membership.signal_id = signal.id
    WHERE signal.tenant_id = ${context.principal.tenantId}
      AND signal.data_environment = ${context.dataEnvironment}
    GROUP BY
      signal.tenant_id,
      signal.data_environment,
      signal.id
    ORDER BY signal.time_window_end DESC
    LIMIT 100
  `);
  return result.rows as Record<string, unknown>[];
}

export async function listAuthorizedSyntheticSignalMembers(
  context: AtlasRequestContext,
  signalId: string,
): Promise<Record<string, unknown>[]> {
  if (
    context.dataEnvironment === "production" ||
    context.dataEnvironment === "staging"
  ) {
    throw new Error("synthetic_signal_membership_forbidden_in_production_like_environment");
  }
  await drainCommandProjector();
  const patientScope =
    context.principal.patientIds.length === 0
      ? sql`TRUE`
      : sql`membership.patient_id IN (${
          sql.join(
            context.principal.patientIds.map(id => sql`${id}`),
            sql`, `,
          )
        })`;
  const facilityScope =
    context.principal.facilityIds.length === 0
      ? sql`TRUE`
      : sql`membership.facility_id IN (${
          sql.join(
            context.principal.facilityIds.map(id => sql`${id}`),
            sql`, `,
          )
        })`;
  const result = await db.execute(sql`
    SELECT
      membership.patient_id AS "patientId",
      patient.pseudonym,
      patient.demographics,
      membership.encounter_id AS "encounterId",
      membership.facility_id AS "facilityId",
      membership.observation_id AS "observationId",
      observation.original_text AS "originalWording",
      observation.phenotype_concept_id AS "phenotypeConceptId",
      observation.observed_at AS "observedAt",
      membership.source_id AS "sourceId",
      membership.membership_reason AS "membershipReason"
    FROM signal_memberships AS membership
    JOIN patients AS patient
      ON patient.tenant_id = membership.tenant_id
      AND patient.data_environment = membership.data_environment
      AND patient.id = membership.patient_id
      AND patient.synthetic = true
    JOIN observations AS observation
      ON observation.tenant_id = membership.tenant_id
      AND observation.data_environment = membership.data_environment
      AND observation.id = membership.observation_id
      AND observation.synthetic = true
    WHERE membership.tenant_id = ${context.principal.tenantId}
      AND membership.data_environment = ${context.dataEnvironment}
      AND membership.signal_id = ${signalId}
      AND ${patientScope}
      AND ${facilityScope}
    ORDER BY observation.observed_at DESC, membership.patient_id
    LIMIT 500
  `);
  return result.rows as Record<string, unknown>[];
}

function facilityScopeSql(context: AtlasRequestContext) {
  const ids = context.principal.facilityIds;
  if (ids.length === 0) return sql`TRUE`;
  return sql`encounter.facility_id IN (${sql.join(ids.map(id => sql`${id}`), sql`, `)})`;
}

export async function aggregateSymptomMap(
  context: AtlasRequestContext,
  input: {
    phenotypeConceptIds: string[];
    start: string;
    end: string;
    regionId: string;
    minimumCellSize?: number;
  },
): Promise<{
  cells: PrivacyAggregateCell[];
  suppressedCellCount: number;
  minimumCellSize: number;
  patientLocationsReturned: false;
  limitations: string[];
}> {
  if (
    context.dataEnvironment === "production" ||
    context.dataEnvironment === "staging"
  ) {
    throw new Error("wave2_aggregate_map_forbidden_in_production_like_environment");
  }
  if (process.env.ATLAS_COMMAND_MAP !== "true") {
    throw new Error("ATLAS_COMMAND_MAP_not_enabled");
  }
  const start = new Date(input.start);
  const end = new Date(input.end);
  if (
    !Number.isFinite(start.getTime()) ||
    !Number.isFinite(end.getTime()) ||
    end <= start ||
    end.getTime() - start.getTime() < 24 * 60 * 60_000 ||
    end.getTime() - start.getTime() > 366 * 24 * 60 * 60_000
  ) {
    throw new Error("map_time_window_must_be_between_24_hours_and_366_days");
  }
  if (
    context.principal.regionIds.length > 0 &&
    !context.principal.regionIds.includes(input.regionId)
  ) {
    throw new Error("region_access_denied");
  }
  if (input.phenotypeConceptIds.length === 0) {
    throw new Error("map_phenotype_selection_required");
  }
  const minimumCellSize = Math.max(
    5,
    Number(process.env.ATLAS_MAP_MINIMUM_CELL_SIZE ?? 5),
    input.minimumCellSize ?? 5,
  );
  const result = await db.execute(sql`
    SELECT
      CONCAT('facility:', encounter.facility_id) AS cell_id,
      location.region_id,
      1::integer AS facility_count,
      COUNT(
        DISTINCT observation.provenance ->> 'sourceId'
      )::integer AS independent_source_count,
      COUNT(DISTINCT observation.encounter_id)::integer AS count,
      ST_Y(location.point::geometry) AS latitude,
      ST_X(location.point::geometry) AS longitude,
      location.precision
    FROM observations AS observation
    JOIN encounters AS encounter
      ON encounter.tenant_id = observation.tenant_id
      AND encounter.data_environment = observation.data_environment
      AND encounter.id = observation.encounter_id
    JOIN facilities AS facility
      ON facility.tenant_id = encounter.tenant_id
      AND facility.data_environment = encounter.data_environment
      AND facility.id = encounter.facility_id
    JOIN locations AS location
      ON location.tenant_id = facility.tenant_id
      AND location.data_environment = facility.data_environment
      AND location.id = facility.location ->> 'geometryRef'
    WHERE observation.tenant_id = ${context.principal.tenantId}
      AND observation.data_environment = ${context.dataEnvironment}
      AND observation.synthetic = true
      AND observation.status <> 'entered_in_error'
      AND observation.phenotype_concept_id IN (${
        sql.join(input.phenotypeConceptIds.map(id => sql`${id}`), sql`, `)
      })
      AND observation.observed_at >= ${start.toISOString()}
      AND observation.observed_at <= ${end.toISOString()}
      AND location.region_id = ${input.regionId}
      AND location.review_state = 'synthetic_verified'
      AND ${facilityScopeSql(context)}
    GROUP BY
      encounter.facility_id,
      location.region_id,
      location.point,
      location.precision
    ORDER BY encounter.facility_id
  `);
  const rawCells = (result.rows as Record<string, unknown>[]).map(row => ({
    cellId: String(row.cell_id),
    regionId: String(row.region_id),
    facilityCount: Number(row.facility_count),
    independentSourceCount: Number(row.independent_source_count),
    count: Number(row.count),
    centroid:
      row.latitude === null || row.longitude === null
        ? null
        : {
            latitude: Number(row.latitude),
            longitude: Number(row.longitude),
          },
    precision: String(row.precision) as
      | "facility"
      | "city"
      | "county"
      | "state"
      | "country",
  }));
  const cells = enforceAggregatePrivacy(rawCells, minimumCellSize);
  return {
    cells,
    suppressedCellCount: cells.filter(cell => cell.suppressed).length,
    minimumCellSize,
    patientLocationsReturned: false,
    limitations: [
      "Only reviewed facility-level aggregate centroids are returned.",
      "Small cells suppress both count and centroid; patient coordinates are never returned.",
      "Synthetic validation map; no real burden, incidence, or public-health event is represented.",
    ],
  };
}

export async function aggregateDiseaseMap(
  context: AtlasRequestContext,
  input: {
    diseaseConceptIds: string[];
    assertionStates: string[];
    start: string;
    end: string;
    regionId: string;
    minimumCellSize?: number;
  },
): Promise<{
  cells: PrivacyAggregateCell[];
  visibleAggregatePatientCount: number;
  suppressedCellCount: number;
  minimumCellSize: number;
  patientLocationsReturned: false;
  limitations: string[];
}> {
  if (
    context.dataEnvironment === "production" ||
    context.dataEnvironment === "staging"
  ) {
    throw new Error("wave2_aggregate_map_forbidden_in_production_like_environment");
  }
  if (process.env.ATLAS_COMMAND_MAP !== "true") {
    throw new Error("ATLAS_COMMAND_MAP_not_enabled");
  }
  const start = new Date(input.start);
  const end = new Date(input.end);
  if (
    !Number.isFinite(start.getTime()) ||
    !Number.isFinite(end.getTime()) ||
    end <= start ||
    end.getTime() - start.getTime() < 24 * 60 * 60_000 ||
    end.getTime() - start.getTime() > 366 * 24 * 60 * 60_000
  ) {
    throw new Error("map_time_window_must_be_between_24_hours_and_366_days");
  }
  if (
    context.principal.regionIds.length > 0 &&
    !context.principal.regionIds.includes(input.regionId)
  ) {
    throw new Error("region_access_denied");
  }
  if (
    input.diseaseConceptIds.length === 0 ||
    input.assertionStates.length === 0
  ) {
    throw new Error("map_disease_and_assertion_state_required");
  }
  const minimumCellSize = Math.max(
    5,
    Number(process.env.ATLAS_MAP_MINIMUM_CELL_SIZE ?? 5),
    input.minimumCellSize ?? 5,
  );
  const result = await db.execute(sql`
    SELECT
      CONCAT('facility:', encounter.facility_id) AS cell_id,
      location.region_id,
      1::integer AS facility_count,
      COUNT(
        DISTINCT diagnosis.provenance ->> 'sourceId'
      )::integer AS independent_source_count,
      COUNT(DISTINCT diagnosis.patient_id)::integer AS count,
      ST_Y(location.point::geometry) AS latitude,
      ST_X(location.point::geometry) AS longitude,
      location.precision
    FROM diagnosis_assertions AS diagnosis
    JOIN encounters AS encounter
      ON encounter.tenant_id = diagnosis.tenant_id
      AND encounter.data_environment = diagnosis.data_environment
      AND encounter.id = diagnosis.encounter_id
    JOIN facilities AS facility
      ON facility.tenant_id = encounter.tenant_id
      AND facility.data_environment = encounter.data_environment
      AND facility.id = encounter.facility_id
    JOIN locations AS location
      ON location.tenant_id = facility.tenant_id
      AND location.data_environment = facility.data_environment
      AND location.id = facility.location ->> 'geometryRef'
    WHERE diagnosis.tenant_id = ${context.principal.tenantId}
      AND diagnosis.data_environment = ${context.dataEnvironment}
      AND diagnosis.synthetic = true
      AND diagnosis.disease_concept_id IN (${
        sql.join(input.diseaseConceptIds.map(id => sql`${id}`), sql`, `)
      })
      AND diagnosis.assertion_state IN (${
        sql.join(input.assertionStates.map(value => sql`${value}`), sql`, `)
      })
      AND diagnosis.effective_at >= ${start.toISOString()}
      AND diagnosis.effective_at <= ${end.toISOString()}
      AND location.region_id = ${input.regionId}
      AND location.review_state = 'synthetic_verified'
      AND ${facilityScopeSql(context)}
    GROUP BY
      encounter.facility_id,
      location.region_id,
      location.point,
      location.precision
    ORDER BY encounter.facility_id
  `);
  const rawCells = (result.rows as Record<string, unknown>[]).map(row => ({
    cellId: String(row.cell_id),
    regionId: String(row.region_id),
    facilityCount: Number(row.facility_count),
    independentSourceCount: Number(row.independent_source_count),
    count: Number(row.count),
    centroid:
      row.latitude === null || row.longitude === null
        ? null
        : {
            latitude: Number(row.latitude),
            longitude: Number(row.longitude),
          },
    precision: String(row.precision) as
      | "facility"
      | "city"
      | "county"
      | "state"
      | "country",
  }));
  const cells = enforceAggregatePrivacy(rawCells, minimumCellSize);
  return {
    cells,
    visibleAggregatePatientCount: cells.reduce(
      (sum, cell) => sum + (cell.displayedCount ?? 0),
      0,
    ),
    suppressedCellCount: cells.filter(cell => cell.suppressed).length,
    minimumCellSize,
    patientLocationsReturned: false,
    limitations: [
      "The visible aggregate count sums unsuppressed facility cells and is not represented as a unique-patient total across facilities.",
      "Diagnosis states are explicit and never combined silently.",
      "Only reviewed facility-level aggregate centroids are returned; patient coordinates are never returned.",
      "Synthetic validation map; no real disease burden is represented.",
    ],
  };
}
