// Reproduce evidence changes on the current generator with synthetic rows.
// In-memory database and notification stubs. No live model or publisher access.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import ts from "typescript";

const source = readFileSync(new URL("../../../server/matching.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;

const rows = new Map();
const indexPair = {
  case_id: "SYN-A", similar_case_id: "SYN-B", combined_score: 0.76,
  a_dx: "Synthetic hypothesis one", a_resolved: false, b_resolved: false,
  a_country: "Synthetic North", b_country: "Synthetic South", b_loc: "Synthetic South", b_flag: "XX",
};
const fallbackCases = [
  { id: "SYN-A", tags: ["ALPHA"], country: "Synthetic North", loc: "Synthetic North", flag: "XX", dx: "Synthetic hypothesis one", resolved: false },
  { id: "SYN-B", tags: ["ALPHA"], country: "Synthetic South", loc: "Synthetic South", flag: "XX", dx: "Synthetic hypothesis one", resolved: false },
];
let now = Date.parse("2026-11-11T18:00:00Z");
let index = [indexPair];
let indexUnavailable = false;
let fallbackReads = 0;
const tenantId = "synthetic-tenant";
const dataEnvironment = "development";
const sql = (strings, ...values) => ({ strings, values });
const tx = {
  execute: async () => ({ rows: [] }),
  update: () => ({
    set: values => ({
      where: async predicate => {
        let rowCount = 0;
        for (const row of rows.values()) {
          if (!predicate(row)) continue;
          Object.assign(row, values);
          rowCount++;
        }
        return { rowCount };
      },
    }),
  }),
  insert: () => ({
    values: row => ({
      onConflictDoUpdate: async ({ set, setWhere }) => {
        assert.ok(setWhere);
        const prior = rows.get(row.id);
        if (!prior) rows.set(row.id, { ...row, confirmed: false });
        else Object.assign(prior, set);
        return { rowCount: 1 };
      },
    }),
  }),
};
const db = {
  execute: async () => {
    if (indexUnavailable) throw new Error("Synthetic index unavailable");
    return { rows: index };
  },
  transaction: async run => run(tx),
};
const dependencies = new Map([
  ["node:crypto", { createHash }],
  ["@shared/schema", { alertsTable: { id: "id", tenantId: "tenantId", dataEnvironment: "dataEnvironment", generatedActive: "generatedActive", caseId: "caseId", matchedCaseId: "matchedCaseId" } }],
  ["drizzle-orm", {
    sql,
    eq: (key, value) => row => row[key] === value,
    and: (...predicates) => row => predicates.filter(Boolean).every(predicate => predicate(row)),
    notInArray: (key, values) => row => !values.includes(row[key]),
  }],
  ["./db", { db }],
  ["./storage", { storage: { getCaseSample: async () => { fallbackReads++; return fallbackCases; } } }],
  ["./security/deployment-scope", { getDeploymentScope: () => ({ tenantId, dataEnvironment }) }],
]);
const matching = {};
new Function("require", "exports", "Date", "console", compiled)(
  name => { assert.ok(dependencies.has(name), name); return dependencies.get(name); },
  matching, { now: () => now }, { log() {} },
);

async function refresh() {
  now += 16_000;
  await matching.generateCaseAlerts();
}
await refresh();
assert.equal(rows.size, 1);
const [first] = [...rows.values()].map(row => ({ ...row }));
assert.equal(first.conf, 76);
assert.equal(first.ago, "unknown");
assert.equal(first.type, "match");
rows.get(first.id).confirmed = true;

await refresh();
assert.equal(rows.get(first.id).confirmed, true, "Control: unchanged pair keeps review");
index = [{ ...indexPair, a_dx: "Synthetic hypothesis two", a_resolved: true }];
await refresh();
const amended = { ...rows.get(first.id) };

index = [];
await refresh();
const emptySnapshot = { ...rows.get(first.id) };
const emptySnapshotFallbackReads = fallbackReads;
indexUnavailable = true;
await refresh();
const fallbackControl = { ...rows.get(first.id) };
assert.equal(fallbackReads, emptySnapshotFallbackReads + 1, "Control: thrown index error reaches the fallback");
assert.equal(fallbackControl.generatedActive, true);
assert.equal(rows.size, 1, "Control: retirement and reactivation keep the same row");

console.log(JSON.stringify({
  reviewedRevision: { id: first.id, before: first.dx, after: amended.dx, typeAfter: amended.type, confirmedAfter: amended.confirmed },
  emptyIndex: { fallbackReads: emptySnapshotFallbackReads, activeAfter: emptySnapshot.generatedActive, confirmedAfter: emptySnapshot.confirmed },
  unavailableIndexControl: { fallbackReads, activeAfter: fallbackControl.generatedActive },
  livePublisherCalls: 0, realDatabaseWrites: 0,
}, null, 2));

const failures = [
  [amended.dx === first.dx || amended.confirmed === false,
    "V-12: a changed hypothesis must not inherit the previous evidence revision's review indication"],
  [emptySnapshot.generatedActive || emptySnapshotFallbackReads > 0,
    "V-13: an empty index during refresh needs a coverage check before retiring known matches"],
];
for (const [pass, message] of failures) if (!pass) console.error(message);
assert.ok(failures.every(([pass]) => pass), "One or more audited evidence expectations failed");
