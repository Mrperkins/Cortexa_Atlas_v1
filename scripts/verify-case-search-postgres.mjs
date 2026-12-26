import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";

// Runs the real storage, embedding, indexing and alert code against a disposable
// pgvector database. Vectors are a word-overlap stand-in: this proves search runs
// and is wired up, not that a medical embedding model ranks cases well.
const url = new URL(process.env.DATABASE_URL ?? "postgres://missing.invalid");
assert.equal(process.env.ATLAS_CASE_SEARCH_TEST_DATABASE, "true");
assert.equal(url.hostname, "127.0.0.1");

const schema = `case_search_${randomUUID().replaceAll("-", "")}`;
const client = new pg.Client({ connectionString: url.href });
await client.connect();
const originalNow = Date.now, originalFetch = globalThis.fetch;
let appDb;
function vectorFor(text) {
  const values = new Array(1024).fill(0);
  for (const word of text.toLowerCase().match(/[a-z]{4,}/g) ?? []) {
    let hash = 0;
    for (const letter of word) hash = (hash * 31 + letter.charCodeAt(0)) >>> 0;
    values[hash % 1024] += 1;
  }
  const length = Math.hypot(...values) || 1;
  return values.map(value => value / length);
}
try {
  await client.query("CREATE EXTENSION IF NOT EXISTS vector");
  await client.query(`CREATE SCHEMA ${schema}`);
  await client.query(`SET search_path TO ${schema}, public`);
  process.env.PGOPTIONS = `-c search_path=${schema},public`;
  process.env.ATLAS_TENANT_ID = "fixture";
  process.env.ATLAS_DATA_ENVIRONMENT = "development";
  process.env.VOYAGE_API_KEY = "synthetic-fixture-only";
  let providerUp = true;
  globalThis.fetch = async (target, init) => {
    assert.equal(String(target), "https://api.voyageai.com/v1/embeddings", "No other network call is expected");
    if (!providerUp) return new Response("Synthetic confidential provider body", { status: 503 });
    const { input } = JSON.parse(init.body);
    return new Response(JSON.stringify({ data: input.map((text, index) => ({ index, embedding: vectorFor(text) })) }));
  };

  const { getTableConfig } = await import("drizzle-orm/pg-core");
  const tables = await import("../shared/schema.ts");
  for (const table of [tables.casesTable, tables.alertsTable, tables.similarityIndexTable]) {
    const config = getTableConfig(table);
    await client.query(`CREATE TABLE ${config.name} (${config.columns.map(column =>
      `${column.name} ${column.getSQLType()}${column.primary ? " PRIMARY KEY" : ""}`).join(", ")})`);
    await client.query(`ALTER TABLE ${config.name} ALTER tenant_id SET DEFAULT 'fixture', ALTER data_environment SET DEFAULT 'development'`);
  }
  await client.query(`ALTER TABLE alerts ALTER confirmed SET DEFAULT false, ALTER review_history SET DEFAULT '[]'`);
  await client.query(`INSERT INTO cases (id, flag, loc, country, symptoms, tags, resolved) VALUES ('SYN-BEFORE','XX','A','A','preexisting fixture wording','[]',true)`);

  const { ensureCaseTextSearch } = await import("../server/db/case-search.ts");
  const { ensureCaseEmbeddingSchema } = await import("../server/db/embedding-schema.ts");
  await ensureCaseTextSearch(client);
  await ensureCaseTextSearch(client);
  await ensureCaseEmbeddingSchema(client);
  const { db } = await import("../server/db.ts");
  appDb = db;
  const { storage } = await import("../server/storage.ts");
  const { computeCaseEmbeddings } = await import("../server/embeddings.ts");
  const { indexNewCases } = await import("../server/case-indexing.ts");

  const make = (id, country, symptoms, presentation, extra = {}) => ({
    id, flag: "XX", loc: country, country, symptoms, presentation, tags: [], resolved: true, dx: null,
    cracked: null, crackedBy: null, crackedBySpec: null, diagnosisTime: null, experts: [], timeline: [], ...extra,
  });
  assert.equal((await storage.searchCasesByText("preexisting wording")).length, 1, "Rows saved before the trigger are backfilled");

  // Same patients, different words. Requiring every word found none of these.
  const archive = [
    ["SYN-1", "falls, leg weakness", "Older woman with recurrent falls and leg weakness. Severe hypercalcaemia, suppressed parathyroid hormone and metabolic alkalosis.", "Elderly patient falling often, weak legs, marked hypercalcaemia with metabolic alkalosis"],
    ["SYN-2", "ptosis, dysphagia", "Child with arm weakness, ptosis and dysphagia, later ventilated. Normal cerebrospinal fluid.", "A ventilated child who first had ptosis then dysphagia"],
    ["SYN-3", "hand swelling", "Two years of hand swelling treated as rheumatoid arthritis. Surgery showed rice bodies; cultures negative.", "Chronic hand tenosynovitis, rice bodies at surgery, did not respond to rheumatoid treatment"],
    ["SYN-4", "recurrent pneumothorax", "Woman with recurrent right pneumothorax after bullectomy.", "Repeated right-sided pneumothorax despite earlier bullectomy in a woman"],
    ["SYN-5", "leg purpura", "Six months of painful purpura on both legs with raised proteinase antibody.", "Painful purpura of the legs, proteinase antibody positive"],
  ];
  for (const [id, symptoms, presentation] of archive) await storage.addCase(make(id, `Country ${id}`, symptoms, presentation));
  await storage.addCase(make("SYN-OPEN", "B", "ptosis, dysphagia", "Unsolved child with ptosis and dysphagia", { resolved: false }));
  await client.query("INSERT INTO cases (id, tenant_id, data_environment, flag, loc, country, symptoms, tags, resolved) VALUES ('SYN-OTHER-TENANT','other','development','XX','A','A','ptosis dysphagia ventilated child','[]',true)");
  for (const [id, , , question] of archive) {
    assert.equal((await storage.searchCasesByText(question, 6))[0]?.id, id, `Reworded description must rank ${id} first`);
  }
  const ptosis = await storage.searchCasesByText("ptosis dysphagia child", 8);
  assert.ok(!ptosis.some(row => ["SYN-OPEN", "SYN-OTHER-TENANT"].includes(row.id)), "Only solved cases in this scope");
  assert.deepEqual(await storage.searchCasesByText("glacier telescope orchestra"), []);
  assert.deepEqual(await storage.searchCasesByText("glacier telescope ptosis"), [], "One shared word is not a match");
  assert.deepEqual(await storage.searchCasesByText("the and of"), []);
  assert.equal((await storage.searchCasesByText("ptosis"))[0].id, "SYN-2");
  for (const hostile of ["ptosis' | 'x", "a\\b\\ & ptosis dysphagia", "(((:*!<->", "https://example.test/a?b=1&c=2 ptosis dysphagia"]) await storage.searchCasesByText(hostile);
  await storage.updateCase("SYN-5", { dx: "Levamisole vasculopathy" });
  assert.equal((await storage.searchCasesByText("levamisole vasculopathy"))[0].id, "SYN-5", "Corrections are searchable at once");

  assert.equal(await storage.hasSearchableVectors(), false);
  await computeCaseEmbeddings();
  assert.equal(await storage.hasSearchableVectors(), true);
  await computeCaseEmbeddings(); // What a restart does: nothing is left to embed.
  assert.equal(await storage.hasSearchableVectors(), true, "Search by meaning must survive a restart");

  let now = originalNow();
  Date.now = () => now;
  const alerts = async () => (await client.query("SELECT case_id, matched_case_id, dx FROM alerts WHERE generated_active")).rows;
  const names = (rows, id) => rows.filter(row => row.case_id === id || row.matched_case_id === id);

  // A new, untagged, unsolved case searches as soon as it is saved.
  await storage.addCase(make("SYN-NEW", "C", "weak legs, hypercalcaemia", "Falls and leg weakness with severe hypercalcaemia and metabolic alkalosis", { resolved: false }));
  assert.deepEqual((await indexNewCases(["SYN-NEW"])).matched, ["SYN-NEW"]);
  assert.equal((await storage.getSimilarCases("SYN-NEW"))[0].id, "SYN-1");
  assert.ok(names(await alerts(), "SYN-NEW").some(row => row.matched_case_id === "SYN-1"));
  await storage.buildSimilarityIndex();
  assert.ok((await storage.getSimilarCases("SYN-NEW")).length > 0, "A full rebuild keeps untagged cases");

  // Unsolved cases in one place are exactly what a shared exposure looks like.
  for (const id of ["SYN-H1", "SYN-H2", "SYN-H3"]) await storage.addCase(make(id, "United States", "headache, vomiting", `Household headache vomiting confusion winter ${id}`, { resolved: false }));
  now += 16_000;
  await indexNewCases(["SYN-H1", "SYN-H2", "SYN-H3"]);
  const household = (await alerts()).filter(row => row.case_id.startsWith("SYN-H") && row.matched_case_id.startsWith("SYN-H"));
  assert.equal(household.length, 3, "Every pair in a same-country cluster is raised");
  assert.ok(household.every(row => row.dx.endsWith("same-country pattern")));

  // Two records of one paper are one observation.
  for (const id of ["SYN-P1", "SYN-P2"]) await storage.addCase(make(id, "D", "unusual paired fixture", "Identical duplicated publication wording fixture", { resolved: false, pmid: "00000001" }));
  now += 16_000;
  await indexNewCases(["SYN-P1", "SYN-P2"]);
  assert.ok(!(await alerts()).some(row => row.case_id.startsWith("SYN-P") && row.matched_case_id.startsWith("SYN-P")));

  // Unsolved cases linked by what surrounded them, even with different wording and diagnosis.
  const record = (region, month, category, detail) => ({ version: "exposure_record_v1", region, onset: { precision: "month", value: month }, items: [{ category, state: "present", detail }] });
  const context = (id, exposureRecord, extra = {}) => make(id, "F", "fever, rash, joint swelling", `Fever with rash and joint swelling ${id}`, { resolved: false, exposureRecord, ...extra });
  await storage.addCase(context("SYN-X1", record("North", "2026-05", "animal", "Kept pet rats")));
  await storage.addCase(context("SYN-X2", record("South", "2024-01", "animal", "Bitten by rats")));
  await storage.addCase(context("SYN-X3", record("South", "2026-06", "water", "Untreated borehole")));
  await storage.addCase(context("SYN-X4", record("South", "2026-07", "occupation", "Roofing")));
  assert.deepEqual((await storage.getCase("SYN-X1")).exposureRecord.items[0].detail, "Kept pet rats");
  assert.ok((await client.query("SELECT 1 FROM cases WHERE id = 'SYN-X3' AND search_vec @@ plainto_tsquery('english', 'borehole')")).rows.length, "Exposures are searchable");
  now += 16_000;
  await indexNewCases(["SYN-X1", "SYN-X2", "SYN-X3", "SYN-X4"]);
  const linked = (one, two) => names(names(contextAlerts, one), two)[0]?.dx ?? "";
  const contextAlerts = await alerts();
  assert.match(linked("SYN-X1", "SYN-X2"), /shared context to review \(animals and bites: rats\)/);
  assert.match(linked("SYN-X3", "SYN-X4"), /same region: South; onset within three months/);
  assert.doesNotMatch(linked("SYN-X1", "SYN-X3"), /shared context/, "Different place and exposure is not context");

  // An embedding outage never loses the case or leaks the provider response.
  providerUp = false;
  const logged = [], originalError = console.error;
  console.error = (...parts) => logged.push(parts.join(" "));
  try {
    await storage.addCase(make("SYN-OUTAGE", "E", "outage fixture", "Synthetic outage narrative", { resolved: true }));
    now += 16_000;
    assert.deepEqual((await indexNewCases(["SYN-OUTAGE"])).matched, []);
  } finally { console.error = originalError; }
  assert.equal(logged.length, 1);
  assert.doesNotMatch(logged[0], /confidential|narrative/);
  assert.equal((await storage.searchCasesByText("synthetic outage narrative"))[0].id, "SYN-OUTAGE");
  console.log("Case search passed (reworded text, scope, hostile input, restart readiness, new-case matching, same-country clusters, duplicate publications, provider outage).");
} finally {
  Date.now = originalNow; globalThis.fetch = originalFetch;
  try {
    if (appDb) await appDb.$client.end();
    await client.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
  } finally { await client.end(); }
}
