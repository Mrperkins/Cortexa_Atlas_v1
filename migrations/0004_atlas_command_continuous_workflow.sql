-- Migration: 0004_atlas_command_continuous_workflow.sql
-- Atlas Command Wave 2 continuous-workflow foundation.
--
-- This migration remains additive and default-off. Connector ingestion and all
-- workflow writes are synthetic-only until separately approved production gates
-- are satisfied. Exact locations remain protected; broad map APIs consume only
-- privacy-enforced aggregate cells.

CREATE EXTENSION IF NOT EXISTS postgis;

ALTER TABLE clinical_signals
  ADD COLUMN IF NOT EXISTS growth_rate real,
  ADD COLUMN IF NOT EXISTS severity_indicators jsonb NOT NULL
    DEFAULT '{"hospitalizations":null,"icuAdmissions":null,"deaths":null}'::jsonb,
  ADD COLUMN IF NOT EXISTS source_dependence jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE IF NOT EXISTS connector_definitions (
  connector_key varchar(80) NOT NULL,
  tenant_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  manifest_version varchar(20) NOT NULL,
  connector_version varchar(40) NOT NULL,
  display_name varchar(120) NOT NULL,
  manifest jsonb NOT NULL,
  synthetic_test_adapter boolean NOT NULL DEFAULT false,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, data_environment, connector_key),
  CONSTRAINT chk_connector_definition_synthetic CHECK (
    NOT synthetic_test_adapter
    OR data_environment IN ('demo', 'synthetic_validation', 'development')
  )
);

CREATE TABLE IF NOT EXISTS connector_instances (
  id varchar(100) NOT NULL,
  tenant_id varchar(80) NOT NULL,
  organization_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  connector_key varchar(80) NOT NULL,
  service_principal_id varchar(100) NOT NULL,
  state varchar(30) NOT NULL DEFAULT 'unconfigured',
  authenticated boolean NOT NULL DEFAULT false,
  last_successful_sync_at timestamptz,
  last_attempted_sync_at timestamptz,
  records_imported bigint NOT NULL DEFAULT 0,
  current_lag_seconds integer,
  error_state text,
  license jsonb NOT NULL,
  permitted_uses jsonb NOT NULL DEFAULT '[]'::jsonb,
  data_quality varchar(30) NOT NULL DEFAULT 'unknown',
  geographic_coverage jsonb NOT NULL DEFAULT '{}'::jsonb,
  cursor text,
  revoked_at timestamptz,
  synthetic boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, data_environment, id),
  CONSTRAINT chk_connector_instance_synthetic CHECK (
    NOT synthetic OR (
      id LIKE 'SYN-%'
      AND data_environment IN ('demo', 'synthetic_validation', 'development')
    )
  ),
  CONSTRAINT chk_connector_instance_counts CHECK (
    records_imported >= 0
    AND (current_lag_seconds IS NULL OR current_lag_seconds >= 0)
  )
);
CREATE INDEX IF NOT EXISTS idx_connector_instances_health
  ON connector_instances(
    tenant_id,
    data_environment,
    state,
    last_successful_sync_at
  );

CREATE TABLE IF NOT EXISTS connector_sync_runs (
  id varchar(100) NOT NULL,
  tenant_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  connector_instance_id varchar(100) NOT NULL,
  batch_id varchar(100) NOT NULL,
  status varchar(30) NOT NULL,
  cursor_before text,
  cursor_after text,
  attempted_at timestamptz NOT NULL,
  completed_at timestamptz,
  received_count integer NOT NULL DEFAULT 0,
  accepted_count integer NOT NULL DEFAULT 0,
  duplicate_count integer NOT NULL DEFAULT 0,
  conflict_count integer NOT NULL DEFAULT 0,
  rejected_count integer NOT NULL DEFAULT 0,
  error_state text,
  synthetic boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, data_environment, id),
  CONSTRAINT chk_connector_sync_counts CHECK (
    received_count >= 0
    AND accepted_count >= 0
    AND duplicate_count >= 0
    AND conflict_count >= 0
    AND rejected_count >= 0
    AND accepted_count + duplicate_count + conflict_count + rejected_count
      <= received_count
  ),
  CONSTRAINT chk_connector_sync_period CHECK (
    completed_at IS NULL OR completed_at >= attempted_at
  ),
  CONSTRAINT chk_connector_sync_synthetic CHECK (
    NOT synthetic OR (
      id LIKE 'SYN-%'
      AND data_environment IN ('demo', 'synthetic_validation', 'development')
    )
  )
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_connector_sync_batch
  ON connector_sync_runs(
    tenant_id,
    data_environment,
    connector_instance_id,
    batch_id
  );

