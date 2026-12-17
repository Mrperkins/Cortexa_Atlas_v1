import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import pg from "pg";
import ts from "typescript";
import { drizzle } from "drizzle-orm/node-postgres";
import { sql } from "drizzle-orm";
import { buildModelReadiness } from "../shared/model-readiness.ts";

if (process.env.ATLAS_POSTGIS_TEST_DATABASE !== "true" || !process.env.DATABASE_URL) throw Error("Explicit disposable model registry database required");
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL }), client = await pool.connect();
const suffix = randomUUID().replaceAll("-", ""), schema = "atlas_model_" + suffix, role = "atlas_model_reader_" + suffix;
const file = ts.createSourceFile("model-readiness.ts", readFileSync("server/command/model-readiness.ts", "utf8"), ts.ScriptTarget.Latest, true);
const node = file.statements.find(n => ts.isFunctionDeclaration(n) && n.name?.text === "readModelReadiness"); assert.ok(node);
const code = ts.transpileModule("(" + node.getText(file).replace(/^export\s+/, "") + ")", { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
const read = new Function("db", "sql", "buildModelReadiness", "return " + code)(drizzle(client), sql, buildModelReadiness);
const context = (tenantId = "SYN-TENANT-A", dataEnvironment = "synthetic_validation") => ({ dataEnvironment, principal: { tenantId, roles: ["administrator"], purposeOfUse: "healthcare_operations" } });
async function session(tenant = "SYN-TENANT-A", environment = "synthetic_validation") {
  await client.query(`SET ROLE ${role}`);
  await client.query("SELECT set_config('atlas.tenant_id',$1,false),set_config('atlas.data_environment',$2,false)", [tenant, environment]);
}
async function insert(tenant, environment, name) {
  await client.query(`INSERT INTO governance_models(id,tenant_id,organization_id,data_environment,name,model_version,workflow_version,intended_use,prohibited_uses,lifecycle_stage,outcome_confirmed_labels_only,production_eligible,owner_id,synthetic,provenance,source_event_id,projection_version)
    VALUES('SYN-MODEL-SAME',$1,'SYN-ORG',$2,$3,'1','legacy_shared_reasoning_v1','Synthetic evaluation only','["clinical diagnosis"]'::jsonb,'approved',true,false,'SYN-OWNER',true,'{}'::jsonb,'SYN-EVENT',1)`, [tenant, environment, name]);
}
try {
  await client.query(`CREATE SCHEMA ${schema}`); await client.query(`SET search_path TO ${schema}, public`);
  // Reuse the actual existing registry migration and forced-RLS policy. No new
  // production registry schema, real candidate or approval is created.
  await client.query(readFileSync("migrations/0005_atlas_command_longitudinal_enterprise.sql", "utf8"));
  await insert("SYN-TENANT-A", "synthetic_validation", "claude-sonnet-4-6");
  await insert("SYN-TENANT-B", "synthetic_validation", "Synthetic B only");
  await insert("SYN-TENANT-A", "development", "Synthetic development only");
  const before = (await client.query("SELECT count(*)::int AS n FROM governance_models")).rows[0].n;
  await client.query(`CREATE ROLE ${role} NOLOGIN NOSUPERUSER NOBYPASSRLS`);
  await client.query(`GRANT USAGE ON SCHEMA ${schema} TO ${role}`); await client.query(`GRANT SELECT ON governance_models TO ${role}`);
  await session();
  assert.deepEqual((await client.query("SELECT rolsuper,rolbypassrls FROM pg_roles WHERE rolname=current_user")).rows[0], { rolsuper: false, rolbypassrls: false });
  const a = await read(context()); assert.equal(a.registryState, "available"); assert.equal(a.registryModels.length, 1);
  assert.equal(a.registryModels[0].name, "claude-sonnet-4-6"); assert.equal(a.registryModels[0].stage, "approved");
  assert.ok(a.profiles.every(p => p.registryBound === false && p.productionEligible === false));
  // Even an application context naming another tenant cannot override forced RLS.
  assert.equal((await read(context("SYN-TENANT-B"))).registryModels.length, 0);
  assert.equal((await read(context("SYN-TENANT-A", "development"))).registryModels.length, 0);
  await session("SYN-TENANT-B"); assert.equal((await read(context("SYN-TENANT-B"))).registryModels[0].name, "Synthetic B only");
  await session("SYN-TENANT-A", "development"); assert.equal((await read(context("SYN-TENANT-A", "development"))).registryModels[0].name, "Synthetic development only");
  await session("", ""); assert.equal((await read(context())).registryModels.length, 0);
  // Reused connection, then an actual DB permission outage, then recovery: no
  // cached candidate list or approval survives a denied registry read.
  await client.query("RESET ROLE"); await client.query(`REVOKE SELECT ON governance_models FROM ${role}`); await session();
  const denied = await read(context()); assert.equal(denied.registryState, "unavailable"); assert.equal(denied.registryModels.length, 0);
  await client.query("RESET ROLE"); await client.query(`GRANT SELECT ON governance_models TO ${role}`); await session();
  assert.equal((await read(context())).registryModels.length, 1);
  await client.query("RESET ROLE");
  await client.query("UPDATE governance_models SET model_version='' WHERE tenant_id='SYN-TENANT-A' AND data_environment='synthetic_validation'");
  await session(); const invalid = await read(context()); assert.equal(invalid.registryState, "invalid"); assert.equal(invalid.registryModels.length, 0);
  await client.query("RESET ROLE"); assert.equal((await client.query("SELECT count(*)::int AS n FROM governance_models")).rows[0].n, before, "reader never creates a registry row/approval");
  console.log("Model readiness PostgreSQL passed actual existing-registry migration/query, synthetic same-name approved-stage non-admission, explicit scope plus forced RLS under NOSUPERUSER/NOBYPASSRLS, cross-tenant/environment/unknown-session denial, pooled connection reuse, actual permission outage/recovery and malformed-row failure without writes. Synthetic disposable fixtures only; no real provider binding or model call.");
} finally {
  await client.query("RESET ROLE"); await client.query("SET search_path TO public");
  await client.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`); await client.query(`DROP ROLE IF EXISTS ${role}`);
  client.release(); await pool.end();
}
