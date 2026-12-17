import { z } from "zod";
import {
  ATLAS_CONCEPT_REGISTRY_VERSION,
  getClinicalConcept,
  type ClinicalConcept,
} from "./clinical-concepts.ts";

export const DIAGNOSIS_ASSERTION_STATES = [
  "suspected",
  "working",
  "possible",
  "probable",
  "clinician_confirmed",
  "laboratory_confirmed",
  "pathology_confirmed",
  "genetically_confirmed",
  "historical",
  "resolved",
  "excluded",
  "entered_in_error",
] as const;
export type DiagnosisAssertionState = (typeof DIAGNOSIS_ASSERTION_STATES)[number];

export const SIGNAL_MODES = [
  "total_burden",
  "new_diagnoses",
  "symptom_activity",
  "change_from_expected_baseline",
  "patient_risk_predictions",
  "emergency_presentations",
  "hospital_admissions",
  "icu_admissions",
  "mortality",
  "complications",
  "treatment_failure",
  "readmission",
  "diagnostic_delay",
  "unresolved_cases",
  "clinical_trial_eligibility",
  "specialist_availability",
] as const;
export type SignalMode = (typeof SIGNAL_MODES)[number];

export const SIGNAL_TYPES = [
  "symptom_anomaly",
  "disease_incidence_change",
  "chronic_disease_burden",
  "patient_deterioration",
  "treatment_failure",
  "adverse_drug_event",
  "adverse_device_event",
  "environmental_exposure",
  "healthcare_associated_event",
  "capacity_resource_pressure",
  "confirmed_infectious_outbreak",
] as const;
export type CanonicalSignalType = (typeof SIGNAL_TYPES)[number];

export const SIGNAL_LIFECYCLE_STATES = [
  "detected",
  "under_review",
  "watch",
  "probable_cluster",
  "verified_event",
  "active_response",
  "monitoring",
  "closed",
  "false_signal",
  "inconclusive",
] as const;
export type SignalLifecycleState = (typeof SIGNAL_LIFECYCLE_STATES)[number];

export const INVESTIGATION_TYPES = [
  "mystery_patient",
  "symptom_cluster",
  "disease_cluster",
  "patient_deterioration",
  "treatment_failure",
  "adverse_drug_event",
  "environmental_exposure",
  "diagnostic_near_miss",
  "operational_risk",
  "public_health_event",
] as const;
export type InvestigationType = (typeof INVESTIGATION_TYPES)[number];

export const INVESTIGATION_STATES = [
  "open",
  "triage",
  "active",
  "awaiting_information",
  "monitoring",
  "resolved",
  "closed",
  "inconclusive",
] as const;
export type InvestigationState = (typeof INVESTIGATION_STATES)[number];

export const ACTION_STATUSES = [
  "draft",
  "assigned",
  "in_progress",
  "blocked",
  "completed",
  "cancelled",
] as const;
export type ActionStatus = (typeof ACTION_STATUSES)[number];

const nonEmptyId = z.string().trim().min(1).max(160);
const dateTime = z.string().datetime({ offset: true });

const diseaseSelectionSchema = z.object({
  conceptId: nonEmptyId,
  includeDescendants: z.boolean().default(false),
  assertionStates: z.array(z.enum(DIAGNOSIS_ASSERTION_STATES)).min(1).max(12),
}).strict();

const phenotypeSelectionSchema = z.object({
  conceptId: nonEmptyId,
  includeDescendants: z.boolean().default(false),
  operator: z.enum(["any", "all", "exclude"]).default("any"),
  originalTextSearch: z.string().trim().min(2).max(200).optional(),
}).strict();

