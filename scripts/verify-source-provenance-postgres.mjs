import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { getTableColumns, eq } from "drizzle-orm";
import { casesTable, caseStudiesTable } from "../shared/schema.ts";
import { buildManualSourceProvenance } from "../shared/source-provenance.ts";
import { importLegacySourceBatch } from "../server/source-import-storage.ts";
import { applyManualSourceProvenance, ManualSourceProvenanceMigrationError } from "../server/db/manual-source-provenance.ts";

if (process.env.ATLAS_SOURCE_IMPORT_TEST_DATABASE !== "true" || !process.env.DATABASE_URL) throw Error("Explicit disposable source-import database required");
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL }), client = await pool.connect(), schemas = [];
const scope = { tenantId: "synthetic-provenance", dataEnvironment: "synthetic_validation" };
const importedAt = "2026-11-26T14:00:00.000Z";
try {
  for (const fixture of ["legacy", "failure"]) {
    const name = "atlas_provenance_" + randomUUID().replaceAll("-", ""); schemas.push(name);
    await client.query(`CREATE SCHEMA ${name}`); await client.query(`SET search_path TO ${name}, public`);
    for (const [tableName, table] of [["cases", casesTable], ["case_studies", caseStudiesTable]]) {
      const columns = Object.values(getTableColumns(table)).filter(c => c.name !== "source_provenance").map(c => `"${c.name}" ${c.getSQLType()}${c.primary ? " PRIMARY KEY" : ""}`).join(",");
      await client.query(`CREATE TABLE ${tableName}(${columns})`);
      await client.query(`INSERT INTO ${tableName}(id,source) VALUES('SYN-OLD','Unverified legacy wording')`);
    }
    if (fixture === "failure") {
      // Unsupported pre-existing metadata type must fail, roll back the first
      // table's change and never record an applied migration.
      await client.query("ALTER TABLE case_studies ADD COLUMN source_provenance text");
      await assert.rejects(applyManualSourceProvenance(client), ManualSourceProvenanceMigrationError);
      assert.equal((await client.query("SELECT count(*)::int AS n FROM information_schema.columns WHERE table_schema=current_schema() AND table_name='cases' AND column_name='source_provenance'")).rows[0].n, 0);
      assert.equal((await client.query("SELECT count(*)::int AS n FROM atlas_schema_migrations")).rows[0].n, 0);
      assert.equal((await client.query("SELECT count(*)::int AS n FROM cases")).rows[0].n, 1);
      continue;
    }
    assert.equal(await applyManualSourceProvenance(client), "applied");
    assert.equal(await applyManualSourceProvenance(client), "already_applied");
    for (const tableName of ["cases", "case_studies"]) {
      assert.deepEqual((await client.query(`SELECT id,source,source_provenance FROM ${tableName} WHERE id='SYN-OLD'`)).rows,
        [{ id: "SYN-OLD", source: "Unverified legacy wording", source_provenance: null }], "no guessed historical provenance or date backfill");
      // Old writers remain compatible after additive migration.
      await client.query(`INSERT INTO ${tableName}(id,source) VALUES('SYN-OLD-CLIENT','Declared legacy source')`);
      assert.equal((await client.query(`SELECT source_provenance FROM ${tableName} WHERE id='SYN-OLD-CLIENT'`)).rows[0].source_provenance, null);
    }
    const provenance = buildManualSourceProvenance({ license: "CC0-1.0", sourcePubDate: "2014-01-01", pubDate: "2015-01-01", date: "2026-11-25" }, importedAt);
    const c = { id: "SYN-NEW", flag: "XX", loc: "Fictional", country: "Fictional", symptoms: "Fictional fixture", tags: [], resolved: true,
      experts: [], timeline: [], sourceProvenance: provenance, importedAt };
    const study = { id: "CS-SYN-NEW", flag: "XX", loc: "Fictional", specialty: "Fictional", title: "Synthetic only", pivot: "Synthetic only",
      author: "Synthetic", authorSpec: "Synthetic", date: "Unknown", emoji: "CS", tags: [], sourceProvenance: provenance };
    const db = drizzle(client);
    assert.equal((await importLegacySourceBatch(db, [{ case: c, study }], scope)).imported.length, 1);
    const caseRows = await db.select().from(casesTable).where(eq(casesTable.id, c.id));
    const studyRows = await db.select().from(caseStudiesTable).where(eq(caseStudiesTable.id, study.id));
    assert.deepEqual(caseRows[0].sourceProvenance, provenance); assert.deepEqual(studyRows[0].sourceProvenance, provenance);
    assert.equal(caseRows[0].source, null); assert.equal(studyRows[0].source, null);
    assert.equal(caseRows[0].importedAt.toISOString(), importedAt);
    assert.equal((await importLegacySourceBatch(db, [{ case: c, study }], scope)).duplicateCount, 1);
    await assert.rejects(client.query("UPDATE cases SET source_provenance=$1::jsonb WHERE id=$2", [JSON.stringify({ ...provenance, attestation: "clinician_verified" }), c.id]));
    await assert.rejects(client.query("UPDATE case_studies SET source_provenance='{}'::jsonb WHERE id=$1", [study.id]));
    assert.deepEqual((await client.query("SELECT source_provenance FROM cases WHERE id=$1", [c.id])).rows[0].source_provenance, provenance);
    assert.equal((await client.query("SELECT count(*)::int AS n FROM atlas_schema_migrations")).rows[0].n, 1);
  }
  console.log("Manual source provenance PostgreSQL passed checked nullable upgrade/repeat/history, unchanged historical source/null provenance, old-writer compatibility, actual atomic case/study metadata and ingestion timestamp round-trip/replay, denied forged verification/missing markers, and unsupported-type transactional rollback. No source rights or historical truth invented; synthetic disposable records only.");
} finally {
  await client.query("SET search_path TO public"); for (const name of schemas) await client.query(`DROP SCHEMA IF EXISTS ${name} CASCADE`);
  client.release(); await pool.end();
}
