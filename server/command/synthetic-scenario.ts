import { sql } from "drizzle-orm";
import type { AtlasRequestContext } from "../../shared/security.ts";
import { db } from "../db.ts";
import {
  ingestSyntheticConnectorBatch,
  registerSyntheticConnector,
  type ConnectorBatchResult,
} from "./connectors.ts";
import {
  buildSyntheticMultiFacilityBatches,
  SYNTHETIC_BASELINE_ID,
  SYNTHETIC_CONNECTORS,
  SYNTHETIC_FACILITIES,
  SYNTHETIC_REGION_ID,
  syntheticConnectorManifest,
} from "./synthetic-fixtures.ts";
import { appendSyntheticCommand } from "./commands.ts";

export {
  buildSyntheticMultiFacilityBatches,
  SYNTHETIC_BASELINE_ID,
  SYNTHETIC_REGION_ID,
} from "./synthetic-fixtures.ts";

async function ensureSyntheticRegion(
  context: AtlasRequestContext,
): Promise<void> {
  await db.execute(sql`
    INSERT INTO regions (
      id,
      tenant_id,
      organization_id,
      data_environment,
      display_name,
      region_type,
      boundary,
      source,
      source_record_id,
      review_state,
      synthetic,
      provenance
    ) VALUES (
      ${SYNTHETIC_REGION_ID},
      ${context.principal.tenantId},
      ${context.principal.organizationId},
      ${context.dataEnvironment},
      'Synthetic DFW validation region',
      'synthetic_service_area',
      ST_GeomFromText(
        'MULTIPOLYGON(((-97.65 32.35,-96.30 32.35,-96.30 33.35,-97.65 33.35,-97.65 32.35)))',
        4326
      ),
      'Atlas synthetic multi-facility scenario v1',
      'synthetic-region-dfw-v1',
      'synthetic_verified',
      true,
      ${JSON.stringify({
        sourceId: "SYN-SOURCE-SCENARIO",
        sourceSystem: "atlas.synthetic.scenario",
        permittedUses: ["synthetic_validation", "development_testing"],
        limitations: [
          "Synthetic validation boundary; not an operational jurisdiction.",
        ],
      })}::jsonb
    )
    ON CONFLICT (tenant_id, data_environment, id)
    DO UPDATE SET
      boundary = EXCLUDED.boundary,
      source = EXCLUDED.source,
      review_state = 'synthetic_verified',
      updated_at = NOW()
  `);
}

async function ensureSyntheticBaseline(
  context: AtlasRequestContext,
  anchor: Date,
): Promise<void> {
  const samples = [
    10, 11, 12, 10, 11, 12, 10,
    11, 12, 10, 11, 12, 10, 11,
    12, 10, 11, 12, 10, 11, 12,
  ];
  const start = new Date(anchor.getTime() - 22 * 7 * 24 * 60 * 60_000);
  const end = new Date(anchor.getTime() - 7 * 24 * 60 * 60_000);
  await db.execute(sql`
    INSERT INTO syndromic_baselines (
      id,
      tenant_id,
      organization_id,
      data_environment,
      phenotype_concept_id,
      region_id,
      facility_ids,
      hour_of_day,
      day_of_week,
      season_key,
      sample_window_counts,
      sample_window_count,
      derived_from_start,
      derived_from_end,
      source_ids,
      method,
      method_version,
      verification,
      synthetic
    ) VALUES (
      ${SYNTHETIC_BASELINE_ID},
      ${context.principal.tenantId},
      ${context.principal.organizationId},
      ${context.dataEnvironment},
      'atlas:phenotype:gastrointestinal',
      ${SYNTHETIC_REGION_ID},
      ${JSON.stringify(SYNTHETIC_FACILITIES.map(facility => facility.id))}::jsonb,
      ${anchor.getUTCHours()},
      ${anchor.getUTCDay()},
      'synthetic_comparable_36h_windows',
      ${JSON.stringify(samples)}::jsonb,
      ${samples.length},
      ${start.toISOString()},
      ${end.toISOString()},
      ${JSON.stringify(SYNTHETIC_CONNECTORS.map(value => value.instanceId))}::jsonb,
      'atlas-seasonal-standardized-deviation',
      '1.0',
      'synthetic_fixture_verified',
      true
    )
    ON CONFLICT (tenant_id, data_environment, id)
    DO UPDATE SET
      sample_window_counts = EXCLUDED.sample_window_counts,
      sample_window_count = EXCLUDED.sample_window_count,
      derived_from_start = EXCLUDED.derived_from_start,
      derived_from_end = EXCLUDED.derived_from_end,
      source_ids = EXCLUDED.source_ids,
      updated_at = NOW()
  `);
}

