import {structuredCaseHistorySchema} from "../../shared/case-history.ts";
import { z } from "zod";
import {
  ACTION_STATUSES,
  DIAGNOSIS_ASSERTION_STATES,
  INVESTIGATION_STATES,
  INVESTIGATION_TYPES,
  SIGNAL_TYPES,
  savedViewInputSchema,
  subscriptionInputSchema,
} from "../../shared/command.ts";
import { getClinicalConcept } from "../../shared/clinical-concepts.ts";

export const syntheticIdSchema = z.string()
  .trim()
  .regex(/^SYN-[A-Za-z0-9._:-]{1,96}$/);
const dateTime = z.string().datetime({ offset: true });
const verificationSchema = z.enum([
  "unverified",
  "source_verified",
  "clinician_verified",
  "system_verified",
]);

const commandEnvelopeFields = {
  idempotencyKey: z.string().trim().min(8).max(180),
  sourceRecordId: z.string().trim().min(1).max(160).optional(),
  occurredAt: dateTime.optional(),
};

export const facilityRegisteredCommandSchema = z.object({
  ...commandEnvelopeFields,
  facilityId: syntheticIdSchema,
  displayName: z.string().trim().min(1).max(160),
  facilityType: z.enum([
    "hospital",
    "emergency_department",
    "clinic",
    "laboratory",
    "ems_agency",
    "public_health",
    "other",
  ]),
  status: z.enum(["active", "inactive", "unknown"]).default("active"),
  location: z.object({
    countryCode: z.string().regex(/^[A-Z]{2}$/).optional(),
    regionIds: z.array(z.string().trim().min(1).max(160)).max(50).default([]),
    geometryRef: syntheticIdSchema.optional(),
  }).strict().prefault({}),
  geographicPrecision: z.enum([
    "facility",
    "city",
    "county",
    "state",
    "country",
    "unknown",
  ]).default("unknown"),
  capabilities: z.array(z.string().trim().min(1).max(120)).max(100).default([]),
  verification: verificationSchema.default("unverified"),
}).strict();

export const patientRegisteredCommandSchema = z.object({
  ...commandEnvelopeFields,
  patientId: syntheticIdSchema,
  pseudonym: syntheticIdSchema,
  demographics: z.object({
    ageBand: z.enum([
      "neonate",
      "infant",
      "child",
      "adolescent",
      "adult_18_39",
      "adult_40_64",
      "adult_65_79",
      "adult_80_plus",
      "unknown",
    ]).default("unknown"),
    biologicalSex: z.enum(["female", "male", "intersex", "unknown"])
      .default("unknown"),
    pregnancy: z.enum(["pregnant", "not_pregnant", "unknown"])
      .default("unknown"),
  }).strict().prefault({}),
  identityConfidence: z.number().min(0).max(1).optional(),
  linkageState: z.enum(["tenant_local", "unlinked", "reviewed_link"])
    .default("tenant_local"),
}).strict();

export const encounterRecordedCommandSchema = z.object({
  ...commandEnvelopeFields,
  encounterId: syntheticIdSchema,
  patientId: syntheticIdSchema,
  facilityId: syntheticIdSchema.optional(),
  encounterType: z.string().trim().min(1).max(60),
  encounterClass: z.enum([
    "ems",
    "emergency_department",
    "inpatient",
    "outpatient",
    "virtual",
    "home",
    "other",
  ]),
  status: z.enum(["planned", "arrived", "in_progress", "finished", "cancelled"]),
  serviceLine: z.string().trim().min(1).max(80).optional(),
  startedAt: dateTime,
  endedAt: dateTime.optional(),
  sourceId: syntheticIdSchema,
}).strict().superRefine((value, ctx) => {
  if (value.endedAt && Date.parse(value.endedAt) < Date.parse(value.startedAt)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["endedAt"],
      message: "Encounter end cannot precede start",
    });
  }
});

