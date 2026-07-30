import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import {
  DISEASE_MONITORING_MODULES,
  SYNTHETIC_CONNECTOR_SANDBOXES,
  buildPatientReviewSignal,
  computePersonalizedBaseline,
  connectorRetryDelaySeconds,
  detectPatientChanges,
  enforceFederatedAggregatePrivacy,
  externalActionTransitionAllowed,
  governedModelSchema,
  longitudinalFingerprint,
  patientReviewSignalTransitionAllowed,
  roleNavigation,
  type BaselineSample,
} from "../../shared/longitudinal-enterprise.ts";
import {
  buildSyntheticLongitudinalEnterpriseScenario,
} from "./synthetic-wave3-fixtures.ts";

const anchor = new Date("2026-07-30T12:00:00.000Z");
const samples: BaselineSample[] = [
  77.8, 78.1, 78.4, 77.9, 78.2, 78, 78.3, 77.7,
].map((value, index) => ({
  observationId: `SYN-OBS-BASELINE-${index + 1}`,
  observationCode: "body_weight",
  observedAt: new Date(
    anchor.getTime() - (60 - index * 3) * 86_400_000,
  ).toISOString(),
  value,
  unit: "kg",
  sourceId: `SYN-SOURCE-${(index % 2) + 1}`,
  verification: "source_verified",
  dataQuality: "complete",
}));
samples.push({
  observationId: "SYN-OBS-UNVERIFIED",
  observationCode: "body_weight",
  observedAt: new Date(anchor.getTime() - 5 * 86_400_000).toISOString(),
  value: 999,
  unit: "kg",
  sourceId: "SYN-SOURCE-UNVERIFIED",
  verification: "unverified",
  dataQuality: "complete",
});
samples.push({
  observationId: "SYN-OBS-INCOMPLETE",
  observationCode: "body_weight",
  observedAt: new Date(anchor.getTime() - 4 * 86_400_000).toISOString(),
  value: 999,
  unit: "kg",
  sourceId: "SYN-SOURCE-INCOMPLETE",
  verification: "source_verified",
  dataQuality: "incomplete",
});

const definition = {
  definitionVersion: "1.0" as const,
  patientId: "SYN-PAT-BASELINE",
  observationCode: "body_weight",
  unit: "kg",
  method: "median_mad" as const,
  minimumSamples: 8,
  lookbackDays: 365,
  asOf: anchor.toISOString(),
};
const baseline = computePersonalizedBaseline(definition, samples);
assert.equal(baseline.available, true);
assert.equal(baseline.sampleCount, 8);
assert.equal(baseline.sampleObservationIds.length, 8);
assert.equal(baseline.independentSourceCount, 2);
assert.deepEqual(baseline.sourceIds, ["SYN-SOURCE-1", "SYN-SOURCE-2"]);
assert.ok((baseline.median ?? 0) > 77);
assert.ok((baseline.median ?? 0) < 79);
assert.match(baseline.fingerprint, /^lg1-[a-f0-9]{32}$/);
assert.equal(
  baseline.fingerprint,
  computePersonalizedBaseline(definition, [...samples].reverse()).fingerprint,
  "baseline fingerprint must be independent of input order",
);
assert.equal(
  longitudinalFingerprint({ beta: 2, alpha: 1 }),
  longitudinalFingerprint({ alpha: 1, beta: 2 }),
);

const unavailable = computePersonalizedBaseline(
  { ...definition, patientId: "SYN-PAT-SPARSE", minimumSamples: 9 },
  samples.slice(0, 3),
);
assert.equal(unavailable.available, false);
assert.equal(unavailable.median, null);
assert.equal(unavailable.medianAbsoluteDeviation, null);
assert.match(unavailable.limitations.join(" "), /Baseline unavailable/);

