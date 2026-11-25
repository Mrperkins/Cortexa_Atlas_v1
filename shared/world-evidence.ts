import { z } from "zod";
import { DATA_ENVIRONMENTS } from "./runtime.ts";

export const WORLD_CONTRACT_VERSION = "world_evidence_v1" as const;
const id = z.string().trim().min(1).max(160);
const timestamp = z.string().datetime({ offset: true });
const text = z.string().trim().min(1).max(300);
const finite = z.number().finite();
const ids = z.array(id).max(100);
const period = z.object({ start: timestamp.nullable(), end: timestamp.nullable() }).strict();
const quantity = z.object({ value: finite.nullable(), unit: text.nullable() }).strict();

// This envelope mirrors canonical tenant/environment, verification and source
// provenance concepts. Evidence kind is independent of verification: a verified
// forecast is still a forecast, and a permit is never an exposure measurement.
const envelope = {
  contractVersion: z.literal(WORLD_CONTRACT_VERSION),
  schemaVersion: z.literal(1),
  id,
  tenantId: id,
  dataEnvironment: z.enum(DATA_ENVIRONMENTS),
  createdAt: timestamp,
  createdByActorId: id,
  provenanceId: id,
  correlationId: id,
  sensitivity: z.enum(["public", "synthetic", "restricted"]),
  dataQualityState: z.enum(["complete", "incomplete", "stale", "conflicting", "unknown"]),
  policyTags: ids,
  retentionPolicyRef: id.nullable(),
  evidenceState: z.enum(["observed", "reported", "modeled", "forecast"]),
  verification: z.enum(["unverified", "source_verified", "clinician_verified", "system_verified"]),
  source: z.object({
    sourceId: id, recordId: id, version: id,
    rawSnapshotHash: z.string().regex(/^[a-f0-9]{64}$/),
    upstreamStatementId: id.nullable(),
    licenseId: id.nullable(),
    rightsState: z.enum(["unknown", "reviewed", "restricted", "withdrawn"]),
    rightsReviewRef: id.nullable(),
    permittedUses: z.array(z.enum(["regional_briefing", "case_context", "research"])).max(3),
  }).strict(),
  times: z.object({
    event: period, publishedAt: timestamp.nullable(), ingestedAt: timestamp,
    expiresAt: timestamp.nullable(),
  }).strict(),
  coverage: z.object({
    state: z.enum(["covered", "partial", "not_covered", "unknown"]),
    regionIds: ids,
    support: z.enum(["administrative_area", "service_area", "point", "grid", "multi_region", "unknown"]),
    geographicPrecision: z.enum(["point", "facility", "city", "county", "state", "country", "grid", "unknown"]),
    geometryRef: id.nullable(), boundaryVersion: id.nullable(),
  }).strict(),
  supersedesId: id.nullable(),
  limitations: z.array(text).min(1).max(30),
};