export const canonicalCaseOpenedCommandSchema = z.object({
  ...commandEnvelopeFields,
  caseId: syntheticIdSchema,
  patientId: syntheticIdSchema.optional(),
  subjectType: z.enum(["patient", "deidentified_subject"]),
  title: z.string().trim().min(1).max(200),
  unresolvedQuestion: z.string().trim().min(10).max(2_000),
  capsule: z.object({
    patientStory: z.string().trim().min(1).max(5_000),
    structuredHistory: structuredCaseHistorySchema.optional(),
    clinicalTimeline: z.array(z.object({
      label: z.string().trim().min(1).max(300),
      occurredAt: dateTime.optional(),
      temporalPrecision: z.enum([
        "exact",
        "day",
        "month",
        "year",
        "relative",
        "unknown",
      ]).default("unknown"),
    }).strict()).max(100).default([]),
    positiveFindings: z.array(z.string().trim().min(1).max(500)).max(100).default([]),
    pertinentNegatives: z.array(z.string().trim().min(1).max(500)).max(100).default([]),
    testsCompleted: z.array(z.string().trim().min(1).max(500)).max(100).default([]),
    testsOfUncertainQuality: z.array(z.string().trim().min(1).max(500)).max(100).default([]),
    diagnosesConsidered: z.array(z.string().trim().min(1).max(500)).max(100).default([]),
    diagnosesExcluded: z.array(z.string().trim().min(1).max(500)).max(100).default([]),
    treatmentsAttempted: z.array(z.string().trim().min(1).max(500)).max(100).default([]),
    treatmentResponses: z.array(z.string().trim().min(1).max(500)).max(100).default([]),
    exposureAndFamilyContext: z.array(z.string().trim().min(1).max(500)).max(100).default([]),
  }).strict(),
  verification: verificationSchema.default("unverified"),
}).strict().superRefine((value, ctx) => {
  if (value.subjectType === "patient" && !value.patientId) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["patientId"],
      message: "Patient-linked cases require patientId",
    });
  }
  if (value.subjectType === "deidentified_subject" && value.patientId) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["patientId"],
      message: "Deidentified-subject cases cannot carry patientId",
    });
  }
});

export const observationRecordedCommandSchema = z.object({
  ...commandEnvelopeFields,
  observationId: syntheticIdSchema,
  patientId: syntheticIdSchema,
  encounterId: syntheticIdSchema.optional(),
  phenotypeConceptId: z.string().trim().max(160).optional(),
  observationCode: z.string().trim().max(160).optional(),
  originalText: z.string().trim().max(500).optional(),
  canonicalValue: z.record(z.string(), z.unknown()).optional(),
  unit: z.string().trim().max(60).optional(),
  interpretation: z.string().trim().max(60).optional(),
  method: z.string().trim().max(120).optional(),
  status: z.enum(["preliminary", "final", "amended", "corrected", "entered_in_error"]),
  observedAt: dateTime,
  dataQuality: z.enum(["unknown", "incomplete", "unverified", "verified", "conflicting"])
    .default("unknown"),
  verification: verificationSchema.default("unverified"),
}).strict().superRefine((value, ctx) => {
  if (!value.phenotypeConceptId && !value.observationCode) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["phenotypeConceptId"],
      message: "A phenotype concept or observation code is required",
    });
  }
  if (value.phenotypeConceptId) {
    const concept = getClinicalConcept(value.phenotypeConceptId);
    if (!concept || concept.kind !== "phenotype") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["phenotypeConceptId"],
        message: "Unknown phenotype concept",
      });
    }
  }
});