const recent: BaselineSample[] = [79.1, 80.4, 81.8, 83.2].map(
  (value, index) => ({
    observationId: `SYN-OBS-RECENT-${index + 1}`,
    observationCode: "body_weight",
    observedAt: new Date(
      anchor.getTime() - (10 - index * 3) * 86_400_000,
    ).toISOString(),
    value,
    unit: "kg",
    sourceId: "SYN-SOURCE-RECENT",
    verification: "source_verified",
    dataQuality: "complete",
  }),
);
const changes = detectPatientChanges({
  baseline,
  recentSamples: recent,
  policy: {
    policyVersion: "1.0",
    abruptRobustZ: 3,
    driftMadUnits: 3,
    variabilityRatio: 2,
    repeatedEpisodeCount: 2,
    failureToBaselineCount: 3,
    recentWindowSamples: 8,
  },
});
assert.ok(changes.some(change => change.kind === "abrupt_change"));
assert.ok(changes.some(change => change.kind === "slow_drift"));
assert.ok(changes.some(change => change.kind === "repeated_episodes"));
assert.ok(
  changes.every(change =>
    change.limitations.join(" ").toLowerCase().includes("review") ||
    change.limitations.join(" ").toLowerCase().includes("cause") ||
    change.limitations.join(" ").toLowerCase().includes("source")
  ),
);
assert.deepEqual(
  detectPatientChanges({
    baseline: unavailable,
    recentSamples: recent,
    policy: {
      policyVersion: "1.0",
      abruptRobustZ: 3,
      driftMadUnits: 3,
      variabilityRatio: 2,
      repeatedEpisodeCount: 2,
      failureToBaselineCount: 3,
      recentWindowSamples: 8,
    },
  }),
  [],
  "an unavailable baseline must never create a review signal",
);

const reviewSignal = buildPatientReviewSignal({
  signalId: "SYN-PATIENT-SIGNAL-PROOF",
  patientId: "SYN-PAT-BASELINE",
  moduleId: "heart_failure",
  baselineId: "SYN-BASELINE-PROOF",
  detectedAt: anchor.toISOString(),
  changeEvidence: changes,
  contradictions: ["No verified clinical assessment is present."],
  dataQualityLimitations: ["Synthetic fixture only."],
});
assert.equal(reviewSignal.confidence, null);
assert.equal(reviewSignal.productionEligible, false);
assert.match(reviewSignal.limitations.join(" "), /no diagnosis/i);
assert.match(reviewSignal.reviewQuestion, /\?/);

assert.deepEqual(
  DISEASE_MONITORING_MODULES.map(module => module.id),
  ["heart_failure", "stroke", "multiple_sclerosis", "dementia"],
);
assert.ok(
  DISEASE_MONITORING_MODULES.every(
    module =>
      module.diseaseConceptIds.length > 0 &&
      module.observationCodes.length >= 6 &&
      module.reviewQuestion.endsWith("?"),
  ),
);

assert.equal(patientReviewSignalTransitionAllowed("detected", "under_review"), true);
assert.equal(patientReviewSignalTransitionAllowed("detected", "resolved"), false);
assert.equal(patientReviewSignalTransitionAllowed("resolved", "under_review"), false);
assert.equal(externalActionTransitionAllowed("preview", "approved"), true);
assert.equal(externalActionTransitionAllowed("preview", "committing"), false);
assert.equal(externalActionTransitionAllowed("approved", "committing"), true);
assert.equal(externalActionTransitionAllowed("confirmed", "reconciled"), true);
assert.equal(externalActionTransitionAllowed("reconciled", "committing"), false);

assert.deepEqual(
  [1, 2, 3, 4, 8, 9].map(attempt =>
    connectorRetryDelaySeconds(attempt, {
      initialSeconds: 30,
      maximumSeconds: 3_600,
    })
  ),
  [30, 60, 120, 240, 3_600, 3_600],
);
assert.throws(() => connectorRetryDelaySeconds(0), /positive_integer/);
assert.equal(SYNTHETIC_CONNECTOR_SANDBOXES.length, 13);
assert.ok(
  SYNTHETIC_CONNECTOR_SANDBOXES.every(
    connector => connector.implementation === "contract_only_no_transport",
  ),
);
assert.ok(
  SYNTHETIC_CONNECTOR_SANDBOXES.some(
    connector => connector.key === "synthetic_one_health",
  ),
);

const privacy = enforceFederatedAggregatePrivacy(
  [
    { cellId: "visible", sourceOrganizationCount: 2, count: 10 },
    { cellId: "small", sourceOrganizationCount: 4, count: 9 },
    { cellId: "dependent", sourceOrganizationCount: 1, count: 30 },
  ],
  10,
  2,
);
assert.equal(privacy[0].suppressed, false);
assert.equal(privacy[0].count, 10);
assert.equal(privacy[1].suppressionReason, "small_cell");
assert.equal(privacy[1].count, null);
assert.equal(privacy[2].suppressionReason, "insufficient_organizations");
assert.equal(privacy[2].sourceOrganizationCount, null);

