// Execute the actual projection with pg-shaped synthetic rows; no DB or network.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import pg from "pg";
import { sql } from "drizzle-orm";
import { matchClinicians, projectEvidenceReputation } from "../shared/continuous-workflow.ts";

const source = ts.createSourceFile("workflow.ts",
  readFileSync(new URL("../server/command/workflow.ts", import.meta.url), "utf8"),
  ts.ScriptTarget.Latest, true);
const node = source.statements.find(n =>
  ts.isFunctionDeclaration(n) && n.name?.text === "explainClinicianMatches");
assert.ok(node);
const js = ts.transpileModule("(" + node.getText(source).replace("export ", "") + ")", {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText;
const parseTimestamp = pg.types.getTypeParser(1184, "text");
const occurredAt = "2026-01-01T00:00:00.125Z";
const expiresAt = "2026-02-01T00:00:00.750Z";
for (const representation of ["pg-date", "pg-text", "iso-string", "offset-string"]) {
  const dateValue = value => representation === "pg-date"
    ? parseTimestamp(value.replace("T", " ").replace("Z", "+00"))
    : representation === "pg-text" ? value.replace("T", " ").replace("Z", "+00") : value;
  const evidence = {
    id: "SYN-EVIDENCE", source_event_id: "SYN-EVENT", clinician_id: "SYN-CLINICIAN",
    evidence_type: "outcome_confirmed_case", verified: true, outcome_confirmed: true,
    disease_concept_ids: [], phenotype_concept_ids: ["SYN-PHENOTYPE"], care_settings: [],
    occurred_at: dateValue(occurredAt),
    expires_at: dateValue(representation === "offset-string" ? "2026-01-31T18:00:00.750-06:00" : expiresAt),
  };
  const clinician = {
    id: "SYN-CLINICIAN", display_name: "Synthetic clinician", specialties: [],
    care_settings: [], languages: [], availability: { available: true }, conflicts: [], synthetic: true,
  };
  let queryCount = 0;
  let projectedEvidence;
  const db = { execute: async () => ({ rows: queryCount++ % 2 === 0 ? [clinician] : [evidence] }) };
  const run = new Function("db", "sql", "matchClinicians", "projectEvidenceReputation", "return " + js)(
    db, sql,
    (request, candidates) => {
      assert.equal(candidates[0].evidence[0].occurredAt, occurredAt, "matching retains occurrence milliseconds");
      return matchClinicians(request, candidates);
    },
    (clinicianId, asOf, items) => {
      projectedEvidence = items;
      return projectEvidenceReputation(clinicianId, asOf, items);
    });
  const read = async asOf => (await run(
    { principal: { tenantId: "fixture" }, dataEnvironment: "synthetic_validation" },
    { asOf, diseaseConceptIds: [], phenotypeConceptIds: ["SYN-PHENOTYPE"] }))[0].reputation;
  const before = await read("2026-02-01T00:00:00.500Z");
  assert.equal(before.score, 6, representation + ": V-19-01 valid evidence must not expire early");
  assert.equal(projectedEvidence[0].occurredAt, occurredAt);
  assert.equal(projectedEvidence[0].expiresAt, expiresAt);
  assert.deepEqual(await read("2026-02-01T00:00:00.749Z"), before);
  assert.equal((await read(expiresAt)).score, null);
  assert.equal((await read("2026-02-01T00:00:00.751Z")).score, null);
  evidence.expires_at = null;
  assert.equal((await read("2026-02-01T00:00:00.751Z")).score, 6);
  assert.equal(projectedEvidence[0].expiresAt, null);
}
console.log("Reputation time projection passed pg Date, PostgreSQL text, ISO/offset strings, fractional expiry boundaries, replay and no expiry (no DB/network).");

