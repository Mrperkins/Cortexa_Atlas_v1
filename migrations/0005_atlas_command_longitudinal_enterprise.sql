-- Migration: 0005_atlas_command_longitudinal_enterprise.sql
-- Atlas Command Wave 3 longitudinal and enterprise foundation.
--
-- This migration is additive. Every Wave 3 workflow remains synthetic-only and
-- default-off until production identity, consent, connector, clinical-governance,
-- federation, research, and write-back approvals are configured outside this
-- repository.

CREATE TABLE IF NOT EXISTS disease_monitoring_modules (
  module_id varchar(100) NOT NULL,
  tenant_id varchar(80) NOT NULL,
  organization_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  display_name varchar(180) NOT NULL,
  disease_concept_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  observation_codes jsonb NOT NULL DEFAULT '[]'::jsonb,
  review_question text NOT NULL,
  clinical_governance_state varchar(40) NOT NULL
    DEFAULT 'draft_requires_clinical_governance',
  production_eligible boolean NOT NULL DEFAULT false,
  active boolean NOT NULL DEFAULT true,
  synthetic boolean NOT NULL DEFAULT false,
  provenance jsonb NOT NULL,
  source_event_id varchar(100),
  projection_version integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, data_environment, module_id),
  CONSTRAINT chk_monitoring_module_production_gate CHECK (
    NOT production_eligible
    OR clinical_governance_state = 'approved'
  ),
  CONSTRAINT chk_monitoring_module_synthetic CHECK (
    NOT synthetic OR (
      module_id LIKE 'SYN-%'
      AND data_environment IN ('demo', 'synthetic_validation', 'development')
      AND production_eligible = false
    )
  )
);

CREATE TABLE IF NOT EXISTS patient_baselines (
  id varchar(100) NOT NULL,
  tenant_id varchar(80) NOT NULL,
  organization_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  patient_id varchar(100) NOT NULL,
  observation_code varchar(120) NOT NULL,
  unit varchar(60) NOT NULL,
  method varchar(60) NOT NULL,
  method_version varchar(40) NOT NULL,
  available boolean NOT NULL,
  sample_count integer NOT NULL,
  sample_observation_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  independent_source_count integer NOT NULL,
  source_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  median_value double precision,
  median_absolute_deviation double precision,
  first_observed_at timestamptz,
  last_observed_at timestamptz,
  as_of timestamptz NOT NULL,
  fingerprint varchar(80) NOT NULL,
  limitations jsonb NOT NULL DEFAULT '[]'::jsonb,
  synthetic boolean NOT NULL DEFAULT false,
  provenance jsonb NOT NULL,
  verification varchar(40) NOT NULL,
  source_event_id varchar(100) NOT NULL,
  projection_version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, data_environment, id),
  CONSTRAINT chk_patient_baseline_counts CHECK (
    sample_count >= 0 AND independent_source_count >= 0
  ),
  CONSTRAINT chk_patient_baseline_available CHECK (
    (
      available
      AND median_value IS NOT NULL
      AND median_absolute_deviation IS NOT NULL
      AND median_absolute_deviation > 0
    )
    OR (
      NOT available
      AND median_value IS NULL
      AND median_absolute_deviation IS NULL
    )
  ),
  CONSTRAINT chk_patient_baseline_synthetic CHECK (
    NOT synthetic OR (
      id LIKE 'SYN-%'
      AND patient_id LIKE 'SYN-%'
      AND data_environment IN ('demo', 'synthetic_validation', 'development')
    )
  )
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_patient_baseline_fingerprint
  ON patient_baselines(
    tenant_id,
    data_environment,
    patient_id,
    observation_code,
    fingerprint
  );
CREATE INDEX IF NOT EXISTS idx_patient_baseline_review
  ON patient_baselines(
    tenant_id,
    data_environment,
    patient_id,
    observation_code,
    as_of DESC
  );