export const explorerQuerySchema = z.object({
  queryVersion: z.literal("1.0").default("1.0"),
  registryVersion: z.literal(ATLAS_CONCEPT_REGISTRY_VERSION)
    .default(ATLAS_CONCEPT_REGISTRY_VERSION),
  targetProjection: z.enum([
    "disease_burden",
    "symptom_activity",
    "patient_review",
    "signal_summary",
    "investigation_queue",
    "clinician_expertise",
    "facility_capacity",
  ]).default("disease_burden"),
  scope: z.object({
    subject: z.enum(["patient", "cohort", "population", "facility", "region"]),
  }).strict(),
  concepts: z.object({
    diseases: z.array(diseaseSelectionSchema).max(25).default([]),
    phenotypes: z.array(phenotypeSelectionSchema).max(25).default([]),
  }).strict(),
  signalMode: z.enum(SIGNAL_MODES).optional(),
  population: z.object({
    age: z.object({
      min: z.number().min(0).max(130).optional(),
      max: z.number().min(0).max(130).optional(),
      unit: z.literal("years").default("years"),
    }).strict().optional(),
    biologicalSex: z.array(z.enum(["female", "male", "intersex", "unknown"]))
      .max(4).optional(),
    pregnancy: z.array(z.enum(["pregnant", "not_pregnant", "unknown"]))
      .max(3).optional(),
    ageGroups: z.array(z.enum(["pediatric", "adult", "unknown"]))
      .max(3).optional(),
    raceEthnicity: z.array(z.string().trim().min(1).max(120)).max(30).optional(),
    careSettings: z.array(nonEmptyId).max(20).optional(),
    comorbidityConceptIds: z.array(nonEmptyId).max(25).optional(),
    riskFactorConceptIds: z.array(nonEmptyId).max(25).optional(),
    medicationExposureIds: z.array(nonEmptyId).max(25).optional(),
    vaccinationStatuses: z.array(nonEmptyId).max(20).optional(),
    occupations: z.array(z.string().trim().min(1).max(120)).max(20).optional(),
    travelRegions: z.array(nonEmptyId).max(20).optional(),
    environmentalExposureIds: z.array(nonEmptyId).max(20).optional(),
    socialDeterminants: z.array(nonEmptyId).max(20).optional(),
    payerProgramIds: z.array(nonEmptyId).max(20).optional(),
  }).strict().prefault({}),
  geography: z.object({
    countryCodes: z.array(z.string().regex(/^[A-Z]{2}$/)).max(25).optional(),
    stateIds: z.array(nonEmptyId).max(50).optional(),
    countyIds: z.array(nonEmptyId).max(50).optional(),
    cityIds: z.array(nonEmptyId).max(50).optional(),
    healthDistrictIds: z.array(nonEmptyId).max(50).optional(),
    regionIds: z.array(nonEmptyId).max(50).optional(),
    facilityIds: z.array(nonEmptyId).max(50).optional(),
    serviceAreaIds: z.array(nonEmptyId).max(50).optional(),
    zipAggregationIds: z.array(nonEmptyId).max(50).optional(),
    customPolygonId: nonEmptyId.optional(),
    exposureId: nonEmptyId.optional(),
    distanceKm: z.number().positive().max(2_000).optional(),
    relation: z.enum(["within", "intersects", "near"]).default("within"),
    locationSemantic: z.enum(["event", "facility", "residence", "exposure"])
      .default("event"),
  }).strict().prefault({}),
  time: z.object({
    field: z.enum([
      "occurred_at",
      "encounter_start",
      "observation_time",
      "diagnosis_asserted_at",
      "signal_detected_at",
    ]).default("occurred_at"),
    preset: z.enum([
      "last_hour",
      "last_24_hours",
      "last_7_days",
      "last_30_days",
      "quarter",
      "year",
      "custom",
    ]).default("last_30_days"),
    start: dateTime.optional(),
    end: dateTime.optional(),
  }).strict().prefault({}),
  comparison: z.object({
    type: z.enum(["none", "previous_period", "seasonal_baseline"]),
    lookbackYears: z.number().int().min(1).max(10).optional(),
  }).strict().prefault({ type: "none" }),
  quality: z.object({
    sourceTypes: z.array(nonEmptyId).max(25).optional(),
    sourceOrganizationIds: z.array(nonEmptyId).max(25).optional(),
    verificationStates: z.array(z.enum([
      "unverified",
      "source_verified",
      "clinician_verified",
      "system_verified",
    ])).max(4).optional(),
    completeness: z.array(z.enum([
      "unknown",
      "incomplete",
      "complete",
      "conflicting",
    ])).max(4).optional(),
    updatedSince: dateTime.optional(),
    origin: z.array(z.enum(["imported", "directly_observed", "derived"]))
      .max(3).optional(),
    includeModelInferred: z.boolean().default(false),
    minimumIndependentSources: z.number().int().min(1).max(100).default(1),
    minimumConfidence: z.number().min(0).max(1).optional(),
    geographicPrecision: z.array(z.enum([
      "exact",
      "facility",
      "city",
      "county",
      "state",
      "country",
      "multi_region",
      "unknown",
    ])).max(8).optional(),
  }).strict().prefault({}),
  privacy: z.object({
    requestedResolution: z.enum([
      "patient",
      "facility",
      "city",
      "county",
      "state",
      "country",
      "aggregate",
    ]).default("aggregate"),
  }).strict().prefault({}),
}).strict().superRefine((query, ctx) => {
  if (
    query.population.age &&
    query.population.age.min === undefined &&
    query.population.age.max === undefined
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["population", "age"],
      message: "Age requires a minimum or maximum",
    });
  }
  if (
    query.population.age?.min !== undefined &&
    query.population.age?.max !== undefined &&
    query.population.age.min > query.population.age.max
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["population", "age"],
      message: "Minimum age cannot exceed maximum age",
    });
  }
  if (query.time.preset === "custom" && (!query.time.start || !query.time.end)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["time"],
      message: "Custom time requires start and end",
    });
  }
  if (
    query.time.start &&
    query.time.end &&
    Date.parse(query.time.start) >= Date.parse(query.time.end)
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["time"],
      message: "Time start must precede time end",
    });
  }
  if (
    query.comparison.type === "seasonal_baseline" &&
    !query.comparison.lookbackYears
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["comparison", "lookbackYears"],
      message: "Seasonal baseline requires lookbackYears",
    });
  }
});

