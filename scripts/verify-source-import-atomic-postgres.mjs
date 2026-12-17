import assert from "node:assert/strict";
import { buildManualSourceProvenance } from "../shared/source-provenance.ts";
import { applyManualSourceProvenance } from "../server/db/manual-source-provenance.ts";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import pg from "pg";
import ts from "typescript";
import { drizzle } from "drizzle-orm/node-postgres";
import { getTableColumns } from "drizzle-orm";
import { casesTable, caseStudiesTable } from "../shared/schema.ts";
import { importLegacySourceBatch } from "../server/source-import-storage.ts";

if (process.env.ATLAS_SOURCE_IMPORT_TEST_DATABASE !== "true" || !process.env.DATABASE_URL) {
  throw Error("Explicit disposable source-import database required");
}
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const client = await pool.connect(), second = await pool.connect();
const suffix = randomUUID().replaceAll("-", "");
const schema = "atlas_atomic_" + suffix, role = "atlas_import_" + suffix;
const scope = { tenantId: "synthetic-a", dataEnvironment: "synthetic_validation" };
const c = id => ({ id, flag: "XX", loc: "Synthetic place", country: "Synthetic country", symptoms: "Fictional fixture", tags: [], resolved: true, experts: [], timeline: [], license: "CC0-1.0" });
const study = id => ({ id, flag: "XX", loc: "Synthetic place", specialty: "Synthetic", title: "Fictional teaching record", pivot: "Fictional pivot", author: "Synthetic", authorSpec: "Synthetic", date: "unknown", emoji: "CS", tags: [] });
const entry = (id, sid) => {
  const provenance = buildManualSourceProvenance({ license: "CC0-1.0", sourcePubDate: "2014" }, "2026-11-26T14:00:00.000Z");
  return { case: { ...c(id), sourceProvenance: provenance, importedAt: provenance.ingestedAt }, study: sid ? { ...study(sid), sourceProvenance: provenance } : undefined };
};
const source = ts.createSourceFile("storage.ts", readFileSync("server/storage.ts", "utf8"), ts.ScriptTarget.Latest, true);
let storageMethod;
function find(n) { if (ts.isMethodDeclaration(n) && n.name?.getText(source) === "importSourceBatch") storageMethod = n; ts.forEachChild(n, find); }
find(source); assert.ok(storageMethod);
const wrapper = ts.transpileModule("(async function " + storageMethod.getText(source).replace(/^async /, "") + ")", { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
const storageWriter = connection => new Function("db", "importLegacySourceBatch", "getDeploymentScope", "return " + wrapper)(drizzle(connection), importLegacySourceBatch, () => scope);
async function scoped(connection, tenant = scope.tenantId, environment = scope.dataEnvironment) {
  await connection.query(`SET search_path TO ${schema}, public`);
  await connection.query(`SET ROLE ${role}`);
  await connection.query("SELECT set_config('atlas.tenant_id',$1,false), set_config('atlas.data_environment',$2,false)", [tenant, environment]);
}
const count = async table => (await client.query(`SELECT count(*)::int AS n FROM ${table}`)).rows[0].n;
try {
  await client.query(`CREATE SCHEMA ${schema}`);
  await client.query(`SET search_path TO ${schema}, public`);
  // Actual Drizzle columns/NOT NULL constraints, no schema or patient production writes.
  for (const [name, table] of [["cases", casesTable], ["case_studies", caseStudiesTable]]) {
    const columns = Object.values(getTableColumns(table)).map(col => `"${col.name}" ${col.getSQLType()}${col.primary ? " PRIMARY KEY" : col.notNull ? " NOT NULL" : ""}`).join(",");
    await client.query(`CREATE TABLE ${name}(${columns})`);
    // Reuse the application's actual tenant/environment policy SQL rather than a weaker test policy.
    const file = ts.createSourceFile("governance.ts", readFileSync("server/db/command-governance.ts", "utf8"), ts.ScriptTarget.Latest, true);
    const fn = file.statements.find(n => ts.isFunctionDeclaration(n) && n.name?.text === "applyRowLevelSecurity");
    const loop = fn.body.statements.find(ts.isForOfStatement);
    const query = loop.statement.statements[0].expression.expression;
    const sql = query.arguments[0].getText(file);
    const policy = new Function("table", "return " + sql)(name);
    await client.query(policy);
  }
  await applyManualSourceProvenance(client);
  await client.query(`CREATE ROLE ${role} NOLOGIN NOSUPERUSER NOBYPASSRLS`);
  await client.query(`GRANT USAGE ON SCHEMA ${schema} TO ${role}`);
  await client.query(`GRANT SELECT, INSERT ON ALL TABLES IN SCHEMA ${schema} TO ${role}`);
  // Execute the application's actual case notification function/trigger against
  // this disposable schema. LISTEN sees only committed changes.
  const startup = ts.createSourceFile("db.ts", readFileSync("server/db.ts", "utf8"), ts.ScriptTarget.Latest, true);
  const statements = [];
  function notificationSql(n) {
    if (ts.isNoSubstitutionTemplateLiteral(n) && (n.text.includes("CREATE OR REPLACE FUNCTION notify_case_change()") || n.text.includes("CREATE TRIGGER trg_cases_notify"))) statements.push(n.text);
    ts.forEachChild(n, notificationSql);
  }
  notificationSql(startup); assert.equal(statements.length, 2);
  for (const statement of statements) await client.query(statement);
  const notifications = [];
  second.on("notification", message => { if (message.channel === "cortexa_events") notifications.push(JSON.parse(message.payload)); });
  await second.query("LISTEN cortexa_events");
  const drainNotifications = () => new Promise(resolve => setTimeout(resolve, 40));
  await scoped(client); await scoped(second);
  const actualRole = (await client.query("SELECT rolsuper,rolbypassrls FROM pg_roles WHERE rolname=current_user")).rows[0];
  assert.deepEqual(actualRole, { rolsuper: false, rolbypassrls: false });
  const run = storageWriter(client);

  // Second entry fails its actual study constraint, after the first case/study staged.
  const bad = [entry("SYN-FIRST", "CS-FIRST"), entry("SYN-SECOND", "CS-SECOND")];
  bad[1].study.title = null;
  await assert.rejects(run(bad));
  assert.equal(await count("cases"), 0); assert.equal(await count("case_studies"), 0);
  await drainNotifications(); assert.equal(notifications.length, 0, "rollback emits no case notification");
  const good = [entry("SYN-FIRST", "CS-FIRST"), entry("SYN-SECOND", "CS-SECOND")];
  assert.equal((await run(good)).imported.length, 2, "retry after rollback saves both pairs");
  await drainNotifications(); assert.deepEqual(notifications.map(n => n.id).sort(), ["SYN-FIRST", "SYN-SECOND"]);
  assert.ok(notifications.every(n => n.tenantId === scope.tenantId && n.dataEnvironment === scope.dataEnvironment));
  assert.equal(await count("cases"), 2); assert.equal(await count("case_studies"), 2);
  for (const table of ["cases", "case_studies"]) assert.ok((await client.query(`SELECT source_provenance FROM ${table}`)).rows.every(r => r.source_provenance.attestation === "unverified" && r.source_provenance.publication.value === "2014"));
  assert.equal((await run(good)).duplicateCount, 2);
  assert.equal(await count("case_studies"), 2, "replay creates no extra studies");

  // A pre-existing study identifier collision is an error, never silently skipped.
  await assert.rejects(run([entry("SYN-COLLISION", "CS-FIRST")]));
  assert.equal(await count("cases"), 2);
  await drainNotifications(); assert.equal(notifications.length, 2, "study collision emits no case notification");
  const duplicate = [entry("SYN-INBATCH", "CS-INBATCH"), entry("SYN-INBATCH", "CS-UNUSED")];
  const duplicateResult = await run(duplicate);
  assert.equal(duplicateResult.imported.length, 1); assert.equal(duplicateResult.duplicateCount, 1);
  assert.equal(await count("case_studies"), 3);

  // Two physical connections race on the same case: only the winner gets a study.
  const results = await Promise.all([
    run([entry("SYN-CONCURRENT", "CS-WINNER-A")]),
    storageWriter(second)([entry("SYN-CONCURRENT", "CS-WINNER-B")]),
  ]);
  assert.equal(results.reduce((n,r) => n + r.imported.length, 0), 1);
  assert.equal(results.reduce((n,r) => n + r.duplicateCount + r.conflictCount, 0), 1);
  assert.equal(await count("cases"), 4); assert.equal(await count("case_studies"), 4);

  // Force RLS with another tenant and environment; a forged service scope cannot write.
  await scoped(second, "synthetic-b");
  assert.equal((await second.query("SELECT count(*)::int AS n FROM cases")).rows[0].n, 0);
  await assert.rejects(importLegacySourceBatch(drizzle(second), [entry("SYN-FORGED", "CS-FORGED")], scope));
  await scoped(second, scope.tenantId, "development");
  assert.equal((await second.query("SELECT count(*)::int AS n FROM case_studies")).rows[0].n, 0);
  await assert.rejects(importLegacySourceBatch(drizzle(second), [entry("SYN-ENV", "CS-ENV")], scope));
  // Unknown session context is denial, and a failed transaction does not poison reuse.
  await scoped(second, "", "");
  await assert.rejects(importLegacySourceBatch(drizzle(second), [entry("SYN-UNKNOWN", "CS-UNKNOWN")], scope));
  await scoped(second);
  assert.equal((await importLegacySourceBatch(drizzle(second), [entry("SYN-RECOVERY", "CS-RECOVERY")], scope)).imported.length, 1);
  assert.equal(await count("cases"), 5); assert.equal(await count("case_studies"), 5);
  assert.deepEqual(await run([]), { imported: [], duplicateCount: 0, conflictCount: 0 });
  console.log("Atomic source batch PostgreSQL passed actual storage wrapper, second-study rollback, safe retry/replay, study collision rollback, actual case-notification commit/rollback, within-batch duplicates, two-connection single-pair concurrency, actual forced RLS under NOSUPERUSER/NOBYPASSRLS, cross-tenant/environment/unknown-context denial and connection recovery. Synthetic fixtures only; not source-rights, publisher jobs, full HTTP auth or historical repair evidence.");
} finally {
  await second.query("RESET ROLE"); await second.query("SET search_path TO public"); second.release();
  await client.query("RESET ROLE"); await client.query("SET search_path TO public");
  await client.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
  await client.query(`DROP ROLE IF EXISTS ${role}`); client.release(); await pool.end();
}
