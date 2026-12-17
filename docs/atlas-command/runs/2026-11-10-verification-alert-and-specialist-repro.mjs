// Audit the current generator, dashboard ticker, and specialist refresh with in-memory
// fixtures. No app server, network, real database, or external notifications.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

function file(path, kind) {
  return ts.createSourceFile(path, readFileSync(new URL(path, import.meta.url), "utf8"),
    ts.ScriptTarget.Latest, true, kind);
}

function evaluate(expression, services) {
  const js = ts.transpileModule(`(${expression})`, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  }).outputText;
  return new Function(...Object.keys(services), `return ${js}`)(...Object.values(services));
}

const matching = file("../../../server/matching.ts", ts.ScriptKind.TS);
const compiled = ts.transpileModule(matching.text, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;

const alerts = new Map();
const deletes = [];
const events = [];
let now = Date.parse("2026-11-10T18:00:00Z");
let random = 0;
let forceFallback = false;
function indexed(a, b, score) {
  return {
    case_id: a, similar_case_id: b, combined_score: score, a_dx: "Synthetic hypothesis",
    a_country: "Synthetic North", b_country: "Synthetic South", b_loc: "Synthetic South",
    b_flag: "XX", a_resolved: false, b_resolved: false,
  };
}
let index = [indexed("SYN-A", "SYN-B", 0.76), indexed("SYN-C", "SYN-D", 0.52)];
const alertDb = {
  execute: async () => {
    if (forceFallback) throw new Error("Synthetic similarity index unavailable");
    return { rows: index };
  },
  delete: () => ({
    where: async (prefix) => {
      deletes.push(prefix);
      for (const id of alerts.keys()) if (id.startsWith(prefix.slice(0, -1))) alerts.delete(id);
    },
  }),
  insert: () => ({
    values: row => ({
      onConflictDoNothing: async () => {
        if (!alerts.has(row.id)) alerts.set(row.id, { ...row, confirmed: false });
      },
    }),
  }),
};
const fallback = [
  { id: "SYN-E", country: "Synthetic North", loc: "Synthetic North", flag: "XX",
    tags: ["ALPHA", "BETA", "GAMMA"], dx: "Synthetic hypothesis", resolved: false },
  { id: "SYN-F", country: "Synthetic South", loc: "Synthetic South", flag: "XX",
    tags: ["ALPHA", "BETA", "DELTA"], dx: "Synthetic hypothesis", resolved: false },
];
const dependencies = new Map([
  ["@shared/schema", { alertsTable: { id: "id" } }],
  ["./db", { db: alertDb }],
  ["drizzle-orm", { sql: (strings, ...values) => ({ strings, values }), like: (_field, value) => value }],
  ["./storage", { storage: { getCaseSample: async () => fallback } }],
  ["./sse", { broadcastEvent: (...args) => events.push(args) }],
]);
const exports = {};
new Function("require", "exports", "Date", "Math", "console", compiled)(
  name => { assert.ok(dependencies.has(name), name); return dependencies.get(name); },
  exports, { now: () => now }, { ...Math, min: Math.min, round: Math.round, floor: Math.floor, random: () => random },
  { log() {} },
);

const dashboard = file("../../../client/src/pages/dashboard.tsx", ts.ScriptKind.TSX);
const tickerNode = dashboard.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === "buildTickerData");
assert.ok(tickerNode);
const ticker = evaluate(tickerNode.getText(dashboard), { FLAG_MAP: { XX: "SYN" } });

await exports.generateCaseAlerts();
const initial = { ...alerts.get("SYN-A-001") };
assert.equal(initial.caseId, "SYN-A");
const urgentFromSimilarity = ticker([], [initial])[0].urgent;

alerts.get(initial.id).confirmed = true;
now += 16_000;
random = 0.99;
await exports.generateCaseAlerts();
const replay = { ...alerts.get(initial.id) };
assert.equal(replay.caseId, initial.caseId);

now += 16_000;
index = [indexed("SYN-C", "SYN-D", 0.82), indexed("SYN-A", "SYN-B", 0.76)];
await exports.generateCaseAlerts();
const reordered = { ...alerts.get(initial.id) };

now += 16_000;
forceFallback = true;
await exports.generateCaseAlerts();
const localFallback = { ...alerts.get(initial.id) };
assert.equal(localFallback.caseId, "SYN-E");

const storage = file("../../../server/storage.ts", ts.ScriptKind.TS);
const dbStorage = storage.statements.find(node => ts.isClassDeclaration(node) && node.name?.text === "DatabaseStorage");
const method = dbStorage?.members.find(node => ts.isMethodDeclaration(node) && node.name.getText(storage) === "refreshSpecialistDynamics");
assert.ok(method);
const specialists = new Map([["SYN-CLINICIAN", {
  id: "SYN-CLINICIAN", name: "Synthetic clinician", reputationScore: 100, pivots: 0,
  status: "pending", responseTime: "unknown",
}]]);
const specialistDb = {
  select: () => ({ from: async () => [...specialists.values()].map(row => ({ ...row })) }),
  update: () => ({ set: values => ({ where: async id => Object.assign(specialists.get(id), values) }) }),
};
const refresh = evaluate(`({${method.getText(storage)}}).refreshSpecialistDynamics`, {
  db: specialistDb, specialistsTable: { id: "id" }, eq: (_field, value) => value, console: { log() {} },
});
const instance = { lastActiveIndex: 0, getSpecialistContribStats: async () => ({ contributed: 1, cracked: 1 }) };
await refresh.call(instance);
const specialistFirst = { ...specialists.get("SYN-CLINICIAN") };
await refresh.call(instance);
const specialistReplay = { ...specialists.get("SYN-CLINICIAN") };

console.log(JSON.stringify({
  indexed: { raw: 76, displayed: initial.conf, urgentFromSimilarity },
  fallback: { raw: 70, displayed: localFallback.conf },
  replay: { initialAge: initial.ago, replayAge: replay.ago, priorReviewPreserved: replay.confirmed },
  identity: { id: initial.id, firstCase: initial.caseId, reorderedCase: reordered.caseId },
  generation: { deleteOperations: deletes.length, stubbedEvents: events.length },
  specialist: {
    status: specialistFirst.status, responseTime: specialistFirst.responseTime,
    scoreAfterFirst: specialistFirst.reputationScore, scoreAfterReplay: specialistReplay.reputationScore,
  },
  networkRequests: 0, realDatabaseWrites: 0,
}, null, 2));

const expectations = [
  [initial.conf === 76 && localFallback.conf === 70 && !urgentFromSimilarity, "V-08: similarity cannot inflate or set urgency"],
  [initial.ago === replay.ago && replay.confirmed && initial.caseId === reordered.caseId, "V-09: preserve reviewed pair identity and time on replay"],
  [specialistFirst.responseTime === "unknown" && specialistFirst.status === "pending", "V-10: preserve unverified specialist availability and response time"],
  [specialistFirst.reputationScore === specialistReplay.reputationScore, "V-11: identical contribution evidence must not compound"],
];
for (const [pass, message] of expectations) if (!pass) console.error(message);
assert.ok(expectations.every(([pass]) => pass), "One or more audited safety expectations failed");
