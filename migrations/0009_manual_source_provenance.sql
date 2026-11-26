-- Nullable additive metadata only. Do not infer or backfill historical sources,
-- publication times, rights, patient facts or source verification.
DO $$
DECLARE table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['cases', 'case_studies'] LOOP
    IF to_regclass(format('%I.%I', current_schema(), table_name)) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS source_provenance jsonb', table_name);
      EXECUTE format('ALTER TABLE %I ADD CONSTRAINT %I CHECK (
        source_provenance IS NULL OR (
          jsonb_typeof(source_provenance) = ''object''
          AND source_provenance->''schemaVersion'' = ''1''::jsonb
          AND source_provenance->>''origin'' = ''legacy_manual_import''
          AND source_provenance->>''attestation'' = ''unverified''
          AND source_provenance->>''rightsVerification'' = ''not_verified''
        ) IS TRUE
      )', table_name, table_name || '_manual_source_provenance_check');
    END IF;
  END LOOP;
END;
$$;
-- Application rollback retains these nullable columns and all recorded metadata.
-- Never delete provenance or restore invented publisher/date fallbacks.
