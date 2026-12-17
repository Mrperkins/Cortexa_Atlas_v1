import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import pg from "pg";
import ts from "typescript";
import { sql } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { drizzle } from "drizzle-orm/node-postgres";
import { matchClinicians, projectEvidenceReputation } from "../shared/continuous-workflow.ts";
import { readReputationReconciliation } from "../server/command/reputation-reconciliation.ts";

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
      outcome_confirmed boolean DEFAULT true, occurred_at timestamptz DEFAULT '2026-01-01T00:00:00Z',
      expires_at timestamptz, source_event_id text, synthetic boolean DEFAULT true);
    CREATE TABLE domain_events (event_id text, tenant_id text, data_environment text,
      recorded_at timestamptz DEFAULT '2026-01-01T00:00:00Z', payload jsonb,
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
  const bind = database => new Function("db","sql","matchClinicians","projectEvidenceReputation", "return " + js)(
    database, sql, matchClinicians, projectEvidenceReputation);
  const run = bind({ execute: query => { const value = dialect.sqlToQuery(query); return client.query(value.sql, value.params); } });
  const drizzleDb = drizzle(client);
  const runDrizzle = bind(drizzleDb);
  const context = { principal: { tenantId: "fixture" }, dataEnvironment: "synthetic_validation" };
  const request = { asOf: "2026-02-01T00:00:00Z", diseaseConceptIds: [],
    phenotypeConceptIds: ["atlas:phenotype:high-volume-diarrhea"] };
  const read = async (asOf = request.asOf) => (await run(context, { ...request, asOf }))[0].reputation;
  const initial = await read();
  const readDrizzle = async (asOf = request.asOf) => (await runDrizzle(context, { ...request, asOf }))[0].reputation;
  assert.equal(initial.score, 6);
  assert.deepEqual(await readDrizzle(), initial);
  assert.deepEqual(initial.evidenceIds, ["SYN-EVIDENCE"]);
  assert.deepEqual(await read(), initial);
  await client.query(`CREATE TABLE specialists (id text, tenant_id text, data_environment text, reputation_score integer);
    INSERT INTO specialists VALUES ('SYN-CLINICIAN','fixture','synthetic_validation',12400),
      ('ZERO','fixture','synthetic_validation',0),('OTHER','other','synthetic_validation',999),('ENV','fixture','demo',888);`);
  const reportContext = {dataEnvironment:"synthetic_validation",principal:{actorId:"synthetic-admin",actorType:"synthetic",synthetic:true,
    tenantId:"fixture",organizationId:"fixture-org",roles:["administrator"],purposeOfUse:"healthcare_operations",
    facilityIds:[],regionIds:[],patientIds:[],investigationIds:[]}};
  const reconciliation = ctx => readReputationReconciliation(drizzleDb,ctx,
    (c,asOf)=>runDrizzle(c,{...request,asOf}));
  const legacyBefore = (await client.query("SELECT * FROM specialists ORDER BY id")).rows;
  const report = await reconciliation(reportContext);
  assert.deepEqual(report.legacy.map(v=>v.specialistId),["SYN-CLINICIAN","ZERO"]);
  assert.equal(report.legacy[0].storedScore,12400);assert.equal(report.legacy[1].storedScore,0);
  assert.equal(report.legacy[0].replacementScore,null);assert.equal(report.identityMappingEstablished,false);
  assert.equal(report.currentSyntheticEvidence[0].score,6);
  assert.deepEqual(report.currentSyntheticEvidence[0].sourceEventIds,["SYN-EVENT"]);
  assert.deepEqual((await reconciliation(reportContext)).legacy,report.legacy);
  assert.deepEqual((await client.query("SELECT * FROM specialists ORDER BY id")).rows,legacyBefore);
  assert.equal((await reconciliation({...reportContext,principal:{...reportContext.principal,tenantId:"other"}})).legacy[0].storedScore,999);
  assert.equal((await reconciliation({...reportContext,dataEnvironment:"demo"})).legacy[0].storedScore,888);
  await client.query("UPDATE expertise_evidence SET verified=false WHERE id='SYN-EVIDENCE'");
  assert.equal((await reconciliation(reportContext)).currentSyntheticEvidence[0].score,null);
  assert.equal((await reconciliation(reportContext)).legacy[0].storedScore,12400);
  await client.query("UPDATE expertise_evidence SET verified=true WHERE id='SYN-EVIDENCE'");
  console.log("Historical reputation dry run PostgreSQL passed actual scoped legacy reads and canonical source projection, preserved zero/totals, no identity join/write, repeat reads and current-evidence invalidation.");
  await client.query("UPDATE expertise_evidence SET verified=false WHERE id='SYN-EVIDENCE'");
  assert.equal((await read()).score, null);
  // Fixture instants must not inherit the database session's timezone.
  await client.query("UPDATE expertise_evidence SET verified=true, expires_at='2026-02-01T00:00:00Z' WHERE id='SYN-EVIDENCE'");
  assert.equal((await read()).score, null);
  await client.query("UPDATE expertise_evidence SET expires_at=null WHERE id='SYN-EVIDENCE'");
  await client.query("UPDATE domain_events SET recorded_at='2027-01-01T00:00:00Z'");
  assert.equal((await read()).score, null);
  await client.query("UPDATE domain_events SET recorded_at='2026-01-01T00:00:00Z', verification='unverified'");
  assert.equal((await read()).score, null);
  await client.query("UPDATE domain_events SET verification='system_verified'");
  assert.deepEqual(await read(), initial);
  const other = await run({ ...context, dataEnvironment: "demo" }, request);
  assert.deepEqual(other, []);
  // V-19-01: real PostgreSQL timestamptz values arrive as Date objects.
  // Evidence is valid through .749, and expires at .750, not at .000.
  await client.query(`UPDATE expertise_evidence
    SET occurred_at='2026-02-01T00:00:00.125Z', expires_at='2026-02-01T00:00:00.750Z'
    WHERE id='SYN-EVIDENCE'`);
  await client.query("UPDATE domain_events SET recorded_at='2026-02-01T00:00:00.125Z'");
  const stored = (await client.query("SELECT expires_at FROM expertise_evidence WHERE id='SYN-EVIDENCE'")).rows[0];
  assert.ok(stored.expires_at instanceof Date);
  assert.equal(stored.expires_at.toISOString(), "2026-02-01T00:00:00.750Z");
  const drizzleStored = (await drizzleDb.execute(sql`SELECT expires_at FROM expertise_evidence WHERE id='SYN-EVIDENCE'`)).rows[0];
  assert.equal(typeof drizzleStored.expires_at, "string", "Pinned Drizzle raw timestamps are strings, unlike plain pg Date values");
  for (const timezone of ["UTC", "America/Chicago", "Asia/Tokyo"]) {
    await client.query("SELECT set_config('TimeZone', $1, false)", [timezone]);
    for (const reader of [read, readDrizzle]) {
      assert.equal((await reader("2026-02-01T00:00:00.124Z")).score, null);
      assert.deepEqual(await reader("2026-02-01T00:00:00.125Z"), initial);
      assert.deepEqual(await reader("2026-02-01T00:00:00.500Z"), initial);
      assert.deepEqual(await reader("2026-02-01T00:00:00.749Z"), initial);
      assert.equal((await reader("2026-02-01T00:00:00.750Z")).score, null);
      assert.equal((await reader("2026-02-01T00:00:00.751Z")).score, null);
    }
  }
  console.log("Reputation PostgreSQL passed fractional occurrence/expiry boundaries in UTC, America/Chicago and Asia/Tokyo through plain pg Date and actual Drizzle text results.");
  console.log("Reputation PostgreSQL passed scoped evidence, provenance, replay, correction and expiry.");
} finally {
  await client.query("DROP SCHEMA IF EXISTS " + schema + " CASCADE");
  await client.end();
}
