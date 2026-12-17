-- Additive, nonclinical metadata probe storage; no patient/source publication path.
CREATE TABLE IF NOT EXISTS public_source_probe_jobs (
 tenant_id varchar(80) NOT NULL, organization_id varchar(80) NOT NULL,
 data_environment varchar(30) NOT NULL CHECK (data_environment IN ('development','synthetic_validation')),
 adapter_id varchar(80) NOT NULL CHECK (adapter_id='nws-alerts-tx-v1'),
 queued_by_actor varchar(100) NOT NULL,
 request_version integer NOT NULL CHECK (request_version>=0),
 version integer NOT NULL CHECK (version>0), request_key varchar(120) NOT NULL,
 admission_hash varchar(64) NOT NULL CHECK (admission_hash ~ '^[a-f0-9]{64}$'),
 status varchar(20) NOT NULL CHECK (status IN ('queued','leased','retry_wait','completed','dead_letter')),
 attempt integer NOT NULL CHECK (attempt BETWEEN 0 AND 3), fence integer NOT NULL CHECK (fence>=0),
 lease_token uuid, lease_expires_at timestamptz, next_attempt_at timestamptz NOT NULL,
 checkpoint jsonb, checkpoint_receipt_id uuid, last_receipt_id uuid,
 PRIMARY KEY(tenant_id,organization_id,data_environment,adapter_id),
 CHECK ((status='leased') = (lease_token IS NOT NULL AND lease_expires_at IS NOT NULL)),
 CHECK (checkpoint IS NULL OR jsonb_typeof(checkpoint)='object'),
 CHECK ((checkpoint IS NULL) = (checkpoint_receipt_id IS NULL))
);
CREATE TABLE IF NOT EXISTS public_source_probe_receipts (
 id uuid PRIMARY KEY, tenant_id varchar(80) NOT NULL, organization_id varchar(80) NOT NULL,
 data_environment varchar(30) NOT NULL CHECK (data_environment IN ('development','synthetic_validation')),
 adapter_id varchar(80) NOT NULL CHECK (adapter_id='nws-alerts-tx-v1'),
 actor_id varchar(100) NOT NULL,
 request_version integer NOT NULL CHECK (request_version>=0),
 fence integer NOT NULL CHECK (fence>0), request_key varchar(120) NOT NULL,
 admission_hash varchar(64) NOT NULL CHECK (admission_hash ~ '^[a-f0-9]{64}$'),
 transport varchar(30) NOT NULL CHECK (transport IN ('public_network','recorded_fixture')),
 result jsonb NOT NULL CHECK (jsonb_typeof(result)='object' AND octet_length(result::text)<=1048576),
 result_hash varchar(64) NOT NULL CHECK (result_hash ~ '^[a-f0-9]{64}$'), completed_at timestamptz NOT NULL,
 UNIQUE(tenant_id,organization_id,data_environment,adapter_id,request_key),
 UNIQUE(tenant_id,organization_id,data_environment,adapter_id,fence)
);
CREATE INDEX IF NOT EXISTS public_source_probe_due ON public_source_probe_jobs(tenant_id,organization_id,data_environment,next_attempt_at);
CREATE OR REPLACE FUNCTION reject_public_probe_receipt_mutation() RETURNS trigger AS $$
BEGIN RAISE EXCEPTION 'public_probe_receipt_immutable'; END; $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS public_probe_receipt_immutable ON public_source_probe_receipts;
CREATE TRIGGER public_probe_receipt_immutable BEFORE UPDATE OR DELETE ON public_source_probe_receipts FOR EACH ROW EXECUTE FUNCTION reject_public_probe_receipt_mutation();
DO $$ DECLARE table_name text; BEGIN
 FOREACH table_name IN ARRAY ARRAY['public_source_probe_jobs','public_source_probe_receipts'] LOOP
  EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY',table_name);
  EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY',table_name);
  EXECUTE format('DROP POLICY IF EXISTS public_probe_scope ON %I',table_name);
  EXECUTE format('CREATE POLICY public_probe_scope ON %I USING (tenant_id=current_setting(''atlas.tenant_id'',true) AND organization_id=current_setting(''atlas.organization_id'',true) AND data_environment=current_setting(''atlas.data_environment'',true)) WITH CHECK (tenant_id=current_setting(''atlas.tenant_id'',true) AND organization_id=current_setting(''atlas.organization_id'',true) AND data_environment=current_setting(''atlas.data_environment'',true))',table_name);
 END LOOP;
END $$;
-- Rollback: disable dispatch/API, retain tables/immutable receipts/checksum history.
-- No destructive down migration, source publication, clinical event or historical backfill.