CREATE TABLE IF NOT EXISTS patient_monitoring_enrollments (
  id varchar(100) NOT NULL,
  tenant_id varchar(80) NOT NULL,
  organization_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  patient_id varchar(100) NOT NULL,
  module_id varchar(100) NOT NULL,
  state varchar(30) NOT NULL,
  enrolled_by varchar(100) NOT NULL,
  enrolled_at timestamptz NOT NULL,
  ended_at timestamptz,
  reason text NOT NULL,
  consent_reference varchar(160),
  synthetic boolean NOT NULL DEFAULT false,
  provenance jsonb NOT NULL,
  source_event_id varchar(100),
  projection_version integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, data_environment, id),
  CONSTRAINT chk_monitoring_enrollment_period CHECK (
    ended_at IS NULL OR ended_at >= enrolled_at
  ),
  CONSTRAINT chk_monitoring_enrollment_synthetic CHECK (
    NOT synthetic OR (
      id LIKE 'SYN-%'
      AND patient_id LIKE 'SYN-%'
      AND data_environment IN ('demo', 'synthetic_validation', 'development')
    )
  )
);
CREATE INDEX IF NOT EXISTS idx_monitoring_enrollment_patient
  ON patient_monitoring_enrollments(
    tenant_id,
    data_environment,
    patient_id,
    state
  );

CREATE TABLE IF NOT EXISTS patient_review_signals (
  id varchar(100) NOT NULL,
  tenant_id varchar(80) NOT NULL,
  organization_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  patient_id varchar(100) NOT NULL,
  module_id varchar(100) NOT NULL,
  baseline_id varchar(100) NOT NULL,
  state varchar(30) NOT NULL DEFAULT 'detected',
  title text NOT NULL,
  what_changed jsonb NOT NULL,
  compared_with text NOT NULL,
  review_question text NOT NULL,
  possible_explanations jsonb NOT NULL DEFAULT '[]'::jsonb,
  contradictions jsonb NOT NULL DEFAULT '[]'::jsonb,
  evidence jsonb NOT NULL,
  data_quality_limitations jsonb NOT NULL DEFAULT '[]'::jsonb,
  limitations jsonb NOT NULL DEFAULT '[]'::jsonb,
  review_priority varchar(30) NOT NULL,
  confidence real,
  clinical_review_status varchar(60) NOT NULL,
  production_eligible boolean NOT NULL DEFAULT false,
  detected_at timestamptz NOT NULL,
  last_reviewed_at timestamptz,
  last_reviewed_by varchar(100),
  synthetic boolean NOT NULL DEFAULT false,
  provenance jsonb NOT NULL,
  verification varchar(40) NOT NULL,
  source_event_id varchar(100) NOT NULL,
  projection_version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, data_environment, id),
  CONSTRAINT chk_patient_review_state CHECK (
    state IN (
      'detected', 'acknowledged', 'under_review', 'actioned', 'dismissed',
      'resolved'
    )
  ),
  CONSTRAINT chk_patient_review_priority CHECK (
    review_priority IN ('routine', 'prompt', 'urgent')
  ),
  CONSTRAINT chk_patient_review_confidence CHECK (
    confidence IS NULL OR (confidence >= 0 AND confidence <= 1)
  ),
  CONSTRAINT chk_patient_review_production_gate CHECK (
    NOT production_eligible
    OR clinical_review_status = 'approved'
  ),
  CONSTRAINT chk_patient_review_synthetic CHECK (
    NOT synthetic OR (
      id LIKE 'SYN-%'
      AND patient_id LIKE 'SYN-%'
      AND baseline_id LIKE 'SYN-%'
      AND data_environment IN ('demo', 'synthetic_validation', 'development')
      AND production_eligible = false
    )
  )
);
CREATE INDEX IF NOT EXISTS idx_patient_review_queue
  ON patient_review_signals(
    tenant_id,
    data_environment,
    state,
    review_priority,
    detected_at DESC
  );
CREATE INDEX IF NOT EXISTS idx_patient_review_patient
  ON patient_review_signals(
    tenant_id,
    data_environment,
    patient_id,
    detected_at DESC
  );

