import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { ensureCaseEmbeddingSchema, EmbeddingSchemaMismatchError } from "../server/db/embedding-schema.ts";

if (process.env.ATLAS_EMBEDDING_TEST_DATABASE !== "true" || !process.env.DATABASE_URL) {
  throw new Error("Explicit disposable ATLAS_EMBEDDING_TEST_DATABASE=true and DATABASE_URL required");
}
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const client = await pool.connect();
const schemas = [];
try {
  await client.query("CREATE EXTENSION IF NOT EXISTS vector");
  for (const fixture of ["correct", "absent", "mismatch", "nonvector", "unbounded"]) {
    const schema = "atlas_emb_" + randomUUID().replaceAll("-", ""); schemas.push(schema);
    await client.query(`CREATE SCHEMA ${schema}`);
    await client.query(`SET search_path TO ${schema}, public`);
    const column = { correct: "vector(1024)", mismatch: "vector(768)", nonvector: "integer", unbounded: "vector" }[fixture];
    await client.query(`CREATE TABLE cases (id text PRIMARY KEY${column ? `, embedding ${column}` : ""})`);
    if (fixture === "correct") {
      const vector = JSON.stringify([1, ...Array(1023).fill(0)]);
      await client.query("INSERT INTO cases VALUES ('synthetic-preserved', $1::vector)", [vector]);
      const before = (await client.query("SELECT embedding::text AS value FROM cases")).rows;
      const typmod = (await client.query("SELECT atttypmod FROM pg_attribute WHERE attrelid='cases'::regclass AND attname='embedding'")).rows[0].atttypmod;
      assert.equal(typmod, 1024, "Real pgvector metadata must not subtract four bytes");
      await ensureCaseEmbeddingSchema(client);
      const index = (await client.query("SELECT 'idx_cases_embedding_hnsw'::regclass::oid AS oid")).rows[0].oid;
      await ensureCaseEmbeddingSchema(client);
      assert.deepEqual((await client.query("SELECT embedding::text AS value FROM cases")).rows, before);
      assert.equal((await client.query("SELECT 'idx_cases_embedding_hnsw'::regclass::oid AS oid")).rows[0].oid, index);
    } else if (fixture === "absent") {
      await client.query("INSERT INTO cases VALUES ('synthetic-existing-row')");
      await ensureCaseEmbeddingSchema(client);
      assert.deepEqual((await client.query("SELECT id, embedding FROM cases")).rows, [{ id: "synthetic-existing-row", embedding: null }]);
    } else {
      await client.query("INSERT INTO cases (id) VALUES ('synthetic-preserved')");
      await assert.rejects(ensureCaseEmbeddingSchema(client), EmbeddingSchemaMismatchError);
      assert.equal((await client.query("SELECT count(*)::int AS count FROM cases")).rows[0].count, 1);
      assert.equal((await client.query("SELECT format_type(atttypid,atttypmod) AS type FROM pg_attribute WHERE attrelid='cases'::regclass AND attname='embedding'")).rows[0].type, column);
    }
  }
  console.log("Real pgvector preservation passed (typmod, repeat startup, stable index/data, absent column, mismatch/nonvector/unbounded rollback).");
} finally {
  await client.query("SET search_path TO public");
  for (const schema of schemas) await client.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
  client.release(); await pool.end();
}