export type ExplorerQuery = z.infer<typeof explorerQuerySchema>;

function stableValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value
      .map(stableValue)
      .sort((left, right) =>
        JSON.stringify(left).localeCompare(JSON.stringify(right))
      );
  }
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

export function stableQueryJson(query: ExplorerQuery): string {
  return JSON.stringify(stableValue(query));
}

// Stable non-security fingerprint for cache/debug labels. Authorization scope is added
// separately by the server and must never be inferred from this value.
export function queryFingerprint(query: ExplorerQuery): string {
  const input = stableQueryJson(query);
  let hash = 0x811c9dc5;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return `q1-${(hash >>> 0).toString(16).padStart(8, "0")}`;
}

function readableList(values: string[]): string {
  if (values.length <= 1) return values[0] ?? "";
  if (values.length === 2) return `${values[0]} or ${values[1]}`;
  return `${values.slice(0, -1).join(", ")}, or ${values.at(-1)}`;
}

function conceptName(id: string): string {
  return getClinicalConcept(id)?.preferredName ?? `Unmapped concept ${id}`;
}

function label(value: string): string {
  return value.replaceAll("_", " ");
}

export function renderExplorerQuery(query: ExplorerQuery): string {
  const parts: string[] = [];
  const diseases = query.concepts.diseases.map(item => {
    const name = conceptName(item.conceptId);
    return item.includeDescendants ? `${name} and descendants` : name;
  });
  const phenotypes = query.concepts.phenotypes.map(item => {
    const prefix = item.operator === "exclude" ? "exclude " : "";
    return `${prefix}${conceptName(item.conceptId)}`;
  });
  if (diseases.length) parts.push(readableList(diseases));
  if (phenotypes.length) parts.push(readableList(phenotypes));

  const assertionStates = Array.from(
    new Set(query.concepts.diseases.flatMap(item => item.assertionStates)),
  );
  if (assertionStates.length) parts.push(readableList(assertionStates.map(label)));

  const age = query.population.age;
  if (age?.min !== undefined && age.max !== undefined) {
    parts.push(`ages ${age.min}–${age.max}`);
  } else if (age?.min !== undefined) {
    parts.push(age.min >= 18 ? `adults ${age.min}+` : `age ${age.min}+`);
  } else if (age?.max !== undefined) {
    parts.push(`age ${age.max} or younger`);
  }
  if (query.population.careSettings?.length) {
    parts.push(readableList(query.population.careSettings.map(label)));
  }
  if (query.signalMode) parts.push(label(query.signalMode));

  const places = [
    ...(query.geography.facilityIds ?? []),
    ...(query.geography.regionIds ?? []),
    ...(query.geography.healthDistrictIds ?? []),
    ...(query.geography.cityIds ?? []),
    ...(query.geography.countyIds ?? []),
    ...(query.geography.stateIds ?? []),
    ...(query.geography.countryCodes ?? []),
  ];
  if (places.length) parts.push(readableList(places));
  parts.push(`${label(query.time.preset)} by ${label(query.time.field)}`);

  if (query.comparison.type === "previous_period") {
    parts.push("compared with the previous period");
  } else if (query.comparison.type === "seasonal_baseline") {
    parts.push(`compared with a ${query.comparison.lookbackYears}-year seasonal baseline`);
  }
  if (!query.quality.includeModelInferred) parts.push("model-inferred records excluded");
  parts.push("limited to authorized facilities and regions");
  return parts.join(" · ");
}

