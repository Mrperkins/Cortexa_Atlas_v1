import type { PoolClient } from "pg";
import { getDeploymentScope } from "../security/deployment-scope.ts";

const TENANT_SCOPED_TABLES = [
  "cases",
  "alerts",
  "case_studies",
  "specialists",
  "trending_vectors",
  "kv_store",
  "similarity_index",
  "case_promotion_scores",
  "principals",
  "tenant_memberships",
  "consent_directives",
  "credential_revocations",
  "break_glass_access",
  "data_sources",
  "event_stream_heads",
  "domain_events",
  "event_outbox",
  "event_projector_checkpoints",
  "security_audit_events",
  "quarantine_artifacts",
] as const;

async function addGovernanceColumns(client: PoolClient): Promise<void> {
  await client.query(`
    ALTER TABLE tenant_memberships
      ADD COLUMN IF NOT EXISTS permitted_purposes jsonb NOT NULL DEFAULT '[]'::jsonb,
      ADD COLUMN IF NOT EXISTS patient_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
      ADD COLUMN IF NOT EXISTS investigation_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
      ADD COLUMN IF NOT EXISTS valid_until timestamptz,
      ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT NOW();

    ALTER TABLE domain_events
      ADD COLUMN IF NOT EXISTS idempotency_key varchar(180);
    CREATE UNIQUE INDEX IF NOT EXISTS uq_domain_events_idempotency
      ON domain_events(tenant_id, data_environment, idempotency_key);

    ALTER TABLE quarantine_artifacts
      ADD COLUMN IF NOT EXISTS derivative_sha256 varchar(64),
      ADD COLUMN IF NOT EXISTS staged_path text,
      ADD COLUMN IF NOT EXISTS pending_operation varchar(40),
      ADD COLUMN IF NOT EXISTS operation_id varchar(100),
      ADD COLUMN IF NOT EXISTS last_error text,
      ADD COLUMN IF NOT EXISTS recovery_required boolean NOT NULL DEFAULT false;
  `);
}

async function createGovernanceTables(client: PoolClient): Promise<void> {
  await client.query(`
    CREATE TABLE IF NOT EXISTS credential_revocations (
      id varchar(100) PRIMARY KEY,
      tenant_id varchar(80) NOT NULL,
      data_environment varchar(32) NOT NULL,
      token_id varchar(160),
      principal_id varchar(100),
      reason text NOT NULL,
      revoked_by varchar(100) NOT NULL,
      revoked_at timestamptz NOT NULL DEFAULT NOW(),
      expires_at timestamptz,
      metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
      CONSTRAINT chk_credential_revocation_target
        CHECK (token_id IS NOT NULL OR principal_id IS NOT NULL)
    );
    CREATE INDEX IF NOT EXISTS idx_credential_revocation_token
      ON credential_revocations(tenant_id, data_environment, token_id);
    CREATE INDEX IF NOT EXISTS idx_credential_revocation_principal
      ON credential_revocations(tenant_id, data_environment, principal_id);

    CREATE TABLE IF NOT EXISTS break_glass_access (
      id varchar(100) PRIMARY KEY,
      tenant_id varchar(80) NOT NULL,
      organization_id varchar(80) NOT NULL,
      data_environment varchar(32) NOT NULL,
      actor_id varchar(100) NOT NULL,
      token_id varchar(160) NOT NULL,
      permission varchar(100) NOT NULL,
      resource_type varchar(100) NOT NULL,
      resource_id varchar(160),
      justification text NOT NULL,
      requested_at timestamptz NOT NULL DEFAULT NOW(),
      expires_at timestamptz NOT NULL,
      status varchar(30) NOT NULL DEFAULT 'active',
      notification_status varchar(30) NOT NULL DEFAULT 'pending',
      review_outcome text,
      reviewed_by varchar(100),
      reviewed_at timestamptz,
      request_id varchar(100) NOT NULL,
      correlation_id varchar(100) NOT NULL,
      created_at timestamptz NOT NULL DEFAULT NOW(),
      updated_at timestamptz NOT NULL DEFAULT NOW()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS uq_break_glass_request
      ON break_glass_access(
        tenant_id,
        data_environment,
        token_id,
        request_id,
        permission
      );
    CREATE INDEX IF NOT EXISTS idx_break_glass_review
      ON break_glass_access(
        tenant_id,
        data_environment,
        status,
        expires_at
      );

    CREATE TABLE IF NOT EXISTS event_outbox (
      outbox_id varchar(100) PRIMARY KEY,
      tenant_id varchar(80) NOT NULL,
      organization_id varchar(80) NOT NULL,
      data_environment varchar(32) NOT NULL,
      event_id varchar(100) NOT NULL,
      topic varchar(160) NOT NULL,
      payload jsonb NOT NULL,
      status varchar(30) NOT NULL DEFAULT 'pending',
      attempt_count integer NOT NULL DEFAULT 0,
      next_attempt_at timestamptz NOT NULL DEFAULT NOW(),
      claimed_at timestamptz,
      delivered_at timestamptz,
      last_error text,
      created_at timestamptz NOT NULL DEFAULT NOW(),
      updated_at timestamptz NOT NULL DEFAULT NOW()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS uq_event_outbox_event_topic
      ON event_outbox(tenant_id, data_environment, event_id, topic);
    CREATE INDEX IF NOT EXISTS idx_event_outbox_delivery
      ON event_outbox(
        tenant_id,
        data_environment,
        status,
        next_attempt_at
      );

    CREATE TABLE IF NOT EXISTS event_projector_checkpoints (
      tenant_id varchar(80) NOT NULL,
      data_environment varchar(32) NOT NULL,
      projector_name varchar(120) NOT NULL,
      last_event_id varchar(100),
      last_recorded_at timestamptz,
      updated_at timestamptz NOT NULL DEFAULT NOW(),
      PRIMARY KEY (tenant_id, data_environment, projector_name)
    );
  `);
}