CREATE TABLE IF NOT EXISTS connector_inbox (
  inbox_id varchar(100) NOT NULL,
  tenant_id varchar(80) NOT NULL,
  organization_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  connector_instance_id varchar(100) NOT NULL,
  sync_run_id varchar(100) NOT NULL,
  source_event_id varchar(160) NOT NULL,
  resource_kind varchar(40) NOT NULL,
  resource_id varchar(160) NOT NULL,
  occurred_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL,
  received_at timestamptz NOT NULL DEFAULT NOW(),
  payload jsonb NOT NULL,
  payload_fingerprint varchar(40) NOT NULL,
  processing_status varchar(30) NOT NULL DEFAULT 'received',
  canonical_event_id varchar(100),
  canonical_stream_id varchar(240),
  duplicate_of_inbox_id varchar(100),
  conflict_reason text,
  processed_at timestamptz,
  synthetic boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, data_environment, inbox_id),
  CONSTRAINT chk_connector_inbox_times CHECK (
    recorded_at >= occurred_at
    AND received_at >= recorded_at
  ),
  CONSTRAINT chk_connector_inbox_synthetic CHECK (
    NOT synthetic OR (
      inbox_id LIKE 'SYN-%'
      AND resource_id LIKE 'SYN-%'
      AND data_environment IN ('demo', 'synthetic_validation', 'development')
    )
  )
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_connector_inbox_source_event
  ON connector_inbox(
    tenant_id,
    data_environment,
    connector_instance_id,
    source_event_id
  );
CREATE INDEX IF NOT EXISTS idx_connector_inbox_processing
  ON connector_inbox(
    tenant_id,
    data_environment,
    processing_status,
    received_at
  );

CREATE TABLE IF NOT EXISTS locations (
  id varchar(100) NOT NULL,
  tenant_id varchar(80) NOT NULL,
  organization_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  location_type varchar(40) NOT NULL,
  display_name text NOT NULL,
  country_code varchar(2),
  region_id varchar(100),
  precision varchar(30) NOT NULL,
  point geography(Point, 4326),
  source varchar(120) NOT NULL,
  source_record_id varchar(160),
  review_state varchar(30) NOT NULL DEFAULT 'pending',
  reviewed_by varchar(100),
  reviewed_at timestamptz,
  obfuscation_meters integer NOT NULL DEFAULT 0,
  synthetic boolean NOT NULL DEFAULT false,
  provenance jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, data_environment, id),
  CONSTRAINT chk_location_precision_point CHECK (
    (precision IN ('exact', 'facility', 'city') AND point IS NOT NULL)
    OR (precision NOT IN ('exact', 'facility', 'city'))
  ),
  CONSTRAINT chk_location_synthetic CHECK (
    NOT synthetic OR (
      id LIKE 'SYN-%'
      AND data_environment IN ('demo', 'synthetic_validation', 'development')
    )
  )
);
CREATE INDEX IF NOT EXISTS idx_locations_point
  ON locations USING gist(point);
CREATE INDEX IF NOT EXISTS idx_locations_scope
  ON locations(tenant_id, data_environment, region_id, review_state);

CREATE TABLE IF NOT EXISTS regions (
  id varchar(100) NOT NULL,
  tenant_id varchar(80) NOT NULL,
  organization_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  display_name text NOT NULL,
  region_type varchar(40) NOT NULL,
  boundary geometry(MultiPolygon, 4326) NOT NULL,
  source varchar(120) NOT NULL,
  source_record_id varchar(160),
  review_state varchar(30) NOT NULL DEFAULT 'pending',
  synthetic boolean NOT NULL DEFAULT false,
  provenance jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, data_environment, id),
  CONSTRAINT chk_region_synthetic CHECK (
    NOT synthetic OR (
      id LIKE 'SYN-%'
      AND data_environment IN ('demo', 'synthetic_validation', 'development')
    )
  )
);
CREATE INDEX IF NOT EXISTS idx_regions_boundary
  ON regions USING gist(boundary);

