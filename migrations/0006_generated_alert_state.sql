-- Keep retired generated alerts and their reviews available for audit.
ALTER TABLE alerts ADD COLUMN IF NOT EXISTS generated_active boolean;