CREATE TABLE IF NOT EXISTS patient_review_signal_reviews (
  id varchar(100) NOT NULL,
  tenant_id varchar(80) NOT NULL,
  organization_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  signal_id varchar(100) NOT NULL,
  previous_state varchar(30) NOT NULL,
  decision varchar(30) NOT NULL,
  reason text NOT NULL,
  reviewed_by varchar(100) NOT NULL,
  reviewed_at timestamptz NOT NULL,
  action_id varchar(100),
  outcome_id varchar(100),
  synthetic boolean NOT NULL DEFAULT false,
  provenance jsonb NOT NULL,
  source_event_id varchar(100) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, data_environment, id),
  CONSTRAINT chk_patient_review_history_states CHECK (
    previous_state IN (
      'detected', 'acknowledged', 'under_review', 'actioned', 'dismissed',
      'resolved'
    )
    AND decision IN (
      'acknowledged', 'under_review', 'actioned', 'dismissed', 'resolved'
    )
  ),
  CONSTRAINT chk_patient_review_record_synthetic CHECK (
    NOT synthetic OR (
      id LIKE 'SYN-%'
      AND signal_id LIKE 'SYN-%'
      AND data_environment IN ('demo', 'synthetic_validation', 'development')
    )
  )
);
CREATE INDEX IF NOT EXISTS idx_patient_review_history
  ON patient_review_signal_reviews(
    tenant_id,
    data_environment,
    signal_id,
    reviewed_at DESC
  );

CREATE TABLE IF NOT EXISTS connector_recovery_attempts (
  id varchar(100) NOT NULL,
  tenant_id varchar(80) NOT NULL,
  organization_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  connector_instance_id varchar(100) NOT NULL,
  attempt_number integer NOT NULL,
  state varchar(30) NOT NULL,
  reason text NOT NULL,
  scheduled_at timestamptz NOT NULL,
  started_at timestamptz,
  completed_at timestamptz,
  next_attempt_at timestamptz,
  error_state text,
  synthetic boolean NOT NULL DEFAULT false,
  provenance jsonb NOT NULL,
  source_event_id varchar(100) NOT NULL,
  projection_version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, data_environment, id),
  CONSTRAINT chk_connector_recovery_attempt CHECK (attempt_number >= 1),
  CONSTRAINT chk_connector_recovery_state CHECK (
    state IN ('queued', 'retrying', 'recovered', 'failed', 'revoked')
  ),
  CONSTRAINT chk_connector_recovery_period CHECK (
    (started_at IS NULL OR started_at >= scheduled_at)
    AND (completed_at IS NULL OR started_at IS NULL OR completed_at >= started_at)
  ),
  CONSTRAINT chk_connector_recovery_synthetic CHECK (
    NOT synthetic OR (
      id LIKE 'SYN-%'
      AND connector_instance_id LIKE 'SYN-%'
      AND data_environment IN ('demo', 'synthetic_validation', 'development')
    )
  )
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_connector_recovery_attempt
  ON connector_recovery_attempts(
    tenant_id,
    data_environment,
    connector_instance_id,
    attempt_number
  );

CREATE TABLE IF NOT EXISTS facility_capacity_snapshots (
  id varchar(100) NOT NULL,
  tenant_id varchar(80) NOT NULL,
  organization_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  facility_id varchar(100) NOT NULL,
  metric varchar(50) NOT NULL,
  observed_at timestamptz NOT NULL,
  value double precision,
  unit varchar(60),
  availability varchar(30) NOT NULL,
  source_id varchar(120) NOT NULL,
  verified boolean NOT NULL DEFAULT false,
  limitations jsonb NOT NULL DEFAULT '[]'::jsonb,
  synthetic boolean NOT NULL DEFAULT false,
  provenance jsonb NOT NULL,
  source_event_id varchar(100) NOT NULL,
  projection_version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, data_environment, id),
  CONSTRAINT chk_capacity_metric CHECK (
    metric IN (
      'ed_volume', 'icu_pressure', 'transfer_delay', 'specialist_coverage',
      'lab_capability', 'medication_supply', 'equipment_supply'
    )
  ),
  CONSTRAINT chk_capacity_availability CHECK (
    availability IN ('available', 'unavailable', 'delayed', 'unknown')
  ),
  CONSTRAINT chk_capacity_value_unit CHECK (
    (value IS NULL AND unit IS NULL) OR (value IS NOT NULL AND unit IS NOT NULL)
  ),
  CONSTRAINT chk_capacity_synthetic CHECK (
    NOT synthetic OR (
      id LIKE 'SYN-%'
      AND facility_id LIKE 'SYN-%'
      AND data_environment IN ('demo', 'synthetic_validation', 'development')
    )
  )
);
CREATE INDEX IF NOT EXISTS idx_capacity_facility_metric
  ON facility_capacity_snapshots(
    tenant_id,
    data_environment,
    facility_id,
    metric,
    observed_at DESC
  );