export const diagnosisAssertedCommandSchema = z.object({
  ...commandEnvelopeFields,
  assertionId: syntheticIdSchema,
  patientId: syntheticIdSchema,
  encounterId: syntheticIdSchema.optional(),
  diseaseConceptId: z.string().trim().min(1).max(160),
  originalWording: z.string().trim().max(500).optional(),
  assertionState: z.enum(DIAGNOSIS_ASSERTION_STATES),
  certainty: z.number().min(0).max(1).optional(),
  assertionMethod: z.enum([
    "clinician_assessment",
    "laboratory",
    "pathology",
    "genetic",
    "historical_record",
    "model_inferred",
  ]),
  effectiveAt: dateTime,
  abatedAt: dateTime.optional(),
  supersedesAssertionId: syntheticIdSchema.optional(),
  verification: verificationSchema.default("unverified"),
}).strict().superRefine((value, ctx) => {
  const concept = getClinicalConcept(value.diseaseConceptId);
  if (!concept || concept.kind !== "disease") {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["diseaseConceptId"],
      message: "Unknown disease concept",
    });
  }
  if (value.abatedAt && Date.parse(value.abatedAt) < Date.parse(value.effectiveAt)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["abatedAt"],
      message: "Abatement cannot precede effective time",
    });
  }
  const confirmedStates = new Set([
    "clinician_confirmed",
    "laboratory_confirmed",
    "pathology_confirmed",
    "genetically_confirmed",
  ]);
  if (
    confirmedStates.has(value.assertionState) &&
    value.assertionMethod === "model_inferred"
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["assertionMethod"],
      message: "Model inference cannot create a confirmed diagnosis assertion",
    });
  }
  const requiredMethod: Partial<Record<typeof value.assertionState, typeof value.assertionMethod>> = {
    clinician_confirmed: "clinician_assessment",
    laboratory_confirmed: "laboratory",
    pathology_confirmed: "pathology",
    genetically_confirmed: "genetic",
  };
  if (
    requiredMethod[value.assertionState] &&
    value.assertionMethod !== requiredMethod[value.assertionState]
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["assertionMethod"],
      message: `${value.assertionState} requires ${requiredMethod[value.assertionState]}`,
    });
  }
  if (
    confirmedStates.has(value.assertionState) &&
    value.verification === "unverified"
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["verification"],
      message: "Confirmed diagnosis assertions require verified evidence",
    });
  }
});

const availableObservedCountSchema = z.discriminatedUnion("availability", [
  z.object({
    availability: z.literal("available"),
    value: z.number().int().nonnegative().finite(),
  }).strict(),
  z.object({
    availability: z.enum(["unavailable", "unknown", "not_applicable"]),
    value: z.null().default(null),
  }).strict(),
]);

const availableExpectedCountSchema = z.discriminatedUnion("availability", [
  z.object({
    availability: z.literal("available"),
    value: z.number().nonnegative().finite(),
  }).strict(),
  z.object({
    availability: z.enum(["unavailable", "unknown", "not_applicable"]),
    value: z.null().default(null),
  }).strict(),
]);

