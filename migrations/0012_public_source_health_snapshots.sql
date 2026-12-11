-- Additive nonclinical attempt-count projection. No historical backfill or activation.
CREATE UNIQUE INDEX public_probe_receipt_scoped_id ON public_source_probe_receipts(tenant_id,organization_id,data_environment,adapter_id,id);
CREATE TABLE public_source_health_snapshots (
 id uuid PRIMARY KEY, tenant_id varchar(80) NOT NULL, organization_id varchar(80) NOT NULL,
 data_environment varchar(30) NOT NULL CHECK(data_environment IN ('development','synthetic_validation')),
 adapter_id varchar(80) NOT NULL CHECK(adapter_id='nws-alerts-tx-v1'),
 admission_hash varchar(64) NOT NULL CHECK(admission_hash ~ '^[a-f0-9]{64}$'),
 actor_id varchar(100) NOT NULL, head_receipt_id uuid NOT NULL, head_fence integer NOT NULL CHECK(head_fence>0),
 previous_snapshot_id uuid, body jsonb NOT NULL CHECK(jsonb_typeof(body)='object' AND octet_length(body::text)<=8192),
 body_hash varchar(64) NOT NULL CHECK(body_hash ~ '^[a-f0-9]{64}$'), created_at timestamptz NOT NULL,
 UNIQUE(tenant_id,organization_id,data_environment,adapter_id,admission_hash,head_fence),
 UNIQUE(tenant_id,organization_id,data_environment,adapter_id,admission_hash,head_receipt_id),
 UNIQUE(tenant_id,organization_id,data_environment,adapter_id,admission_hash,id),
 FOREIGN KEY(tenant_id,organization_id,data_environment,adapter_id,head_receipt_id) REFERENCES public_source_probe_receipts(tenant_id,organization_id,data_environment,adapter_id,id),
 FOREIGN KEY(tenant_id,organization_id,data_environment,adapter_id,admission_hash,previous_snapshot_id) REFERENCES public_source_health_snapshots(tenant_id,organization_id,data_environment,adapter_id,admission_hash,id)
);
CREATE FUNCTION reject_public_health_snapshot_mutation() RETURNS trigger AS $$
BEGIN RAISE EXCEPTION 'public_health_snapshot_immutable'; END; $$ LANGUAGE plpgsql;
CREATE TRIGGER public_health_snapshot_immutable BEFORE UPDATE OR DELETE ON public_source_health_snapshots FOR EACH ROW EXECUTE FUNCTION reject_public_health_snapshot_mutation();
ALTER TABLE public_source_health_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public_source_health_snapshots FORCE ROW LEVEL SECURITY;
CREATE POLICY public_health_snapshot_scope ON public_source_health_snapshots
 USING(tenant_id=current_setting('atlas.tenant_id',true) AND organization_id=current_setting('atlas.organization_id',true) AND data_environment=current_setting('atlas.data_environment',true))
 WITH CHECK(tenant_id=current_setting('atlas.tenant_id',true) AND organization_id=current_setting('atlas.organization_id',true) AND data_environment=current_setting('atlas.data_environment',true));
-- Rollback: disable ATLAS_PUBLIC_SOURCE_HEALTH_PROJECTION_ENABLED and retain this
-- checked schema, immutable projections and all source receipts/leases/budgets.
-- No destructive down migration or implicit full-history backfill.
