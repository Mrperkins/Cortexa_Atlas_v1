import assert from "node:assert/strict";
import { ensureCaseEmbeddingSchema, EmbeddingSchemaMismatchError } from "./embedding-schema.ts";

function fixture(type: string | null = "vector(1024)", failIndex = false) {
  const statements: string[] = [];
  let exists = type !== null;
  const client = { query: async (sql: string) => {
    const normalized = sql.replace(/\s+/g, " ").trim(); statements.push(normalized);
    if (normalized.startsWith("SELECT a.atttypmod")) return { rows: exists ? [{
      atttypmod: type === "vector(768)" ? 768 : type === "vector" ? -1 : 1024,
      is_vector: type !== "integer", actual_type: type ?? "vector(1024)",
    }] : [] };
    if (normalized.startsWith("ALTER TABLE")) exists = true;
    if (failIndex && normalized.startsWith("CREATE INDEX")) throw new Error("synthetic index failure");
    return { rows: [] };
  } };
  return { client: client as any, statements };
}
for (const type of ["vector(1024)", null]) {
  const f = fixture(type);
  await ensureCaseEmbeddingSchema(f.client); await ensureCaseEmbeddingSchema(f.client);
  assert.equal(f.statements.filter(s => s.startsWith("ALTER TABLE")).length, type === null ? 1 : 0);
  assert.equal(f.statements.filter(s => s === "COMMIT").length, 2);
  assert.equal(f.statements.some(s => /DROP|TRUNCATE|DELETE/.test(s)), false);
}
for (const type of ["vector(768)", "vector", "integer"]) {
  const f = fixture(type);
  await assert.rejects(ensureCaseEmbeddingSchema(f.client), EmbeddingSchemaMismatchError);
  assert.equal(f.statements.at(-1), "ROLLBACK");
  assert.equal(f.statements.some(s => /ALTER TABLE|CREATE INDEX|DROP/.test(s)), false);
}
const f = fixture("vector(1024)", true);
await assert.rejects(ensureCaseEmbeddingSchema(f.client), /synthetic index failure/);
assert.equal(f.statements.at(-1), "ROLLBACK");
assert.equal(f.statements.includes("COMMIT"), false);
console.log("Embedding schema tests passed (correct/absent/mismatched/unbounded/nonvector, repeat startup and rollback; no DB).");