export const signalDetectedCommandSchema = z.object({
  ...commandEnvelopeFields,
  signalId: syntheticIdSchema,
  signalType: z.enum(SIGNAL_TYPES),
  lifecycleState: z.literal("detected").default("detected"),
  title: z.string().trim().min(1).max(200),
  subjectScope: z.object({
    subject: z.enum(["patient", "population", "facility", "region"]),
    patientId: syntheticIdSchema.optional(),
    facilityIds: z.array(syntheticIdSchema).max(50).default([]),
    regionIds: z.array(z.string().trim().min(1).max(160)).max(50).default([]),
  }).strict(),
  observed: availableObservedCountSchema,
  expected: availableExpectedCountSchema,
  absoluteDifference: z.number().finite().optional(),
  relativeIncrease: z.number().finite().optional(),
  timeWindowStart: dateTime,
  timeWindowEnd: dateTime,
  geography: z.object({
    countryCode: z.string().regex(/^[A-Z]{2}$/).optional(),
    regionIds: z.array(z.string().trim().min(1).max(160)).max(50).default([]),
    geometryRef: syntheticIdSchema.optional(),
  }).strict(),
  geographicPrecision: z.enum([
    "exact",
    "facility",
    "city",
    "county",
    "state",
    "country",
    "multi_region",
    "unknown",
  ]),
  independentSourceCount: z.number().int().min(0).optional(),
  earliestObservationAt: dateTime.optional(),
  latestObservationAt: dateTime.optional(),
  growthRate: z.number().finite().optional(),
  severityIndicators: z.object({
    hospitalizations: z.number().int().nonnegative().nullable().default(null),
    icuAdmissions: z.number().int().nonnegative().nullable().default(null),
    deaths: z.number().int().nonnegative().nullable().default(null),
    availability: z.enum(["available", "partial", "unknown"]),
  }).strict().prefault({
    hospitalizations: null,
    icuAdmissions: null,
    deaths: null,
    availability: "unknown",
  }),
  sourceDependence: z.object({
    independentSourceCount: z.number().int().nonnegative(),
    sharedInfrastructureKnown: z.boolean(),
    note: z.string().trim().min(1).max(500),
  }).strict().optional(),
  method: z.string().trim().min(1).max(120),
  methodVersion: z.string().trim().min(1).max(80),
  confidence: z.number().min(0).max(1).optional(),
  limitations: z.array(z.string().trim().min(1).max(300)).max(30).default([]),
  confounders: z.array(z.string().trim().min(1).max(300)).max(30).default([]),
  verification: verificationSchema.default("unverified"),
}).strict().superRefine((value, ctx) => {
  if (value.subjectScope.subject === "patient" && !value.subjectScope.patientId) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["subjectScope", "patientId"],
      message: "Patient-scoped signals require patientId",
    });
  }
  if (value.subjectScope.subject !== "patient" && value.subjectScope.patientId) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["subjectScope", "patientId"],
      message: "Only patient-scoped signals may carry patientId",
    });
  }
  if (
    value.subjectScope.subject === "facility" &&
    value.subjectScope.facilityIds.length === 0
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["subjectScope", "facilityIds"],
      message: "Facility-scoped signals require at least one facilityId",
    });
  }
  if (
    value.subjectScope.subject === "region" &&
    value.subjectScope.regionIds.length === 0
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["subjectScope", "regionIds"],
      message: "Region-scoped signals require at least one regionId",
    });
  }
  if (Date.parse(value.timeWindowEnd) <= Date.parse(value.timeWindowStart)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["timeWindowEnd"],
      message: "Signal time window must have positive duration",
    });
  }
  if (
    (value.absoluteDifference !== undefined || value.relativeIncrease !== undefined) &&
    (value.observed.availability !== "available" ||
      value.expected.availability !== "available")
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["absoluteDifference"],
      message: "Derived metrics require available observed and expected values",
    });
  }
  if (value.observed.availability === "available" &&
      value.expected.availability === "available") {
    const absoluteDifference = value.observed.value - value.expected.value;
    if (
      value.absoluteDifference !== undefined &&
      Math.abs(value.absoluteDifference - absoluteDifference) > 1e-9
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["absoluteDifference"],
        message: "Absolute difference must equal observed minus expected",
      });
    }
    if (
      value.relativeIncrease !== undefined &&
      value.expected.value === 0
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["relativeIncrease"],
        message: "Relative increase is undefined when expected value is zero",
      });
    } else if (
      value.relativeIncrease !== undefined &&
      Math.abs(
        value.relativeIncrease -
          absoluteDifference / value.expected.value
      ) > 1e-9
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["relativeIncrease"],
        message: "Relative increase must be derived from observed and expected values",
      });
    }
  }
  if (value.earliestObservationAt &&
      Date.parse(value.earliestObservationAt) < Date.parse(value.timeWindowStart)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["earliestObservationAt"],
      message: "Earliest observation cannot precede the signal window",
    });
  }
  if (value.earliestObservationAt &&
      Date.parse(value.earliestObservationAt) > Date.parse(value.timeWindowEnd)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["earliestObservationAt"],
      message: "Earliest observation cannot follow the signal window",
    });
  }
  if (value.latestObservationAt &&
      Date.parse(value.latestObservationAt) < Date.parse(value.timeWindowStart)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["latestObservationAt"],
      message: "Latest observation cannot precede the signal window",
    });
  }
  if (value.latestObservationAt &&
      Date.parse(value.latestObservationAt) > Date.parse(value.timeWindowEnd)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["latestObservationAt"],
      message: "Latest observation cannot follow the signal window",
    });
  }
  if (
    value.earliestObservationAt &&
    value.latestObservationAt &&
    Date.parse(value.earliestObservationAt) >
      Date.parse(value.latestObservationAt)
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["latestObservationAt"],
      message: "Latest observation cannot precede the earliest observation",
    });
  }
  if (value.signalType === "confirmed_infectious_outbreak") {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["signalType"],
      message:
        "Confirmed infectious outbreak requires a governed human review transition that is not active in this checkpoint",
    });
  }
});