async function ensureSyntheticExpertise(
  context: AtlasRequestContext,
): Promise<void> {
  const provenance = JSON.stringify({
    sourceId: "SYN-SOURCE-EXPERTISE",
    sourceSystem: "atlas.synthetic.scenario",
    permittedUses: ["synthetic_validation", "development_testing"],
    limitations: [
      "Synthetic identity, credential, experience, and outcome evidence.",
      "Cannot be used to route a real consultation.",
    ],
  });
  const clinicians = [
    {
      id: "SYN-CLINICIAN-ARIA",
      name: "Dr. Aria Singh (synthetic)",
      specialty: ["infectious_disease", "emergency_medicine"],
      setting: ["emergency_department"],
      languages: ["English", "Hindi"],
      available: true,
    },
    {
      id: "SYN-CLINICIAN-MATEO",
      name: "Dr. Mateo Ruiz (synthetic)",
      specialty: ["medical_toxicology"],
      setting: ["emergency_department", "public_health"],
      languages: ["English", "Spanish"],
      available: true,
    },
    {
      id: "SYN-CLINICIAN-LIN",
      name: "Dr. Evelyn Lin (synthetic)",
      specialty: ["gastroenterology"],
      setting: ["inpatient"],
      languages: ["English", "Mandarin"],
      available: false,
    },
  ];
  for (const clinician of clinicians) {
    await db.execute(sql`
      INSERT INTO clinicians (
        id,
        tenant_id,
        organization_id,
        data_environment,
        display_name,
        identity_verification,
        credential_verification,
        specialties,
        institutions,
        care_settings,
        region_ids,
        languages,
        availability,
        consultation_preferences,
        conflicts,
        synthetic,
        provenance
      ) VALUES (
        ${clinician.id},
        ${context.principal.tenantId},
        ${context.principal.organizationId},
        ${context.dataEnvironment},
        ${clinician.name},
        'synthetic_verified',
        'synthetic_verified',
        ${JSON.stringify(clinician.specialty)}::jsonb,
        '["Synthetic Atlas Network"]'::jsonb,
        ${JSON.stringify(clinician.setting)}::jsonb,
        ${JSON.stringify([SYNTHETIC_REGION_ID])}::jsonb,
        ${JSON.stringify(clinician.languages)}::jsonb,
        ${JSON.stringify({
          available: clinician.available,
          responseExpectationMinutes: clinician.available ? 30 : null,
        })}::jsonb,
        '{"mode":"synthetic_async"}'::jsonb,
        '[]'::jsonb,
        true,
        ${provenance}::jsonb
      )
      ON CONFLICT (tenant_id, data_environment, id)
      DO UPDATE SET
        availability = EXCLUDED.availability,
        updated_at = NOW()
    `);
  }
  const evidence = [
    {
      id: "SYN-EXPERTISE-ARIA-CASE-1",
      clinicianId: "SYN-CLINICIAN-ARIA",
      type: "outcome_confirmed_case",
      outcomeConfirmed: true,
    },
    {
      id: "SYN-EXPERTISE-ARIA-PIVOT-1",
      clinicianId: "SYN-CLINICIAN-ARIA",
      type: "confirmed_diagnostic_pivot",
      outcomeConfirmed: true,
    },
    {
      id: "SYN-EXPERTISE-MATEO-EXPOSURE-1",
      clinicianId: "SYN-CLINICIAN-MATEO",
      type: "recent_treatment_experience",
      outcomeConfirmed: true,
    },
    {
      id: "SYN-EXPERTISE-LIN-PUBLICATION-1",
      clinicianId: "SYN-CLINICIAN-LIN",
      type: "publication",
      outcomeConfirmed: false,
    },
  ];
  for (const item of evidence) {
    const sourceEvent = await appendSyntheticCommand(context, {
      aggregateType: "expertise-evidence",
      aggregateId: item.id,
      eventType: "atlas.fixture.expertise_evidence.recorded.v1",
      idempotencyKey: `expertise-fixture:${item.id}`,
      expectedStreamSequence: 0,
      verification: "system_verified",
      payload: {
        evidenceId: item.id,
        clinicianId: item.clinicianId,
        evidenceType: item.type,
        outcomeConfirmed: item.outcomeConfirmed,
        phenotypeConceptIds: [
          "atlas:phenotype:gastrointestinal",
          "atlas:phenotype:high-volume-diarrhea",
        ],
      },
      source: {
        sourceId: "SYN-SOURCE-EXPERTISE",
        sourceSystem: "atlas.synthetic.scenario",
        extractionMethod: "deterministic_synthetic_fixture",
        permittedUses: ["synthetic_validation", "development_testing"],
        limitations: [
          "Synthetic identity, credential, experience, and outcome evidence.",
          "Cannot be used to route a real consultation.",
        ],
      },
    });
    await db.execute(sql`
      INSERT INTO expertise_evidence (
        id,
        tenant_id,
        organization_id,
        data_environment,
        clinician_id,
        evidence_type,
        disease_concept_ids,
        phenotype_concept_ids,
        care_settings,
        verified,
        outcome_confirmed,
        verification_source,
        occurred_at,
        source_event_id,
        synthetic,
        provenance
      ) VALUES (
        ${item.id},
        ${context.principal.tenantId},
        ${context.principal.organizationId},
        ${context.dataEnvironment},
        ${item.clinicianId},
        ${item.type},
        '[]'::jsonb,
        ${JSON.stringify([
          "atlas:phenotype:gastrointestinal",
          "atlas:phenotype:high-volume-diarrhea",
        ])}::jsonb,
        '["emergency_department"]'::jsonb,
        true,
        ${item.outcomeConfirmed},
        'Atlas synthetic outcome fixture v1',
        NOW() - INTERVAL '30 days',
        ${sourceEvent.eventId},
        true,
        ${provenance}::jsonb
      )
      ON CONFLICT (tenant_id, data_environment, id)
      DO UPDATE SET
        source_event_id = EXCLUDED.source_event_id,
        provenance = EXCLUDED.provenance,
        verified = true,
        outcome_confirmed = EXCLUDED.outcome_confirmed,
        updated_at = NOW()
    `);
  }
}

