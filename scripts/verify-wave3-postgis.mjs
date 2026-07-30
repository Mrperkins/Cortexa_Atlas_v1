import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import pg from "pg";

if (process.env.ATLAS_POSTGIS_TEST_DATABASE !== "true") {
  throw new Error(
    "ATLAS_POSTGIS_TEST_DATABASE=true is required for this isolated integration proof",
  );
}
if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required");
}

const migration = await readFile(
  new URL(
    "../migrations/0005_atlas_command_longitudinal_enterprise.sql",
    import.meta.url,
  ),
  "utf8",
);
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const client = await pool.connect();

const requiredTables = [
  "disease_monitoring_modules",
  "patient_baselines",
  "patient_monitoring_enrollments",
  "patient_review_signals",
  "patient_review_signal_reviews",
  "connector_recovery_attempts",
  "facility_capacity_snapshots",
  "transfer_episodes",
  "signal_lineage",
  "investigation_lineage",
  "federation_peers",
  "federation_query_receipts",
  "federation_corrections",
  "external_action_transactions",
  "research_cohort_requests",
  "research_dataset_artifacts",
  "governance_datasets",
  "governance_models",
  "governance_evaluation_runs",
  "operational_metrics",
  "disaster_recovery_rehearsals",
];

try {
  await client.query(migration);
  await client.query(migration);

  const tableResult = await client.query(
    `SELECT table_name
     FROM information_schema.tables
     WHERE table_schema = 'public'
       AND table_name = ANY($1::text[])`,
    [requiredTables],
  );
  assert.deepEqual(
    tableResult.rows.map(row => row.table_name).sort(),
    requiredTables.slice().sort(),
  );

  const rls = await client.query(
    `SELECT relname, relrowsecurity, relforcerowsecurity
     FROM pg_class
     WHERE relname = ANY($1::text[])
     ORDER BY relname`,
    [requiredTables],
  );
  assert.equal(rls.rows.length, requiredTables.length);
  assert.ok(
    rls.rows.every(
      row => row.relrowsecurity === true && row.relforcerowsecurity === true,
    ),
  );

  const indexes = await client.query(`
    SELECT indexname
    FROM pg_indexes
    WHERE schemaname = 'public'
      AND indexname IN (
        'idx_patient_baseline_review',
        'idx_patient_review_queue',
        'uq_external_action_idempotency',
        'idx_capacity_facility_metric',
        'idx_transfer_operations'
      )
    ORDER BY indexname
  `);
  assert.equal(indexes.rows.length, 5);

  await client.query(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_roles WHERE rolname = 'atlas_wave3_rls_test'
      ) THEN
        CREATE ROLE atlas_wave3_rls_test NOLOGIN NOSUPERUSER NOBYPASSRLS;
      END IF;
    END
    $$;
    GRANT USAGE ON SCHEMA public TO atlas_wave3_rls_test;
    GRANT SELECT, INSERT, UPDATE, DELETE
      ON patient_baselines TO atlas_wave3_rls_test;
  `);
  await client.query("SET ROLE atlas_wave3_rls_test");
  await client.query("SELECT set_config('atlas.tenant_id', 'tenant-a', false)");
  await client.query(
    "SELECT set_config('atlas.data_environment', 'synthetic_validation', false)",
  );
  await client.query(`
    INSERT INTO patient_baselines (
      id,
      tenant_id,
      organization_id,
      data_environment,
      patient_id,
      observation_code,
      unit,
      method,
      method_version,
      available,
      sample_count,
      independent_source_count,
      median_value,
      median_absolute_deviation,
      first_observed_at,
      last_observed_at,
      as_of,
      fingerprint,
      limitations,
      synthetic,
      provenance,
      verification,
      source_event_id,
      projection_version
    ) VALUES (
      'SYN-BASELINE-RLS-A',
      'tenant-a',
      'organization-a',
      'synthetic_validation',
      'SYN-PAT-RLS-A',
      'body_weight',
      'kg',
      'median_mad',
      '1.0',
      true,
      8,
      2,
      78.1,
      0.2,
      '2026-07-01T00:00:00Z',
      '2026-07-29T00:00:00Z',
      '2026-07-30T00:00:00Z',
      'lg1-00000000000000000000000000000000',
      '["Synthetic tenant isolation proof"]'::jsonb,
      true,
      '{"sourceId":"SYN-SOURCE-RLS","permittedUses":["synthetic_validation"]}'::jsonb,
      'system_verified',
      'SYN-EVENT-RLS-A',
      1
    )
  `);
  const visible = await client.query(
    `SELECT id, patient_id FROM patient_baselines ORDER BY id`,
  );
  assert.deepEqual(visible.rows, [
    { id: "SYN-BASELINE-RLS-A", patient_id: "SYN-PAT-RLS-A" },
  ]);

  let crossTenantDenied = false;
  try {
    await client.query(`
      INSERT INTO patient_baselines (
        id, tenant_id, organization_id, data_environment, patient_id,
        observation_code, unit, method, method_version, available,
        sample_count, independent_source_count, median_value,
        median_absolute_deviation, as_of, fingerprint, limitations, synthetic,
        provenance, verification, source_event_id, projection_version
      ) VALUES (
        'SYN-BASELINE-RLS-B',
        'tenant-b',
        'organization-b',
        'synthetic_validation',
        'SYN-PAT-RLS-B',
        'body_weight',
        'kg',
        'median_mad',
        '1.0',
        true,
        8,
        2,
        78.1,
        0.2,
        '2026-07-30T00:00:00Z',
        'lg1-11111111111111111111111111111111',
        '[]'::jsonb,
        true,
        '{"sourceId":"SYN-SOURCE-RLS"}'::jsonb,
        'system_verified',
        'SYN-EVENT-RLS-B',
        1
      )
    `);
  } catch (error) {
    crossTenantDenied =
      error && typeof error === "object" && error.code === "42501";
  }
  assert.equal(crossTenantDenied, true);
  await client.query("RESET ROLE");

  let productionSyntheticDenied = false;
  try {
    await client.query(`
      INSERT INTO patient_baselines (
        id, tenant_id, organization_id, data_environment, patient_id,
        observation_code, unit, method, method_version, available,
        sample_count, independent_source_count, median_value,
        median_absolute_deviation, as_of, fingerprint, limitations, synthetic,
        provenance, verification, source_event_id, projection_version
      ) VALUES (
        'SYN-BASELINE-PRODUCTION',
        'tenant-production',
        'organization-production',
        'production',
        'SYN-PAT-PRODUCTION',
        'body_weight',
        'kg',
        'median_mad',
        '1.0',
        true,
        8,
        2,
        78.1,
        0.2,
        '2026-07-30T00:00:00Z',
        'lg1-22222222222222222222222222222222',
        '[]'::jsonb,
        true,
        '{"sourceId":"SYN-SOURCE-PRODUCTION"}'::jsonb,
        'system_verified',
        'SYN-EVENT-PRODUCTION',
        1
      )
    `);
  } catch (error) {
    productionSyntheticDenied =
      error && typeof error === "object" && error.code === "23514";
  }
  assert.equal(productionSyntheticDenied, true);

  let invalidModelActivationDenied = false;
  try {
    await client.query(`
      INSERT INTO governance_models (
        id, tenant_id, organization_id, data_environment, name, model_version,
        workflow_version, intended_use, prohibited_uses, lifecycle_stage,
        outcome_confirmed_labels_only, production_eligible, owner_id, synthetic,
        provenance, source_event_id, projection_version
      ) VALUES (
        'MODEL-UNAPPROVED',
        'tenant-a',
        'organization-a',
        'production',
        'Unapproved model',
        '1',
        '1',
        'This row must be rejected by the approval gate.',
        '["autonomous diagnosis"]'::jsonb,
        'offline_evaluation',
        true,
        true,
        'owner-a',
        false,
        '{"sourceId":"governance-test"}'::jsonb,
        'event-model-test',
        1
      )
    `);
  } catch (error) {
    invalidModelActivationDenied =
      error && typeof error === "object" && error.code === "23514";
  }
  assert.equal(invalidModelActivationDenied, true);

  console.log(
    "Wave 3 PostgreSQL integration passed (idempotent migration; 21 forced-RLS tables; cross-tenant denial; synthetic-production and model-activation gates).",
  );
} finally {
  try {
    await client.query("RESET ROLE");
  } catch {
    // The connection may already be closing after an assertion.
  }
  client.release();
  await pool.end();
}
