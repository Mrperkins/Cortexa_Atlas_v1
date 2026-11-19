import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import pg from "pg";
import ts from "typescript";
import { sql } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { matchClinicians, projectEvidenceReputation } from "../shared/continuous-workflow.ts";

const url = new URL(process.env.DATABASE_URL ?? "postgres://missing.invalid");
assert.equal(process.env.ATLAS_REPUTATION_TEST_DATABASE, "true");
assert.equal(url.hostname, "127.0.0.1");
assert.equal(url.pathname, "/atlas_wave2");
const schema = "reputation_fixture_" + randomUUID().replaceAll("-", "");
const client = new pg.Client({ connectionString: url.href });
await client.connect();
try {
  await client.query("CREATE SCHEMA " + schema);
  await client.query("SET search_path TO " + schema);
  await client.query(`
    CREATE TABLE clinicians (id text, tenant_id text, data_environment text, display_name text,
      specialties jsonb DEFAULT '[]', care_settings jsonb DEFAULT '[]', languages jsonb DEFAULT '[]',
      availability jsonb DEFAULT '{"available":true}', conflicts jsonb DEFAULT '[]', synthetic boolean DEFAULT true);
    CREATE TABLE expertise_evidence (id text, tenant_id text, data_environment text, clinician_id text,
      evidence_type text, disease_concept_ids jsonb DEFAULT '[]',
      phenotype_concept_ids jsonb DEFAULT '["atlas:phenotype:high-volume-diarrhea"]',
      care_settings jsonb DEFAULT '[]', verified boolean DEFAULT true,
      outcome_confirmed boolean DEFAULT true, occurred_at timestamptz DEFAULT '2026-01-01',
      expires_at timestamptz, source_event_id text, synthetic boolean DEFAULT true);
    CREATE TABLE domain_events (event_id text, tenant_id text, data_environment text,
      recorded_at timestamptz DEFAULT '2026-01-01', payload jsonb,
      verification text DEFAULT 'system_verified',
      event_type text DEFAULT 'atlas.fixture.expertise_evidence.recorded.v1');
    INSERT INTO clinicians (id,tenant_id,data_environment,display_name) VALUES
      ('SYN-CLINICIAN','fixture','synthetic_validation','Synthetic clinician'),
      ('SYN-OUTSIDE','other','synthetic_validation','Other clinician');
    INSERT INTO expertise_evidence (id,tenant_id,data_environment,clinician_id,evidence_type,source_event_id) VALUES
      ('SYN-EVIDENCE','fixture','synthetic_validation','SYN-CLINICIAN','outcome_confirmed_case','SYN-EVENT'),
      ('SYN-OTHER','other','synthetic_validation','SYN-CLINICIAN','outcome_confirmed_case','SYN-EVENT-OTHER'),
      ('SYN-ENV','fixture','demo','SYN-CLINICIAN','outcome_confirmed_case','SYN-EVENT-ENV');
    INSERT INTO domain_events (event_id,tenant_id,data_environment,payload) VALUES
      ('SYN-EVENT','fixture','synthetic_validation',
       '{"evidenceId":"SYN-EVIDENCE","clinicianId":"SYN-CLINICIAN","evidenceType":"outcome_confirmed_case","outcomeConfirmed":true}');
  `);
  const source = ts.createSourceFile("workflow.ts", readFileSync(new URL("../server/command/workflow.ts", import.meta.url), "utf8"),
    ts.ScriptTarget.Latest, true);
  const node = source.statements.find(n => ts.isFunctionDeclaration(n) && n.name?.text === "explainClinicianMatches");
  assert.ok(node);
  const js = ts.transpileModule("(" + node.getText(source).replace("export ", "") + ")", {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  }).outputText;
  const dialect = new PgDialect();
  const run = new Function("db","sql","matchClinicians","projectEvidenceReputation", "return " + js)(
    { execute: query => { const value = dialect.sqlToQuery(query); return client.query(value.sql, value.params); } },
    sql, matchClinicians, projectEvidenceReputation);
  const context = { principal: { tenantId: "fixture" }, dataEnvironment: "synthetic_validation" };
  const request = { asOf: "2026-02-01T00:00:00Z", diseaseConceptIds: [],
    phenotypeConceptIds: ["atlas:phenotype:high-volume-diarrhea"] };
  const read = async () => (await run(context, request))[0].reputation;
  const initial = await read();
  assert.equal(initial.score, 6);
  assert.deepEqual(initial.evidenceIds, ["SYN-EVIDENCE"]);
  assert.deepEqual(await read(), initial);
  await client.query("UPDATE expertise_evidence SET verified=false WHERE id='SYN-EVIDENCE'");
  assert.equal((await read()).score, null);
  await client.query("UPDATE expertise_evidence SET verified=true, expires_at='2026-02-01' WHERE id='SYN-EVIDENCE'");
  assert.equal((await read()).score, null);
  await client.query("UPDATE expertise_evidence SET expires_at=null WHERE id='SYN-EVIDENCE'");
  await client.query("UPDATE domain_events SET recorded_at='2027-01-01'");
  assert.equal((await read()).score, null);
  await client.query("UPDATE domain_events SET recorded_at='2026-01-01', verification='unverified'");
  assert.equal((await read()).score, null);
  await client.query("UPDATE domain_events SET verification='system_verified'");
  assert.deepEqual(await read(), initial);
  const other = await run({ ...context, dataEnvironment: "demo" }, request);
  assert.deepEqual(other, []);
  console.log("Reputation PostgreSQL passed scoped evidence, provenance, replay, correction and expiry.");
} finally {
  await client.query("DROP SCHEMA IF EXISTS " + schema + " CASCADE");
  await client.end();
}
