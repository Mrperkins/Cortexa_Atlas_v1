import { and, eq } from "drizzle-orm";
import { assertLegacyArchiveAccess } from "../server/security/legacy-archive.ts";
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
assert.equal(clinician.reputationScore, null);

const getUserProfile = compile("({" + profile.getText(source) + "})", {
  assertLegacyArchiveAccess, and, eq,
  sql: () => ({}),
  casesTable: { tenantId: "tenant_id", dataEnvironment: "data_environment" },
  db: {
    select: () => ({ from: () => ({ where: async () => [{ contributed: 5, cracked: 0 }] }) }),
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
assert.equal(result.stats.totalPoints, null);
assert.deepEqual(result.pointsBreakdown, []);
assert.equal(result.nextTier, null);
assert.equal(result.stats.avgResponseTime, "Unknown");
assert.ok(result.achievements.filter(item => item.category === "speed").every(item => !item.unlocked));
assert.ok(result.pointsBreakdown.every(item => item.source !== "Consult responses (<4h)"));
assert.doesNotMatch(read("server/index.ts"), /refreshSpecialistDynamics/);
assert.doesNotMatch(read("server/storage.ts"), /refreshSpecialistDynamics/);
for (const page of ["dashboard", "consult-room"]) {
  assert.match(read("client/src/pages/" + page + ".tsx"), /AVAILABILITY UNKNOWN/);
}
console.log("Specialist availability fixture passed (legacy fields withheld, profile goal independent, refresh removed).");

const { default: React } = await import("react");
const { renderToStaticMarkup } = await import("react-dom/server");
const page = ts.createSourceFile("profile.tsx", read("client/src/pages/profile.tsx"),
  ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const header = page.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === "ProfileHeader");
assert.ok(header);
const code = ts.transpileModule("(" + header.getText(page) + ")", {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.React },
}).outputText;
const Header = new Function("React", "G", "Avatar", "TierBadge", "RankChip", "return " + code)(
  React, {}, () => null, () => null, () => null);
const markup = renderToStaticMarkup(React.createElement(Header, {
  profile: { ...result, memberSince: "Unknown", leaderboardRanks: {} },
}));
assert.match(markup, /REPUTATION/);
assert.match(markup, /Unknown/);
assert.doesNotMatch(markup, /progress-reputation/);
