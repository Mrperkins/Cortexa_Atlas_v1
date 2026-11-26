import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { buildManualSourceProvenance as build, manualSourceProvenanceSchema, countSourceProvenance } from "../shared/source-provenance.ts";
import { LiteratureSourceEvidence } from "../client/src/components/literature-source-evidence.tsx";

const now = "2026-11-26T14:00:00.000Z";
const base = { license: "CC0-1.0" };
const metadata = change => build({ ...base, ...change }, now);
const missing = metadata({ date: "2026-11-25", pmid: "1234", sourceProvenance: { attestation: "clinician_verified" }, importedAt: "1900-01-01" });
assert.equal(missing.sourceName, null); assert.equal(missing.publication.state, "unknown");
assert.equal(missing.reportedCaseDate, "2026-11-25"); assert.equal(missing.ingestedAt, now);
assert.equal(missing.attestation, "unverified"); assert.equal(missing.rightsVerification, "not_verified");
for (const source of [undefined, null, "", "  ", "Unknown", "N/A", "none"]) assert.equal(metadata({ source }).sourceName, null);
assert.equal(metadata({ source: " Synthetic registry " }).sourceName, "Synthetic registry");
for (const [value, precision] of [["2014", "year"], ["2014-03", "month"], ["2024-02-29", "day"]]) {
  const p = metadata({ sourcePubDate: value }); assert.equal(p.publication.state, "reported");
  assert.equal(p.publication.value, value); assert.equal(p.publication.precision, precision);
}
for (const sourcePubDate of ["2014-13", "2014-00", "2014-02-29", "1900-02-29", "2024-04-31", "0000", "Spring 2014", "2014 Mar 2"]) {
  const p = metadata({ sourcePubDate }); assert.equal(p.publication.state, "unparsed");
  assert.equal(p.publication.value, null); assert.equal(p.publication.supplied.sourcePubDate, sourcePubDate);
}
const conflict = metadata({ sourcePubDate: "2014-01-01", pubDate: "2025-01-01" });
assert.equal(conflict.publication.state, "conflicting"); assert.equal(conflict.publication.value, null);
assert.deepEqual(conflict.publication.supplied, { sourcePubDate: "2014-01-01", pubDate: "2025-01-01" });
assert.equal(metadata({ sourcePubDate: "2014", pubDate: "2014-01-01" }).publication.value, "2014-01-01");
assert.equal(metadata({ sourcePubDate: "2030-01-01" }).publication.state, "future");
assert.equal(metadata({ sourcePubDate: "2014-01-01", date: "2026-11-25" }).publication.value, "2014-01-01");
assert.throws(() => build(base, "not-a-server-time"));
assert.equal(manualSourceProvenanceSchema.safeParse({ ...missing, attestation: "source_verified" }).success, false);
assert.equal(manualSourceProvenanceSchema.safeParse({ ...missing, publication: { ...missing.publication, state: "reported", value: "2014-02-30", precision: "day" } }).success, false);
assert.deepEqual(countSourceProvenance([missing, conflict]), { missingSource: 2, publicationUnknown: 1, publicationUnparsed: 0, publicationConflicting: 1, publicationFuture: 0, unverifiedRights: 2 });

const render = provenance => renderToStaticMarkup(React.createElement(LiteratureSourceEvidence, { provenance }));
assert.match(render(missing), /Declared source: Unknown/); assert.doesNotMatch(render(missing), /PubMed/);
assert.match(render(missing), /Reported publication: Unknown/); assert.match(render(missing), /rights are not verified/);
assert.match(render(conflict), /Metadata state: conflicting/); assert.match(render(conflict), /2014-01-01/); assert.match(render(conflict), /2025-01-01/);
assert.match(render(metadata({ sourcePubDate: "2014" })), /year precision/);
for (const p of [null, {}, { ...missing, rightsVerification: "verified" }]) assert.match(render(p), /Source provenance unavailable/);
assert.match(render(metadata({ source: "<script>alert(1)</script>" })), /&lt;script&gt;/);
// Execute the actual storage DTO functions: source metadata/timestamps survive
// readback; missing legacy metadata stays null without invented history.
const file = ts.createSourceFile("storage.ts", readFileSync("server/storage.ts", "utf8"), ts.ScriptTarget.Latest, true);
function reader(name) {
  const fn = file.statements.find(n => ts.isFunctionDeclaration(n) && n.name?.text === name); assert.ok(fn);
  const code = ts.transpileModule("(" + fn.getText(file) + ")", { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
  return new Function("return " + code)();
}
const readCase = reader("caseRowToCase"), readStudy = reader("studyRowToStudy");
assert.deepEqual(readCase({ sourceProvenance: missing, importedAt: new Date(now) }).sourceProvenance, missing);
assert.equal(readCase({ importedAt: new Date(now) }).importedAt, now);
assert.equal(readCase({ importedAt: new Date("invalid") }).importedAt, null);
assert.equal(readCase({ importedAt: "not-a-recorded-time" }).importedAt, null);
assert.equal(readCase({}).sourceProvenance, null); assert.equal(readStudy({}).sourceProvenance, null);
assert.deepEqual(readStudy({ sourceProvenance: conflict }).sourceProvenance, conflict);
// Verify both production views actually pass their loaded record's provenance.
for (const [path, record] of [["client/src/pages/case-detail.tsx", "caseData"], ["client/src/pages/case-study-library.tsx", "study"]]) {
  const ui = ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let bound = false; function visit(n) { if (ts.isJsxSelfClosingElement(n) && n.tagName.getText(ui) === "LiteratureSourceEvidence") bound ||= n.attributes.getText(ui).includes(`provenance={${record}.sourceProvenance}`); ts.forEachChild(n, visit); }
  visit(ui); assert.ok(bound, path);
}
console.log("Manual source provenance passed unknown source/publication, case/publication/import separation, calendar precision/leap/future/conflict preservation, forged metadata denial, actual case/study DTOs, view bindings and escaped/legacy/malformed SSR. Declarations only; no source rights, clinical validation, historical repair, DB or publisher calls.");
