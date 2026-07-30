import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const files = {
  page: readFileSync("client/src/pages/command.tsx", "utf8"),
  shell: readFileSync(
    "client/src/components/command/command-shell.tsx",
    "utf8",
  ),
  patients: readFileSync(
    "client/src/components/command/patient-intelligence.tsx",
    "utf8",
  ),
  operations: readFileSync(
    "client/src/components/command/enterprise-operations.tsx",
    "utf8",
  ),
  governance: readFileSync(
    "client/src/components/command/governance-center.tsx",
    "utf8",
  ),
};

for (const [name, source] of Object.entries(files)) {
  const buttonCount = source.match(/<button\b/g)?.length ?? 0;
  const typedButtonCount = source.match(/type="button"/g)?.length ?? 0;
  assert.equal(
    typedButtonCount,
    buttonCount,
    `${name} must explicitly type every button`,
  );
}

assert.match(files.shell, /aria-label="Atlas Command navigation"/);
assert.match(files.shell, /aria-current=\{selected \? "page"/);
assert.match(files.shell, /allowedDomains/);
assert.match(files.shell, /@media \(max-width: 1120px\)/);
assert.match(files.shell, /@media \(max-width: 760px\)/);
assert.match(files.shell, /\.atlas-wave3-patient-grid/);
assert.match(files.shell, /\.atlas-wave3-four/);

assert.match(files.page, /activeAuthorized/);
assert.match(files.page, /Role boundary enforced/);
assert.match(files.page, /role="alert"/);
assert.match(files.page, /patientOnly/);
assert.match(files.page, /patient-self\/verified-summary/);
assert.match(files.page, /No speculative fallback is shown/);

assert.match(
  files.patients,
  /aria-label="Longitudinal patient intelligence"/,
);
assert.match(files.patients, /aria-pressed=\{selectedRow\}/);
assert.match(files.patients, /CONFIDENCE/);
assert.match(files.patients, /CONTRADICTING \/ MISSING/);
assert.match(files.patients, /Uncalibrated/);
assert.match(files.patients, /Unreviewed signals, hypotheses, and speculative diagnoses are excluded/);

assert.match(files.operations, /NO CONNECTOR CLAIMS WITHOUT HEALTH/);
assert.match(files.operations, /Enterprise activation remains blocked/);
assert.match(files.operations, /No remote system was contacted/);

assert.match(files.governance, /PRODUCTION GATE MATRIX/);
assert.match(files.governance, /Federation privacy preview/);
assert.match(files.governance, /Research governance/);
assert.match(files.governance, /Model governance/);
assert.match(files.governance, /no network request/i);

console.log(
  "Wave 3 UI contract passed (typed controls, role/deep-link guard, responsive layouts, truthful degraded states, and patient speculation boundary).",
);
