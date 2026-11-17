import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const source = ts.createSourceFile("storage.ts", read("server/storage.ts"), ts.ScriptTarget.Latest, true);
const mapper = source.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === "specialistRowToClinician");
const storage = source.statements.filter(ts.isClassDeclaration).find(node => node.name?.text === "DatabaseStorage");
const profile = storage?.members.find(node => ts.isMethodDeclaration(node) && node.name.getText(source) === "getUserProfile");
assert.ok(mapper && profile);

const compile = (expression, bindings = {}) => {
  const js = ts.transpileModule(expression, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  }).outputText;
  return new Function(...Object.keys(bindings), "return " + js)(...Object.values(bindings));
};
const project = compile("(" + mapper.getText(source) + ")");
const clinician = project({
  id: "SC", name: "Synthetic clinician", specialty: "Synthetic specialty",
  status: "active", responseTime: "~3m avg", reputationScore: 42,
});
assert.equal(clinician.status, undefined);
assert.equal(clinician.responseTime, undefined);
assert.equal(clinician.reputationScore, 42);

const getUserProfile = compile("({" + profile.getText(source) + "})", {
  sql: () => ({}),
  casesTable: {},
  db: {
    select: () => ({ from: async () => [{ contributed: 5, cracked: 0 }] }),
    execute: async () => ({ rows: [] }),
  },
  rawSqlRowToCase: row => row,
}).getUserProfile;

const result = await getUserProfile.call({
  getSpecialists: async () => [clinician],
  getKV: async () => JSON.stringify({ responseTimeGoal: "within 10 minutes" }),
  getLeaderboard: async () => [],
});
assert.equal(result.responseTimeGoal, "within 10 minutes");
assert.equal(result.clinician.responseTime, undefined);
assert.equal(result.stats.avgResponseTime, "Unknown");
assert.ok(result.achievements.filter(item => item.category === "speed").every(item => !item.unlocked));
assert.ok(result.pointsBreakdown.every(item => item.source !== "Consult responses (<4h)"));
assert.doesNotMatch(read("server/index.ts"), /refreshSpecialistDynamics/);
assert.doesNotMatch(read("server/storage.ts"), /refreshSpecialistDynamics/);
for (const page of ["dashboard", "consult-room"]) {
  assert.match(read("client/src/pages/" + page + ".tsx"), /AVAILABILITY UNKNOWN/);
}
console.log("Specialist availability fixture passed (legacy fields withheld, profile goal independent, refresh removed).");