CREATE TABLE IF NOT EXISTS geocoding_reviews (
  id varchar(100) NOT NULL,
  tenant_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  location_id varchar(100) NOT NULL,
  candidate_point geography(Point, 4326),
  candidate_precision varchar(30) NOT NULL,
  source_response jsonb NOT NULL DEFAULT '{}'::jsonb,
  state varchar(30) NOT NULL DEFAULT 'pending',
  reviewer_id varchar(100),
  decision_reason text,
  decided_at timestamptz,
  synthetic boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, data_environment, id),
  CONSTRAINT chk_geocoding_review_synthetic CHECK (
    NOT synthetic OR (
      id LIKE 'SYN-%'
      AND data_environment IN ('demo', 'synthetic_validation', 'development')
    )
  )
);

CREATE TABLE IF NOT EXISTS signal_memberships (
  id varchar(100) NOT NULL,
  tenant_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  signal_id varchar(100) NOT NULL,
  patient_id varchar(100),
  encounter_id varchar(100),
  observation_id varchar(100),
  facility_id varchar(100),
  source_id varchar(100) NOT NULL,
  membership_reason varchar(160) NOT NULL,
  source_event_id varchar(100) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, data_environment, id),
  CONSTRAINT chk_signal_membership_subject CHECK (
    patient_id IS NOT NULL
    OR encounter_id IS NOT NULL
    OR observation_id IS NOT NULL
  )
);
CREATE INDEX IF NOT EXISTS idx_signal_memberships_signal
  ON signal_memberships(tenant_id, data_environment, signal_id);

CREATE TABLE IF NOT EXISTS syndromic_baselines (
  id varchar(100) NOT NULL,
  tenant_id varchar(80) NOT NULL,
  organization_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  phenotype_concept_id varchar(160) NOT NULL,
  region_id varchar(100) NOT NULL,
  facility_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  hour_of_day smallint NOT NULL,
  day_of_week smallint NOT NULL,
  season_key varchar(30) NOT NULL,
  sample_window_counts jsonb NOT NULL,
  sample_window_count integer NOT NULL,
  derived_from_start timestamptz NOT NULL,
  derived_from_end timestamptz NOT NULL,
  source_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  method varchar(120) NOT NULL,
  method_version varchar(40) NOT NULL,
  verification varchar(30) NOT NULL,
  synthetic boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, data_environment, id),
  CONSTRAINT chk_syndromic_baseline_samples CHECK (
    sample_window_count >= 7
    AND jsonb_array_length(sample_window_counts) = sample_window_count
  ),
  CONSTRAINT chk_syndromic_baseline_dimensions CHECK (
    hour_of_day BETWEEN 0 AND 23
    AND day_of_week BETWEEN 0 AND 6
    AND derived_from_end > derived_from_start
  ),
  CONSTRAINT chk_syndromic_baseline_synthetic CHECK (
    NOT synthetic OR (
      id LIKE 'SYN-%'
      AND data_environment IN ('demo', 'synthetic_validation', 'development')
    )
  )
);
CREATE INDEX IF NOT EXISTS idx_syndromic_baseline_lookup
  ON syndromic_baselines(
    tenant_id,
    data_environment,
    phenotype_concept_id,
    region_id,
    hour_of_day,
    day_of_week,
    season_key
  );

CREATE TABLE IF NOT EXISTS projection_generations (
  id varchar(100) NOT NULL,
  tenant_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  projector_name varchar(120) NOT NULL,
  projector_version integer NOT NULL,
  status varchar(30) NOT NULL,
  started_at timestamptz NOT NULL,
  completed_at timestamptz,
  source_last_event_position bigint,
  row_count integer NOT NULL DEFAULT 0,
  checksum varchar(80),
  parity_report jsonb,
  activated_at timestamptz,
  activated_by varchar(100),
  synthetic boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, data_environment, id),
  CONSTRAINT chk_projection_generation_synthetic CHECK (
    NOT synthetic OR (
      id LIKE 'SYN-%'
      AND data_environment IN ('demo', 'synthetic_validation', 'development')
    )
  )
);

CREATE TABLE IF NOT EXISTS projection_generation_rows (
  generation_id varchar(100) NOT NULL,
  tenant_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  object_type varchar(60) NOT NULL,
  object_id varchar(160) NOT NULL,
  payload jsonb NOT NULL,
  source_event_id varchar(100) NOT NULL,
  source_event_position bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (
    tenant_id,
    data_environment,
    generation_id,
    object_type,
    object_id
  )
);
CREATE INDEX IF NOT EXISTS idx_projection_generation_rows
  ON projection_generation_rows(
    tenant_id,
    data_environment,
    generation_id,
    object_type
  );

