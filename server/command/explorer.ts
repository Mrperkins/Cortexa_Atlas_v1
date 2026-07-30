import crypto from "crypto";
import { sql } from "drizzle-orm";
import {
  descendantsOf,
  getClinicalConcept,
} from "../../shared/clinical-concepts.ts";
import {
  queryFingerprint,
  renderExplorerQuery,
  validateExplorerConcepts,
  type ExplorerQuery,
} from "../../shared/command.ts";
import type { AtlasRequestContext } from "../../shared/security.ts";
import { db } from "../db.ts";

export type ExplorerPlannerDecision =
  | "allowed_aggregated"
  | "allowed_with_suppression"
  | "requires_approval"
  | "unavailable";

export interface ExplorerPlan {
  queryFingerprint: string;
  authorizationScopeFingerprint: string;
  readableQuery: string;
  decision: ExplorerPlannerDecision;
  projection: ExplorerQuery["targetProjection"];
  registryVersion: string;
  unsupportedFacets: string[];
  warnings: string[];
  privacy: {
    patientMembershipReturned: false;
    minimumCellSize: number;
    requestedResolution: string;
  };
}

function smallCellMinimum(): number {
  const configured = Number(process.env.ATLAS_SMALL_CELL_MINIMUM || 11);
  return Number.isInteger(configured) && configured >= 3 && configured <= 100
    ? configured
    : 11;
}

function authorizationScopeFingerprint(context: AtlasRequestContext): string {
  return crypto
    .createHash("sha256")
    .update(JSON.stringify({
      tenantId: context.principal.tenantId,
      environment: context.dataEnvironment,
      facilities: [...context.principal.facilityIds].sort(),
      regions: [...context.principal.regionIds].sort(),
      patients: [...context.principal.patientIds].sort(),
      investigations: [...context.principal.investigationIds].sort(),
      purpose: context.principal.purposeOfUse,
    }))
    .digest("hex")
    .slice(0, 16);
}

function hasPopulationFilters(query: ExplorerQuery): boolean {
  return Object.values(query.population).some(value => {
    if (Array.isArray(value)) return value.length > 0;
    return value !== undefined;
  });
}

function unsupportedFacets(
  context: AtlasRequestContext,
  query: ExplorerQuery,
): string[] {
  const unsupported: string[] = [];
  if (
    context.dataEnvironment === "production" ||
    context.dataEnvironment === "staging"
  ) {
    unsupported.push("canonical_aggregate_execution_not_activated");
  }
  if (query.scope.subject !== "population") {
    unsupported.push("subject_scope_projection");
  }
  if (query.comparison.type !== "none") unsupported.push("baseline_comparison");
  if (hasPopulationFilters(query)) unsupported.push("population_projection");
  if (
    (query.geography.countryCodes?.length ?? 0) > 0 ||
    (query.geography.stateIds?.length ?? 0) > 0 ||
    (query.geography.countyIds?.length ?? 0) > 0 ||
    (query.geography.cityIds?.length ?? 0) > 0 ||
    (query.geography.healthDistrictIds?.length ?? 0) > 0 ||
    (query.geography.regionIds?.length ?? 0) > 0 ||
    (query.geography.facilityIds?.length ?? 0) > 0 ||
    (query.geography.serviceAreaIds?.length ?? 0) > 0 ||
    (query.geography.zipAggregationIds?.length ?? 0) > 0 ||
    query.geography.customPolygonId ||
    query.geography.exposureId ||
    query.geography.distanceKm
  ) {
    unsupported.push("geospatial_projection");
  }
  if (
    context.principal.facilityIds.length > 0 ||
    context.principal.regionIds.length > 0
  ) {
    unsupported.push("restricted_facility_or_region_scope_projection");
  }
  if (
    (query.quality.sourceTypes?.length ?? 0) > 0 ||
    (query.quality.sourceOrganizationIds?.length ?? 0) > 0 ||
    (query.quality.origin?.length ?? 0) > 0 ||
    (query.quality.completeness?.length ?? 0) > 0 ||
    Boolean(query.quality.updatedSince) ||
    (query.quality.geographicPrecision?.length ?? 0) > 0
  ) {
    unsupported.push("source_provenance_join");
  }
  if (query.quality.minimumIndependentSources > 1) {
    unsupported.push("independent_source_projection");
  }
  if (query.targetProjection === "disease_burden") {
    if (query.concepts.diseases.length === 0) unsupported.push("disease_selection");
    if (query.concepts.phenotypes.length > 0) unsupported.push("disease_phenotype_join");
    if (!query.signalMode) unsupported.push("signal_mode_required");
    if (
      query.signalMode &&
      !["total_burden", "new_diagnoses"].includes(query.signalMode)
    ) {
      unsupported.push("signal_mode_projection");
    }
    if (
      !["occurred_at", "diagnosis_asserted_at"].includes(query.time.field)
    ) {
      unsupported.push("time_field_projection");
    }
  } else if (query.targetProjection === "symptom_activity") {
    if (query.concepts.phenotypes.length === 0) unsupported.push("phenotype_selection");
    if (query.concepts.diseases.length > 0) unsupported.push("disease_phenotype_join");
    if (query.signalMode && query.signalMode !== "symptom_activity") {
      unsupported.push("signal_mode_projection");
    }
    if (!["occurred_at", "observation_time"].includes(query.time.field)) {
      unsupported.push("time_field_projection");
    }
    if (query.quality.minimumConfidence !== undefined) {
      unsupported.push("observation_confidence_projection");
    }
    if (
      query.concepts.phenotypes.some(item =>
        item.operator !== "any" || Boolean(item.originalTextSearch)
      )
    ) {
      unsupported.push("advanced_phenotype_boolean");
    }
  } else {
    unsupported.push("target_projection");
  }
  return Array.from(new Set(unsupported));
}