const definitions = [
  z.object({ ...envelope, kind: z.literal("service_area"), payload: z.object({
    name: text, regionIds: ids.min(1), boundaryRef: id, boundaryVersion: id,
  }).strict() }).strict(),
  z.object({ ...envelope, kind: z.literal("hazard"), payload: z.object({
    name: text, category: z.enum(["weather", "infectious", "vector", "envenomation", "industrial", "trauma", "air", "water"]),
    syndromeConceptIds: ids, clinicalReviewRef: id.nullable(),
  }).strict() }).strict(),
  z.object({ ...envelope, kind: z.literal("industrial_asset"), payload: z.object({
    name: text, assetType: z.enum(["power_plant", "data_center", "refinery", "chemical_facility", "transport", "other"]),
    inventoryVersion: id, permitRefs: ids,
    releaseStatus: z.enum(["unknown", "reported_release"]), releaseEvidenceIds: ids,
  }).strict() }).strict(),
  z.object({ ...envelope, kind: z.literal("environmental_observation"), payload: z.object({
    parameter: id, quantity, method: text,
    measurementBasis: z.enum(["measured", "preliminary", "modeled"]),
  }).strict() }).strict(),
  z.object({ ...envelope, kind: z.literal("vector_observation"), payload: z.object({
    taxonId: id, evidenceLevel: z.enum(["habitat", "presence", "abundance", "pathogen_detected"]),
    count: finite.int().nonnegative().nullable(), samplingEffort: text.nullable(), pathogenId: id.nullable(),
  }).strict() }).strict(),
  z.object({ ...envelope, kind: z.literal("population_series"), payload: z.object({
    metric: id, quantity, denominator: finite.positive().nullable(), denominatorUnit: text.nullable(),
    populationDefinition: text, reportingPeriod: period,
  }).strict() }).strict(),
  z.object({ ...envelope, kind: z.literal("forecast_artifact"), payload: z.object({
    target: id, issuedAt: timestamp, validPeriod: z.object({ start: timestamp, end: timestamp }).strict(),
    modelId: id, modelVersion: id, quantity,
    interval: z.object({ lower: finite, upper: finite, coverage: finite.gt(0).lt(1) }).strict().nullable(),
    inputEvidenceIds: ids.min(1), validationRef: id.nullable(),
  }).strict() }).strict(),
  z.object({ ...envelope, kind: z.literal("exposure_context"), payload: z.object({
    caseId: id, placeId: id, relation: z.enum(["residence", "travel", "occupation", "reported_contact"]),
    exposureWindow: period, evidenceIds: ids.min(1),
    // Contextual association is not a measured dose, diagnosis or confirmed cause.
    assertion: z.literal("context_for_review"),
  }).strict() }).strict(),
  z.object({ ...envelope, kind: z.literal("briefing_card"), payload: z.object({
    serviceAreaId: id, topic: text, evidenceIds: ids.min(1),
    claimState: z.enum(["context", "hypothesis", "forecast"]),
  }).strict() }).strict(),
  z.object({ ...envelope, kind: z.literal("briefing"), payload: z.object({
    serviceAreaId: id, asOf: timestamp, cardIds: ids,
  }).strict() }).strict(),
] as const;

