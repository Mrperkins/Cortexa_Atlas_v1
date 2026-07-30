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
  new URL("../migrations/0004_atlas_command_continuous_workflow.sql", import.meta.url),
  "utf8",
);
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const client = await pool.connect();

try {
  await client.query(`
    CREATE TABLE IF NOT EXISTS clinical_signals (
      id varchar(100) PRIMARY KEY
    )
  `);
  await client.query(migration);
  // Prove the additive migration is idempotent in a real PostGIS database.
  await client.query(migration);

  const postgis = await client.query(`
    SELECT PostGIS_Version() AS version
  `);
  assert.ok(String(postgis.rows[0]?.version ?? "").length > 0);

  const requiredTables = [
    "connector_definitions",
    "connector_instances",
    "connector_sync_runs",
    "connector_inbox",
    "locations",
    "regions",
    "geocoding_reviews",
    "signal_memberships",
    "syndromic_baselines",
    "projection_generations",
    "projection_generation_rows",
    "projection_aliases",
    "investigation_contributions",
    "investigation_decisions",
    "investigation_outcomes",
    "clinicians",
    "expertise_evidence",
    "notification_deliveries",
    "cold_case_reanalysis_runs",
  ];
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

  const spatialColumns = await client.query(`
    SELECT
      pg_type.typname AS type_name,
      attribute.attname AS column_name
    FROM pg_attribute AS attribute
    JOIN pg_class AS relation ON relation.oid = attribute.attrelid
    JOIN pg_type ON pg_type.oid = attribute.atttypid
    WHERE relation.relname IN ('locations', 'regions')
      AND attribute.attname IN ('point', 'boundary')
      AND NOT attribute.attisdropped
    ORDER BY attribute.attname
  `);
  assert.deepEqual(
    spatialColumns.rows,
    [
      { type_name: "geometry", column_name: "boundary" },
      { type_name: "geography", column_name: "point" },
    ],
  );
  const indexes = await client.query(`
    SELECT indexname, indexdef
    FROM pg_indexes
    WHERE schemaname = 'public'
      AND indexname IN ('idx_locations_point', 'idx_regions_boundary')
    ORDER BY indexname
  `);
  assert.equal(indexes.rows.length, 2);
  assert.ok(indexes.rows.every(row => /USING gist/i.test(row.indexdef)));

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

  await client.query(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_roles WHERE rolname = 'atlas_wave2_rls_test'
      ) THEN
        CREATE ROLE atlas_wave2_rls_test NOLOGIN NOSUPERUSER NOBYPASSRLS;
      END IF;
    END
    $$;
    GRANT USAGE ON SCHEMA public TO atlas_wave2_rls_test;
    GRANT SELECT, INSERT, UPDATE, DELETE ON locations TO atlas_wave2_rls_test;
  `);
  await client.query("SET ROLE atlas_wave2_rls_test");
  await client.query("SELECT set_config('atlas.tenant_id', 'tenant-a', false)");
  await client.query(
    "SELECT set_config('atlas.data_environment', 'synthetic_validation', false)",
  );
  await client.query(`
    INSERT INTO locations (
      id,
      tenant_id,
      organization_id,
      data_environment,
      location_type,
      display_name,
      country_code,
      region_id,
      precision,
      point,
      source,
      review_state,
      synthetic,
      provenance
    ) VALUES (
      'SYN-LOCATION-RLS-A',
      'tenant-a',
      'organization-a',
      'synthetic_validation',
      'facility',
      'Synthetic RLS location',
      'US',
      'SYN-REGION-RLS',
      'facility',
      ST_SetSRID(ST_MakePoint(-96.8, 32.8), 4326)::geography,
      'atlas.synthetic.integration',
      'synthetic_verified',
      true,
      '{"sourceId":"SYN-SOURCE-RLS","permittedUses":["synthetic_validation"]}'::jsonb
    )
  `);
  const visible = await client.query(`SELECT id FROM locations ORDER BY id`);
  assert.deepEqual(visible.rows, [{ id: "SYN-LOCATION-RLS-A" }]);

  let crossTenantDenied = false;
  try {
    await client.query(`
      INSERT INTO locations (
        id,
        tenant_id,
        organization_id,
        data_environment,
        location_type,
        display_name,
        country_code,
        region_id,
        precision,
        point,
        source,
        review_state,
        synthetic,
        provenance
      ) VALUES (
        'SYN-LOCATION-RLS-B',
        'tenant-b',
        'organization-b',
        'synthetic_validation',
        'facility',
        'Cross-tenant location',
        'US',
        'SYN-REGION-RLS',
        'facility',
        ST_SetSRID(ST_MakePoint(-96.7, 32.7), 4326)::geography,
        'atlas.synthetic.integration',
        'synthetic_verified',
        true,
        '{"sourceId":"SYN-SOURCE-RLS","permittedUses":["synthetic_validation"]}'::jsonb
      )
    `);
  } catch (error) {
    crossTenantDenied =
      error && typeof error === "object" && error.code === "42501";
  }
  assert.equal(crossTenantDenied, true);
  await client.query("RESET ROLE");

  console.log(
    `Wave 2 PostGIS integration passed (${postgis.rows[0].version}; idempotent migration; GiST indexes; forced RLS cross-tenant denial).`,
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
