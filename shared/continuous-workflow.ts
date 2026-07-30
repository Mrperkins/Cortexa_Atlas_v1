import { createHash } from "node:crypto";
import { z } from "zod";
import {
  DIAGNOSIS_ASSERTION_STATES,
  SIGNAL_LIFECYCLE_STATES,
  type SignalLifecycleState,
} from "./command.ts";

const nonEmptyId = z.string().trim().min(1).max(160);
const syntheticId = z.string().trim().regex(/^SYN-[A-Za-z0-9._:-]{1,120}$/);
const dateTime = z.string().datetime({ offset: true });

export const CONNECTOR_INSTANCE_STATES = [
  "unconfigured",
  "configured",
  "authenticated",
  "healthy",
  "degraded",
  "error",
  "revoked",
] as const;
export type ConnectorInstanceState =
  (typeof CONNECTOR_INSTANCE_STATES)[number];

export const CONNECTOR_EVENT_KINDS = [
  "facility",
  "patient",
  "encounter",
  "observation",
  "diagnosis_assertion",
  "case",
] as const;
export type ConnectorEventKind = (typeof CONNECTOR_EVENT_KINDS)[number];

export const connectorManifestSchema = z.object({
  manifestVersion: z.literal("1.0"),
  connectorKey: z.string().trim().regex(/^[a-z][a-z0-9._-]{2,79}$/),
  displayName: z.string().trim().min(1).max(120),
  connectorVersion: z.string().trim().min(1).max(40),
  syntheticTestAdapter: z.literal(true),
  capabilities: z.array(z.enum([
    "facility",
    "patient",
    "encounter",
    "observation",
    "diagnosis_assertion",
    "case",
  ])).min(1).max(6),
  authenticationType: z.literal("synthetic_service_identity"),
  incrementalSync: z.boolean(),
  versionNegotiation: z.object({
    minimumAtlasContract: z.literal("1.0"),
    maximumAtlasContract: z.literal("1.0"),
  }).strict(),
  permittedUses: z.array(z.enum([
    "synthetic_validation",
    "development_testing",
  ])).min(1).max(2),
  license: z.object({
    identifier: z.string().trim().min(1).max(120),
    syntheticOnly: z.literal(true),
  }).strict(),
}).strict();
export type ConnectorManifest = z.infer<typeof connectorManifestSchema>;

const connectorEventEnvelope = {
  sourceEventId: z.string().trim().min(1).max(160),
  occurredAt: dateTime,
  recordedAt: dateTime,
  facilityId: syntheticId.optional(),
};

const facilityConnectorEventSchema = z.object({
  ...connectorEventEnvelope,
  kind: z.literal("facility"),
  resourceId: syntheticId,
  payload: z.object({
    displayName: z.string().trim().min(1).max(160),
    facilityType: z.string().trim().min(1).max(80),
    status: z.enum(["active", "inactive"]).default("active"),
    locationId: syntheticId,
    countryCode: z.string().regex(/^[A-Z]{2}$/),
    regionId: syntheticId,
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    locationSource: z.string().trim().min(1).max(120),
    geographicPrecision: z.enum([
      "facility",
      "city",
      "county",
      "state",
      "country",
      "unknown",
    ]),
    capabilities: z.array(nonEmptyId).max(30).default([]),
  }).strict(),
}).strict();

const patientConnectorEventSchema = z.object({
  ...connectorEventEnvelope,
  kind: z.literal("patient"),
  resourceId: syntheticId,
  payload: z.object({
    pseudonym: syntheticId,
    demographics: z.object({
      ageBand: z.string().trim().min(1).max(40).optional(),
      biologicalSex: z.enum(["female", "male", "intersex", "unknown"]).optional(),
    }).strict(),
    linkageState: z.literal("tenant_local").default("tenant_local"),
  }).strict(),
}).strict();

const encounterConnectorEventSchema = z.object({
  ...connectorEventEnvelope,
  kind: z.literal("encounter"),
  resourceId: syntheticId,
  facilityId: syntheticId,
  payload: z.object({
    patientId: syntheticId,
    encounterType: z.string().trim().min(1).max(80),
    encounterClass: z.enum(["ems", "ed", "outpatient", "inpatient", "icu"]),
    status: z.enum(["planned", "arrived", "in_progress", "finished", "cancelled"]),
    serviceLine: z.string().trim().min(1).max(80).optional(),
    startedAt: dateTime,
    endedAt: dateTime.optional(),
  }).strict().superRefine((value, ctx) => {
    if (
      value.endedAt &&
      Date.parse(value.endedAt) < Date.parse(value.startedAt)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endedAt"],
        message: "Encounter end cannot precede start",
      });
    }
  }),
}).strict();