CREATE TABLE IF NOT EXISTS transfer_episodes (
  id varchar(100) NOT NULL,
  tenant_id varchar(80) NOT NULL,
  organization_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  patient_id varchar(100),
  origin_facility_id varchar(100) NOT NULL,
  destination_facility_id varchar(100),
  requested_at timestamptz NOT NULL,
  accepted_at timestamptz,
  departed_at timestamptz,
  arrived_at timestamptz,
  status varchar(30) NOT NULL,
  reason text NOT NULL,
  delay_reason text,
  synthetic boolean NOT NULL DEFAULT false,
  provenance jsonb NOT NULL,
  source_event_id varchar(100) NOT NULL,
  projection_version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, data_environment, id),
  CONSTRAINT chk_transfer_status CHECK (
    status IN (
      'requested', 'searching', 'accepted', 'in_transit', 'arrived',
      'cancelled'
    )
  ),
  CONSTRAINT chk_transfer_timeline CHECK (
    (accepted_at IS NULL OR accepted_at >= requested_at)
    AND (departed_at IS NULL OR accepted_at IS NULL OR departed_at >= accepted_at)
    AND (arrived_at IS NULL OR departed_at IS NULL OR arrived_at >= departed_at)
  ),
  CONSTRAINT chk_transfer_synthetic CHECK (
    NOT synthetic OR (
      id LIKE 'SYN-%'
      AND origin_facility_id LIKE 'SYN-%'
      AND (patient_id IS NULL OR patient_id LIKE 'SYN-%')
      AND data_environment IN ('demo', 'synthetic_validation', 'development')
    )
  )
);
CREATE INDEX IF NOT EXISTS idx_transfer_operations
  ON transfer_episodes(
    tenant_id,
    data_environment,
    status,
    requested_at DESC
  );

CREATE TABLE IF NOT EXISTS signal_lineage (
  id varchar(100) NOT NULL,
  tenant_id varchar(80) NOT NULL,
  organization_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  parent_signal_id varchar(100) NOT NULL,
  child_signal_id varchar(100) NOT NULL,
  relationship varchar(30) NOT NULL,
  reason text NOT NULL,
  decided_by varchar(100) NOT NULL,
  decided_at timestamptz NOT NULL,
  synthetic boolean NOT NULL DEFAULT false,
  provenance jsonb NOT NULL,
  source_event_id varchar(100),
  created_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, data_environment, id),
  CONSTRAINT chk_signal_lineage_not_self CHECK (
    parent_signal_id <> child_signal_id
  ),
  CONSTRAINT chk_signal_lineage_synthetic CHECK (
    NOT synthetic OR (
      id LIKE 'SYN-%'
      AND parent_signal_id LIKE 'SYN-%'
      AND child_signal_id LIKE 'SYN-%'
      AND data_environment IN ('demo', 'synthetic_validation', 'development')
    )
  )
);

CREATE TABLE IF NOT EXISTS investigation_lineage (
  id varchar(100) NOT NULL,
  tenant_id varchar(80) NOT NULL,
  organization_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  parent_investigation_id varchar(100) NOT NULL,
  child_investigation_id varchar(100) NOT NULL,
  relationship varchar(30) NOT NULL,
  reason text NOT NULL,
  decided_by varchar(100) NOT NULL,
  decided_at timestamptz NOT NULL,
  synthetic boolean NOT NULL DEFAULT false,
  provenance jsonb NOT NULL,
  source_event_id varchar(100),
  created_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, data_environment, id),
  CONSTRAINT chk_investigation_lineage_not_self CHECK (
    parent_investigation_id <> child_investigation_id
  ),
  CONSTRAINT chk_investigation_lineage_synthetic CHECK (
    NOT synthetic OR (
      id LIKE 'SYN-%'
      AND parent_investigation_id LIKE 'SYN-%'
      AND child_investigation_id LIKE 'SYN-%'
      AND data_environment IN ('demo', 'synthetic_validation', 'development')
    )
  )
);

