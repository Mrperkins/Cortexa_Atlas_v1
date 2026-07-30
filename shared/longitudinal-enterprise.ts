import { createHash } from "node:crypto";
import { z } from "zod";
import type { AtlasRole } from "./security.ts";

const syntheticId = z.string().trim().regex(/^SYN-[A-Za-z0-9._:-]{1,120}$/);
const nonEmptyId = z.string().trim().min(1).max(180);
const dateTime = z.string().datetime({ offset: true });

export const PATIENT_REVIEW_SIGNAL_STATES = [
  "detected",
  "acknowledged",
  "under_review",
  "actioned",
  "dismissed",
  "resolved",
] as const;
export type PatientReviewSignalState =
  (typeof PATIENT_REVIEW_SIGNAL_STATES)[number];

const PATIENT_REVIEW_SIGNAL_TRANSITIONS: Record<
  PatientReviewSignalState,
  readonly PatientReviewSignalState[]
> = {
  detected: ["acknowledged", "under_review", "dismissed"],
  acknowledged: ["under_review", "actioned", "dismissed", "resolved"],
  under_review: ["actioned", "dismissed", "resolved"],
  actioned: ["under_review", "resolved"],
  dismissed: ["under_review"],
  resolved: [],
};

export function patientReviewSignalTransitionAllowed(
  current: PatientReviewSignalState,
  next: PatientReviewSignalState,
): boolean {
  return PATIENT_REVIEW_SIGNAL_TRANSITIONS[current].includes(next);
}

export const PATIENT_CHANGE_KINDS = [
  "abrupt_change",
  "slow_drift",
  "increased_variability",
  "repeated_episodes",
  "failure_to_return_to_baseline",
  "temporal_association",
] as const;
export type PatientChangeKind = (typeof PATIENT_CHANGE_KINDS)[number];

export const baselineSampleSchema = z.object({
  observationId: syntheticId,
  observationCode: nonEmptyId,
  observedAt: dateTime,
  value: z.number().finite(),
  unit: z.string().trim().min(1).max(60),
  sourceId: nonEmptyId,
  verification: z.enum([
    "unverified",
    "source_verified",
    "clinician_verified",
    "system_verified",
  ]),
  dataQuality: z.enum(["unknown", "incomplete", "complete", "conflicting"]),
}).strict();
export type BaselineSample = z.infer<typeof baselineSampleSchema>;

export const baselineDefinitionSchema = z.object({
  definitionVersion: z.literal("1.0"),
  patientId: syntheticId,
  observationCode: nonEmptyId,
  unit: z.string().trim().min(1).max(60),
  method: z.literal("median_mad"),
  minimumSamples: z.number().int().min(5).max(500),
  lookbackDays: z.number().int().min(1).max(3_650),
  asOf: dateTime,
}).strict();
export type BaselineDefinition = z.infer<typeof baselineDefinitionSchema>;

export interface PersonalizedBaseline {
  definitionVersion: "1.0";
  patientId: string;
  observationCode: string;
  unit: string;
  method: "median_mad";
  available: boolean;
  sampleCount: number;
  sampleObservationIds: string[];
  independentSourceCount: number;
  sourceIds: string[];
  median: number | null;
  medianAbsoluteDeviation: number | null;
  firstObservedAt: string | null;
  lastObservedAt: string | null;
  asOf: string;
  fingerprint: string;
  limitations: string[];
}

function median(values: number[]): number {
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[middle - 1] + sorted[middle]) / 2
    : sorted[middle];
}