const observationConnectorEventSchema = z.object({
  ...connectorEventEnvelope,
  kind: z.literal("observation"),
  resourceId: syntheticId,
  payload: z.object({
    patientId: syntheticId,
    encounterId: syntheticId,
    phenotypeConceptId: z.string().trim().regex(/^atlas:phenotype:/),
    originalText: z.string().trim().min(1).max(500),
    canonicalValue: z.record(z.unknown()).optional(),
    unit: z.string().trim().min(1).max(60).optional(),
    interpretation: z.string().trim().min(1).max(60).optional(),
    method: z.string().trim().min(1).max(120),
    status: z.enum(["preliminary", "final", "corrected", "entered_in_error"]),
    observedAt: dateTime,
    dataQuality: z.enum(["unknown", "incomplete", "complete", "conflicting"]),
  }).strict(),
}).strict();

const diagnosisConnectorEventSchema = z.object({
  ...connectorEventEnvelope,
  kind: z.literal("diagnosis_assertion"),
  resourceId: syntheticId,
  payload: z.object({
    patientId: syntheticId,
    encounterId: syntheticId.optional(),
    diseaseConceptId: z.string().trim().regex(/^atlas:disease:/),
    originalWording: z.string().trim().min(1).max(500),
    assertionState: z.enum(DIAGNOSIS_ASSERTION_STATES),
    certainty: z.number().min(0).max(1).optional(),
    assertionMethod: z.enum([
      "clinician",
      "laboratory",
      "pathology",
      "genetic",
      "imported",
    ]),
    asserterId: nonEmptyId,
    effectiveAt: dateTime,
  }).strict(),
}).strict();

const caseConnectorEventSchema = z.object({
  ...connectorEventEnvelope,
  kind: z.literal("case"),
  resourceId: syntheticId,
  payload: z.object({
    patientId: syntheticId.optional(),
    subjectType: z.enum(["patient", "deidentified_subject"]),
    title: z.string().trim().min(1).max(200),
    unresolvedQuestion: z.string().trim().min(1).max(2_000),
    capsule: z.record(z.unknown()),
  }).strict().superRefine((value, ctx) => {
    if (value.subjectType === "patient" && !value.patientId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["patientId"],
        message: "Patient cases require patientId",
      });
    }
    if (value.subjectType === "deidentified_subject" && value.patientId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["patientId"],
        message: "De-identified cases cannot carry patientId",
      });
    }
  }),
}).strict();

export const connectorClinicalEventSchema = z.discriminatedUnion("kind", [
  facilityConnectorEventSchema,
  patientConnectorEventSchema,
  encounterConnectorEventSchema,
  observationConnectorEventSchema,
  diagnosisConnectorEventSchema,
  caseConnectorEventSchema,
]);
export type ConnectorClinicalEvent =
  z.infer<typeof connectorClinicalEventSchema>;

export const connectorBatchSchema = z.object({
  contractVersion: z.literal("1.0"),
  batchId: syntheticId,
  connectorInstanceId: syntheticId,
  cursor: z.string().trim().min(1).max(200),
  generatedAt: dateTime,
  events: z.array(connectorClinicalEventSchema).min(1).max(1_000),
}).strict().superRefine((value, ctx) => {
  const ids = new Set<string>();
  for (const [index, event] of value.events.entries()) {
    if (ids.has(event.sourceEventId)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["events", index, "sourceEventId"],
        message: "sourceEventId must be unique within a batch",
      });
    }
    ids.add(event.sourceEventId);
    if (Date.parse(event.recordedAt) < Date.parse(event.occurredAt)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["events", index, "recordedAt"],
        message: "recordedAt cannot precede occurredAt",
      });
    }
    if (Date.parse(event.recordedAt) > Date.parse(value.generatedAt)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["events", index, "recordedAt"],
        message: "recordedAt cannot be later than batch generatedAt",
      });
    }
  }
});
export type ConnectorBatch = z.infer<typeof connectorBatchSchema>;

function stableValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([, entry]) => entry !== undefined)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, entry]) => [key, stableValue(entry)]),
    );
  }
  return value;
}

export function stableWorkflowJson(value: unknown): string {
  return JSON.stringify(stableValue(value));
}

export function workflowFingerprint(value: unknown): string {
  return `wf1-${createHash("sha256")
    .update(stableWorkflowJson(value))
    .digest("hex")
    .slice(0, 32)}`;
}

export type InboxCollisionDecision = "accept" | "duplicate" | "conflict";

export function classifyInboxCollision(
  existingPayloadFingerprint: string | null,
  incomingPayloadFingerprint: string,
): InboxCollisionDecision {
  if (!existingPayloadFingerprint) return "accept";
  return existingPayloadFingerprint === incomingPayloadFingerprint
    ? "duplicate"
    : "conflict";
}

export interface BaselineDeviationInput {
  observed: number;
  baselineSamples: number[];
  independentSourceCount: number;
  facilityCount: number;
  minimumObserved: number;
  minimumIndependentSources: number;
  minimumRelativeIncrease: number;
  minimumStandardDeviations: number;
}

export interface BaselineDeviationResult {
  method: "atlas-seasonal-standardized-deviation";
  methodVersion: "1.0";
  detected: boolean;
  observed: number;
  expected: number | null;
  absoluteDifference: number | null;
  relativeIncrease: number | null;
  standardDeviations: number | null;
  independentSourceCount: number;
  facilityCount: number;
  limitations: string[];
}

export function evaluateBaselineDeviation(
  input: BaselineDeviationInput,
): BaselineDeviationResult {
  if (
    !Number.isInteger(input.observed) ||
    input.observed < 0 ||
    !Number.isInteger(input.independentSourceCount) ||
    input.independentSourceCount < 0 ||
    !Number.isInteger(input.facilityCount) ||
    input.facilityCount < 0
  ) {
    throw new Error("baseline_counts_must_be_nonnegative_integers");
  }
  if (
    input.baselineSamples.length < 7 ||
    input.baselineSamples.some(value => !Number.isFinite(value) || value < 0)
  ) {
    return {
      method: "atlas-seasonal-standardized-deviation",
      methodVersion: "1.0",
      detected: false,
      observed: input.observed,
      expected: null,
      absoluteDifference: null,
      relativeIncrease: null,
      standardDeviations: null,
      independentSourceCount: input.independentSourceCount,
      facilityCount: input.facilityCount,
      limitations: [
        "Expected count unavailable: at least seven comparable baseline windows are required.",
      ],
    };
  }
  const expected =
    input.baselineSamples.reduce((sum, value) => sum + value, 0) /
    input.baselineSamples.length;
  const variance =
    input.baselineSamples.reduce(
      (sum, value) => sum + (value - expected) ** 2,
      0,
    ) /
    Math.max(1, input.baselineSamples.length - 1);
  const standardDeviation = Math.sqrt(variance);
  const absoluteDifference = input.observed - expected;
  const relativeIncrease =
    expected === 0 ? null : absoluteDifference / expected;
  const standardDeviations =
    standardDeviation === 0
      ? (absoluteDifference > 0 ? Number.POSITIVE_INFINITY : 0)
      : absoluteDifference / standardDeviation;
  const detected =
    input.observed >= input.minimumObserved &&
    input.independentSourceCount >= input.minimumIndependentSources &&
    relativeIncrease !== null &&
    relativeIncrease >= input.minimumRelativeIncrease &&
    standardDeviations >= input.minimumStandardDeviations;
  return {
    method: "atlas-seasonal-standardized-deviation",
    methodVersion: "1.0",
    detected,
    observed: input.observed,
    expected,
    absoluteDifference,
    relativeIncrease,
    standardDeviations,
    independentSourceCount: input.independentSourceCount,
    facilityCount: input.facilityCount,
    limitations: [
      "Synthetic validation method; not calibrated for production surveillance.",
      "Reviewer must exclude feed, coding, staffing, and facility-operation changes.",
    ],
  };
}

export interface AggregateCellInput {
  cellId: string;
  regionId: string;
  facilityCount: number;
  independentSourceCount: number;
  count: number;
  centroid: { latitude: number; longitude: number } | null;
  precision: "facility" | "city" | "county" | "state" | "country";
}