export interface ExplorerQueryValidation {
  valid: boolean;
  unknownConceptIds: string[];
  kindMismatches: string[];
  warnings: string[];
}

export function validateExplorerConcepts(query: ExplorerQuery): ExplorerQueryValidation {
  const unknownConceptIds: string[] = [];
  const kindMismatches: string[] = [];
  const inspect = (id: string, expected: ClinicalConcept["kind"]) => {
    const concept = getClinicalConcept(id);
    if (!concept) unknownConceptIds.push(id);
    else if (concept.kind !== expected) kindMismatches.push(id);
  };
  query.concepts.diseases.forEach(item => inspect(item.conceptId, "disease"));
  query.concepts.phenotypes.forEach(item => inspect(item.conceptId, "phenotype"));
  const warnings: string[] = [];
  if (
    query.privacy.requestedResolution === "patient" &&
    query.scope.subject !== "patient"
  ) {
    warnings.push("Patient-level resolution requires separate policy approval.");
  }
  if (query.comparison.type === "seasonal_baseline") {
    warnings.push("Results remain unavailable until a governed baseline exists.");
  }
  return {
    valid: unknownConceptIds.length === 0 && kindMismatches.length === 0,
    unknownConceptIds,
    kindMismatches,
    warnings,
  };
}

export const savedViewInputSchema = z.object({
  id: z.string().trim().regex(/^SYN-[A-Za-z0-9._:-]{1,96}$/),
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).optional(),
  query: explorerQuerySchema,
  presentation: z.record(z.string(), z.unknown()).prefault({}),
  sharedWithTeam: z.boolean().default(false),
}).strict();

export const subscriptionInputSchema = z.object({
  id: z.string().trim().regex(/^SYN-[A-Za-z0-9._:-]{1,96}$/),
  savedViewId: z.string().trim().regex(/^SYN-[A-Za-z0-9._:-]{1,96}$/).optional(),
  query: explorerQuerySchema,
  cadence: z.enum(["immediate", "hourly", "daily", "critical_only", "assigned_to_me"]),
  minimumConfidence: z.number().min(0).max(1).optional(),
  minimumIndependentSources: z.number().int().min(1).max(100).default(1),
  quietHours: z.object({
    start: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    end: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    timezone: z.string().trim().min(1).max(80),
  }).strict().optional(),
  escalation: z.array(z.string().trim().min(1).max(160)).max(10).default([]),
}).strict();