async function enforceDatabaseRole(client: PoolClient): Promise<void> {
  const scope = getDeploymentScope();
  const result = await client.query<{
    rolsuper: boolean;
    rolbypassrls: boolean;
  }>(`
    SELECT rolsuper, rolbypassrls
    FROM pg_roles
    WHERE rolname = current_user
  `);
  const role = result.rows[0];
  if (scope.productionLike && (role?.rolsuper || role?.rolbypassrls)) {
    throw new Error("production_database_role_must_not_bypass_rls");
  }
}

async function applyRowLevelSecurity(client: PoolClient): Promise<void> {
  for (const table of TENANT_SCOPED_TABLES) {
    await client.query(`
      ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY;
      ALTER TABLE ${table} FORCE ROW LEVEL SECURITY;
      DROP POLICY IF EXISTS atlas_deployment_scope ON ${table};
      CREATE POLICY atlas_deployment_scope ON ${table}
        USING (
          tenant_id = NULLIF(current_setting('atlas.tenant_id', true), '')
          AND data_environment =
            NULLIF(current_setting('atlas.data_environment', true), '')
        )
        WITH CHECK (
          tenant_id = NULLIF(current_setting('atlas.tenant_id', true), '')
          AND data_environment =
            NULLIF(current_setting('atlas.data_environment', true), '')
        );
    `);
  }

  await client.query(`
    ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
    ALTER TABLE organizations FORCE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS atlas_deployment_scope ON organizations;
    CREATE POLICY atlas_deployment_scope ON organizations
      USING (
        id = NULLIF(current_setting('atlas.organization_id', true), '')
        AND data_environment =
          NULLIF(current_setting('atlas.data_environment', true), '')
      )
      WITH CHECK (
        id = NULLIF(current_setting('atlas.organization_id', true), '')
        AND data_environment =
          NULLIF(current_setting('atlas.data_environment', true), '')
      );

    ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
    ALTER TABLE tenants FORCE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS atlas_deployment_scope ON tenants;
    CREATE POLICY atlas_deployment_scope ON tenants
      USING (
        id = NULLIF(current_setting('atlas.tenant_id', true), '')
        AND organization_id =
          NULLIF(current_setting('atlas.organization_id', true), '')
        AND data_environment =
          NULLIF(current_setting('atlas.data_environment', true), '')
      )
      WITH CHECK (
        id = NULLIF(current_setting('atlas.tenant_id', true), '')
        AND organization_id =
          NULLIF(current_setting('atlas.organization_id', true), '')
        AND data_environment =
          NULLIF(current_setting('atlas.data_environment', true), '')
      );
  `);
}

export async function applyCommandGovernance(client: PoolClient): Promise<void> {
  await client.query("BEGIN");
  try {
    await addGovernanceColumns(client);
    await createGovernanceTables(client);
    await enforceDatabaseRole(client);
    await applyRowLevelSecurity(client);
    await client.query("COMMIT");
    console.log(
      "[db] Atlas Command RLS, credential governance, idempotency, and outbox ready",
    );
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}