export interface PrivacyAggregateCell extends AggregateCellInput {
  suppressed: boolean;
  displayedCount: number | null;
  suppressionReason: string | null;
}

export function enforceAggregatePrivacy(
  cells: AggregateCellInput[],
  minimumCellSize: number,
): PrivacyAggregateCell[] {
  if (!Number.isInteger(minimumCellSize) || minimumCellSize < 3) {
    throw new Error("minimum_cell_size_must_be_at_least_three");
  }
  return cells.map(cell => {
    const suppressed = cell.count < minimumCellSize;
    return {
      ...cell,
      // A suppressed cell never exposes even an obfuscated patient centroid.
      centroid: suppressed ? null : cell.centroid,
      suppressed,
      displayedCount: suppressed ? null : cell.count,
      suppressionReason: suppressed ? "small_cell" : null,
    };
  });
}

const SIGNAL_TRANSITIONS: Record<
  SignalLifecycleState,
  readonly SignalLifecycleState[]
> = {
  detected: ["under_review", "false_signal", "inconclusive"],
  under_review: ["watch", "probable_cluster", "false_signal", "inconclusive"],
  watch: ["under_review", "probable_cluster", "monitoring", "closed", "false_signal"],
  probable_cluster: ["verified_event", "watch", "false_signal", "inconclusive"],
  verified_event: ["active_response", "monitoring", "closed"],
  active_response: ["monitoring", "closed"],
  monitoring: ["active_response", "closed"],
  closed: [],
  false_signal: [],
  inconclusive: ["under_review", "closed"],
};

export function signalTransitionAllowed(
  current: SignalLifecycleState,
  next: SignalLifecycleState,
): boolean {
  return SIGNAL_TRANSITIONS[current].includes(next);
}

export function signalOutcomeTransitionPath(
  current: SignalLifecycleState,
  certainty: string,
): SignalLifecycleState[] {
  const target: SignalLifecycleState =
    certainty === "false_signal"
      ? "false_signal"
      : certainty === "inconclusive"
        ? "inconclusive"
        : ["possible", "probable"].includes(certainty)
          ? "probable_cluster"
          : "verified_event";
  if (current === target) return [];
  if (
    target === "verified_event" &&
    ["active_response", "monitoring", "closed"].includes(current)
  ) {
    return [];
  }
  if (
    target === "probable_cluster" &&
    [
      "verified_event",
      "active_response",
      "monitoring",
      "closed",
    ].includes(current)
  ) {
    return [];
  }
  const preferredPaths: Partial<
    Record<SignalLifecycleState, Partial<
      Record<SignalLifecycleState, SignalLifecycleState[]>
    >>
  > = {
    false_signal: {
      detected: ["false_signal"],
      under_review: ["false_signal"],
      watch: ["false_signal"],
      probable_cluster: ["false_signal"],
    },
    inconclusive: {
      detected: ["inconclusive"],
      under_review: ["inconclusive"],
      watch: ["under_review", "inconclusive"],
      probable_cluster: ["inconclusive"],
    },
    probable_cluster: {
      detected: ["under_review", "probable_cluster"],
      under_review: ["probable_cluster"],
      watch: ["probable_cluster"],
    },
    verified_event: {
      detected: ["under_review", "probable_cluster", "verified_event"],
      under_review: ["probable_cluster", "verified_event"],
      watch: ["probable_cluster", "verified_event"],
      probable_cluster: ["verified_event"],
    },
  };
  const path = preferredPaths[target]?.[current];
  if (!path) {
    throw new Error(`signal_outcome_transition_not_allowed:${current}:${target}`);
  }
  let previous = current;
  for (const next of path) {
    if (!signalTransitionAllowed(previous, next)) {
      throw new Error(`signal_outcome_transition_path_invalid:${previous}:${next}`);
    }
    previous = next;
  }
  return path;
}

export const signalTransitionSchema = z.object({
  idempotencyKey: z.string().trim().min(8).max(180),
  expectedStreamSequence: z.number().int().positive(),
  state: z.enum(SIGNAL_LIFECYCLE_STATES),
  reason: z.string().trim().min(10).max(2_000),
  reviewerId: nonEmptyId,
  reviewedAt: dateTime,
  verification: z.enum([
    "unverified",
    "source_verified",
    "clinician_verified",
    "system_verified",
  ]),
  confounders: z.array(z.string().trim().min(1).max(300)).max(30).default([]),
}).strict();

