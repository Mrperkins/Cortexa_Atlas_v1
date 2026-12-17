import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { PgDialect } from "drizzle-orm/pg-core";
import ts from "typescript";
import { sql } from "drizzle-orm";
import { resolveOutcomeContributionReview } from "../server/command/outcome-attribution.ts";

const url = new URL(process.env.DATABASE_URL ?? "postgres://missing.invalid");
assert.equal(process.env.ATLAS_OUTCOME_TEST_DATABASE, "true");
assert.equal(url.hostname, "127.0.0.1"); assert.equal(url.pathname, "/atlas_wave2");
const client = new pg.Client({ connectionString: url.href });
const schema = "outcome_fixture_" + randomUUID().replaceAll("-", "");
await client.connect();
try {
  await client.query("CREATE SCHEMA " + schema);
  await client.query("SET search_path TO " + schema);
  await client.query(`
    CREATE TABLE investigation_contributions (
      id text, tenant_id text, organization_id text DEFAULT 'fixture-org', data_environment text, investigation_id text,
      author_id text, source_event_id text, synthetic boolean DEFAULT true,
      independent_initial_opinion boolean DEFAULT false, reveal_group_id text, revealed_at timestamptz);
    CREATE TABLE domain_events (
      event_id text, tenant_id text, organization_id text DEFAULT 'fixture-org', data_environment text, actor_id text,
      event_type text, source_system text DEFAULT 'atlas.synthetic.command',
      occurred_at timestamptz DEFAULT '2026-01-01', recorded_at timestamptz DEFAULT '2026-01-01', payload jsonb);
    CREATE TABLE investigation_outcomes (
      id text, tenant_id text, organization_id text DEFAULT 'fixture-org', data_environment text, investigation_id text, source_event_id text, explanation text, synthetic boolean DEFAULT true);
    INSERT INTO investigation_contributions
      (id,tenant_id,data_environment,investigation_id,author_id,source_event_id)
      VALUES ('SYN-C','fixture','synthetic_validation','SYN-INV','SYN-AUTHOR','SYN-EVENT');
    INSERT INTO domain_events (event_id,tenant_id,data_environment,actor_id,event_type,payload)
      VALUES ('SYN-EVENT','fixture','synthetic_validation','SYN-AUTHOR',
      'atlas.command.investigation.contribution.added.v1',
      '{"contributionId":"SYN-C","investigationId":"SYN-INV","authorId":"SYN-AUTHOR","synthetic":true,"independentInitialOpinion":false}');
  `);
  const database = drizzle(client);
  const context = { principal: { tenantId: "fixture", organizationId: "fixture-org", actorId: "SYN-REVIEWER" }, dataEnvironment: "synthetic_validation" };
  const input = { investigationId: "SYN-INV", decisiveContributionIds: ["SYN-C"], confirmedAt: "2026-02-01T00:00:00Z" };
  const read = (overrides = {}, ctx = context) => resolveOutcomeContributionReview(database, ctx, { ...input, ...overrides });
  const rejected = (...args) => assert.rejects(read(...args), /outcome_contribution_reference_not_ready/);
  const expected = await read();
  assert.equal(expected.contributions[0].authorId, "SYN-AUTHOR");
  assert.deepEqual(await read(), expected);
  await rejected({ decisiveContributionIds: ["SYN-MISSING"] });
  await rejected({ decisiveContributionIds: ["SYN-C","SYN-C"] });
  await rejected({ investigationId: "SYN-OTHER" });
  await rejected({}, { ...context, principal: { ...context.principal, tenantId: "other" } });
  await rejected({}, { ...context, dataEnvironment: "demo" });
  for (const field of ["occurred_at","recorded_at"]) {
    await client.query("UPDATE domain_events SET " + field + "='2027-01-01'");
    await rejected();
    await client.query("UPDATE domain_events SET " + field + "='2026-01-01'");
  }
  await client.query("UPDATE domain_events SET actor_id='SYN-FORGED'");
  await rejected();
  await client.query("UPDATE domain_events SET actor_id='SYN-AUTHOR', payload=jsonb_set(payload,'{authorId}','\"SYN-FORGED\"')");
  await rejected();
  await client.query("UPDATE domain_events SET payload=jsonb_set(payload,'{authorId}','\"SYN-AUTHOR\"')");
  await client.query("UPDATE domain_events SET source_system='unadmitted.source'");
  await rejected();
  await client.query("UPDATE domain_events SET source_system='atlas.synthetic.command'");
  await client.query("UPDATE investigation_contributions SET source_event_id='SYN-MISSING-EVENT'");
  await rejected();
  await client.query("UPDATE investigation_contributions SET source_event_id='SYN-EVENT'");
  await client.query("UPDATE investigation_contributions SET synthetic=false");
  await rejected();
  await client.query("UPDATE investigation_contributions SET synthetic=true, independent_initial_opinion=true, reveal_group_id='SYN-GROUP'");
  await client.query("UPDATE domain_events SET payload=jsonb_set(payload,'{independentInitialOpinion}','true')");
  await rejected();
  assert.equal((await read({}, { ...context, principal: { ...context.principal, actorId: "SYN-AUTHOR" } })).contributions.length, 1);
  await client.query("UPDATE investigation_contributions SET revealed_at='2026-01-02'");
  await rejected(); // A backdated projection value alone is not a reveal event.
  await client.query(`INSERT INTO domain_events (event_id,tenant_id,data_environment,actor_id,event_type,recorded_at,payload)
    VALUES ('SYN-REVEAL','fixture','synthetic_validation','SYN-REVIEWER',
    'atlas.command.investigation.huddle.revealed.v1','2027-01-01',
    '{"investigationId":"SYN-INV","revealGroupId":"SYN-GROUP","synthetic":true}')`);
  await rejected();
  await client.query("UPDATE domain_events SET recorded_at='2026-01-02' WHERE event_id='SYN-REVEAL'");
  assert.deepEqual(await read(), expected);
  await client.query(`INSERT INTO domain_events (event_id,tenant_id,data_environment,actor_id,event_type,payload)
    VALUES ('SYN-OUTCOME-EVENT','fixture','synthetic_validation','SYN-REVIEWER',
    'atlas.command.investigation.outcome.confirmed.v1',$1)`,
    [JSON.stringify({ outcomeId: "SYN-OUTCOME", investigationId: "SYN-INV", decisiveContributionReview: expected })]);
  await client.query(`INSERT INTO investigation_outcomes(id,tenant_id,data_environment,investigation_id,source_event_id,explanation) VALUES
    ('SYN-OUTCOME','fixture','synthetic_validation','SYN-INV','SYN-OUTCOME-EVENT','Synthetic reviewed outcome')`);
  // Execute the actual workspace outcome query through Drizzle. Other workspace
  // tables are stubbed; full HTTP/auth and projector integration remain separate.
  const source = ts.createSourceFile("workflow.ts", readFileSync("server/command/workflow.ts","utf8"), ts.ScriptTarget.Latest, true);
  const fn = source.statements.find(n => ts.isFunctionDeclaration(n) && n.name?.text === "getInvestigationWorkspace");
  const js = ts.transpileModule("(" + fn.getText(source).replace("export ", "") + ")", {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  }).outputText;
  const dialect = new PgDialect();
  const db = { execute: query => dialect.sqlToQuery(query).sql.includes("FROM investigation_outcomes AS outcome")
    ? database.execute(query) : Promise.resolve({ rows: [] }) };
  const workspace = new Function("db","sql","drainCommandProjector","investigationProjection","return " + js)(
    db, sql, async () => {}, async () => ({}));
  assert.deepEqual((await workspace(context,"SYN-INV")).outcome.decisiveContributionReview, expected);
  assert.equal((await workspace(context,"SYN-OTHER")).outcome, null);
  assert.equal((await workspace({ ...context, dataEnvironment: "demo" },"SYN-INV")).outcome, null);
  await client.query("UPDATE domain_events SET event_type='wrong' WHERE event_id='SYN-OUTCOME-EVENT'");
  assert.equal((await workspace(context,"SYN-INV")).outcome, null);
  console.log("Outcome attribution PostgreSQL passed source/author lineage, scope, duplicates, replay, time, controlled reveal and workspace readback through actual Drizzle.");
} finally {
  await client.query("DROP SCHEMA IF EXISTS " + schema + " CASCADE");
  await client.end();
}