export async function installSyntheticContinuousScenario(
  context: AtlasRequestContext,
  anchor = new Date(),
): Promise<{
  scenarioId: "atlas-synthetic-gi-multifacility-v1";
  connectorRuns: ConnectorBatchResult[];
  expectedFixture: {
    encounters: 42;
    facilities: 5;
    independentSources: 3;
    highVolumeDiarrhea: 30;
    windowHours: 36;
  };
  limitations: string[];
}> {
  await ensureSyntheticRegion(context);
  await ensureSyntheticBaseline(context, anchor);
  await ensureSyntheticExpertise(context);
  for (const connector of SYNTHETIC_CONNECTORS) {
    await registerSyntheticConnector(
      context,
      syntheticConnectorManifest(connector),
      connector.instanceId,
    );
  }
  const connectorRuns: ConnectorBatchResult[] = [];
  for (const batch of buildSyntheticMultiFacilityBatches(anchor)) {
    connectorRuns.push(
      await ingestSyntheticConnectorBatch(context, batch),
    );
  }
  return {
    scenarioId: "atlas-synthetic-gi-multifacility-v1",
    connectorRuns,
    expectedFixture: {
      encounters: 42,
      facilities: 5,
      independentSources: 3,
      highVolumeDiarrhea: 30,
      windowHours: 36,
    },
    limitations: [
      "Every person, facility, coordinate, connector, observation, baseline, clinician, and outcome is synthetic.",
      "The scenario cannot be exported, federated, used for model evaluation, or represented as live surveillance.",
    ],
  };
}