CREATE TABLE IF NOT EXISTS federation_peers (
  id varchar(100) NOT NULL,
  tenant_id varchar(80) NOT NULL,
  organization_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  peer_organization_id varchar(100) NOT NULL,
  display_name varchar(180) NOT NULL,
  state varchar(30) NOT NULL,
  capabilities jsonb NOT NULL DEFAULT '[]'::jsonb,
  permitted_uses jsonb NOT NULL DEFAULT '[]'::jsonb,
  data_environment_policy jsonb NOT NULL,
  minimum_cell_size integer NOT NULL DEFAULT 10,
  minimum_organizations integer NOT NULL DEFAULT 2,
  endpoint_reference varchar(180),
  credential_reference varchar(180),
  last_verified_at timestamptz,
  revoked_at timestamptz,
  synthetic boolean NOT NULL DEFAULT false,
  provenance jsonb NOT NULL,
  source_event_id varchar(100) NOT NULL,
  projection_version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, data_environment, id),
  CONSTRAINT chk_federation_privacy_minimums CHECK (
    minimum_cell_size >= 5 AND minimum_organizations >= 2
  ),
  CONSTRAINT chk_federation_synthetic CHECK (
    NOT synthetic OR (
      id LIKE 'SYN-%'
      AND data_environment IN ('demo', 'synthetic_validation', 'development')
      AND state <> 'active_production'
    )
  )
);

CREATE TABLE IF NOT EXISTS federation_query_receipts (
  id varchar(100) NOT NULL,
  tenant_id varchar(80) NOT NULL,
  organization_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  peer_id varchar(100) NOT NULL,
  query_fingerprint varchar(80) NOT NULL,
  purpose_of_use varchar(40) NOT NULL,
  requested_by varchar(100) NOT NULL,
  requested_at timestamptz NOT NULL,
  completed_at timestamptz,
  status varchar(30) NOT NULL,
  source_organization_count integer,
  result_cell_count integer,
  suppressed_cell_count integer,
  correction_of_receipt_id varchar(100),
  expires_at timestamptz NOT NULL,
  synthetic boolean NOT NULL DEFAULT false,
  provenance jsonb NOT NULL,
  source_event_id varchar(100),
  created_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, data_environment, id),
  CONSTRAINT chk_federation_receipt_counts CHECK (
    (source_organization_count IS NULL OR source_organization_count >= 0)
    AND (result_cell_count IS NULL OR result_cell_count >= 0)
    AND (suppressed_cell_count IS NULL OR suppressed_cell_count >= 0)
  ),
  CONSTRAINT chk_federation_receipt_expiry CHECK (
    expires_at > requested_at
  ),
  CONSTRAINT chk_federation_receipt_synthetic CHECK (
    NOT synthetic OR (
      id LIKE 'SYN-%'
      AND peer_id LIKE 'SYN-%'
      AND data_environment IN ('demo', 'synthetic_validation', 'development')
    )
  )
);

CREATE TABLE IF NOT EXISTS federation_corrections (
  id varchar(100) NOT NULL,
  tenant_id varchar(80) NOT NULL,
  organization_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  peer_id varchar(100) NOT NULL,
  receipt_id varchar(100) NOT NULL,
  correction_type varchar(40) NOT NULL,
  reason text NOT NULL,
  affected_fingerprints jsonb NOT NULL DEFAULT '[]'::jsonb,
  issued_by varchar(100) NOT NULL,
  issued_at timestamptz NOT NULL,
  acknowledged_at timestamptz,
  applied_at timestamptz,
  status varchar(30) NOT NULL,
  synthetic boolean NOT NULL DEFAULT false,
  provenance jsonb NOT NULL,
  source_event_id varchar(100),
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, data_environment, id),
  CONSTRAINT chk_federation_correction_timeline CHECK (
    (acknowledged_at IS NULL OR acknowledged_at >= issued_at)
    AND (applied_at IS NULL OR applied_at >= issued_at)
  ),
  CONSTRAINT chk_federation_correction_synthetic CHECK (
    NOT synthetic OR (
      id LIKE 'SYN-%'
      AND peer_id LIKE 'SYN-%'
      AND receipt_id LIKE 'SYN-%'
      AND data_environment IN ('demo', 'synthetic_validation', 'development')
    )
  )
);
CREATE INDEX IF NOT EXISTS idx_federation_correction_status
  ON federation_corrections(
    tenant_id,
    data_environment,
    status,
    issued_at DESC
  );

