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
    await client.query(`CREATE EXTENSION IF NOT EXISTS vector`);
    console.log("[db] pgvector extension ready");

    const cols = await client.query(
      `SELECT column_name FROM information_schema.columns WHERE table_name = 'cases' AND column_name = 'ontology'`
    );
    if (cols.rows.length === 0) {
      await client.query(`ALTER TABLE cases ADD COLUMN IF NOT EXISTS ontology jsonb`);
      console.log("[db] 'ontology' column added");
    }

    await client.query(`ALTER TABLE cases ADD COLUMN IF NOT EXISTS search_vec tsvector`);

    const nullFts = await client.query(`SELECT COUNT(*) AS cnt FROM cases WHERE search_vec IS NULL`);
    if (Number(nullFts.rows[0]?.cnt) > 0) {
      console.log(`[db] Backfilling search_vec for ${nullFts.rows[0].cnt} cases...`);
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

    await client.query(`ALTER TABLE cases ADD COLUMN IF NOT EXISTS embedding vector(256)`);
    console.log("[db] embedding vector(256) column ready");

    await client.query(`CREATE INDEX IF NOT EXISTS idx_cases_search_vec ON cases USING gin(search_vec)`);

    const embCnt = await client.query(`SELECT COUNT(*) AS cnt FROM cases WHERE embedding IS NOT NULL`);
    if (Number(embCnt.rows[0]?.cnt) >= 100) {
      await client.query(`
        CREATE INDEX IF NOT EXISTS idx_cases_embedding_ivfflat
        ON cases USING ivfflat (embedding vector_cosine_ops)
        WITH (lists = 50)
      `);
      console.log("[db] IVFFlat index ready");
    }

    await client.query(`CREATE INDEX IF NOT EXISTS idx_similarity_case_id ON similarity_index(case_id, combined_score DESC)`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_similarity_similar_id ON similarity_index(similar_case_id)`);
  } catch (err: any) {
    console.error("[db] Startup migration error:", err.message);
  } finally {
    client.release();
  }
}

export async function rebuildIVFFlatIfReady(): Promise<void> {
  const client = await pool.connect();
  try {
    const result = await client.query(`SELECT COUNT(*) AS cnt FROM cases WHERE embedding IS NOT NULL`);
    const cnt = Number(result.rows[0]?.cnt || 0);
    if (cnt >= 100) {
      await client.query(`
        CREATE INDEX IF NOT EXISTS idx_cases_embedding_ivfflat
        ON cases USING ivfflat (embedding vector_cosine_ops)
        WITH (lists = 50)
      `);
      console.log(`[db] IVFFlat index (re)built for ${cnt} embeddings`);
    }
  } catch (err: any) {
    console.error("[db] IVFFlat rebuild error:", err.message);
  } finally {
    client.release();
  }
}