assert.deepEqual(roleNavigation(["patient"]), ["patients"]);
assert.ok(roleNavigation(["public_health"]).includes("operations"));
assert.ok(!roleNavigation(["public_health"]).includes("patients"));
assert.ok(roleNavigation(["administrator"]).includes("administration"));

assert.throws(
  () => governedModelSchema.parse({
    modelId: "SYN-MODEL-INVALID",
    name: "Invalid production model",
    modelVersion: "1",
    workflowVersion: "1",
    intendedUse: "Invalid proof object for schema rejection.",
    prohibitedUses: ["None"],
    stage: "approved",
    outcomeConfirmedLabelsOnly: true,
    productionEligible: true,
  }),
);

const scenario = buildSyntheticLongitudinalEnterpriseScenario(anchor);
assert.equal(scenario.patients.length, 4);
assert.equal(scenario.capacity.length, 3);
assert.equal(scenario.transfers.length, 1);
assert.equal(scenario.recovery.length, 1);
assert.equal(scenario.externalAction.targetSystem, "Synthetic FHIR sandbox");
assert.equal(scenario.research.minimumCellSize, 10);
assert.equal(scenario.model.productionEligible, false);
assert.ok(
  scenario.patients.every(
    patient =>
      patient.baseline.available &&
      patient.signal.confidence === null &&
      patient.signal.productionEligible === false &&
      patient.signal.changeEvidence.length > 0,
  ),
);
assert.equal(
  new Set(scenario.patients.map(patient => patient.patientId)).size,
  4,
);

const migrationPath =
  "migrations/0005_atlas_command_longitudinal_enterprise.sql";
const migration = fs.readFileSync(migrationPath, "utf8");
const checksum = createHash("sha256").update(migration).digest("hex");
const runner = fs.readFileSync(
  "server/db/command-longitudinal-enterprise.ts",
  "utf8",
);
assert.ok(runner.includes(checksum), "Wave 3 migration checksum must be pinned");
for (const table of [
  "patient_baselines",
  "patient_review_signals",
  "connector_recovery_attempts",
  "facility_capacity_snapshots",
  "transfer_episodes",
  "federation_peers",
  "federation_corrections",
  "external_action_transactions",
  "research_cohort_requests",
  "governance_datasets",
  "governance_models",
  "disaster_recovery_rehearsals",
]) {
  assert.ok(migration.includes(`CREATE TABLE IF NOT EXISTS ${table}`));
  assert.ok(migration.includes(`'${table}'`), `${table} must receive RLS`);
}
assert.match(migration, /FORCE ROW LEVEL SECURITY/);
assert.match(migration, /production_eligible boolean NOT NULL DEFAULT false/);
assert.match(migration, /export_eligible boolean NOT NULL DEFAULT false/);
assert.match(migration, /outcome_confirmed_labels_only boolean NOT NULL DEFAULT true/);

const service = fs.readFileSync(
  "server/command/longitudinal-enterprise.ts",
  "utf8",
);
const projector = fs.readFileSync(
  "server/command/wave3-projector.ts",
  "utf8",
);
const routes = fs.readFileSync("server/command/wave3-routes.ts", "utf8");
assert.ok(!service.includes("fetch("), "Wave 3 service must not contact external systems");
assert.ok(!projector.includes("fetch("), "Wave 3 projector must not contact external systems");
assert.match(service, /externalDelivery: false/);
assert.match(service, /reviewSignals: \[\]/);
assert.match(service, /signal\.patient_id = ANY/);
assert.match(service, /AND patient_id = \$\{input\.patientId\}/);
assert.match(service, /AND target_resource_id = \$\{input\.targetResourceId\}/);
assert.match(routes, /requireAtlasPermission\("patient:read"/);
assert.match(routes, /requireAtlasPermission\("federation:read"/);
assert.ok(routes.includes('"administration:manage"'));
assert.match(projector, /atlas\.longitudinal\./);
assert.match(projector, /atlas\.enterprise\./);
assert.match(projector, /atlas\.governance\./);
assert.ok(!projector.includes('eventType: "atlas.command.'));

console.log("Atlas Command Wave 3 longitudinal and enterprise proofs passed.");
