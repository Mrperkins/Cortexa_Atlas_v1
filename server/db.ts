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
  } catch (err: any) {
    console.error("[db] Startup migration error:", err.message);
  } finally {
    client.release();
  }
}
