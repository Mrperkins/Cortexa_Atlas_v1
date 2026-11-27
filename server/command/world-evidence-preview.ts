import type { AtlasRequestContext } from "../../shared/security.ts";
import { assessWorldEvidence, WORLD_CONTRACT_VERSION, worldRecordSchema, worldPreviewResponseSchema, type WorldRecord, type WorldEvidencePreview } from "../../shared/world-evidence.ts";

// Fixed synthetic examples only; no publisher endpoint, database or patient read.
export function worldEvidenceFixtures(tenantId: string, dataEnvironment: WorldRecord["dataEnvironment"], asOf: string): WorldRecord[] {
  const at = Date.parse(asOf);
  if (!Number.isFinite(at)) throw new Error("world_fixture_time_invalid");
  const earlier = new Date(at - 3600000).toISOString();
  const later = new Date(at + 3600000).toISOString();
  const common = {
    contractVersion: WORLD_CONTRACT_VERSION, schemaVersion: 1, tenantId, dataEnvironment,
    createdAt: earlier, createdByActorId: "SYN-FIXTURE-GENERATOR", provenanceId: "SYN-PROVENANCE",
    correlationId: "SYN-WORLD-PREVIEW", sensitivity: "synthetic", dataQualityState: "complete",
    policyTags: ["synthetic_fixture_only"], retentionPolicyRef: null,
    evidenceState: "reported", verification: "source_verified",
    source: { sourceId: "SYN-SOURCE", recordId: "SYN-RECORD", version: "fixture_v1",
      rawSnapshotHash: "0".repeat(64), upstreamStatementId: "SYN-UPSTREAM-STATEMENT",
      licenseId: "SYN-FIXTURE-ONLY", rightsState: "reviewed", rightsReviewRef: "SYN-RIGHTS-REVIEW",
      permittedUses: ["regional_briefing", "case_context"] },
    times: { event: { start: earlier, end: earlier }, publishedAt: earlier, ingestedAt: earlier, expiresAt: later },
    coverage: { state: "covered", regionIds: ["SYN-REGION"], support: "administrative_area",
      geographicPrecision: "county", geometryRef: "SYN-BOUNDARY", boundaryVersion: "fixture_v1" },
    supersedesId: null,
    limitations: ["Synthetic fixture; no real geography, source rights, exposure, illness or forecast skill established."],
  };
  const rows: unknown[] = [
    { ...common, id: "SYN-WORLD-AREA", kind: "service_area", payload: { name: "Fictional service area", regionIds: ["SYN-REGION"], boundaryRef: "SYN-BOUNDARY", boundaryVersion: "fixture_v1" } },
    { ...common, id: "SYN-WORLD-HAZARD", kind: "hazard", payload: { name: "Fictional envenomation reference", category: "envenomation", syndromeConceptIds: [], clinicalReviewRef: null } },
    { ...common, id: "SYN-WORLD-POWER", kind: "industrial_asset", payload: { name: "Fictional power plant", assetType: "power_plant", inventoryVersion: "fixture_v1", permitRefs: ["SYN-PERMIT"], releaseStatus: "unknown", releaseEvidenceIds: [] } },
    { ...common, id: "SYN-WORLD-AIR", kind: "environmental_observation", evidenceState: "observed", payload: { parameter: "SYN-PM25", quantity: { value: 0, unit: "ug/m3" }, method: "synthetic_sensor", measurementBasis: "measured" } },
    { ...common, id: "SYN-WORLD-VECTOR", kind: "vector_observation", evidenceState: "modeled", payload: { taxonId: "SYN-MOSQUITO", evidenceLevel: "habitat", count: null, samplingEffort: null, pathogenId: null } },
    { ...common, id: "SYN-WORLD-SERIES", kind: "population_series", payload: { metric: "SYN-RESPIRATORY-COUNT", quantity: { value: null, unit: "encounters" }, denominator: null, denominatorUnit: null, populationDefinition: "Fictional participating encounters", reportingPeriod: { start: earlier, end: later } } },
    { ...common, id: "SYN-WORLD-FORECAST", kind: "forecast_artifact", evidenceState: "forecast", payload: { target: "SYN-RESPIRATORY-COUNT", issuedAt: earlier, validPeriod: { start: asOf, end: later }, modelId: "SYN-MODEL", modelVersion: "fixture_v1", quantity: { value: 5, unit: "encounters" }, interval: { lower: 1, upper: 10, coverage: 0.9 }, inputEvidenceIds: ["SYN-WORLD-SERIES"], validationRef: null } },
    { ...common, id: "SYN-WORLD-EXPOSURE", kind: "exposure_context", payload: { caseId: "SYN-CASE", placeId: "SYN-WORLD-AREA", relation: "travel", exposureWindow: { start: earlier, end: later }, evidenceIds: ["SYN-WORLD-AREA"], assertion: "context_for_review" } },
    { ...common, id: "SYN-WORLD-CARD", kind: "briefing_card", payload: { serviceAreaId: "SYN-WORLD-AREA", topic: "Synthetic industrial context", evidenceIds: ["SYN-WORLD-POWER"], claimState: "context" } },
    { ...common, id: "SYN-WORLD-BRIEFING", kind: "briefing", payload: { serviceAreaId: "SYN-WORLD-AREA", asOf, cardIds: ["SYN-WORLD-CARD"] } },
  ];
  return rows.map(row => worldRecordSchema.parse(row));
}

export function previewWorldEvidence(context: AtlasRequestContext, asOf = new Date().toISOString()): WorldEvidencePreview {
  const p = context.principal;
  if (!["demo", "synthetic_validation", "development"].includes(context.dataEnvironment) || !p.synthetic || p.actorType !== "synthetic") throw new Error("world_preview_requires_synthetic");
  if (!p.roles.includes("administrator") || !["healthcare_operations", "system_operations"].includes(p.purposeOfUse)) throw new Error("world_preview_access_denied");
  const records = worldEvidenceFixtures(p.tenantId, context.dataEnvironment, asOf);
  return assessWorldRecords(context, records, asOf);
}

export function assessWorldRecords(context: AtlasRequestContext, records: WorldRecord[], asOf: string, windowAsOf = asOf): WorldEvidencePreview {
  const p = context.principal;
  return worldPreviewResponseSchema.parse({
    contractVersion: WORLD_CONTRACT_VERSION, sourceMode: "synthetic_fixture" as const,
    asOf, persistenceApplied: false as const, clinicalUseAllowed: false as const, publicRecordsImported: 0 as const,
    rows: records.map(record => ({
      ...assessWorldEvidence(record, { tenantId: p.tenantId, dataEnvironment: context.dataEnvironment,
        regionId: "SYN-REGION", asOf, windowStart: new Date(Date.parse(windowAsOf) - 3600000).toISOString(), windowEnd: windowAsOf, use: "regional_briefing" }),
      publishedAt: record.times.publishedAt,
      sourceId: record.source.sourceId, sourceVersion: record.source.version,
      upstreamStatementId: record.source.upstreamStatementId, coverageState: record.coverage.state,
      value: "quantity" in record.payload ? record.payload.quantity.value : null,
      unit: "quantity" in record.payload ? record.payload.quantity.unit : null,
    })),
    limitations: ["Structural preflight only: no clinical entailment, exposure, source independence, real rights or live feed is validated.",
      "Permits do not establish releases or dose; habitat does not establish pathogen infection; context does not diagnose a case."],
  });
}
