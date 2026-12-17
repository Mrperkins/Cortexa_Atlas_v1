-- Additive nonclinical operator controls. Existing probe receipts are unchanged.
CREATE TABLE public_source_probe_controls (
 id uuid PRIMARY KEY, tenant_id varchar(80) NOT NULL, organization_id varchar(80) NOT NULL,
 data_environment varchar(30) NOT NULL CHECK(data_environment IN ('development','synthetic_validation')),
 adapter_id varchar(80) NOT NULL CHECK(adapter_id='nws-alerts-tx-v1'),
 actor_id varchar(100) NOT NULL, request_version integer NOT NULL CHECK(request_version>0),
 request_key varchar(120) NOT NULL, admission_hash varchar(64) NOT NULL CHECK(admission_hash ~ '^[a-f0-9]{64}$'),
 result jsonb NOT NULL CHECK(jsonb_typeof(result)='object' AND octet_length(result::text)<=8192),
 result_hash varchar(64) NOT NULL CHECK(result_hash ~ '^[a-f0-9]{64}$'), completed_at timestamptz NOT NULL,
 UNIQUE(tenant_id,organization_id,data_environment,adapter_id,request_key),
 UNIQUE(tenant_id,organization_id,data_environment,adapter_id,id)
);
CREATE FUNCTION reject_public_probe_control_mutation() RETURNS trigger AS $$
BEGIN RAISE EXCEPTION 'public_probe_control_immutable'; END; $$ LANGUAGE plpgsql;
CREATE TRIGGER public_probe_control_immutable BEFORE UPDATE OR DELETE ON public_source_probe_controls FOR EACH ROW EXECUTE FUNCTION reject_public_probe_control_mutation();
ALTER TABLE public_source_probe_controls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public_source_probe_controls FORCE ROW LEVEL SECURITY;
CREATE POLICY public_probe_control_scope ON public_source_probe_controls
 USING(tenant_id=current_setting('atlas.tenant_id',true) AND organization_id=current_setting('atlas.organization_id',true) AND data_environment=current_setting('atlas.data_environment',true))
 WITH CHECK(tenant_id=current_setting('atlas.tenant_id',true) AND organization_id=current_setting('atlas.organization_id',true) AND data_environment=current_setting('atlas.data_environment',true));
ALTER TABLE public_source_probe_jobs ADD COLUMN control_receipt_id uuid;
ALTER TABLE public_source_probe_jobs DROP CONSTRAINT public_source_probe_jobs_status_check;
ALTER TABLE public_source_probe_jobs ADD CONSTRAINT public_source_probe_jobs_status_check CHECK(status IN ('queued','leased','retry_wait','completed','dead_letter','retired'));
ALTER TABLE public_source_probe_jobs ADD CONSTRAINT public_probe_retired_binding CHECK(status<>'retired' OR control_receipt_id IS NOT NULL);
ALTER TABLE public_source_probe_jobs ADD CONSTRAINT public_probe_retired_scope_fk FOREIGN KEY(tenant_id,organization_id,data_environment,adapter_id,control_receipt_id) REFERENCES public_source_probe_controls(tenant_id,organization_id,data_environment,adapter_id,id);
-- Rollback disables controls/dispatch and retains checked schema, retired decoder,
-- immutable controls/probe receipts and cooldown. No destructive down migration.
