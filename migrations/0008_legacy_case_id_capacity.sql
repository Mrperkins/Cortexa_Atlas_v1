-- Preserve deterministic external IDs without truncating or rewriting records.
-- Forward-compatible rollback: disable/revert the importing application while
-- retaining wider columns; never narrow columns containing source identifiers.
DO $$
DECLARE
  target record;
  relation regclass;
  column_type text;
  type_modifier integer;
BEGIN
  FOR target IN SELECT * FROM (VALUES
    ('cases', 'id'),
    ('similarity_index', 'case_id'),
    ('similarity_index', 'similar_case_id'),
    ('case_promotion_scores', 'case_id')
  ) AS targets(table_name, column_name)
  LOOP
    relation := to_regclass(format('%I.%I', current_schema(), target.table_name));
    IF relation IS NULL THEN CONTINUE; END IF;
    SELECT t.typname, a.atttypmod INTO column_type, type_modifier
      FROM pg_attribute a JOIN pg_type t ON t.oid = a.atttypid
      WHERE a.attrelid = relation AND a.attname = target.column_name AND NOT a.attisdropped;
    IF NOT FOUND THEN RAISE EXCEPTION 'legacy_case_id_column_missing'; END IF;
    IF column_type = 'varchar' AND type_modifier > 0 AND type_modifier < 164 THEN
      EXECUTE format('ALTER TABLE %s ALTER COLUMN %I TYPE varchar(160)', relation, target.column_name);
    ELSIF column_type = 'text' OR (column_type = 'varchar' AND (type_modifier = -1 OR type_modifier >= 164)) THEN
      -- Text or an already wider identifier is compatible; never shrink it.
      CONTINUE;
    ELSE
      RAISE EXCEPTION 'legacy_case_id_type_requires_review';
    END IF;
  END LOOP;
END $$;
