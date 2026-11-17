# Atlas verification and ingestion audit — November 17, 2026

## Baseline

Tested integration branch `agent/atlas-delivery-20261107` at `159372e790f9bb9f8977e19d3e79de40bc6190c1`, rechecked after tests. Atlas main `9642dbbeb7831a04f685e253a9df99e001485f42`. Copilot main `80c47b6cc8ee047353aa4b8555cbd5ea6c71c991`. Draft [PR #7](https://github.com/Mrperkins/Cortexa_Atlas_v1/pull/7) was the only open Atlas PR and had no submitted reviews. The backlog writer lease was empty. Read the current master delivery plan, runbook, backlog, directive, ontology, implementation plan, gap ledger, preservation contract, Copilot trajectory roadmap and [engineering record](https://github.com/Mrperkins/Cortexa_Atlas_v1/blob/159372e790f9bb9f8977e19d3e79de40bc6190c1/docs/atlas-command/runs/2026-11-17-engineering-specialist-availability.md). No applicable AGENTS.md appeared in the tracked tree or workspace ancestors.

## Executed checks

[CI run 44106493728](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/44106493728) passed all five jobs on the tested SHA. Independently read each job's decoded log. Confirmed specialist availability fixture, DDx archive failure handling, pgvector preservation, PostGIS migration/forced RLS, generated alert review/replay and Wave 3 migration/isolation/model-gate results.

| Local command | Result |
| --- | --- |
| `npm ci --ignore-scripts --no-audit --no-fund` | Passed, 475 locked packages. Local Node 24.22.1/npm 11.9.0. Used 263 text/code blobs individually verified against the remote tree. Binary assets omitted. Shell Git lacked credentials; missing files were obtained through authenticated connector reads. |
| `npm run check && npm run test:safety` | Passed, including 54 preserved capabilities and synthetic Command/Wave 2/3 checks. |
| `node --experimental-strip-types scripts/verify-audited-trust.mjs && npm run test:ddx-embedding-handlers && npm run test:retrieval-ui` | Passed. Actual storage/profile specialist fixture, stubbed HTTP review, rare catalog outage and retrieval UI server-render checks. |
| `node --import tsx script/build.ts && node --experimental-strip-types scripts/verify-packaged-migrations.mjs` | Passed. Packaged SQL replay and rollback passed. |
| `node --experimental-strip-types server/seed/verify.seed.ts && node --experimental-strip-types server/seed/sources/verify.ddxplusLoader.ts && node --experimental-strip-types server/seed/sources/verify.demoCases.ts && node --experimental-strip-types scripts/seed-demo.mjs --dry-run` | Passed. Prepared ten synthetic cases, imported zero. |
| Chromium headless blank-page probe | Exit 134 at process-singleton socket creation. No application browser test. No local Docker/psql or authorized disposable staging endpoint. Database results above come from exact-head CI. |

## V-18 — Responder leaderboard still publishes unverified response time

The directory projection withholds the fixture's legacy response time, and the profile's average reads `Unknown`. However, the actual responder leaderboard method reads and orders by `s.response_time`, then emits that value as its metric. The profile also receives the leaderboard rank. In a synthetic fixture, a legacy `~3m avg` produced responder rank 1 while the profile average stayed unknown.

[Storage responder branch](https://github.com/Mrperkins/Cortexa_Atlas_v1/blob/159372e790f9bb9f8977e19d3e79de40bc6190c1/server/storage.ts#L871-L908), [profile rank mapping](https://github.com/Mrperkins/Cortexa_Atlas_v1/blob/159372e790f9bb9f8977e19d3e79de40bc6190c1/server/storage.ts#L1118-L1144), [leaderboard view](https://github.com/Mrperkins/Cortexa_Atlas_v1/blob/159372e790f9bb9f8977e19d3e79de40bc6190c1/client/src/pages/leaderboard.tsx#L133), and [profile rank chip](https://github.com/Mrperkins/Cortexa_Atlas_v1/blob/159372e790f9bb9f8977e19d3e79de40bc6190c1/client/src/pages/profile.tsx#L77-L79) retain this path.

The appended reproduction executes the actual directory, leaderboard and profile methods against fake SQL results; it uses no real database or external requests. Positive controls show withheld directory latency and unknown profile average. It then fails an assertion that an unverified persisted metric must not be presented as measured. This establishes the legacy read path and payload mapping. Actual PostgreSQL query execution and browser display were not tested.

**Mapping and next action:** BASE-03, TRUST-05/06 and PRES-005/006 subject to preservation-ID confirmation. Suppress unverified responder metrics and ranks until timestamped response evidence exists. Extend the specialist fixture through the real responder path and verify both the leaderboard and profile. Removing the periodic simulation is effective, but historical values remain available to this reader. Event-based reputation and historical reconciliation under TRUST-06 remain open.

## Source ingestion and clinical evidence

Zero live publisher requests, public imports, live model calls, source leases or checkpoints. The Command connector still requires a synthetic adapter; legacy schedules are disabled. No approved durable public job or authorized disposable staging interface was available. Source versions, freshness, lag, rejection/dead-letter counts, schema drift, rights and coverage evidence, raw snapshots, source independence and correction/retraction propagation remain unknown for live sources. INGEST-01–04 precede the weather and public-health adapters INGEST-05/06.

Synthetic Wave 2 proof checks used three fixture sources, five facilities and 42 encounters with duplicate IDs, collision classification, future-date rejection and deterministic replay. Rare-catalog outage, case grounding and DDx trajectory history fixtures passed. No integrated regional briefing card or place-to-patient workflow exists on this head for an end-to-end entailment and temporal/geographic fit assessment; PLACE-02/05 and RARE-03/05/06 remain open. Nonlocal rare-disease alternatives and correction propagation need their eventual integrated tests.

No application or backlog change, PHI, production write, clinical activation or automation change. Independent review and full release gates remain open. This artifact is on a separate audit branch.

## Reproduction

Save as `V18_repro.mjs`, then run from the tested Atlas root with locked dependencies installed using `node /absolute/path/V18_repro.mjs`. Current expected result is exit 1 with V-18. After repair, the positive controls and the final assertion should pass.

```js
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
const persisted = {
  id: "SC", name: "Synthetic clinician", initials: "SC", specialty: "Synthetic specialty",
  country_flag: "XX", tier: 4, response_time: "~3m avg", responseTime: "~3m avg", status: "active",
  reputationScore: 10, cases_contributed: 0,
};
const db = {
  select: () => ({ from: async () => [persisted] }),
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
const bindings = { db, sql, specialistsTable: {}, casesTable: {}, specialistRowToClinician: project, rawSqlRowToCase: x => x };
const storage = new Function(...Object.keys(bindings), "return " + transpile(expression))(...Object.values(bindings));
storage.getKV = async () => null;
const directory = await storage.getSpecialists();
const responders = await storage.getLeaderboard("responder");
const profile = await storage.getUserProfile();
assert.equal(directory[0].responseTime, undefined);
assert.equal(profile.stats.avgResponseTime, "Unknown");
assert.ok(sqlCalls.some(s => s.includes("s.response_time") && s.includes("ORDER BY")));
console.log(JSON.stringify({
  directoryResponseTime: directory[0].responseTime ?? null,
  profileAverage: profile.stats.avgResponseTime,
  responderMetric: responders[0]?.metric,
  profileResponderRank: profile.leaderboardRanks.responder,
  externalRequests: 0, realDatabaseWrites: 0,
}, null, 2));
assert.ok(!responders.some(row => row.metric === persisted.response_time),
  "V-18: unverified legacy response time must not become a measured responder leaderboard score");
```