export const investigationOpenedCommandSchema = z.object({
  ...commandEnvelopeFields,
  investigationId: syntheticIdSchema,
  investigationType: z.enum(INVESTIGATION_TYPES),
  title: z.string().trim().min(1).max(200),
  state: z.literal("open").default("open"),
  ownerId: z.string().trim().min(1).max(100).optional(),
  priority: z.enum(["routine", "watch", "high", "critical"]),
  detectionSummary: z.string().trim().min(1).max(2_000),
  scope: z.object({
    patientIds: z.array(syntheticIdSchema).max(100).default([]),
    caseIds: z.array(syntheticIdSchema).max(100).default([]),
    signalIds: z.array(syntheticIdSchema).max(100).default([]),
    facilityIds: z.array(syntheticIdSchema).max(100).default([]),
    regionIds: z.array(z.string().trim().min(1).max(160)).max(100).default([]),
  }).strict().prefault({}),
  openedAt: dateTime,
  verification: verificationSchema.default("unverified"),
}).strict();

export const investigationTransitionCommandSchema = z.object({
  ...commandEnvelopeFields,
  state: z.enum(INVESTIGATION_STATES),
  reason: z.string().trim().min(10).max(1_000),
  ownerId: z.string().trim().min(1).max(100).nullable().optional(),
  outcome: z.record(z.string(), z.unknown()).optional(),
  transitionedAt: dateTime,
}).strict().superRefine((value, ctx) => {
  if (
    ["resolved", "closed", "inconclusive"].includes(value.state) &&
    !value.outcome
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["outcome"],
      message: "Terminal investigation transitions require an outcome",
    });
  }
});

export const actionAssignedCommandSchema = z.object({
  ...commandEnvelopeFields,
  actionId: syntheticIdSchema,
  investigationId: syntheticIdSchema.optional(),
  actionType: z.enum([
    "assign_investigation",
    "request_consultation",
    "request_missing_data",
    "create_care_team_task",
    "create_monitoring_plan",
    "notify_public_health",
    "generate_cohort",
    "generate_clinical_summary",
    "generate_handoff_packet",
    "request_review",
    "escalate_signal",
    "downgrade_signal",
    "open_incident_response",
    "record_intervention",
    "record_outcome",
    "trigger_reanalysis",
  ]),
  assignedToId: z.string().trim().min(1).max(100).optional(),
  reason: z.string().trim().min(10).max(1_000),
  targetType: z.enum([
    "patient",
    "case",
    "signal",
    "investigation",
    "facility",
  ]),
  targetId: syntheticIdSchema,
  dueAt: dateTime.optional(),
  evidence: z.array(z.string().trim().min(1).max(160)).max(50).default([]),
}).strict().superRefine((value, ctx) => {
  if (
    value.targetType === "investigation" &&
    value.investigationId &&
    value.targetId !== value.investigationId
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["targetId"],
      message: "Investigation targetId must match investigationId",
    });
  }
});

export const actionTransitionCommandSchema = z.object({
  ...commandEnvelopeFields,
  status: z.enum(ACTION_STATUSES),
  reason: z.string().trim().min(10).max(1_000),
  evidence: z.array(z.string().trim().min(1).max(160)).max(50).default([]),
  completionResult: z.record(z.string(), z.unknown()).optional(),
  transitionedAt: dateTime,
}).strict().superRefine((value, ctx) => {
  if (value.status === "completed" && !value.completionResult) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["completionResult"],
      message: "Completed actions require a completion result",
    });
  }
});

export const savedViewCreatedCommandSchema = savedViewInputSchema.extend({
  idempotencyKey: z.string().trim().min(8).max(180),
});

export const subscriptionCreatedCommandSchema = subscriptionInputSchema.extend({
  idempotencyKey: z.string().trim().min(8).max(180),
});
