import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "@shared/schema";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL must be set");
}

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
});

export const db = drizzle(pool, { schema });

export async function runStartupMigrations() {
  const client = await pool.connect();
  try {
    const cols = await client.query(
      `SELECT column_name FROM information_schema.columns WHERE table_name = 'cases' AND column_name = 'ontology'`
    );
    if (cols.rows.length === 0) {
      console.log("[db] Adding missing 'ontology' column to cases table...");
      await client.query(`ALTER TABLE cases ADD COLUMN IF NOT EXISTS ontology jsonb`);
      console.log("[db] 'ontology' column added successfully");
    }

    await client.query(`ALTER TABLE cases ADD COLUMN IF NOT EXISTS search_vec tsvector`);

    const nullCount = await client.query(`SELECT COUNT(*) AS cnt FROM cases WHERE search_vec IS NULL`);
    if (Number(nullCount.rows[0]?.cnt) > 0) {
      console.log(`[db] Backfilling search_vec for ${nullCount.rows[0].cnt} cases...`);
      await client.query(`
        UPDATE cases SET search_vec = to_tsvector('english',
          COALESCE(symptoms, '') || ' ' ||
          COALESCE(dx, '') || ' ' ||
          COALESCE(presentation, '') || ' ' ||
          COALESCE(cracked, '') || ' ' ||
          COALESCE(pearl, '') || ' ' ||
          COALESCE(country, '') || ' ' ||
          COALESCE(
            (SELECT string_agg(t, ' ') FROM jsonb_array_elements_text(COALESCE(tags, '[]'::jsonb)) AS t),
            ''
          )
        )
        WHERE search_vec IS NULL
      `);
      console.log("[db] search_vec backfill complete");
    }

    await client.query(`CREATE INDEX IF NOT EXISTS idx_cases_search_vec ON cases USING gin(search_vec)`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_similarity_case_id ON similarity_index(case_id, combined_score DESC)`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_similarity_similar_id ON similarity_index(similar_case_id)`);
  } catch (err: any) {
    console.error("[db] Startup migration error:", err.message);
  } finally {
    client.release();
  }
}