CREATE TABLE IF NOT EXISTS external_action_transactions (
  id varchar(100) NOT NULL,
  tenant_id varchar(80) NOT NULL,
  organization_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  action_type varchar(60) NOT NULL,
  target_system varchar(180) NOT NULL,
  target_resource_id varchar(180) NOT NULL,
  reason text NOT NULL,
  payload_summary jsonb NOT NULL,
  idempotency_key varchar(180) NOT NULL,
  state varchar(30) NOT NULL DEFAULT 'preview',
  previewed_by varchar(100) NOT NULL,
  previewed_at timestamptz NOT NULL,
  approved_by varchar(100),
  approved_at timestamptz,
  committed_at timestamptz,
  confirmed_at timestamptz,
  reconciliation jsonb,
  failure_reason text,
  synthetic boolean NOT NULL DEFAULT false,
  production_eligible boolean NOT NULL DEFAULT false,
  provenance jsonb NOT NULL,
  source_event_id varchar(100) NOT NULL,
  projection_version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, data_environment, id),
  CONSTRAINT chk_external_action_state CHECK (
    state IN (
      'preview', 'approved', 'committing', 'committed', 'confirmed',
      'reconciled', 'rejected', 'cancelled', 'failed'
    )
  ),
  CONSTRAINT chk_external_action_approval CHECK (
    state IN ('preview', 'rejected', 'cancelled')
    OR approved_by IS NOT NULL
  ),
  CONSTRAINT chk_external_action_synthetic CHECK (
    NOT synthetic OR (
      id LIKE 'SYN-%'
      AND data_environment IN ('demo', 'synthetic_validation', 'development')
      AND production_eligible = false
    )
  )
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_external_action_idempotency
  ON external_action_transactions(
    tenant_id,
    data_environment,
    idempotency_key
  );

CREATE TABLE IF NOT EXISTS research_cohort_requests (
  id varchar(100) NOT NULL,
  tenant_id varchar(80) NOT NULL,
  organization_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  requested_by varchar(100) NOT NULL,
  name varchar(180) NOT NULL,
  purpose text NOT NULL,
  query_fingerprint varchar(80) NOT NULL,
  registry_version varchar(80) NOT NULL,
  projection_version varchar(80) NOT NULL,
  as_of timestamptz NOT NULL,
  requested_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  minimum_cell_size integer NOT NULL,
  permitted_uses jsonb NOT NULL,
  license_ids jsonb NOT NULL,
  review_state varchar(40) NOT NULL DEFAULT 'privacy_review_required',
  reviewed_by varchar(100),
  reviewed_at timestamptz,
  denial_reason text,
  synthetic boolean NOT NULL DEFAULT false,
  export_eligible boolean NOT NULL DEFAULT false,
  provenance jsonb NOT NULL,
  source_event_id varchar(100) NOT NULL,
  projection_sequence integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, data_environment, id),
  CONSTRAINT chk_research_cohort_review_state CHECK (
    review_state IN (
      'privacy_review_required', 'under_review', 'approved', 'denied',
      'expired', 'revoked'
    )
  ),
  CONSTRAINT chk_research_cohort_expiry CHECK (expires_at > requested_at),
  CONSTRAINT chk_research_cohort_cell_size CHECK (minimum_cell_size >= 5),
  CONSTRAINT chk_research_cohort_synthetic CHECK (
    NOT synthetic OR (
      id LIKE 'SYN-%'
      AND data_environment IN ('demo', 'synthetic_validation', 'development')
      AND export_eligible = false
    )
  )
);

CREATE TABLE IF NOT EXISTS research_dataset_artifacts (
  id varchar(100) NOT NULL,
  tenant_id varchar(80) NOT NULL,
  organization_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  cohort_request_id varchar(100) NOT NULL,
  manifest jsonb NOT NULL,
  row_count bigint,
  suppressed_cell_count integer NOT NULL DEFAULT 0,
  content_fingerprint varchar(100),
  state varchar(40) NOT NULL,
  retention_expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  synthetic boolean NOT NULL DEFAULT false,
  export_eligible boolean NOT NULL DEFAULT false,
  provenance jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, data_environment, id),
  CONSTRAINT chk_research_dataset_counts CHECK (
    (row_count IS NULL OR row_count >= 0)
    AND suppressed_cell_count >= 0
  ),
  CONSTRAINT chk_research_dataset_synthetic CHECK (
    NOT synthetic OR (
      id LIKE 'SYN-%'
      AND cohort_request_id LIKE 'SYN-%'
      AND data_environment IN ('demo', 'synthetic_validation', 'development')
      AND export_eligible = false
    )
  )
);

