-- Explicit resumable operational-count rebuilds. No automatic backfill/activation.
CREATE TABLE public_source_health_rebuild_pages (
 id uuid PRIMARY KEY,tenant_id varchar(80) NOT NULL,organization_id varchar(80) NOT NULL,
 data_environment varchar(30) NOT NULL CHECK(data_environment IN ('development','synthetic_validation')),
 adapter_id varchar(80) NOT NULL CHECK(adapter_id='nws-alerts-tx-v1'),
 admission_hash varchar(64) NOT NULL CHECK(admission_hash ~ '^[a-f0-9]{64}$'),
 job_version integer NOT NULL CHECK(job_version>0),head_receipt_id uuid NOT NULL,
 step integer NOT NULL CHECK(step>0),previous_id uuid,actor_id varchar(100) NOT NULL,
 body jsonb NOT NULL CHECK(jsonb_typeof(body)='object' AND octet_length(body::text)<=8192),
 body_hash varchar(64) NOT NULL CHECK(body_hash ~ '^[a-f0-9]{64}$'),created_at timestamptz NOT NULL,
 UNIQUE(tenant_id,organization_id,data_environment,adapter_id,admission_hash,job_version,head_receipt_id,step),
 UNIQUE(tenant_id,organization_id,data_environment,adapter_id,admission_hash,id),
 FOREIGN KEY(tenant_id,organization_id,data_environment,adapter_id,head_receipt_id) REFERENCES public_source_probe_receipts(tenant_id,organization_id,data_environment,adapter_id,id),
 FOREIGN KEY(tenant_id,organization_id,data_environment,adapter_id,admission_hash,previous_id) REFERENCES public_source_health_rebuild_pages(tenant_id,organization_id,data_environment,adapter_id,admission_hash,id)
);
CREATE TRIGGER public_health_rebuild_immutable BEFORE UPDATE OR DELETE ON public_source_health_rebuild_pages FOR EACH ROW EXECUTE FUNCTION reject_public_health_snapshot_mutation();
ALTER TABLE public_source_health_rebuild_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public_source_health_rebuild_pages FORCE ROW LEVEL SECURITY;
CREATE POLICY public_health_rebuild_scope ON public_source_health_rebuild_pages
 USING(tenant_id=current_setting('atlas.tenant_id',true) AND organization_id=current_setting('atlas.organization_id',true) AND data_environment=current_setting('atlas.data_environment',true))
 WITH CHECK(tenant_id=current_setting('atlas.tenant_id',true) AND organization_id=current_setting('atlas.organization_id',true) AND data_environment=current_setting('atlas.data_environment',true));
-- Rollback disables projection mode and retains pages, snapshots and source truth.
