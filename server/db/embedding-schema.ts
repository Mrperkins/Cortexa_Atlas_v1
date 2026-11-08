import type { PoolClient } from "pg";
import { EMBED_DIM } from "../embedding-client.ts";

export class EmbeddingSchemaMismatchError extends Error {
  readonly code = "ATLAS_EMBEDDING_SCHEMA_MIGRATION_REQUIRED";
  constructor(actualType: string) {
    super(`ATLAS_EMBEDDING_SCHEMA_MIGRATION_REQUIRED: expected vector(${EMBED_DIM}), found ${actualType}. Use a reviewed additive migration; startup will not replace stored embeddings.`);
    this.name = "EmbeddingSchemaMismatchError";
  }
}

// Bootstrap only the existing model/index contract. Never drop or reinterpret an
// existing column. pgvector's atttypmod is the dimension itself (no -4 offset).
export async function ensureCaseEmbeddingSchema(client: Pick<PoolClient, "query">): Promise<void> {
  await client.query("BEGIN");
  try {
    // Serialize schema checks/creation with other startup processes and DDL.
    await client.query("LOCK TABLE cases IN SHARE ROW EXCLUSIVE MODE");
    const inspect = () => client.query<{ atttypmod: number; is_vector: boolean; actual_type: string }>(`
      SELECT a.atttypmod,
        a.atttypid = 'vector'::regtype AS is_vector,
        format_type(a.atttypid, a.atttypmod) AS actual_type
      FROM pg_attribute a
      WHERE a.attrelid = 'cases'::regclass
        AND a.attname = 'embedding' AND NOT a.attisdropped
    `);
    let column = (await inspect()).rows[0];
    if (!column) {
      await client.query(`ALTER TABLE cases ADD COLUMN IF NOT EXISTS embedding vector(${EMBED_DIM})`);
      column = (await inspect()).rows[0];
    }
    if (!column || column.is_vector !== true || column.atttypmod !== EMBED_DIM) {
      throw new EmbeddingSchemaMismatchError(column?.actual_type ?? "missing embedding column");
    }
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_cases_embedding_hnsw
      ON cases USING hnsw (embedding vector_cosine_ops)
      WITH (m = 16, ef_construction = 64)
    `);
    await client.query("COMMIT");
  } catch (error) {
    // Preserve the original failure if the connection also fails during cleanup.
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  }
}
