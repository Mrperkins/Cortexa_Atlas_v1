-- Old generated reviews have no evidence revision. Retain their stored flags
-- until reconciliation can archive the prior state and open a versioned review.
ALTER TABLE alerts
  ADD COLUMN IF NOT EXISTS evidence_revision integer,
  ADD COLUMN IF NOT EXISTS review_history jsonb NOT NULL DEFAULT '[]'::jsonb;