function stableJson(value: unknown): string {
  if (value === undefined) return "undefined";
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.entries(value as Record<string, unknown>)
      .filter(([, entry]) => entry !== undefined)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, entry]) => `${JSON.stringify(key)}:${stableJson(entry)}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

export function longitudinalFingerprint(value: unknown): string {
  return `lg1-${createHash("sha256").update(stableJson(value)).digest("hex").slice(0, 32)}`;
}

export function computePersonalizedBaseline(
  definitionInput: BaselineDefinition,
  samplesInput: BaselineSample[],
): PersonalizedBaseline {
  const definition = baselineDefinitionSchema.parse(definitionInput);
  const asOfMs = Date.parse(definition.asOf);
  const windowStartMs = asOfMs - definition.lookbackDays * 86_400_000;
  const samples = samplesInput
    .map(sample => baselineSampleSchema.parse(sample))
    .filter(sample =>
      sample.observationCode === definition.observationCode &&
      sample.unit === definition.unit &&
      sample.dataQuality === "complete" &&
      sample.verification !== "unverified" &&
      Date.parse(sample.observedAt) <= asOfMs &&
      Date.parse(sample.observedAt) >= windowStartMs
    )
    .sort((left, right) =>
      Date.parse(left.observedAt) - Date.parse(right.observedAt)
    );
  const limitations: string[] = [];
  if (samples.length < definition.minimumSamples) {
    limitations.push(
      `Baseline unavailable: ${samples.length} eligible samples; ${definition.minimumSamples} required.`,
    );
  }
  const sourceCount = new Set(samples.map(sample => sample.sourceId)).size;
  const sourceIds = [...new Set(samples.map(sample => sample.sourceId))].sort();
  if (sourceCount < 1) limitations.push("No attributable source was available.");
  const values = samples.map(sample => sample.value);
  const center = values.length ? median(values) : null;
  const mad = center === null
    ? null
    : median(values.map(value => Math.abs(value - center)));
  if (samples.length >= definition.minimumSamples && mad === 0) {
    limitations.push(
      "Median absolute deviation is zero; standardized change is unavailable until variability is observed.",
    );
  }
  const available =
    samples.length >= definition.minimumSamples &&
    center !== null &&
    mad !== null &&
    mad > 0;
  const fingerprint = longitudinalFingerprint({
    definition,
    sampleIds: samples.map(sample => sample.observationId),
  });
  return {
    definitionVersion: "1.0",
    patientId: definition.patientId,
    observationCode: definition.observationCode,
    unit: definition.unit,
    method: "median_mad",
    available,
    sampleCount: samples.length,
    sampleObservationIds: samples.map(sample => sample.observationId),
    independentSourceCount: sourceCount,
    sourceIds,
    median: available ? center : null,
    medianAbsoluteDeviation: available ? mad : null,
    firstObservedAt: samples[0]?.observedAt ?? null,
    lastObservedAt: samples.at(-1)?.observedAt ?? null,
    asOf: definition.asOf,
    fingerprint,
    limitations,
  };
}

export const patientChangePolicySchema = z.object({
  policyVersion: z.literal("1.0"),
  abruptRobustZ: z.number().positive().max(20),
  driftMadUnits: z.number().positive().max(20),
  variabilityRatio: z.number().min(1).max(20),
  repeatedEpisodeCount: z.number().int().min(2).max(20),
  failureToBaselineCount: z.number().int().min(2).max(20),
  recentWindowSamples: z.number().int().min(3).max(50),
}).strict();
export type PatientChangePolicy = z.infer<typeof patientChangePolicySchema>;

export interface PatientChangeEvidence {
  kind: PatientChangeKind;
  observationCode: string;
  observedValue: number | null;
  baselineMedian: number;
  baselineMad: number;
  robustZ: number | null;
  windowStart: string;
  windowEnd: string;
  supportingObservationIds: string[];
  explanation: string;
  limitations: string[];
}

function linearSlopePerDay(samples: BaselineSample[]): number {
  if (samples.length < 2) return 0;
  const origin = Date.parse(samples[0].observedAt);
  const points = samples.map(sample => ({
    x: (Date.parse(sample.observedAt) - origin) / 86_400_000,
    y: sample.value,
  }));
  const meanX = points.reduce((sum, point) => sum + point.x, 0) / points.length;
  const meanY = points.reduce((sum, point) => sum + point.y, 0) / points.length;
  const numerator = points.reduce(
    (sum, point) => sum + (point.x - meanX) * (point.y - meanY),
    0,
  );
  const denominator = points.reduce(
    (sum, point) => sum + (point.x - meanX) ** 2,
    0,
  );
  return denominator === 0 ? 0 : numerator / denominator;
}

export function detectPatientChanges(input: {
  baseline: PersonalizedBaseline;
  recentSamples: BaselineSample[];
  policy: PatientChangePolicy;
}): PatientChangeEvidence[] {
  const policy = patientChangePolicySchema.parse(input.policy);
  const baseline = input.baseline;
  if (
    !baseline.available ||
    baseline.median === null ||
    baseline.medianAbsoluteDeviation === null ||
    baseline.medianAbsoluteDeviation <= 0
  ) {
    return [];
  }
  const samples = input.recentSamples
    .map(sample => baselineSampleSchema.parse(sample))
    .filter(sample =>
      sample.observationCode === baseline.observationCode &&
      sample.unit === baseline.unit &&
      sample.dataQuality === "complete" &&
      sample.verification !== "unverified" &&
      Date.parse(sample.observedAt) <= Date.parse(baseline.asOf)
    )
    .sort((left, right) =>
      Date.parse(left.observedAt) - Date.parse(right.observedAt)
    )
    .slice(-policy.recentWindowSamples);
  if (samples.length === 0) return [];
  const robustZ = (value: number) =>
    0.6745 * (value - baseline.median!) / baseline.medianAbsoluteDeviation!;
  const results: PatientChangeEvidence[] = [];
  const latest = samples.at(-1)!;
  const latestZ = robustZ(latest.value);
  const common = {
    observationCode: baseline.observationCode,
    baselineMedian: baseline.median,
    baselineMad: baseline.medianAbsoluteDeviation,
    windowStart: samples[0].observedAt,
    windowEnd: latest.observedAt,
    supportingObservationIds: samples.map(sample => sample.observationId),
  };
  if (Math.abs(latestZ) >= policy.abruptRobustZ) {
    results.push({
      ...common,
      kind: "abrupt_change",
      observedValue: latest.value,
      robustZ: latestZ,
      explanation:
        `${baseline.observationCode} changed to ${latest.value} ${baseline.unit}, ` +
        `${Math.abs(latestZ).toFixed(1)} robust deviations from the personalized median.`,
      limitations: [
        "Review signal only; this change does not establish deterioration or diagnosis.",
      ],
    });
  }
  const elapsedDays = Math.max(
    1,
    (Date.parse(latest.observedAt) - Date.parse(samples[0].observedAt)) /
      86_400_000,
  );
  const driftMadUnits =
    Math.abs(linearSlopePerDay(samples) * elapsedDays) /
    baseline.medianAbsoluteDeviation;
  if (samples.length >= 4 && driftMadUnits >= policy.driftMadUnits) {
    results.push({
      ...common,
      kind: "slow_drift",
      observedValue: latest.value,
      robustZ: latestZ,
      explanation:
        `${baseline.observationCode} shows a sustained directional change of ` +
        `${driftMadUnits.toFixed(1)} baseline MAD units across the review window.`,
      limitations: [
        "Trend is a mathematical description and does not establish cause.",
      ],
    });
  }
  if (samples.length >= 4) {
    const recentMedian = median(samples.map(sample => sample.value));
    const recentMad = median(
      samples.map(sample => Math.abs(sample.value - recentMedian)),
    );
    const variabilityRatio =
      recentMad / baseline.medianAbsoluteDeviation;
    if (variabilityRatio >= policy.variabilityRatio) {
      results.push({
        ...common,
        kind: "increased_variability",
        observedValue: latest.value,
        robustZ: latestZ,
        explanation:
          `${baseline.observationCode} variability is ${variabilityRatio.toFixed(1)}× ` +
          "the personalized baseline variability.",
        limitations: [
          "Source, measurement-method, adherence, and care-setting changes must be reviewed.",
        ],
      });
    }
  }
  const episodeSamples = samples.filter(
    sample => Math.abs(robustZ(sample.value)) >= policy.abruptRobustZ,
  );
  if (episodeSamples.length >= policy.repeatedEpisodeCount) {
    results.push({
      ...common,
      kind: "repeated_episodes",
      observedValue: latest.value,
      robustZ: latestZ,
      supportingObservationIds: episodeSamples.map(sample => sample.observationId),
      explanation:
        `${episodeSamples.length} repeated deviations from the personalized baseline ` +
        "occurred during the review window.",
      limitations: [
        "Episodes may reflect repeated measurement or source duplication and require review.",
      ],
    });
  }
  const tail = samples.slice(-policy.failureToBaselineCount);
  if (
    tail.length === policy.failureToBaselineCount &&
    tail.every(sample => Math.abs(robustZ(sample.value)) >= policy.abruptRobustZ)
  ) {
    results.push({
      ...common,
      kind: "failure_to_return_to_baseline",
      observedValue: latest.value,
      robustZ: latestZ,
      supportingObservationIds: tail.map(sample => sample.observationId),
      explanation:
        `${baseline.observationCode} remained outside the configured personalized ` +
        `baseline band for ${tail.length} consecutive observations.`,
      limitations: [
        "The configured band is a review policy, not a clinical reference range.",
      ],
    });
  }
  return results;
}

export const DISEASE_MONITORING_MODULES = [
  {
    id: "heart_failure",
    displayName: "Heart failure longitudinal review",
    diseaseConceptIds: ["atlas:disease:heart-failure"],
    observationCodes: [
      "body_weight",
      "edema_status",
      "bnp",
      "nt_probnp",
      "resting_heart_rate",
      "systolic_blood_pressure",
      "serum_creatinine",
      "dyspnea_status",
      "activity_tolerance",
    ],
    reviewQuestion:
      "Has this patient changed meaningfully from their own cardiopulmonary and renal baseline?",
  },
  {
    id: "stroke",
    displayName: "Stroke and cerebrovascular longitudinal review",
    diseaseConceptIds: [
      "atlas:disease:ischemic-stroke",
      "atlas:disease:transient-ischemic-attack",
    ],
    observationCodes: [
      "focal_neurologic_symptom",
      "systolic_blood_pressure",
      "atrial_fibrillation_burden",
      "anticoagulant_adherence",
      "tia_episode_count",
      "functional_status",
    ],
    reviewQuestion:
      "Are new focal symptoms, recurrent events, rhythm burden, adherence, or function changes present?",
  },
  {
    id: "multiple_sclerosis",
    displayName: "Multiple sclerosis and demyelinating longitudinal review",
    diseaseConceptIds: ["atlas:disease:multiple-sclerosis"],
    observationCodes: [
      "new_neurologic_finding",
      "relapse_episode_count",
      "imaging_activity",
      "treatment_adherence",
      "infection_status",
      "disability_score",
      "fatigue_score",
      "mobility_score",
    ],
    reviewQuestion:
      "Do neurologic, imaging, adherence, infection, fatigue, or mobility changes warrant specialist review?",
  },
  {
    id: "dementia",
    displayName: "Dementia and cognitive longitudinal review",
    diseaseConceptIds: [
      "atlas:disease:alzheimer-disease",
      "atlas:disease:vascular-dementia",
      "atlas:disease:lewy-body-dementia",
    ],
    observationCodes: [
      "cognitive_score",
      "functional_status",
      "medication_change",
      "fall_count",
      "delirium_episode_count",
      "sleep_duration",
      "behavior_change",
      "caregiver_observation",
    ],
    reviewQuestion:
      "Has cognition or function changed, and are reversible contributors or safety concerns present?",
  },
] as const;

export type DiseaseMonitoringModuleId =
  (typeof DISEASE_MONITORING_MODULES)[number]["id"];

export function diseaseMonitoringModule(
  id: string,
): (typeof DISEASE_MONITORING_MODULES)[number] | null {
  return DISEASE_MONITORING_MODULES.find(module => module.id === id) ?? null;
}

export const patientReviewSignalInputSchema = z.object({
  signalId: syntheticId,
  patientId: syntheticId,
  moduleId: z.enum([
    "heart_failure",
    "stroke",
    "multiple_sclerosis",
    "dementia",
  ]),
  baselineId: syntheticId,
  detectedAt: dateTime,
  changeEvidence: z.array(z.object({
    kind: z.enum(PATIENT_CHANGE_KINDS),
    observationCode: nonEmptyId,
    observedValue: z.number().nullable(),
    baselineMedian: z.number(),
    baselineMad: z.number().positive(),
    robustZ: z.number().nullable(),
    windowStart: dateTime,
    windowEnd: dateTime,
    supportingObservationIds: z.array(syntheticId).min(1).max(100),
    explanation: z.string().trim().min(10).max(1_000),
    limitations: z.array(z.string().trim().min(1).max(500)).max(20),
  }).strict()).min(1).max(30),
  contradictions: z.array(z.string().trim().min(1).max(500)).max(20),
  dataQualityLimitations: z.array(z.string().trim().min(1).max(500)).max(20),
}).strict();
export type PatientReviewSignalInput =
  z.infer<typeof patientReviewSignalInputSchema>;

export function buildPatientReviewSignal(inputValue: PatientReviewSignalInput) {
  const input = patientReviewSignalInputSchema.parse(inputValue);
  const module = diseaseMonitoringModule(input.moduleId)!;
  const kinds = [...new Set(input.changeEvidence.map(item => item.kind))];
  return {
    ...input,
    state: "detected" as const,
    title: `${module.displayName}: review requested`,
    whatChanged: input.changeEvidence.map(item => item.explanation),
    comparedWith: "Versioned personalized median/MAD baseline",
    reviewQuestion: module.reviewQuestion,
    possibleExplanations: [
      "True clinical change",
      "Measurement or source-system change",
      "Adherence, treatment, setting, or documentation change",
      "Incomplete or conflicting data",
    ],
    reviewPriority: kinds.includes("abrupt_change") ? "prompt" : "routine",
    confidence: null,
    limitations: [
      ...input.dataQualityLimitations,
      "Uncalibrated synthetic review method; no diagnosis or treatment recommendation is created.",
      "A clinician must acknowledge, reject, or override this signal with a reason.",
    ],
    clinicalReviewStatus: "draft_requires_clinical_governance",
    productionEligible: false,
  };
}

export const patientReviewDecisionSchema = z.object({
  signalId: syntheticId,
  decision: z.enum([
    "acknowledged",
    "under_review",
    "actioned",
    "dismissed",
    "resolved",
  ]),
  reason: z.string().trim().min(10).max(2_000),
  reviewedAt: dateTime,
  actionId: syntheticId.optional(),
  outcomeId: syntheticId.optional(),
}).strict();

export const FACILITY_CAPACITY_KINDS = [
  "ed_volume",
  "icu_pressure",
  "transfer_delay",
  "specialist_coverage",
  "lab_capability",
  "medication_supply",
  "equipment_supply",
] as const;

export const facilityCapacitySnapshotSchema = z.object({
  snapshotId: syntheticId,
  facilityId: syntheticId,
  metric: z.enum(FACILITY_CAPACITY_KINDS),
  observedAt: dateTime,
  value: z.number().finite().nullable(),
  unit: z.string().trim().min(1).max(60).nullable(),
  availability: z.enum(["available", "unavailable", "delayed", "unknown"]),
  sourceId: nonEmptyId,
  verified: z.boolean(),
  limitations: z.array(z.string().trim().min(1).max(500)).max(20),
}).strict();

export const transferEpisodeSchema = z.object({
  transferId: syntheticId,
  patientId: syntheticId.optional(),
  originFacilityId: syntheticId,
  destinationFacilityId: syntheticId.optional(),
  requestedAt: dateTime,
  acceptedAt: dateTime.optional(),
  departedAt: dateTime.optional(),
  arrivedAt: dateTime.optional(),
  status: z.enum([
    "requested",
    "searching",
    "accepted",
    "in_transit",
    "arrived",
    "cancelled",
  ]),
  reason: z.string().trim().min(3).max(500),
  delayReason: z.string().trim().min(3).max(500).optional(),
}).strict();

export const CONNECTOR_RECOVERY_STATES = [
  "queued",
  "retrying",
  "recovered",
  "failed",
  "revoked",
] as const;

export function connectorRetryDelaySeconds(
  attempt: number,
  options: { initialSeconds?: number; maximumSeconds?: number } = {},
): number {
  if (!Number.isInteger(attempt) || attempt < 1) {
    throw new Error("connector_recovery_attempt_must_be_positive_integer");
  }
  const initial = Math.max(1, options.initialSeconds ?? 30);
  const maximum = Math.max(initial, options.maximumSeconds ?? 3_600);
  return Math.min(maximum, initial * 2 ** (attempt - 1));
}

export const SYNTHETIC_CONNECTOR_SANDBOXES = [
  {
    key: "synthetic_smart_fhir",
    standard: "SMART on FHIR R4",
    capabilities: ["Patient", "Encounter", "Observation", "Condition"],
    implementation: "contract_only_no_transport",
  },
  {
    key: "synthetic_hl7v2",
    standard: "HL7 v2.5.1",
    capabilities: ["ADT", "ORU", "ORM"],
    implementation: "contract_only_no_transport",
  },
  {
    key: "synthetic_nemsis",
    standard: "NEMSIS 3.5",
    capabilities: ["ePatient", "eResponse", "eVitals", "eDisposition"],
    implementation: "contract_only_no_transport",
  },
  {
    key: "synthetic_lab",
    standard: "FHIR DiagnosticReport/Observation",
    capabilities: ["laboratory_result", "laboratory_order"],
    implementation: "contract_only_no_transport",
  },
  {
    key: "synthetic_remote_monitoring",
    standard: "Synthetic device telemetry",
    capabilities: ["wearable", "weight", "mobility", "adherence"],
    implementation: "contract_only_no_transport",
  },
  {
    key: "synthetic_radiology_metadata",
    standard: "DICOM metadata / FHIR ImagingStudy",
    capabilities: ["imaging_metadata", "study_status", "modality"],
    implementation: "contract_only_no_transport",
  },
  {
    key: "synthetic_pharmacy",
    standard: "FHIR MedicationRequest/MedicationDispense",
    capabilities: ["medication_order", "dispense", "adherence"],
    implementation: "contract_only_no_transport",
  },
  {
    key: "synthetic_claims_registry",
    standard: "FHIR Claim/ExplanationOfBenefit/registry contract",
    capabilities: ["claim", "eligibility", "registry_submission"],
    implementation: "contract_only_no_transport",
  },
  {
    key: "synthetic_ems_cad",
    standard: "Synthetic CAD dispatch contract",
    capabilities: ["dispatch_category", "unit_status", "transport_disposition"],
    implementation: "contract_only_no_transport",
  },
  {
    key: "synthetic_public_health",
    standard: "FHIR Subscription / public-health alert contract",
    capabilities: ["public_health_alert", "jurisdiction", "correction"],
    implementation: "contract_only_no_transport",
  },
  {
    key: "synthetic_poison_environment",
    standard: "Synthetic poison/environment contract",
    capabilities: ["poison_report", "air_quality", "weather", "wastewater"],
    implementation: "contract_only_no_transport",
  },
  {
    key: "synthetic_one_health",
    standard: "Synthetic One Health contract",
    capabilities: ["veterinary_event", "animal_health", "shared_exposure"],
    implementation: "contract_only_no_transport",
  },
  {
    key: "synthetic_external_knowledge",
    standard: "Synthetic governed knowledge contract",
    capabilities: [
      "literature",
      "clinical_trial",
      "drug_device_safety",
      "medication_shortage",
    ],
    implementation: "contract_only_no_transport",
  },
] as const;

export const EXTERNAL_ACTION_STATES = [
  "preview",
  "approved",
  "committing",
  "committed",
  "confirmed",
  "reconciled",
  "rejected",
  "cancelled",
  "failed",
] as const;
export type ExternalActionState = (typeof EXTERNAL_ACTION_STATES)[number];

const EXTERNAL_ACTION_TRANSITIONS: Record<
  ExternalActionState,
  readonly ExternalActionState[]
> = {
  preview: ["approved", "rejected", "cancelled"],
  approved: ["committing", "cancelled"],
  committing: ["committed", "failed"],
  committed: ["confirmed", "failed"],
  confirmed: ["reconciled", "failed"],
  reconciled: [],
  rejected: [],
  cancelled: [],
  failed: ["committing", "cancelled"],
};

export function externalActionTransitionAllowed(
  current: ExternalActionState,
  next: ExternalActionState,
): boolean {
  return EXTERNAL_ACTION_TRANSITIONS[current].includes(next);
}

export const externalActionPreviewSchema = z.object({
  transactionId: syntheticId,
  actionType: z.enum([
    "ehr_writeback",
    "epcr_writeback",
    "public_health_notification",
    "external_consult_invitation",
  ]),
  targetSystem: z.string().trim().min(1).max(160),
  targetResourceId: z.string().trim().min(1).max(160),
  reason: z.string().trim().min(10).max(2_000),
  payloadSummary: z.record(z.unknown()),
  idempotencyKey: z.string().trim().min(8).max(180),
  previewedAt: dateTime,
}).strict();

export const researchCohortRequestSchema = z.object({
  cohortId: syntheticId,
  name: z.string().trim().min(1).max(160),
  purpose: z.string().trim().min(10).max(2_000),
  queryFingerprint: z.string().trim().regex(/^q1-[a-f0-9]{8}$/),
  registryVersion: nonEmptyId,
  projectionVersion: nonEmptyId,
  asOf: dateTime,
  requestedAt: dateTime,
  expiresAt: dateTime,
  minimumCellSize: z.number().int().min(5).max(100),
  permittedUses: z.array(nonEmptyId).min(1).max(20),
  licenseIds: z.array(nonEmptyId).min(1).max(50),
}).strict().superRefine((value, context) => {
  if (Date.parse(value.expiresAt) <= Date.parse(value.requestedAt)) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["expiresAt"],
      message: "Cohort expiry must follow request time",
    });
  }
});

export interface FederatedAggregateCell {
  cellId: string;
  sourceOrganizationCount: number;
  count: number;
}

export function enforceFederatedAggregatePrivacy(
  cells: FederatedAggregateCell[],
  minimumCellSize: number,
  minimumOrganizations = 2,
) {
  if (!Number.isInteger(minimumCellSize) || minimumCellSize < 5) {
    throw new Error("federated_minimum_cell_size_invalid");
  }
  return cells.map(cell => {
    const suppressed =
      cell.count < minimumCellSize ||
      cell.sourceOrganizationCount < minimumOrganizations;
    return {
      cellId: cell.cellId,
      count: suppressed ? null : cell.count,
      sourceOrganizationCount: suppressed
        ? null
        : cell.sourceOrganizationCount,
      suppressed,
      suppressionReason: suppressed
        ? cell.count < minimumCellSize
          ? "small_cell"
          : "insufficient_organizations"
        : null,
    };
  });
}

export const MODEL_LIFECYCLE_STAGES = [
  "registered",
  "offline_evaluation",
  "retrospective_evaluation",
  "shadow",
  "reviewer_only",
  "canary",
  "approved",
  "disabled",
  "rolled_back",
] as const;
export type ModelLifecycleStage = (typeof MODEL_LIFECYCLE_STAGES)[number];

export const governedModelSchema = z.object({
  modelId: syntheticId,
  name: z.string().trim().min(1).max(160),
  modelVersion: z.string().trim().min(1).max(80),
  workflowVersion: z.string().trim().min(1).max(80),
  intendedUse: z.string().trim().min(10).max(2_000),
  prohibitedUses: z.array(z.string().trim().min(1).max(500)).min(1).max(30),
  stage: z.enum(MODEL_LIFECYCLE_STAGES),
  outcomeConfirmedLabelsOnly: z.literal(true),
  productionEligible: z.literal(false),
}).strict();

export const ROLE_NAVIGATION: Record<AtlasRole, readonly string[]> = {
  clinician: ["command", "investigations", "patients", "cases", "network", "signals", "knowledge"],
  specialist: ["command", "investigations", "patients", "cases", "network", "signals", "knowledge"],
  public_health: ["command", "investigations", "signals", "operations", "knowledge"],
  command: ["command", "investigations", "patients", "cases", "network", "signals", "operations", "knowledge"],
  researcher: ["command", "signals", "knowledge", "administration"],
  privacy_reviewer: ["command", "investigations", "patients", "cases", "signals", "administration"],
  administrator: [
    "command",
    "investigations",
    "patients",
    "cases",
    "network",
    "signals",
    "knowledge",
    "operations",
    "administration",
  ],
  service_connector: ["operations"],
  patient: ["patients"],
};

export function roleNavigation(roles: AtlasRole[]): string[] {
  const allowed = new Set(roles.flatMap(role => ROLE_NAVIGATION[role] ?? []));
  return [
    "command",
    "investigations",
    "patients",
    "cases",
    "network",
    "signals",
    "knowledge",
    "operations",
    "administration",
  ].filter(item => allowed.has(item));
}
