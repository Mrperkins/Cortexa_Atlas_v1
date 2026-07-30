import type { PoolClient } from "pg";
import { getRuntimeInfo } from "../safety/truth";

const LEGACY_TABLES = [
  "cases",
  "alerts",
  "case_studies",
  "specialists",
  "trending_vectors",
  "kv_store",
  "similarity_index",
  "case_promotion_scores",
] as const;

function literal(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

async function addLegacyIsolationColumns(client: PoolClient): Promise<void> {
  const runtime = getRuntimeInfo();
  const productionLike =
    runtime.dataEnvironment === "production" || runtime.dataEnvironment === "staging";
  const configuredTenant =
    process.env.ATLAS_TENANT_ID?.trim() ||
    (productionLike ? "unconfigured-secure-tenant" : "synthetic-tenant");
  const legacyTenant =
    productionLike ? "legacy-unclassified" : configuredTenant;
  const legacyEnvironment =
    productionLike ? "development" : runtime.dataEnvironment;

  for (const table of LEGACY_TABLES) {
    await client.query(`ALTER TABLE IF EXISTS ${table} ADD COLUMN IF NOT EXISTS tenant_id varchar(80)`);
    await client.query(
      `ALTER TABLE IF EXISTS ${table} ADD COLUMN IF NOT EXISTS data_environment varchar(32)`,
    );
    await client.query(
      `UPDATE ${table}
       SET tenant_id = COALESCE(tenant_id, ${literal(legacyTenant)}),
           data_environment = COALESCE(data_environment, ${literal(legacyEnvironment)})`,
    );
    await client.query(
      `ALTER TABLE ${table} ALTER COLUMN tenant_id SET DEFAULT ${literal(configuredTenant)}`,
    );
    await client.query(
      `ALTER TABLE ${table} ALTER COLUMN data_environment SET DEFAULT ${literal(runtime.dataEnvironment)}`,
    );
    await client.query(`ALTER TABLE ${table} ALTER COLUMN tenant_id SET NOT NULL`);
    await client.query(`ALTER TABLE ${table} ALTER COLUMN data_environment SET NOT NULL`);
    await client.query(
      `CREATE INDEX IF NOT EXISTS idx_${table}_tenant_environment
       ON ${table}(tenant_id, data_environment)`,
    );
  }

  if (productionLike) {
    for (const table of LEGACY_TABLES) {
      const result = await client.query(
        `SELECT COUNT(*)::int AS count
         FROM ${table}
         WHERE tenant_id <> $1 OR data_environment <> $2`,
        [configuredTenant, runtime.dataEnvironment],
      );
      if (Number(result.rows[0]?.count) > 0) {
        throw new Error(
          `secure_activation_blocked_by_unclassified_${table}_records`,
        );
      }
    }
  }
}

async function createFoundationTables(client: PoolClient): Promise<void> {
  await client.query(`
    CREATE TABLE IF NOT EXISTS organizations (
      id varchar(80) PRIMARY KEY,
      data_environment varchar(32) NOT NULL,
      name text NOT NULL,
      status varchar(20) NOT NULL DEFAULT 'active',
      created_at timestamptz NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_organizations_environment
      ON organizations(data_environment);

    CREATE TABLE IF NOT EXISTS tenants (
      id varchar(80) PRIMARY KEY,
      organization_id varchar(80) NOT NULL,
      name text NOT NULL,
      data_environment varchar(32) NOT NULL,
      status varchar(20) NOT NULL DEFAULT 'active',
      created_at timestamptz NOT NULL DEFAULT NOW(),
      CONSTRAINT chk_tenant_environment CHECK (
        data_environment IN ('demo', 'synthetic_validation', 'development', 'staging', 'production')
      )
    );
    CREATE INDEX IF NOT EXISTS idx_tenants_organization ON tenants(organization_id);
    CREATE UNIQUE INDEX IF NOT EXISTS uq_tenants_environment
      ON tenants(id, data_environment);

    CREATE TABLE IF NOT EXISTS principals (
      id varchar(100) PRIMARY KEY,
      tenant_id varchar(80) NOT NULL,
      data_environment varchar(32) NOT NULL,
      external_subject varchar(255) NOT NULL,
      actor_type varchar(20) NOT NULL,
      display_name text,
      status varchar(20) NOT NULL DEFAULT 'active',
      last_authenticated_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_principals_tenant
      ON principals(tenant_id, data_environment);
    CREATE UNIQUE INDEX IF NOT EXISTS uq_principals_external_subject
      ON principals(tenant_id, data_environment, external_subject);

    CREATE TABLE IF NOT EXISTS tenant_memberships (
      id varchar(100) PRIMARY KEY,
      tenant_id varchar(80) NOT NULL,
      data_environment varchar(32) NOT NULL,
      principal_id varchar(100) NOT NULL,
      roles jsonb NOT NULL DEFAULT '[]'::jsonb,
      facility_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
      region_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
      active boolean NOT NULL DEFAULT true,
      created_at timestamptz NOT NULL DEFAULT NOW()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS uq_membership_tenant_principal
      ON tenant_memberships(tenant_id, data_environment, principal_id);
    CREATE INDEX IF NOT EXISTS idx_memberships_principal
      ON tenant_memberships(principal_id, data_environment);

    CREATE TABLE IF NOT EXISTS consent_directives (
      id varchar(100) PRIMARY KEY,
      tenant_id varchar(80) NOT NULL,
      data_environment varchar(32) NOT NULL,
      subject_ref varchar(160) NOT NULL,
      status varchar(20) NOT NULL,
      purposes jsonb NOT NULL DEFAULT '[]'::jsonb,
      permitted_uses jsonb NOT NULL DEFAULT '[]'::jsonb,
      source text NOT NULL,
      provenance jsonb NOT NULL DEFAULT '{}'::jsonb,
      valid_from timestamptz NOT NULL,
      valid_until timestamptz,
      recorded_by varchar(100) NOT NULL,
      created_at timestamptz NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_consent_subject
      ON consent_directives(tenant_id, data_environment, subject_ref);
    CREATE INDEX IF NOT EXISTS idx_consent_validity
      ON consent_directives(tenant_id, data_environment, valid_from, valid_until);

    CREATE TABLE IF NOT EXISTS data_sources (
      id varchar(100) PRIMARY KEY,
      tenant_id varchar(80) NOT NULL,
      data_environment varchar(32) NOT NULL,
      name text NOT NULL,
      source_type varchar(50) NOT NULL,
      configured boolean NOT NULL DEFAULT false,
      authenticated boolean NOT NULL DEFAULT false,
      last_successful_sync timestamptz,
      last_attempted_sync timestamptz,
      records_imported bigint NOT NULL DEFAULT 0,
      current_lag_seconds integer,
      error_state text,
      license text,
      permitted_uses jsonb NOT NULL DEFAULT '[]'::jsonb,
      data_quality varchar(30) NOT NULL DEFAULT 'unknown',
      geographic_coverage jsonb,
      updated_at timestamptz NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_data_sources_tenant
      ON data_sources(tenant_id, data_environment);

    CREATE TABLE IF NOT EXISTS event_stream_heads (
      tenant_id varchar(80) NOT NULL,
      data_environment varchar(32) NOT NULL,
      stream_id varchar(160) NOT NULL,
      last_sequence bigint NOT NULL DEFAULT 0,
      updated_at timestamptz NOT NULL DEFAULT NOW(),
      PRIMARY KEY (tenant_id, data_environment, stream_id)
    );

    CREATE TABLE IF NOT EXISTS domain_events (
      event_id varchar(100) PRIMARY KEY,
      tenant_id varchar(80) NOT NULL,
      organization_id varchar(80) NOT NULL,
      data_environment varchar(32) NOT NULL,
      stream_id varchar(160) NOT NULL,
      stream_sequence bigint NOT NULL,
      event_type varchar(120) NOT NULL,
      schema_version integer NOT NULL DEFAULT 1,
      actor_id varchar(100) NOT NULL,
      actor_type varchar(20) NOT NULL,
      trusted_role varchar(40),
      source_system varchar(120) NOT NULL,
      occurred_at timestamptz NOT NULL,
      recorded_at timestamptz NOT NULL DEFAULT NOW(),
      imported_at timestamptz,
      location jsonb,
      provenance jsonb NOT NULL,
      verification varchar(30) NOT NULL DEFAULT 'unverified',
      confidence real,
      correlation_id varchar(100) NOT NULL,
      causation_id varchar(100),
      supersedes_event_id varchar(100),
      payload jsonb NOT NULL,
      integrity_hash varchar(128) NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS uq_domain_event_stream_sequence
      ON domain_events(tenant_id, data_environment, stream_id, stream_sequence);
    CREATE INDEX IF NOT EXISTS idx_domain_events_tenant_recorded
      ON domain_events(tenant_id, data_environment, recorded_at);
    CREATE INDEX IF NOT EXISTS idx_domain_events_correlation
      ON domain_events(tenant_id, data_environment, correlation_id);

    CREATE TABLE IF NOT EXISTS security_audit_events (
      audit_id varchar(100) PRIMARY KEY,
      tenant_id varchar(80) NOT NULL,
      organization_id varchar(80) NOT NULL,
      data_environment varchar(32) NOT NULL,
      actor_id varchar(100) NOT NULL,
      actor_type varchar(20) NOT NULL,
      action varchar(160) NOT NULL,
      resource_type varchar(100) NOT NULL,
      resource_id varchar(160),
      decision varchar(20) NOT NULL,
      reason text NOT NULL,
      purpose_of_use varchar(50) NOT NULL,
      request_id varchar(100) NOT NULL,
      correlation_id varchar(100) NOT NULL,
      occurred_at timestamptz NOT NULL DEFAULT NOW(),
      metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
      integrity_hash varchar(128) NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_audit_tenant_occurred
      ON security_audit_events(tenant_id, data_environment, occurred_at);
    CREATE INDEX IF NOT EXISTS idx_audit_resource
      ON security_audit_events(
        tenant_id,
        data_environment,
        resource_type,
        resource_id
      );

    CREATE TABLE IF NOT EXISTS quarantine_artifacts (
      id varchar(100) PRIMARY KEY,
      tenant_id varchar(80) NOT NULL,
      organization_id varchar(80) NOT NULL,
      data_environment varchar(32) NOT NULL,
      uploaded_by varchar(100) NOT NULL,
      original_name text NOT NULL,
      declared_mime_type varchar(160) NOT NULL,
      detected_mime_type varchar(160) NOT NULL,
      size_bytes bigint NOT NULL,
      sha256 varchar(64) NOT NULL,
      status varchar(30) NOT NULL DEFAULT 'quarantined',
      scanner varchar(100) NOT NULL,
      malware_scan_result varchar(30) NOT NULL,
      quarantine_path text,
      derivative_path text,
      derivative_mime_type varchar(160),
      derivative_sha256 varchar(64),
      published_path text,
      extraction_method varchar(100),
      deidentification_method varchar(100),
      phi_findings jsonb NOT NULL DEFAULT '[]'::jsonb,
      limitations jsonb NOT NULL DEFAULT '[]'::jsonb,
      review_decision varchar(20),
      review_justification text,
      reviewed_by varchar(100),
      reviewed_at timestamptz,
      retention_expires_at timestamptz NOT NULL,
      original_deleted_at timestamptz,
      published_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT NOW(),
      updated_at timestamptz NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_quarantine_tenant_status
      ON quarantine_artifacts(tenant_id, data_environment, status);
    CREATE INDEX IF NOT EXISTS idx_quarantine_retention
      ON quarantine_artifacts(data_environment, retention_expires_at, status);
  `);
}

async function createImmutabilityTriggers(client: PoolClient): Promise<void> {
  await client.query(`
    CREATE OR REPLACE FUNCTION reject_immutable_event_mutation() RETURNS trigger AS $$
    BEGIN
      RAISE EXCEPTION 'immutable event records cannot be updated or deleted';
    END;
    $$ LANGUAGE plpgsql;

    DROP TRIGGER IF EXISTS trg_domain_events_immutable ON domain_events;
    CREATE TRIGGER trg_domain_events_immutable
      BEFORE UPDATE OR DELETE ON domain_events
      FOR EACH ROW EXECUTE FUNCTION reject_immutable_event_mutation();

    DROP TRIGGER IF EXISTS trg_security_audit_events_immutable ON security_audit_events;
    CREATE TRIGGER trg_security_audit_events_immutable
      BEFORE UPDATE OR DELETE ON security_audit_events
      FOR EACH ROW EXECUTE FUNCTION reject_immutable_event_mutation();
  `);
}

export async function applyCommandFoundation(client: PoolClient): Promise<void> {
  await client.query("BEGIN");
  try {
    await addLegacyIsolationColumns(client);
    await createFoundationTables(client);
    await createImmutabilityTriggers(client);
    await client.query("COMMIT");
    console.log("[db] Atlas Command identity, event, audit, and quarantine foundation ready");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}
