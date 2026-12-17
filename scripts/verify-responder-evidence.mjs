import { and, eq } from "drizzle-orm";
import { assertLegacyArchiveAccess } from "../server/security/legacy-archive.ts";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
const require = createRequire(resolve("package.json"));
const ts = require("typescript");
const source = ts.createSourceFile("storage.ts", readFileSync("server/storage.ts", "utf8"), ts.ScriptTarget.Latest, true);
const klass = source.statements.filter(ts.isClassDeclaration).find(n => n.name?.text === "DatabaseStorage");
const methods = ["getSpecialists", "getLeaderboard", "getUserProfile"];
const sqlCalls = [];
let directoryReads = 0;
const persisted = {
  id: "SC", name: "Synthetic clinician", initials: "SC", specialty: "Synthetic specialty",
  country_flag: "XX", tier: 4, response_time: "~3m avg", responseTime: "~3m avg", status: "active",
  reputationScore: 10, cases_contributed: 0,
};
const db = {
  select: () => ({ from: () => { directoryReads++; const rows=[persisted]; rows.where=async()=>rows; return rows; } }),
  execute: async query => {
    const statement = query.strings.join("?");
    sqlCalls.push(statement);
    return { rows: statement.includes("WITH expert_contribs") ? [persisted] : [] };
  },
};
const sql = (strings, ...values) => ({ strings, values });
const mapper = source.statements.find(n => ts.isFunctionDeclaration(n) && n.name?.text === "specialistRowToClinician");
const transpile = text => ts.transpileModule(text, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText;
const project = new Function("return " + transpile("(" + mapper.getText(source) + ")"))();
const expression = "({" + methods.map(name => klass.members.find(n =>
  ts.isMethodDeclaration(n) && n.name.getText(source) === name).getText(source)).join(",") + "})";
const bindings = { db, sql, assertLegacyArchiveAccess, and, eq, specialistsTable: {}, casesTable: { tenantId: "tenant_id", dataEnvironment: "data_environment" }, specialistRowToClinician: project, rawSqlRowToCase: x => x };
const storage = new Function(...Object.keys(bindings), "return " + transpile(expression))(...Object.values(bindings));
storage.getKV = async () => null;
const directory = await storage.getSpecialists();
const readsBefore = directoryReads;
const responders = await storage.getLeaderboard("responder");
assert.equal(directoryReads, readsBefore);
assert.equal(sqlCalls.length, 0);
const profile = await storage.getUserProfile();
assert.equal(directory[0].responseTime, undefined);
assert.equal(profile.stats.avgResponseTime, "Unknown");

console.log(JSON.stringify({
  directoryResponseTime: directory[0].responseTime ?? null,
  profileAverage: profile.stats.avgResponseTime,
  responderMetric: responders[0]?.metric,
  profileResponderRank: profile.leaderboardRanks.responder,
  externalRequests: 0, realDatabaseWrites: 0,
}, null, 2));
assert.equal(profile.leaderboardRanks.responder, undefined);
assert.deepEqual(responders, [],
  "V-18: unverified legacy response time must not become a measured responder leaderboard score");

const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const page = ts.createSourceFile("leaderboard.tsx", readFileSync("client/src/pages/leaderboard.tsx", "utf8"),
  ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const component = page.statements.find(n => ts.isFunctionDeclaration(n) && n.name?.text === "Leaderboard");
assert.ok(component);
const compiled = ts.transpileModule("(" + component.getText(page).replace("export default ", "") + ")", {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.React },
}).outputText;
for (const tab of ["responder", "diagnostic", "regional"]) {
  const View = new Function("React", "useState", "useQuery", "G", "Avatar", "TierBadge", "TIER_INFO", "getMedalStyle", "return " + compiled)(
    React, () => [tab, () => {}], () => ({ data: [{ name: "Synthetic cached row", rank: 1, metric: "~3m avg", tier: 4 }] }),
    {}, () => null, () => null, [], () => ({}));
  const markup = renderToStaticMarkup(React.createElement(View));
  if (tab === "responder") {
    assert.match(markup, /role="status"/);
    assert.match(markup, /rankings are unavailable/);
    assert.doesNotMatch(markup, /Synthetic cached row|stat-value-1/);
  } else {
    assert.match(markup, /Synthetic cached row/);
    assert.doesNotMatch(markup, /rankings are unavailable/);
  }
}
console.log("Responder evidence fixture passed (legacy SQL bypassed, profile rank withheld, cached rows hidden).");
