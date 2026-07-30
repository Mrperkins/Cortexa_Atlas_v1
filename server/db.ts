import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "@shared/schema";
import { applyCommandFoundation } from "./db/command-foundation";
import { applyCommandGovernance } from "./db/command-governance";
import { applyCommandClinicalCore } from "./db/command-clinical-core";
import { applyCommandContinuousWorkflow } from "./db/command-continuous-workflow";
import { applyCommandLongitudinalEnterprise } from "./db/command-longitudinal-enterprise";
import { getRuntimeInfo } from "./safety/truth";
import { postgresScopeOptions } from "./security/deployment-scope";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL must be set");
}

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  options: postgresScopeOptions(),
});

export const db = drizzle(pool, { schema });

export async function runStartupMigrations() {
  const client = await pool.connect();
  try {
    await client.query(`CREATE EXTENSION IF NOT EXISTS vector`);
    console.log("[db] pgvector extension ready");
    await applyCommandFoundation(client);
    await applyCommandGovernance(client);
    await applyCommandClinicalCore(client);
    await applyCommandContinuousWorkflow(client);
    await applyCommandLongitudinalEnterprise(client);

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

    // Migrate embedding column to 1024 dims (Voyage AI voyage-medical-2)
    const embColCheck = await client.query(`
      SELECT a.atttypmod
      FROM pg_attribute a
      JOIN pg_class c ON c.oid = a.attrelid
      WHERE c.relname = 'cases' AND a.attname = 'embedding' AND NOT a.attisdropped
    `);
    if (embColCheck.rows.length > 0) {
      const dim = (embColCheck.rows[0].atttypmod as number) - 4;
      if (dim !== 1024) {
        await client.query(`ALTER TABLE cases DROP COLUMN embedding`);
        await client.query(`DROP INDEX IF EXISTS idx_cases_embedding_ivfflat`);
        await client.query(`DROP INDEX IF EXISTS idx_cases_embedding_hnsw`);
        console.log(`[db] Dropped old embedding column (dim=${dim}), migrating to 1024`);
      }
    } else {
      await client.query(`DROP INDEX IF EXISTS idx_cases_embedding_ivfflat`);
      await client.query(`DROP INDEX IF EXISTS idx_cases_embedding_hnsw`);
    }
    await client.query(`ALTER TABLE cases ADD COLUMN IF NOT EXISTS embedding vector(1024)`);
    console.log("[db] embedding vector(1024) column ready");

    await client.query(`CREATE INDEX IF NOT EXISTS idx_cases_search_vec ON cases USING gin(search_vec)`);

    // HNSW index — better recall and performance than IVFFlat, no minimum row count required
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_cases_embedding_hnsw
      ON cases USING hnsw (embedding vector_cosine_ops)
      WITH (m = 16, ef_construction = 64)
    `);
    console.log("[db] HNSW index ready");

    await client.query(`ALTER TABLE alerts ADD COLUMN IF NOT EXISTS confirmed boolean DEFAULT false`);
    await client.query(`ALTER TABLE cases ADD COLUMN IF NOT EXISTS source_network varchar(50) DEFAULT 'cortexa'`);
    await client.query(`ALTER TABLE cases ADD COLUMN IF NOT EXISTS platform_suggested_dx text`);

    // Phase 2: point-of-care trajectory capture
    await client.query(`ALTER TABLE cases ADD COLUMN IF NOT EXISTS trajectory_steps jsonb DEFAULT '[]'::jsonb`);
    await client.query(`ALTER TABLE cases ADD COLUMN IF NOT EXISTS trajectory_text text`);
    await client.query(`ALTER TABLE cases ADD COLUMN IF NOT EXISTS session_ref varchar(80)`);
    await client.query(`ALTER TABLE cases ADD COLUMN IF NOT EXISTS origin varchar(20) DEFAULT 'literature'`);
    await client.query(`ALTER TABLE cases ADD COLUMN IF NOT EXISTS license varchar(40) DEFAULT 'UNKNOWN'`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_cases_session_ref ON cases(session_ref)`);

    await client.query(`CREATE INDEX IF NOT EXISTS idx_similarity_case_id ON similarity_index(case_id, combined_score DESC)`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_similarity_similar_id ON similarity_index(similar_case_id)`);

    // CDC triggers — fire pg_notify on case/alert changes so LISTEN clients receive events
    await client.query(`
      CREATE OR REPLACE FUNCTION notify_case_change() RETURNS trigger AS $$
      DECLARE payload jsonb;
      BEGIN
        IF TG_OP = 'INSERT' THEN
          payload := jsonb_build_object(
            'type', 'case:new',
            'id', NEW.id,
            'tenantId', NEW.tenant_id,
            'dataEnvironment', NEW.data_environment
          );
        ELSIF TG_OP = 'UPDATE' AND OLD.resolved = false AND NEW.resolved = true THEN
          payload := jsonb_build_object(
            'type', 'case:resolved',
            'id', NEW.id,
            'tenantId', NEW.tenant_id,
            'dataEnvironment', NEW.data_environment
          );
        ELSE
          RETURN NEW;
        END IF;
        PERFORM pg_notify('cortexa_events', payload::text);
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
    `);
    await client.query(`DROP TRIGGER IF EXISTS trg_cases_notify ON cases`);
    await client.query(`
      CREATE TRIGGER trg_cases_notify
      AFTER INSERT OR UPDATE ON cases
      FOR EACH ROW EXECUTE FUNCTION notify_case_change()
    `);

    await client.query(`
      CREATE OR REPLACE FUNCTION notify_alert_insert() RETURNS trigger AS $$
      BEGIN
        PERFORM pg_notify('cortexa_events',
          jsonb_build_object(
            'type', 'alert:new',
            'id', NEW.id,
            'tenantId', NEW.tenant_id,
            'dataEnvironment', NEW.data_environment
          )::text
        );
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
    `);
    await client.query(`DROP TRIGGER IF EXISTS trg_alerts_notify ON alerts`);
    await client.query(`
      CREATE TRIGGER trg_alerts_notify
      AFTER INSERT ON alerts
      FOR EACH ROW EXECUTE FUNCTION notify_alert_insert()
    `);

    console.log("[db] CDC triggers ready");
  } catch (err: any) {
    console.error("[db] Startup migration error:", err.message);
    const environment = getRuntimeInfo().dataEnvironment;
    if (environment === "production" || environment === "staging") throw err;
  } finally {
    client.release();
  }
}