export function planExplorerQuery(
  context: AtlasRequestContext,
  query: ExplorerQuery,
): ExplorerPlan {
  const validation = validateExplorerConcepts(query);
  const unsupported = unsupportedFacets(context, query);
  if (!validation.valid) unsupported.push("concept_registry_validation");
  const patientResolution = query.privacy.requestedResolution === "patient";
  const decision: ExplorerPlannerDecision = patientResolution
    ? "requires_approval"
    : unsupported.length > 0
      ? "unavailable"
      : "allowed_with_suppression";
  return {
    queryFingerprint: queryFingerprint(query),
    authorizationScopeFingerprint: authorizationScopeFingerprint(context),
    readableQuery: renderExplorerQuery(query),
    decision,
    projection: query.targetProjection,
    registryVersion: query.registryVersion,
    unsupportedFacets: Array.from(new Set(unsupported)),
    warnings: validation.warnings,
    privacy: {
      patientMembershipReturned: false,
      minimumCellSize: smallCellMinimum(),
      requestedResolution: query.privacy.requestedResolution,
    },
  };
}

function timeBounds(query: ExplorerQuery, now = new Date()): {
  start: Date;
  end: Date;
} {
  if (query.time.preset === "custom") {
    return {
      start: new Date(query.time.start!),
      end: new Date(query.time.end!),
    };
  }
  const end = now;
  const start = new Date(now);
  switch (query.time.preset) {
    case "last_hour":
      start.setTime(start.getTime() - 60 * 60 * 1_000);
      break;
    case "last_24_hours":
      start.setTime(start.getTime() - 24 * 60 * 60 * 1_000);
      break;
    case "last_7_days":
      start.setTime(start.getTime() - 7 * 24 * 60 * 60 * 1_000);
      break;
    case "last_30_days":
      start.setTime(start.getTime() - 30 * 24 * 60 * 60 * 1_000);
      break;
    case "quarter":
      start.setUTCMonth(Math.floor(start.getUTCMonth() / 3) * 3, 1);
      start.setUTCHours(0, 0, 0, 0);
      break;
    case "year":
      start.setUTCMonth(0, 1);
      start.setUTCHours(0, 0, 0, 0);
      break;
  }
  return { start, end };
}

function selectedConceptIds(
  conceptId: string,
  includeDescendants: boolean,
): string[] {
  return [
    conceptId,
    ...(includeDescendants
      ? descendantsOf(conceptId).map(concept => concept.id)
      : []),
  ];
}

function suppressedValue(
  value: number,
  minimum: number,
): { status: "available"; value: number } | {
  status: "suppressed";
  value: null;
  reason: "small_cell";
} {
  return value < minimum
    ? { status: "suppressed", value: null, reason: "small_cell" }
    : { status: "available", value };
}

interface AggregateRow {
  concept_id: string;
  observed_count: number | string;
}

export interface ExplorerResult {
  status: "ok" | "no_matching_records" | "unavailable" | "requires_approval";
  plan: ExplorerPlan;
  dataEnvironment: string;
  synthetic: boolean;
  asOf: string;
  metric:
    | "distinct_patients_with_matching_diagnosis_assertion"
    | "distinct_patients_with_matching_phenotype_observation";
  records: Array<{
    conceptId: string;
    preferredName: string;
    observedCount:
      | { status: "available"; value: number }
      | { status: "suppressed"; value: null; reason: "small_cell" };
    expectedCount: {
      status: "unavailable";
      value: null;
      reason: "baseline_not_selected_or_available";
    };
  }>;
  emptyReason?: string;
}

