import {PublicSourceHealthMigrationError} from "../../../server/db/public-source-health.ts";
import {PublicSourceRecoveryMigrationError} from "../../../server/db/public-source-recovery.ts";
import {PublicSourceProbeMigrationError} from "../../../server/db/public-source-jobs.ts";
// Verification artifact only: executes the existing startup function with fake
// dependencies. It never imports server/db.ts, opens a DB, or applies any DDL.
// Failed on the November 7 audited head; now imports the extracted guard so it cannot falsely pass by skipping that code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { ensureCaseEmbeddingSchema, EmbeddingSchemaMismatchError } from "../../../server/db/embedding-schema.ts";
import { ensureCaseTextSearch } from "../../../server/db/case-search.ts";
import { ManualSourceProvenanceMigrationError } from "../../../server/db/manual-source-provenance.ts";
import { LegacyCaseIdCapacityError } from "../../../server/db/case-id-capacity.ts";

const source = ts.createSourceFile("db.ts", readFileSync(new URL("../../../server/db.ts", import.meta.url), "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
const declaration = source.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === "runStartupMigrations");
assert.ok(declaration, "Audited startup function must exist");
const expression = declaration.getText(source).replace(/^export\s+/, "");
const js = ts.transpileModule(`(${expression})`, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
const queries = [], messages = [];
let released = false;
let caseIdMigrationCalls = 0;
let publicProbeMigrationCalls = 0, recoveryMigrationCalls = 0, healthMigrationCalls = 0;
const client = {
  query: async statement => {
    const sql = statement.replace(/\s+/g, " ").trim();
    queries.push(sql);
    // pgvector's vector_typmod_in returns the supplied dimension directly.
    // Model an existing, already-correct vector(1024), not a mismatched index.
    if (/SELECT a\.atttypmod/.test(sql)) return { rows: [{ atttypmod: 1024, is_vector: true, actual_type: "vector(1024)" }] };
    if (/SELECT column_name/.test(sql)) return { rows: [{ column_name: "ontology" }] };
    if (/COUNT\(\*\) AS cnt/.test(sql)) return { rows: [{ cnt: 0 }] };
    return { rows: [] };
  },
  release: () => { released = true; },
};
const noop = async () => {};
const services = {
  pool: { connect: async () => client },
  ensureCaseTextSearch,
  ensureCaseEmbeddingSchema, EmbeddingSchemaMismatchError,
  LegacyCaseIdCapacityError, ManualSourceProvenanceMigrationError, PublicSourceProbeMigrationError, PublicSourceRecoveryMigrationError, PublicSourceHealthMigrationError,
  applyCommandFoundation: noop,
  applyCommandGovernance: noop,
  applyCommandClinicalCore: noop,
  applyCommandContinuousWorkflow: noop,
  applyCommandLongitudinalEnterprise: noop,
  applyGeneratedAlertState: noop,
  applyManualSourceProvenance: noop,
  applyPublicSourceHealth:async received=>{assert.equal(received,client);healthMigrationCalls++;},
  applyPublicSourceRecovery:async received=>{assert.equal(received,client);recoveryMigrationCalls++;},
  applyPublicSourceProbeJobs: async received => {assert.equal(received,client);publicProbeMigrationCalls++;},
  // Checked ID SQL is exercised separately in real PostgreSQL/package tests.
  applyLegacyCaseIdCapacity: async received => { assert.equal(received, client); caseIdMigrationCalls++; },
  getRuntimeInfo: () => ({ dataEnvironment: "development" }),
  console: { log: (...args) => messages.push(args.join(" ")), error: (...args) => messages.push(args.join(" ")) },
};
const run = new Function(...Object.keys(services), `return ${js}`)(...Object.values(services));
await run();
assert.equal(released, true);
assert.equal(caseIdMigrationCalls, 1);
assert.equal(publicProbeMigrationCalls,1);assert.equal(recoveryMigrationCalls,1);assert.equal(healthMigrationCalls,1);
const migrationError = new LegacyCaseIdCapacityError(new Error("synthetic migration failure"));
const failingServices = { ...services, applyLegacyCaseIdCapacity: async () => { throw migrationError; } };
const failingRun = new Function(...Object.keys(failingServices), `return ${js}`)(...Object.values(failingServices));
released = false;
await assert.rejects(failingRun(), error => error === migrationError);
assert.equal(released, true, "Failed capacity migration must release the connection and stop development startup too");
const provenanceError = new ManualSourceProvenanceMigrationError(new Error("synthetic migration failure"));
const failingProvenanceServices = { ...services, applyManualSourceProvenance: async () => { throw provenanceError; } };
const failingProvenanceRun = new Function(...Object.keys(failingProvenanceServices), `return ${js}`)(...Object.values(failingProvenanceServices));
released = false;
await assert.rejects(failingProvenanceRun(), error => error === provenanceError);
assert.equal(released, true);
const publicProbeError=new PublicSourceProbeMigrationError(new Error("synthetic migration failure"));
const failingPublicServices={...services,applyPublicSourceProbeJobs:async()=>{throw publicProbeError;}};
const failingPublicRun=new Function(...Object.keys(failingPublicServices),`return ${js}`)(...Object.values(failingPublicServices));released=false;
await assert.rejects(failingPublicRun(),error=>error===publicProbeError);
assert.equal(released,true,"Failed public-probe migration must release connection and stop development startup");
assert.ok(queries.some(sql => /SELECT a\.atttypmod/.test(sql)), "Actual dimension inspection must execute");
assert.ok(queries.some(sql => /CREATE INDEX IF NOT EXISTS idx_cases_embedding_hnsw/.test(sql)), "Actual embedding schema guard must execute");
const destructive = queries.filter(sql => /ALTER TABLE cases DROP COLUMN embedding|DROP INDEX IF EXISTS idx_cases_embedding/.test(sql));
console.log(JSON.stringify({
  fixture: "existing vector(1024), pgvector typmod 1024",
  sourceFunctionExecuted: "runStartupMigrations",
  actualDatabaseConnections: 0,
  actualDdlApplied: 0,
  capturedDestructiveStatements: destructive,
  dimensionDecision: messages.find(text => text.includes("Dropped old embedding column")),
}, null, 2));
assert.equal(destructive.length, 0, "TRUST-09: startup must preserve an already-correct embedding column/index");

const recoveryError=new PublicSourceRecoveryMigrationError(new Error("SYN recovery migration failure"));const recoveryServices={...services,applyPublicSourceRecovery:async()=>{throw recoveryError;}};const recoveryRun=new Function(...Object.keys(recoveryServices),`return ${js}`)(...Object.values(recoveryServices));released=false;await assert.rejects(recoveryRun(),e=>e===recoveryError);assert.equal(released,true,"Recovery migration failure must stop development startup and release connection");

const healthError=new PublicSourceHealthMigrationError(new Error("SYN health migration failure"));const healthServices={...services,applyPublicSourceHealth:async()=>{throw healthError;}};const healthRun=new Function(...Object.keys(healthServices),`return ${js}`)(...Object.values(healthServices));released=false;await assert.rejects(healthRun(),e=>e===healthError);assert.equal(released,true,"Health migration failure must stop development startup and release connection");