export const CONTRIBUTION_TYPES = [
  "seen_this",
  "consider_diagnosis",
  "finding_does_not_fit",
  "ask_question",
  "review_media",
  "perform_discriminating_test",
  "consider_exposure",
  "recommend_specialist",
  "similar_case_difference",
] as const;

export const investigationContributionSchema = z.object({
  contributionId: syntheticId,
  investigationId: syntheticId,
  contributionType: z.enum(CONTRIBUTION_TYPES),
  body: z.string().trim().min(1).max(4_000),
  hypothesisId: syntheticId.optional(),
  evidenceIds: z.array(syntheticId).max(50).default([]),
  independentInitialOpinion: z.boolean().default(false),
  revealGroupId: syntheticId.optional(),
  contributedAt: dateTime,
  idempotencyKey: z.string().trim().min(8).max(180),
}).strict();

export const investigationHypothesisSchema = z.object({
  hypothesisId: syntheticId,
  investigationId: syntheticId,
  diseaseConceptId: z.string().trim().regex(/^atlas:disease:/).optional(),
  freeText: z.string().trim().min(1).max(1_000).optional(),
  status: z.enum(["proposed", "active", "weakened", "supported", "excluded"]),
  confidence: z.number().min(0).max(1).optional(),
  evidence: z.object({
    supporting: z.array(syntheticId).max(100).default([]),
    contradicting: z.array(syntheticId).max(100).default([]),
    missing: z.array(z.string().trim().min(1).max(500)).max(100).default([]),
  }).strict(),
  consensusState: z.enum([
    "unreviewed",
    "minority_signal",
    "mixed",
    "consensus",
    "rejected",
  ]),
  proposedAt: dateTime,
  idempotencyKey: z.string().trim().min(8).max(180),
}).strict().superRefine((value, ctx) => {
  if (!value.diseaseConceptId && !value.freeText) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["diseaseConceptId"],
      message: "A normalized disease concept or explicit free-text hypothesis is required",
    });
  }
});

export const investigationDecisionSchema = z.object({
  decisionId: syntheticId,
  investigationId: syntheticId,
  decisionType: z.enum([
    "triage",
    "test_strategy",
    "escalation",
    "merge",
    "split",
    "closure",
    "final_synthesis",
  ]),
  summary: z.string().trim().min(1).max(1_000),
  rationale: z.string().trim().min(10).max(4_000),
  supportingEvidenceIds: z.array(syntheticId).max(100).default([]),
  dissentContributionIds: z.array(syntheticId).max(100).default([]),
  decidedAt: dateTime,
  idempotencyKey: z.string().trim().min(8).max(180),
}).strict();

export const huddleRevealSchema = z.object({
  revealGroupId: syntheticId,
  investigationId: syntheticId,
  reason: z.string().trim().min(10).max(1_000),
  revealedAt: dateTime,
  idempotencyKey: z.string().trim().min(8).max(180),
}).strict();

export const investigationOutcomeSchema = z.object({
  outcomeId: syntheticId,
  investigationId: syntheticId,
  explanation: z.string().trim().min(10).max(4_000),
  certainty: z.enum([
    "possible",
    "probable",
    "clinician_confirmed",
    "laboratory_confirmed",
    "pathology_confirmed",
    "genetically_confirmed",
    "inconclusive",
    "false_signal",
  ]),
  diseaseConceptIds: z.array(
    z.string().trim().regex(/^atlas:disease:/),
  ).max(20).default([]),
  phenotypeConceptIds: z.array(
    z.string().trim().regex(/^atlas:phenotype:/),
  ).max(20).default([]),
  confirmingEvidenceIds: z.array(syntheticId).max(100).default([]),
  decisiveContributionIds: z.array(syntheticId).max(100).default([]),
  misleadingHypothesisIds: z.array(syntheticId).max(100).default([]),
  intervention: z.string().trim().max(2_000).optional(),
  response: z.string().trim().max(2_000).optional(),
  teachingUseApproved: z.boolean().default(false),
  confirmedAt: dateTime,
  confirmedBy: nonEmptyId,
  idempotencyKey: z.string().trim().min(8).max(180),
}).strict().superRefine((value, ctx) => {
  if (
    !["inconclusive", "false_signal"].includes(value.certainty) &&
    value.diseaseConceptIds.length === 0 &&
    value.phenotypeConceptIds.length === 0
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["diseaseConceptIds"],
      message: "Confirmed outcomes require at least one normalized disease or phenotype concept",
    });
  }
});