export async function executeExplorerQuery(
  context: AtlasRequestContext,
  query: ExplorerQuery,
): Promise<ExplorerResult> {
  const plan = planExplorerQuery(context, query);
  const asOf = new Date();
  const metric = query.targetProjection === "symptom_activity"
    ? "distinct_patients_with_matching_phenotype_observation" as const
    : "distinct_patients_with_matching_diagnosis_assertion" as const;
  if (plan.decision === "requires_approval") {
    return {
      status: "requires_approval",
      plan,
      dataEnvironment: context.dataEnvironment,
      synthetic: context.dataEnvironment !== "production",
      asOf: asOf.toISOString(),
      metric,
      records: [],
      emptyReason: "patient_level_resolution_not_available_from_aggregate_explorer",
    };
  }
  if (plan.decision === "unavailable") {
    return {
      status: "unavailable",
      plan,
      dataEnvironment: context.dataEnvironment,
      synthetic: context.dataEnvironment !== "production",
      asOf: asOf.toISOString(),
      metric,
      records: [],
      emptyReason: plan.unsupportedFacets.join(","),
    };
  }

  const { start, end } = timeBounds(query, asOf);
  let rows: AggregateRow[] = [];
  if (query.targetProjection === "disease_burden") {
    const selectionPredicates = query.concepts.diseases.map(selection => {
      const conceptIds = selectedConceptIds(
        selection.conceptId,
        selection.includeDescendants,
      );
      return sql`(
        disease_concept_id IN (${sql.join(conceptIds.map(id => sql`${id}`), sql`, `)})
        AND assertion_state IN (
          ${sql.join(selection.assertionStates.map(state => sql`${state}`), sql`, `)}
        )
      )`;
    });
    const verificationPredicate = query.quality.verificationStates?.length
      ? sql`AND verification IN (
          ${sql.join(query.quality.verificationStates.map(value => sql`${value}`), sql`, `)}
        )`
      : sql``;
    const confidencePredicate = query.quality.minimumConfidence !== undefined
      ? sql`AND certainty >= ${query.quality.minimumConfidence}`
      : sql``;
    const modelPredicate = query.quality.includeModelInferred
      ? sql``
      : sql`AND assertion_method <> 'model_inferred'`;
    const timePredicate = query.signalMode === "total_burden"
      ? sql`
          effective_at < ${end}
          AND (abated_at IS NULL OR abated_at >= ${start})
        `
      : sql`
          effective_at >= ${start}
          AND effective_at < ${end}
        `;
    const result = await db.execute(sql`
      SELECT
        disease_concept_id AS concept_id,
        COUNT(DISTINCT patient_id)::int AS observed_count
      FROM diagnosis_assertions
      WHERE tenant_id = ${context.principal.tenantId}
        AND data_environment = ${context.dataEnvironment}
        AND ${timePredicate}
        AND (${sql.join(selectionPredicates, sql` OR `)})
        ${verificationPredicate}
        ${confidencePredicate}
        ${modelPredicate}
      GROUP BY disease_concept_id
      ORDER BY disease_concept_id
      LIMIT 500
    `);
    rows = result.rows as unknown as AggregateRow[];
  } else {
    const conceptIds = Array.from(new Set(
      query.concepts.phenotypes.flatMap(selection =>
        selectedConceptIds(selection.conceptId, selection.includeDescendants)
      ),
    ));
    const verificationPredicate = query.quality.verificationStates?.length
      ? sql`AND verification IN (
          ${sql.join(query.quality.verificationStates.map(value => sql`${value}`), sql`, `)}
        )`
      : sql``;
    const result = await db.execute(sql`
      SELECT
        phenotype_concept_id AS concept_id,
        COUNT(DISTINCT patient_id)::int AS observed_count
      FROM observations
      WHERE tenant_id = ${context.principal.tenantId}
        AND data_environment = ${context.dataEnvironment}
        AND observed_at >= ${start}
        AND observed_at < ${end}
        AND phenotype_concept_id IN (
          ${sql.join(conceptIds.map(id => sql`${id}`), sql`, `)}
        )
        ${verificationPredicate}
      GROUP BY phenotype_concept_id
      ORDER BY phenotype_concept_id
      LIMIT 500
    `);
    rows = result.rows as unknown as AggregateRow[];
  }

  const records = rows.map(row => ({
    conceptId: row.concept_id,
    preferredName: getClinicalConcept(row.concept_id)?.preferredName ??
      "Unmapped concept",
    observedCount: suppressedValue(
      Number(row.observed_count),
      plan.privacy.minimumCellSize,
    ),
    expectedCount: {
      status: "unavailable" as const,
      value: null,
      reason: "baseline_not_selected_or_available" as const,
    },
  }));
  return {
    status: records.length > 0 ? "ok" : "no_matching_records",
    plan,
    dataEnvironment: context.dataEnvironment,
    synthetic: context.dataEnvironment !== "production",
    asOf: asOf.toISOString(),
    metric,
    records,
    ...(records.length === 0 ? { emptyReason: "no_matching_records" } : {}),
  };
}