CREATE TABLE IF NOT EXISTS governance_datasets (
  id varchar(100) NOT NULL,
  tenant_id varchar(80) NOT NULL,
  organization_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  name varchar(180) NOT NULL,
  dataset_version varchar(80) NOT NULL,
  source_artifact_id varchar(100),
  intended_use text NOT NULL,
  prohibited_uses jsonb NOT NULL,
  registry_version varchar(80) NOT NULL,
  projection_version varchar(80) NOT NULL,
  as_of timestamptz NOT NULL,
  consent_state varchar(40) NOT NULL,
  license_state varchar(40) NOT NULL,
  outcome_confirmed_labels_only boolean NOT NULL DEFAULT true,
  content_fingerprint varchar(100),
  lifecycle_state varchar(40) NOT NULL,
  retention_expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  synthetic boolean NOT NULL DEFAULT false,
  evaluation_eligible boolean NOT NULL DEFAULT false,
  production_training_eligible boolean NOT NULL DEFAULT false,
  provenance jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, data_environment, id),
  CONSTRAINT chk_governance_dataset_labels CHECK (
    outcome_confirmed_labels_only = true
  ),
  CONSTRAINT chk_governance_dataset_production CHECK (
    NOT production_training_eligible
    OR (
      evaluation_eligible
      AND consent_state = 'approved'
      AND license_state = 'approved'
      AND lifecycle_state = 'approved'
    )
  ),
  CONSTRAINT chk_governance_dataset_synthetic CHECK (
    NOT synthetic OR (
      id LIKE 'SYN-%'
      AND data_environment IN ('demo', 'synthetic_validation', 'development')
      AND evaluation_eligible = false
      AND production_training_eligible = false
    )
  )
);

CREATE TABLE IF NOT EXISTS governance_models (
  id varchar(100) NOT NULL,
  tenant_id varchar(80) NOT NULL,
  organization_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  name varchar(180) NOT NULL,
  model_version varchar(80) NOT NULL,
  workflow_version varchar(80) NOT NULL,
  intended_use text NOT NULL,
  prohibited_uses jsonb NOT NULL,
  lifecycle_stage varchar(40) NOT NULL,
  outcome_confirmed_labels_only boolean NOT NULL DEFAULT true,
  production_eligible boolean NOT NULL DEFAULT false,
  owner_id varchar(100) NOT NULL,
  approved_by varchar(100),
  approved_at timestamptz,
  disabled_at timestamptz,
  synthetic boolean NOT NULL DEFAULT false,
  provenance jsonb NOT NULL,
  source_event_id varchar(100) NOT NULL,
  projection_version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, data_environment, id),
  CONSTRAINT chk_governance_model_lifecycle CHECK (
    lifecycle_stage IN (
      'registered', 'offline_evaluation', 'retrospective_evaluation',
      'shadow', 'reviewer_only', 'canary', 'approved', 'disabled',
      'rolled_back'
    )
  ),
  CONSTRAINT chk_governance_model_labels CHECK (
    outcome_confirmed_labels_only = true
  ),
  CONSTRAINT chk_governance_model_approval CHECK (
    NOT production_eligible
    OR (
      lifecycle_stage = 'approved'
      AND approved_by IS NOT NULL
      AND approved_at IS NOT NULL
    )
  ),
  CONSTRAINT chk_governance_model_synthetic CHECK (
    NOT synthetic OR (
      id LIKE 'SYN-%'
      AND data_environment IN ('demo', 'synthetic_validation', 'development')
      AND production_eligible = false
    )
  )
);