export const EXPERTISE_EVIDENCE_TYPES = [
  "outcome_confirmed_case",
  "confirmed_diagnostic_pivot",
  "institutional_role",
  "publication",
  "peer_endorsement",
  "board_certification",
  "review_performance",
  "recent_treatment_experience",
] as const;

export interface ExpertiseEvidenceInput {
  evidenceId: string;
  clinicianId: string;
  evidenceType: (typeof EXPERTISE_EVIDENCE_TYPES)[number];
  diseaseConceptIds: string[];
  phenotypeConceptIds: string[];
  careSettings: string[];
  verified: boolean;
  outcomeConfirmed: boolean;
  occurredAt: string;
}

export interface ClinicianCandidate {
  clinicianId: string;
  displayName: string;
  specialties: string[];
  careSettings: string[];
  languages: string[];
  available: boolean;
  conflicts: string[];
  evidence: ExpertiseEvidenceInput[];
}

export interface ClinicianMatchRequest {
  diseaseConceptIds: string[];
  phenotypeConceptIds: string[];
  careSetting?: string;
  language?: string;
  asOf: string;
}

export interface ClinicianMatch {
  clinicianId: string;
  displayName: string;
  score: number;
  eligible: boolean;
  reasons: string[];
  limitations: string[];
  evidenceIds: string[];
}

const EXPERTISE_WEIGHTS: Record<
  ExpertiseEvidenceInput["evidenceType"],
  number
> = {
  outcome_confirmed_case: 6,
  confirmed_diagnostic_pivot: 5,
  recent_treatment_experience: 4,
  board_certification: 3,
  review_performance: 3,
  institutional_role: 2,
  publication: 1,
  peer_endorsement: 1,
};

export function matchClinicians(
  request: ClinicianMatchRequest,
  candidates: ClinicianCandidate[],
): ClinicianMatch[] {
  const diseaseIds = new Set(request.diseaseConceptIds);
  const phenotypeIds = new Set(request.phenotypeConceptIds);
  return candidates.map(candidate => {
    const limitations: string[] = [];
    if (candidate.conflicts.length > 0) {
      limitations.push("Excluded because a declared conflict requires review.");
    }
    const matchingEvidence = candidate.evidence.filter(evidence =>
      evidence.verified &&
      (
        evidence.diseaseConceptIds.some(id => diseaseIds.has(id)) ||
        evidence.phenotypeConceptIds.some(id => phenotypeIds.has(id))
      )
    );
    const evidenceScore = matchingEvidence.reduce(
      (sum, evidence) =>
        sum +
        EXPERTISE_WEIGHTS[evidence.evidenceType] +
        (evidence.outcomeConfirmed ? 2 : 0),
      0,
    );
    const sameSetting =
      !!request.careSetting &&
      candidate.careSettings.includes(request.careSetting);
    const languageMatch =
      !!request.language &&
      candidate.languages.includes(request.language);
    const score =
      evidenceScore +
      (sameSetting ? 2 : 0) +
      (languageMatch ? 1 : 0) +
      (candidate.available ? 1 : 0);
    const reasons = [
      matchingEvidence.length > 0
        ? `${matchingEvidence.length} verified matching evidence record(s)`
        : "No verified matching evidence",
      ...(sameSetting ? ["Practices in the same care setting"] : []),
      ...(languageMatch ? ["Matches the requested language"] : []),
      ...(candidate.available ? ["Currently marked available"] : []),
    ];
    return {
      clinicianId: candidate.clinicianId,
      displayName: candidate.displayName,
      score,
      eligible:
        candidate.conflicts.length === 0 &&
        matchingEvidence.length > 0 &&
        candidate.available,
      reasons,
      limitations,
      evidenceIds: matchingEvidence.map(evidence => evidence.evidenceId),
    };
  }).sort((left, right) =>
    Number(right.eligible) - Number(left.eligible) ||
    right.score - left.score ||
    left.clinicianId.localeCompare(right.clinicianId)
  );
}
