import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import pg from "pg";
import ts from "typescript";

const url = new URL(process.env.DATABASE_URL ?? "postgres://missing.invalid");
assert.equal(process.env.ATLAS_GENERATED_ALERTS_TEST_DATABASE, "true");
assert.equal(url.hostname, "127.0.0.1");
assert.equal(url.pathname, "/atlas_wave2");

const schema = `alert_fixture_${randomUUID().replaceAll("-", "")}`;
const client = new pg.Client({ connectionString: url.href });
await client.connect();
let appDb;
const originalNow = Date.now;
try {
  await client.query(`CREATE SCHEMA ${schema}`);
  await client.query(`SET search_path TO ${schema}`);
  await client.query(`
    CREATE TABLE alerts (
      id varchar(20) PRIMARY KEY, tenant_id text NOT NULL, data_environment text NOT NULL,
      conf integer, dx text, loc text NOT NULL, flag text NOT NULL, ago text NOT NULL,
      case_id text NOT NULL, type text NOT NULL, doc_name text, matched_case_id text,
      confirmed boolean NOT NULL DEFAULT false
    );
    CREATE TABLE cases (
      id text PRIMARY KEY, tenant_id text NOT NULL, data_environment text NOT NULL,
      flag text NOT NULL, loc text NOT NULL, country text NOT NULL, tags jsonb NOT NULL,
      dx text, resolved boolean NOT NULL DEFAULT false, source text, cracked_by text,
      experts jsonb NOT NULL DEFAULT '[]', symptoms text NOT NULL DEFAULT 'Synthetic fixture',
      embedding text, pmid text, source_url text, presentation text, exposure_record jsonb
    );
    CREATE TABLE similarity_index (
      case_id text, similar_case_id text, combined_score real,
      tenant_id text NOT NULL, data_environment text NOT NULL,
      tag_score real DEFAULT 0, dx_score real DEFAULT 0, computed_at timestamptz DEFAULT now()
    );
    INSERT INTO alerts (id, tenant_id, data_environment, conf, loc, flag, ago, case_id, type, matched_case_id, confirmed)
      VALUES ('SYN-A-001','fixture','development',91,'South','XX','2m','SYN-A','match','SYN-B',true),
             ('legacy-other','fixture','development',67,'South','XX','3h','SYN-B','match','SYN-A',false);
    INSERT INTO cases (id, tenant_id, data_environment, flag, loc, country, tags, dx) VALUES
      ('SYN-A','fixture','development','XX','North','North','["ALPHA","BETA","GAMMA"]','Synthetic hypothesis'),
      ('SYN-B','fixture','development','XX','South','South','["ALPHA","BETA","DELTA"]','Synthetic hypothesis alternative'),
      ('SYN-C','fixture','development','XX','West','West','[]','Other fixture'),
      ('SYN-D','fixture','development','XX','East','East','[]','Other fixture'),
      ('SYN-OTHER','other','development','XX','East','East','["ALPHA","BETA","GAMMA"]','Synthetic hypothesis');
    INSERT INTO similarity_index (case_id, similar_case_id, combined_score, tenant_id, data_environment) VALUES
      ('SYN-A','SYN-B',0.76,'fixture','development'),
      ('SYN-C','SYN-D',0.52,'fixture','development'),
      ('SYN-A','SYN-OTHER',0.99,'fixture','development'),
      ('SYN-A','SYN-B',0.99,'other','development');
  `);

  process.env.PGOPTIONS = `-c search_path=${schema}`;
  process.env.ATLAS_TENANT_ID = "fixture";
  process.env.ATLAS_DATA_ENVIRONMENT = "development";
  const { applyGeneratedAlertState } = await import("../server/db/generated-alerts.ts");
  await applyGeneratedAlertState(client);
  await applyGeneratedAlertState(client);
  const { db } = await import("../server/db.ts");
  appDb = db;
  const { generateCaseAlerts } = await import("../server/matching.ts");
  const { storage } = await import("../server/storage.ts");

  let now = originalNow();
  Date.now = () => now;
  async function refresh() {
    now += 16_000;
    await generateCaseAlerts();
    return storage.getAlerts();
  }
  const first = await refresh();
  const pair = first.find(row => row.similarityScore === 76);
  assert.ok(pair?.id.startsWith("MATCH-"));
  assert.equal(pair.ago, "unknown");
  assert.equal(pair.evidenceRevision, 1);
  assert.ok(first.some(row => row.id === "legacy-other" && row.ago === "3h"));
  assert.equal(first.filter(row => row.id.startsWith("MATCH-")).length, 2);
  assert.ok(!first.some(row => row.id === "SYN-A-001"));
  const dashboard = ts.createSourceFile("dashboard.tsx", readFileSync(new URL("../client/src/pages/dashboard.tsx", import.meta.url), "utf8"),
    ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const tickerNode = dashboard.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === "buildTickerData");
  assert.ok(tickerNode);
  const tickerJs = ts.transpileModule(`(${tickerNode.getText(dashboard)})`, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  }).outputText;
  const ticker = new Function("FLAG_MAP", `return ${tickerJs}`)({ XX: "Synthetic" });
  const highSimilarity = ticker([], [{ ...pair, conf: 99, similarityScore: 99 }])[0];
  assert.equal(highSimilarity.urgent, false);
  assert.match(highSimilarity.msg, /99\/100 similarity/);
  await client.query("UPDATE alerts SET confirmed = true WHERE id = $1", [pair.id]);
  await client.query("UPDATE similarity_index SET combined_score = 1.13 WHERE case_id = 'SYN-C'");
  const replay = await refresh();
  assert.equal(replay.find(row => row.caseId === "SYN-C")?.similarityScore, 100);
  assert.equal(replay.find(row => row.id === pair.id)?.confirmed, true);
  assert.equal(replay.find(row => row.id === pair.id)?.evidenceRevision, 1);
  assert.equal(replay.find(row => row.id === pair.id)?.caseId, "SYN-A");
  assert.equal(replay.find(row => row.id === pair.id)?.ago, "unknown");

  await client.query("DELETE FROM similarity_index WHERE case_id = 'SYN-A' AND tenant_id = 'fixture'");
  assert.ok(!(await refresh()).some(row => row.id === pair.id));
  const retired = await client.query("SELECT confirmed, generated_active FROM alerts WHERE id = $1", [pair.id]);
  assert.deepEqual(retired.rows, [{ confirmed: true, generated_active: false }]);

  await client.query("DELETE FROM similarity_index WHERE tenant_id = 'fixture'");
  const fallback = await refresh();
  const reactivated = fallback.find(row => row.id === pair.id);
  assert.equal(reactivated?.similarityScore, 57);
  assert.equal(reactivated?.dx, pair.dx);
  assert.equal(reactivated?.caseId, pair.caseId);
  assert.equal(reactivated?.matchedCaseId, pair.matchedCaseId);
  assert.equal(reactivated?.loc, pair.loc);
  assert.equal(reactivated?.confirmed, true);
  assert.equal(reactivated?.evidenceRevision, 1);
  assert.ok(!fallback.some(row => row.matchedCaseId === "SYN-OTHER"));

  await client.query("UPDATE cases SET dx = 'Synthetic corrected hypothesis', resolved = true WHERE id = 'SYN-A'");
  await client.query(`INSERT INTO similarity_index
    (case_id, similar_case_id, combined_score, tenant_id, data_environment)
    VALUES ('SYN-A','SYN-B',0.76,'fixture','development')`);
  const amended = (await refresh()).find(row => row.id === pair.id);
  assert.equal(amended?.evidenceRevision, 2);
  assert.equal(amended?.confirmed, false);
  assert.equal(amended?.type, "cold_sweep");
  assert.equal(amended?.caseId, "SYN-B");
  assert.equal(amended?.matchedCaseId, "SYN-A");
  assert.match(amended?.dx ?? "", /corrected hypothesis/);
  const history = await client.query("SELECT review_history FROM alerts WHERE id = $1", [pair.id]);
  assert.deepEqual(history.rows[0].review_history, [{
    revision: 1, hypothesis: "Synthetic hypothesis -- cross-regional pattern", alertType: "match",
    caseId: "SYN-A", matchedCaseId: "SYN-B", loc: "South", flag: "XX",
  }]);
  await refresh();
  assert.deepEqual((await client.query("SELECT review_history FROM alerts WHERE id = $1", [pair.id])).rows, history.rows);

  await client.query("DELETE FROM similarity_index WHERE tenant_id = 'fixture'");
  const coldFallback = (await refresh()).find(row => row.id === pair.id);
  assert.equal(coldFallback?.type, amended.type);
  assert.equal(coldFallback?.dx, amended.dx);
  assert.equal(coldFallback?.caseId, amended.caseId);
  assert.equal(coldFallback?.evidenceRevision, 2);
  assert.deepEqual((await client.query("SELECT review_history FROM alerts WHERE id = $1", [pair.id])).rows, history.rows);

  await client.query("UPDATE alerts SET evidence_revision = NULL, confirmed = true WHERE id = $1", [pair.id]);
  const unversioned = (await storage.getAlerts()).find(row => row.id === pair.id);
  assert.equal(unversioned?.evidenceRevision, null);
  assert.equal(unversioned?.confirmed, false);
  const initialized = (await refresh()).find(row => row.id === pair.id);
  assert.equal(initialized?.evidenceRevision, 1);
  assert.equal(initialized?.confirmed, false);
  const initializedHistory = await client.query("SELECT review_history FROM alerts WHERE id = $1", [pair.id]);
  assert.equal(initializedHistory.rows[0].review_history[1].revision, null);

  // Keep every displayed field besides case role equal so the regression
  // fails even if only the location gets added to the revision predicate.
  await client.query(`UPDATE cases SET dx = 'Shared synthetic hypothesis', loc = 'Shared location'
    WHERE id IN ('SYN-A', 'SYN-B')`);
  const reviewed = (await refresh()).find(row => row.id === pair.id);
  assert.equal(reviewed?.evidenceRevision, 2);
  assert.equal(reviewed?.caseId, "SYN-B");
  assert.equal(reviewed?.matchedCaseId, "SYN-A");
  await client.query("UPDATE alerts SET confirmed = true WHERE id = $1", [pair.id]);
  await client.query("UPDATE cases SET resolved = (id = 'SYN-B') WHERE id IN ('SYN-A', 'SYN-B')");
  const swapped = (await refresh()).find(row => row.id === pair.id);
  assert.equal(swapped?.caseId, "SYN-A");
  assert.equal(swapped?.matchedCaseId, "SYN-B");
  assert.equal(swapped?.dx, reviewed.dx);
  assert.equal(swapped?.type, reviewed.type);
  assert.equal(swapped?.loc, reviewed.loc);
  assert.equal(swapped?.evidenceRevision, 3);
  assert.equal(swapped?.confirmed, false);
  const swappedHistory = await client.query("SELECT review_history FROM alerts WHERE id = $1", [pair.id]);
  assert.deepEqual(swappedHistory.rows[0].review_history, [
    ...initializedHistory.rows[0].review_history,
    { revision: 2, hypothesis: reviewed.dx, alertType: reviewed.type,
      caseId: "SYN-B", matchedCaseId: "SYN-A", loc: "Shared location", flag: "XX" },
  ]);
  await refresh();
  assert.deepEqual((await client.query("SELECT review_history FROM alerts WHERE id = $1", [pair.id])).rows, swappedHistory.rows);

  await client.query("UPDATE alerts SET confirmed = true WHERE id = $1", [pair.id]);
  await client.query("UPDATE cases SET loc = 'Corrected location' WHERE id = 'SYN-B'");
  const relocated = (await refresh()).find(row => row.id === pair.id);
  assert.equal(relocated?.caseId, swapped.caseId);
  assert.equal(relocated?.loc, "Corrected location");
  assert.equal(relocated?.evidenceRevision, 4);
  assert.equal(relocated?.confirmed, false);
  const relocatedHistory = await client.query("SELECT review_history FROM alerts WHERE id = $1", [pair.id]);
  assert.deepEqual(relocatedHistory.rows[0].review_history.at(-1), {
    revision: 3, hypothesis: swapped.dx, alertType: swapped.type,
    caseId: "SYN-A", matchedCaseId: "SYN-B", loc: "Shared location", flag: "XX",
  });

  // A failed replacement leaves every prior row, including the other tenant, intact.
  await client.query(`INSERT INTO similarity_index
    (case_id, similar_case_id, combined_score, tenant_id, data_environment)
    VALUES ('SYN-A','SYN-B',0.76,'fixture','development')`);
  const beforeRebuild = await client.query("SELECT * FROM similarity_index ORDER BY tenant_id, case_id, similar_case_id");
  await client.query("ALTER TABLE similarity_index ADD CHECK (case_id <> 'SYN-B') NOT VALID");
  await assert.rejects(storage.buildSimilarityIndex(), error => error.cause?.code === "23514" || error.code === "23514");
  assert.deepEqual((await client.query("SELECT * FROM similarity_index ORDER BY tenant_id, case_id, similar_case_id")).rows, beforeRebuild.rows);

  await client.query("DELETE FROM similarity_index WHERE tenant_id = 'fixture'");
  await client.query("UPDATE cases SET tags = '[]' WHERE tenant_id = 'fixture'");
  assert.ok(!(await refresh()).some(row => row.id === pair.id), "Completed empty fallback can retire a match");
  const archived = await client.query("SELECT conf, ago, confirmed FROM alerts WHERE id = 'SYN-A-001'");
  assert.deepEqual(archived.rows, [{ conf: 91, ago: "2m", confirmed: true }]);
  console.log("Generated alert review revisions, empty fallback, atomic index rollback and archive checks passed");
} finally {
  Date.now = originalNow;
  try {
    if (appDb) await appDb.$client.end();
    await client.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
  } finally {
    await client.end();
  }
}
