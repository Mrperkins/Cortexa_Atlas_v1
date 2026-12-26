import type { PoolClient } from "pg";

/** Keep the archive's full-text index current for every writer. Startup used to
 * be the only place that filled search_vec, so a new or corrected case could not
 * be found until the next restart. Existing rows are only backfilled when empty. */
export async function ensureCaseTextSearch(client: Pick<PoolClient, "query">): Promise<void> {
  await client.query(`ALTER TABLE cases ADD COLUMN IF NOT EXISTS search_vec tsvector`);
  await client.query(`ALTER TABLE cases ADD COLUMN IF NOT EXISTS exposure_record jsonb`);
  await client.query(`
    CREATE OR REPLACE FUNCTION set_case_search_vec() RETURNS trigger AS $$
    BEGIN
      NEW.search_vec := to_tsvector('english',
        COALESCE(NEW.symptoms, '') || ' ' ||
        COALESCE(NEW.dx, '') || ' ' ||
        COALESCE(NEW.presentation, '') || ' ' ||
        COALESCE(NEW.cracked, '') || ' ' ||
        COALESCE(NEW.pearl, '') || ' ' ||
        COALESCE(NEW.country, '') || ' ' ||
        COALESCE(
          (SELECT string_agg(t, ' ') FROM jsonb_array_elements_text(COALESCE(NEW.tags, '[]'::jsonb)) AS t),
          ''
        ) || ' ' ||
        COALESCE(
          (SELECT string_agg(item->>'detail', ' ') FROM jsonb_array_elements(COALESCE(NEW.exposure_record->'items', '[]'::jsonb)) AS item
            WHERE item->>'state' = 'present'),
          ''
        )
      );
      RETURN NEW;
    END;
    $$ LANGUAGE plpgsql
  `);
  await client.query(`DROP TRIGGER IF EXISTS trg_cases_search_vec ON cases`);
  await client.query(`
    CREATE TRIGGER trg_cases_search_vec
    BEFORE INSERT OR UPDATE OF symptoms, dx, presentation, cracked, pearl, country, tags, exposure_record, search_vec ON cases
    FOR EACH ROW EXECUTE FUNCTION set_case_search_vec()
  `);
  // Touching the column runs the trigger, so there is one definition of the text.
  await client.query(`UPDATE cases SET search_vec = NULL WHERE search_vec IS NULL`);
  await client.query(`CREATE INDEX IF NOT EXISTS idx_cases_search_vec ON cases USING gin(search_vec)`);
}