export const worldRecordSchema = z.discriminatedUnion("kind", definitions).superRefine((r, ctx) => {
  const issue = (path: (string | number)[], message: string) => ctx.addIssue({ code: z.ZodIssueCode.custom, path, message });
  const ordered = (p: { start: string | null; end: string | null }, path: (string | number)[]) => {
    if (p.start && p.end && Date.parse(p.end) < Date.parse(p.start)) issue(path, "End precedes start");
  };
  if (r.sensitivity === "synthetic" && ["staging", "production"].includes(r.dataEnvironment)) issue(["dataEnvironment"], "Synthetic fixtures cannot enter production-like world records");
  ordered(r.times.event, ["times", "event"]);
  if (["observed", "modeled"].includes(r.evidenceState) && [r.times.event.start, r.times.event.end].some(t => t && Date.parse(t) > Date.parse(r.times.ingestedAt))) issue(["times", "event"], "Future measurements or modeled targets require a forecast artifact");
  if (r.times.publishedAt && Date.parse(r.times.publishedAt) > Date.parse(r.times.ingestedAt)) issue(["times", "publishedAt"], "Publication is after ingestion");
  if (r.times.expiresAt && r.times.publishedAt && Date.parse(r.times.expiresAt) < Date.parse(r.times.publishedAt)) issue(["times", "expiresAt"], "Expiry precedes publication");
  if (r.supersedesId === r.id) issue(["supersedesId"], "A record cannot supersede itself");
  if (r.source.rightsState === "reviewed" && (!r.source.rightsReviewRef || !r.source.licenseId || !r.source.permittedUses.length)) issue(["source"], "Reviewed rights require a license, review and permitted use");
  if (r.coverage.state === "covered" && (!r.coverage.regionIds.length || r.coverage.support === "unknown" || r.coverage.geographicPrecision === "unknown")) issue(["coverage"], "Covered requires explicit spatial support");
  const q = "quantity" in r.payload ? r.payload.quantity : null;
  if (q?.value !== null && q?.value !== undefined && !q.unit) issue(["payload", "quantity"], "A known value requires units");
  if (r.coverage.state === "not_covered" && q?.value !== null && q?.value !== undefined) issue(["payload", "quantity"], "Missing coverage is not a measured value, including zero");
  if (r.coverage.state === "not_covered" && r.kind === "vector_observation" && r.payload.count !== null) issue(["payload", "count"], "Missing coverage is not a vector count");
  if (r.kind === "environmental_observation") {
    const expected = r.payload.measurementBasis === "modeled" ? "modeled" : "observed";
    if (r.evidenceState !== expected) issue(["evidenceState"], "Measurement basis and evidence kind disagree");
  }
  if (r.kind === "forecast_artifact") {
    if (r.evidenceState !== "forecast") issue(["evidenceState"], "A forecast cannot be an observation");
    ordered(r.payload.validPeriod, ["payload", "validPeriod"]);
    if (Date.parse(r.payload.issuedAt) > Date.parse(r.times.ingestedAt)) issue(["payload", "issuedAt"], "Issue time is after ingestion");
    if (Date.parse(r.payload.validPeriod.end) < Date.parse(r.payload.issuedAt)) issue(["payload", "validPeriod"], "Forecast target ends before issue time");
    if (r.payload.interval && !r.payload.quantity.unit) issue(["payload", "quantity", "unit"], "Forecast interval requires units");
    if (r.payload.interval && (r.payload.interval.lower > r.payload.interval.upper || (q?.value != null && (q.value < r.payload.interval.lower || q.value > r.payload.interval.upper)))) issue(["payload", "interval"], "Invalid forecast interval");
  } else if (r.evidenceState === "forecast" && !(r.kind === "briefing_card" && r.payload.claimState === "forecast")) issue(["evidenceState"], "Forecasts require forecast artifacts or explicitly linked forecast cards");
  if (r.kind === "briefing_card" && r.payload.claimState === "forecast" && r.evidenceState !== "forecast") issue(["evidenceState"], "A forecast card must retain forecast evidence state");
  if (r.kind === "industrial_asset" && r.payload.releaseStatus === "reported_release" && !r.payload.releaseEvidenceIds.length) issue(["payload", "releaseEvidenceIds"], "A release requires separate evidence");
  if (r.kind === "vector_observation") {
    if (r.payload.evidenceLevel === "pathogen_detected" && !r.payload.pathogenId) issue(["payload", "pathogenId"], "Detection requires a pathogen identifier");
    if (r.payload.evidenceLevel === "pathogen_detected" && r.evidenceState === "modeled") issue(["evidenceState"], "Modeled habitat or infection suitability is not pathogen detection");
    if (r.payload.evidenceLevel !== "pathogen_detected" && r.payload.pathogenId !== null) issue(["payload", "pathogenId"], "Habitat, presence and abundance do not establish infection");
    if (r.payload.evidenceLevel === "habitat" && r.payload.count !== null) issue(["payload", "count"], "Habitat is not an observed count");
    if (r.payload.evidenceLevel === "abundance" && (r.payload.count === null || !r.payload.samplingEffort)) issue(["payload"], "Abundance requires count and sampling effort");
  }
  if (r.kind === "population_series") {
    ordered(r.payload.reportingPeriod, ["payload", "reportingPeriod"]);
    if (r.payload.denominator !== null && !r.payload.denominatorUnit) issue(["payload", "denominatorUnit"], "A denominator requires units");
  }
  if (r.kind === "exposure_context") ordered(r.payload.exposureWindow, ["payload", "exposureWindow"]);
});
export type WorldRecord = z.infer<typeof worldRecordSchema>;

export interface WorldEvidenceFit {
  recordId: string;
  kind: WorldRecord["kind"];
  evidenceState: WorldRecord["evidenceState"];
  verification: WorldRecord["verification"];
  usableAsContext: boolean;
  reasons: string[];
  limitations: string[];
  clinicalUseAllowed: false;
}

