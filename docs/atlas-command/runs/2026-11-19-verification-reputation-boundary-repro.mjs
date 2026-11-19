// V-19 verification only: actual function, synthetic pg-shaped rows, no DB/network.
// Run from the repository root:
// node --experimental-strip-types docs/atlas-command/runs/2026-11-19-verification-reputation-boundary-repro.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import pg from "pg";
import { sql } from "drizzle-orm";
import { matchClinicians, projectEvidenceReputation } from "../../../shared/continuous-workflow.ts";

const file = ts.createSourceFile("workflow.ts",
  readFileSync(new URL("../../../server/command/workflow.ts", import.meta.url), "utf8"),
  ts.ScriptTarget.Latest, true);
const fn = file.statements.find(node =>
  ts.isFunctionDeclaration(node) && node.name?.text === "explainClinicianMatches");
assert.ok(fn);
const js = ts.transpileModule("(" + fn.getText(file).replace("export ", "") + ")", {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText;
const parseTimestamp = pg.types.getTypeParser(1184, "text");
const asOf = "2026-02-01T00:00:00.500Z";
const expiry = parseTimestamp("2026-02-01 00:00:00.750+00");
assert.ok(expiry instanceof Date);
assert.ok(expiry.getTime() > Date.parse(asOf), "The SQL expiry predicate admits this row");
const evidence = {
  id: "SYN-EVIDENCE", source_event_id: "SYN-EVENT", clinician_id: "SYN-CLINICIAN",
  evidence_type: "outcome_confirmed_case", verified: true, outcome_confirmed: true,
  disease_concept_ids: [], phenotype_concept_ids: ["SYN-PHENOTYPE"], care_settings: [],
  occurred_at: parseTimestamp("2026-01-01 00:00:00+00"), expires_at: expiry,
};
const clinician = {
  id: "SYN-CLINICIAN", display_name: "Synthetic clinician", specialties: [],
  care_settings: [], languages: [], availability: { available: true }, conflicts: [], synthetic: true,
};
let queryCount = 0;
const db = { execute: async () => ({ rows: queryCount++ === 0 ? [clinician] : [evidence] }) };
const run = new Function("db", "sql", "matchClinicians", "projectEvidenceReputation", "return " + js)(
  db, sql, matchClinicians, projectEvidenceReputation);
const result = await run(
  { principal: { tenantId: "fixture" }, dataEnvironment: "synthetic_validation" },
  { asOf, diseaseConceptIds: [], phenotypeConceptIds: ["SYN-PHENOTYPE"] });
const directProjection = projectEvidenceReputation("SYN-CLINICIAN", asOf, [{
  evidenceId: evidence.id, sourceEventId: evidence.source_event_id, clinicianId: evidence.clinician_id,
  evidenceType: evidence.evidence_type, verified: true, outcomeConfirmed: true,
  diseaseConceptIds: [], phenotypeConceptIds: ["SYN-PHENOTYPE"], careSettings: [],
  occurredAt: evidence.occurred_at.toISOString(), expiresAt: expiry.toISOString(),
}]);
assert.equal(queryCount, 2);
assert.equal(directProjection.score, 6);
console.log(JSON.stringify({
  asOf, pgExpiry: expiry.toISOString(),
  expiryAfterCurrentStringRoundTrip: new Date(String(expiry)).toISOString(),
  actualScore: result[0].reputation.score, expectedScore: directProjection.score,
  realDatabaseConnections: 0, externalRequests: 0,
}, null, 2));
assert.equal(result[0].reputation.score, 6,
  "V-19: valid outcome evidence must retain millisecond expiry precision after pg Date mapping");