CREATE TABLE IF NOT EXISTS governance_evaluation_runs (
  id varchar(100) NOT NULL,
  tenant_id varchar(80) NOT NULL,
  organization_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  model_id varchar(100) NOT NULL,
  dataset_id varchar(100) NOT NULL,
  evaluation_type varchar(60) NOT NULL,
  started_at timestamptz NOT NULL,
  completed_at timestamptz,
  status varchar(30) NOT NULL,
  metrics jsonb NOT NULL DEFAULT '{}'::jsonb,
  subgroup_metrics jsonb NOT NULL DEFAULT '{}'::jsonb,
  calibration jsonb NOT NULL DEFAULT '{}'::jsonb,
  limitations jsonb NOT NULL DEFAULT '[]'::jsonb,
  approved_for_next_stage boolean NOT NULL DEFAULT false,
  reviewed_by varchar(100),
  reviewed_at timestamptz,
  synthetic boolean NOT NULL DEFAULT false,
  provenance jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, data_environment, id),
  CONSTRAINT chk_governance_evaluation_period CHECK (
    completed_at IS NULL OR completed_at >= started_at
  ),
  CONSTRAINT chk_governance_evaluation_synthetic CHECK (
    NOT synthetic OR (
      id LIKE 'SYN-%'
      AND model_id LIKE 'SYN-%'
      AND dataset_id LIKE 'SYN-%'
      AND data_environment IN ('demo', 'synthetic_validation', 'development')
      AND approved_for_next_stage = false
    )
  )
);

CREATE TABLE IF NOT EXISTS operational_metrics (
  id varchar(100) NOT NULL,
  tenant_id varchar(80) NOT NULL,
  organization_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  metric_key varchar(100) NOT NULL,
  period_start timestamptz NOT NULL,
  period_end timestamptz NOT NULL,
  numerator double precision,
  denominator double precision,
  value double precision,
  unit varchar(60) NOT NULL,
  source_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  verification varchar(40) NOT NULL,
  limitations jsonb NOT NULL DEFAULT '[]'::jsonb,
  synthetic boolean NOT NULL DEFAULT false,
  provenance jsonb NOT NULL,
  source_event_id varchar(100),
  created_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, data_environment, id),
  CONSTRAINT chk_operational_metric_period CHECK (period_end >= period_start),
  CONSTRAINT chk_operational_metric_denominator CHECK (
    denominator IS NULL OR denominator > 0
  ),
  CONSTRAINT chk_operational_metric_synthetic CHECK (
    NOT synthetic OR (
      id LIKE 'SYN-%'
      AND data_environment IN ('demo', 'synthetic_validation', 'development')
    )
  )
);

CREATE TABLE IF NOT EXISTS disaster_recovery_rehearsals (
  id varchar(100) NOT NULL,
  tenant_id varchar(80) NOT NULL,
  organization_id varchar(80) NOT NULL,
  data_environment varchar(32) NOT NULL,
  rehearsal_type varchar(60) NOT NULL,
  started_at timestamptz NOT NULL,
  completed_at timestamptz,
  status varchar(30) NOT NULL,
  recovery_point_seconds integer,
  recovery_time_seconds integer,
  event_replay_verified boolean NOT NULL DEFAULT false,
  tenant_isolation_verified boolean NOT NULL DEFAULT false,
  evidence_references jsonb NOT NULL DEFAULT '[]'::jsonb,
  limitations jsonb NOT NULL DEFAULT '[]'::jsonb,
  synthetic boolean NOT NULL DEFAULT false,
  provenance jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, data_environment, id),
  CONSTRAINT chk_dr_rehearsal_times CHECK (
    (completed_at IS NULL OR completed_at >= started_at)
    AND (recovery_point_seconds IS NULL OR recovery_point_seconds >= 0)
    AND (recovery_time_seconds IS NULL OR recovery_time_seconds >= 0)
  ),
  CONSTRAINT chk_dr_rehearsal_synthetic CHECK (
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
    'disease_monitoring_modules',
    'patient_baselines',
    'patient_monitoring_enrollments',
    'patient_review_signals',
    'patient_review_signal_reviews',
    'connector_recovery_attempts',
    'facility_capacity_snapshots',
    'transfer_episodes',
    'signal_lineage',
    'investigation_lineage',
    'federation_peers',
    'federation_query_receipts',
    'federation_corrections',
    'external_action_transactions',
    'research_cohort_requests',
    'research_dataset_artifacts',
    'governance_datasets',
    'governance_models',
    'governance_evaluation_runs',
    'operational_metrics',
    'disaster_recovery_rehearsals'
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