export const worldPreviewResponseSchema = z.object({
  contractVersion: z.literal(WORLD_CONTRACT_VERSION), sourceMode: z.literal("synthetic_fixture"),
  asOf: timestamp, persistenceApplied: z.literal(false), clinicalUseAllowed: z.literal(false), publicRecordsImported: z.literal(0),
  rows: z.array(z.object({
    recordId: id, kind: z.enum(["service_area", "hazard", "industrial_asset", "environmental_observation", "vector_observation", "population_series", "forecast_artifact", "exposure_context", "briefing_card", "briefing"]),
    evidenceState: z.enum(["observed", "reported", "modeled", "forecast"]),
    verification: z.enum(["unverified", "source_verified", "clinician_verified", "system_verified"]),
    usableAsContext: z.boolean(), reasons: z.array(text).max(30), limitations: z.array(text).min(1).max(30), clinicalUseAllowed: z.literal(false),
    publishedAt: timestamp.nullable(), value: finite.nullable(), unit: text.nullable(),
    sourceId: id, sourceVersion: id, upstreamStatementId: id.nullable(), coverageState: z.enum(["covered", "partial", "not_covered", "unknown"]),
  }).strict()).max(100),
  limitations: z.array(text).min(1).max(30),
}).strict();
export type WorldEvidencePreview = z.infer<typeof worldPreviewResponseSchema>;

// Caller supplies trusted scope and as-of time. This is a structural/context-fit
// preflight, NOT authorization, entailment, causation or clinical validation.
export function assessWorldEvidence(input: unknown, scope: {
  tenantId: string; dataEnvironment: WorldRecord["dataEnvironment"];
  regionId: string; asOf: string; use: "regional_briefing" | "case_context";
  windowStart: string; windowEnd: string; caseId?: string;
}): WorldEvidenceFit {
  const r = worldRecordSchema.parse(input);
  timestamp.parse(scope.asOf);
  timestamp.parse(scope.windowStart); timestamp.parse(scope.windowEnd);
  if (Date.parse(scope.windowEnd) < Date.parse(scope.windowStart)) throw new Error("world_evidence_window_invalid");
  if (r.tenantId !== scope.tenantId || r.dataEnvironment !== scope.dataEnvironment) throw new Error("world_evidence_scope_denied");
  const reasons: string[] = [];
  if (r.source.rightsState !== "reviewed" || !r.source.permittedUses.includes(scope.use)) reasons.push("rights_unavailable_for_use");
  if (r.coverage.state !== "covered" || !r.coverage.regionIds.includes(scope.regionId)) reasons.push("coverage_unavailable_for_region");
  if (!r.times.publishedAt) reasons.push("publication_time_unknown");
  if (Date.parse(r.times.ingestedAt) > Date.parse(scope.asOf)) reasons.push("not_available_at_as_of");
  if (r.times.expiresAt && Date.parse(r.times.expiresAt) <= Date.parse(scope.asOf)) reasons.push("expired");
  if (r.verification === "unverified") reasons.push("source_unverified");
  if (r.dataQualityState !== "complete") reasons.push("data_quality_not_complete");
  if (!r.times.event.start) reasons.push("event_time_unknown");
  const effective = r.kind === "forecast_artifact" ? r.payload.validPeriod : r.kind === "exposure_context" ? r.payload.exposureWindow : r.times.event;
  if (!effective.start || !effective.end) reasons.push("time_support_incomplete");
  else if (Date.parse(effective.end) < Date.parse(scope.windowStart) || Date.parse(effective.start) > Date.parse(scope.windowEnd)) reasons.push("outside_requested_window");
  if (r.kind === "exposure_context" && (scope.use !== "case_context" || !scope.caseId || scope.caseId !== r.payload.caseId)) reasons.push("case_context_scope_unavailable");
  if (["briefing", "briefing_card", "exposure_context", "forecast_artifact"].includes(r.kind)) reasons.push("linked_evidence_not_resolved");
  if ("quantity" in r.payload && r.payload.quantity.value === null) reasons.push("value_unknown");
  return { recordId: r.id, kind: r.kind, evidenceState: r.evidenceState, verification: r.verification,
    usableAsContext: reasons.length === 0, reasons, limitations: [...r.limitations], clinicalUseAllowed: false };
}
