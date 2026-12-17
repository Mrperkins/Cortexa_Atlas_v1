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
const writes = [];
let revisionExpression;
const indexPair = {
  case_id: "SYN-A", similar_case_id: "SYN-B", combined_score: 0.76,
  a_dx: "Synthetic hypothesis one", a_resolved: false, b_resolved: false,
  a_country: "Synthetic North", b_country: "Synthetic South", b_loc: "Synthetic South", b_flag: "XX",
};
const fallbackCases = [
  { id: "SYN-B", tags: ["ALPHA"], country: "Synthetic South", loc: "Synthetic South", flag: "XX", dx: "Synthetic hypothesis two", resolved: false },
  { id: "SYN-A", tags: ["ALPHA"], country: "Synthetic North", loc: "Synthetic North", flag: "XX", dx: "Synthetic hypothesis one", resolved: false },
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
        revisionExpression = set.evidenceRevision;
        writes.push({ ...row });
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
  ["@shared/schema", { alertsTable: { id: "id", tenantId: "tenantId", dataEnvironment: "dataEnvironment", generatedActive: "generatedActive", caseId: "caseId", matchedCaseId: "matchedCaseId", evidenceRevision: "evidence_revision", dx: "dx", type: "type", loc: "loc" } }],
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
  matching, { now: () => now }, { log() {}, warn() {} },
);

async function refresh() {
  now += 16_000;
  await matching.generateCaseAlerts();
}

const unchanged = { ...index[0], a_dx: "Shared synthetic hypothesis", b_dx: "Shared synthetic hypothesis" };
index = [{ ...unchanged, a_resolved: true, b_resolved: false }];
await refresh();
const before = writes.at(-1);
index = [{ ...unchanged, a_resolved: false, b_resolved: true }];
await refresh();
const after = writes.at(-1);
assert.equal(before.id, after.id);
assert.equal(before.dx, after.dx);
assert.equal(before.type, after.type);
assert.notEqual(before.caseId, after.caseId);
assert.notEqual(before.loc, after.loc);
const columns = revisionExpression.values.flatMap(v => v?.values ?? []);
console.log(JSON.stringify({ before, after, revisionPredicate: revisionExpression.values[0], realDatabaseWrites: 0 }, null, 2));
assert.ok(columns.includes("caseId") && columns.includes("matchedCaseId"),
  "V-15: a material change in which case is the unresolved subject must participate in review revision");