CREATE TABLE IF NOT EXISTS projection_aliases (
  tenant_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  projector_name varchar(120) NOT NULL,
  active_generation_id varchar(100),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, data_environment, projector_name)
);

CREATE TABLE IF NOT EXISTS investigation_contributions (
  id varchar(100) NOT NULL,
  tenant_id varchar(80) NOT NULL,
  organization_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  investigation_id varchar(100) NOT NULL,
  contribution_type varchar(60) NOT NULL,
  body text NOT NULL,
  author_id varchar(100) NOT NULL,
  hypothesis_id varchar(100),
  evidence_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  independent_initial_opinion boolean NOT NULL DEFAULT false,
  reveal_group_id varchar(100),
  revealed_at timestamptz,
  source_event_id varchar(100) NOT NULL,
  synthetic boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, data_environment, id),
  CONSTRAINT chk_investigation_contribution_synthetic CHECK (
    NOT synthetic OR (
      id LIKE 'SYN-%'
      AND data_environment IN ('demo', 'synthetic_validation', 'development')
    )
  )
);
CREATE INDEX IF NOT EXISTS idx_investigation_contributions_timeline
  ON investigation_contributions(
    tenant_id,
    data_environment,
    investigation_id,
    created_at
  );

CREATE TABLE IF NOT EXISTS investigation_decisions (
  id varchar(100) NOT NULL,
  tenant_id varchar(80) NOT NULL,
  organization_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  investigation_id varchar(100) NOT NULL,
  decision_type varchar(60) NOT NULL,
  summary text NOT NULL,
  rationale text NOT NULL,
  decided_by varchar(100) NOT NULL,
  supporting_evidence_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  dissent_contribution_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  source_event_id varchar(100) NOT NULL,
  synthetic boolean NOT NULL DEFAULT false,
  decided_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, data_environment, id),
  CONSTRAINT chk_investigation_decision_synthetic CHECK (
    NOT synthetic OR (
      id LIKE 'SYN-%'
      AND data_environment IN ('demo', 'synthetic_validation', 'development')
    )
  )
);

CREATE TABLE IF NOT EXISTS investigation_outcomes (
  id varchar(100) NOT NULL,
  tenant_id varchar(80) NOT NULL,
  organization_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  investigation_id varchar(100) NOT NULL,
  explanation text NOT NULL,
  certainty varchar(40) NOT NULL,
  disease_concept_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  phenotype_concept_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  confirming_evidence_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  decisive_contribution_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  misleading_hypothesis_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  intervention text,
  response text,
  teaching_use_approved boolean NOT NULL DEFAULT false,
  confirmed_by varchar(100) NOT NULL,
  confirmed_at timestamptz NOT NULL,
  source_event_id varchar(100) NOT NULL,
  synthetic boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, data_environment, id),
  CONSTRAINT chk_investigation_outcome_synthetic CHECK (
    NOT synthetic OR (
      id LIKE 'SYN-%'
      AND data_environment IN ('demo', 'synthetic_validation', 'development')
    )
  )
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_investigation_outcome
  ON investigation_outcomes(
    tenant_id,
    data_environment,
    investigation_id
  );

CREATE TABLE IF NOT EXISTS clinicians (
  id varchar(100) NOT NULL,
  tenant_id varchar(80) NOT NULL,
  organization_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  display_name varchar(160) NOT NULL,
  identity_verification varchar(40) NOT NULL,
  credential_verification varchar(40) NOT NULL,
  specialties jsonb NOT NULL DEFAULT '[]'::jsonb,
  institutions jsonb NOT NULL DEFAULT '[]'::jsonb,
  care_settings jsonb NOT NULL DEFAULT '[]'::jsonb,
  region_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  languages jsonb NOT NULL DEFAULT '[]'::jsonb,
  availability jsonb NOT NULL DEFAULT '{"available":false}'::jsonb,
  consultation_preferences jsonb NOT NULL DEFAULT '{}'::jsonb,
  conflicts jsonb NOT NULL DEFAULT '[]'::jsonb,
  synthetic boolean NOT NULL DEFAULT false,
  provenance jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, data_environment, id),
  CONSTRAINT chk_clinician_synthetic CHECK (
    NOT synthetic OR (
      id LIKE 'SYN-%'
      AND data_environment IN ('demo', 'synthetic_validation', 'development')
    )
  )
);

CREATE TABLE IF NOT EXISTS expertise_evidence (
  id varchar(100) NOT NULL,
  tenant_id varchar(80) NOT NULL,
  organization_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  clinician_id varchar(100) NOT NULL,
  evidence_type varchar(60) NOT NULL,
  disease_concept_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  phenotype_concept_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  care_settings jsonb NOT NULL DEFAULT '[]'::jsonb,
  verified boolean NOT NULL DEFAULT false,
  outcome_confirmed boolean NOT NULL DEFAULT false,
  verification_source varchar(160) NOT NULL,
  occurred_at timestamptz NOT NULL,
  expires_at timestamptz,
  source_event_id varchar(100) NOT NULL,
  synthetic boolean NOT NULL DEFAULT false,
  provenance jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, data_environment, id),
  CONSTRAINT chk_expertise_evidence_synthetic CHECK (
    NOT synthetic OR (
      id LIKE 'SYN-%'
      AND data_environment IN ('demo', 'synthetic_validation', 'development')
    )
  )
);
CREATE INDEX IF NOT EXISTS idx_expertise_evidence_clinician
  ON expertise_evidence(
    tenant_id,
    data_environment,
    clinician_id,
    verified,
    occurred_at
  );

CREATE TABLE IF NOT EXISTS notification_deliveries (
  id varchar(100) NOT NULL,
  tenant_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  subscription_id varchar(100) NOT NULL,
  recipient_id varchar(100) NOT NULL,
  trigger_event_id varchar(100) NOT NULL,
  deduplication_key varchar(180) NOT NULL,
  reason text NOT NULL,
  cadence varchar(30) NOT NULL,
  status varchar(30) NOT NULL,
  delivery_adapter varchar(60) NOT NULL DEFAULT 'in_app_synthetic',
  attempt_count integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz,
  delivered_at timestamptz,
  error_state text,
  synthetic boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, data_environment, id),
  CONSTRAINT chk_notification_delivery_synthetic CHECK (
    NOT synthetic OR (
      id LIKE 'SYN-%'
      AND data_environment IN ('demo', 'synthetic_validation', 'development')
    )
  ),
  CONSTRAINT chk_notification_attempts CHECK (attempt_count >= 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_notification_delivery_dedup
  ON notification_deliveries(
    tenant_id,
    data_environment,
    recipient_id,
    deduplication_key
  );

CREATE TABLE IF NOT EXISTS cold_case_reanalysis_runs (
  id varchar(100) NOT NULL,
  tenant_id varchar(80) NOT NULL,
  organization_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  outcome_id varchar(100) NOT NULL,
  status varchar(30) NOT NULL,
  candidate_case_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  reviewed_case_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  limitations jsonb NOT NULL DEFAULT '[]'::jsonb,
  started_at timestamptz NOT NULL,
  completed_at timestamptz,
  synthetic boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, data_environment, id),
  CONSTRAINT chk_cold_case_reanalysis_synthetic CHECK (
    NOT synthetic OR (
      id LIKE 'SYN-%'
      AND data_environment IN ('demo', 'synthetic_validation', 'development')
    )
  )
);

DO $$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'connector_definitions',
    'connector_instances',
    'connector_sync_runs',
    'connector_inbox',
    'locations',
    'regions',
    'geocoding_reviews',
    'signal_memberships',
    'syndromic_baselines',
    'projection_generations',
    'projection_generation_rows',
    'projection_aliases',
    'investigation_contributions',
    'investigation_decisions',
    'investigation_outcomes',
    'clinicians',
    'expertise_evidence',
    'notification_deliveries',
    'cold_case_reanalysis_runs'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', table_name);
    EXECUTE format('DROP POLICY IF EXISTS atlas_deployment_scope ON %I', table_name);
    EXECUTE format(
      'CREATE POLICY atlas_deployment_scope ON %I
       USING (
         tenant_id = NULLIF(current_setting(''atlas.tenant_id'', true), '''')
         AND data_environment =
           NULLIF(current_setting(''atlas.data_environment'', true), '''')
       )
       WITH CHECK (
         tenant_id = NULLIF(current_setting(''atlas.tenant_id'', true), '''')
         AND data_environment =
           NULLIF(current_setting(''atlas.data_environment'', true), '''')
       )',
      table_name
    );
  END LOOP;
END;
$$;
