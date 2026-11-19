import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import {
  classifyInboxCollision,
  connectorBatchSchema,
  enforceAggregatePrivacy,
  evaluateBaselineDeviation,
  matchClinicians,
  projectEvidenceReputation,
  workflowFingerprint,
} from "../../shared/continuous-workflow.ts";
import {
  signalOutcomeTransitionPath,
  signalTransitionAllowed,
} from "../../shared/workflow-transitions.ts";
import {
  buildSyntheticMultiFacilityBatches,
  SYNTHETIC_CONNECTORS,
  SYNTHETIC_FACILITIES,
} from "./synthetic-fixtures.ts";
import {
  emptyCanonicalProjectionState,
  reduceCanonicalEvent,
  type CanonicalProjectionEvent,
} from "./reducer.ts";

const anchor = new Date("2026-07-29T18:00:00.000Z");
const batches = buildSyntheticMultiFacilityBatches(anchor);
assert.equal(batches.length, 3);
assert.equal(SYNTHETIC_CONNECTORS.length, 3);
assert.equal(SYNTHETIC_FACILITIES.length, 5);
for (const batch of batches) connectorBatchSchema.parse(batch);
const events = batches.flatMap(batch => batch.events);
assert.equal(events.filter(event => event.kind === "facility").length, 5);
assert.equal(events.filter(event => event.kind === "patient").length, 42);
assert.equal(events.filter(event => event.kind === "encounter").length, 42);
assert.equal(events.filter(event => event.kind === "observation").length, 42);
assert.equal(
  events.filter(
    event =>
      event.kind === "observation" &&
      event.payload.phenotypeConceptId ===
        "atlas:phenotype:high-volume-diarrhea",
  ).length,
  30,
);
assert.equal(new Set(events.map(event => event.sourceEventId)).size, events.length);
assert.ok(
  events.every(
    event =>
      event.resourceId.startsWith("SYN-") &&
      Date.parse(event.recordedAt) >= Date.parse(event.occurredAt) &&
      Date.parse(event.recordedAt) <= anchor.getTime(),
  ),
);

const duplicateSourceBatch = structuredClone(batches[0]);
duplicateSourceBatch.events.push(structuredClone(duplicateSourceBatch.events[0]));
assert.throws(
  () => connectorBatchSchema.parse(duplicateSourceBatch),
  /sourceEventId must be unique/,
);
const fingerprint = workflowFingerprint(batches[0].events[0]);
assert.match(fingerprint, /^wf1-[a-f0-9]{32}$/);
assert.equal(classifyInboxCollision(null, fingerprint), "accept");
assert.equal(classifyInboxCollision(fingerprint, fingerprint), "duplicate");
assert.equal(classifyInboxCollision(fingerprint, `${fingerprint}-changed`), "conflict");
const futureRecordedBatch = structuredClone(batches[0]);
futureRecordedBatch.events[0].recordedAt = new Date(
  anchor.getTime() + 1_000,
).toISOString();
assert.throws(
  () => connectorBatchSchema.parse(futureRecordedBatch),
  /recordedAt cannot be later than batch generatedAt/,
);

const deviation = evaluateBaselineDeviation({
  observed: 42,
  baselineSamples: [
    10, 11, 12, 10, 11, 12, 10,
    11, 12, 10, 11, 12, 10, 11,
    12, 10, 11, 12, 10, 11, 12,
  ],
  independentSourceCount: 3,
  facilityCount: 5,
  minimumObserved: 15,
  minimumIndependentSources: 2,
  minimumRelativeIncrease: 0.75,
  minimumStandardDeviations: 2,
});
assert.equal(deviation.expected, 11);
assert.equal(deviation.absoluteDifference, 31);
assert.equal(deviation.detected, true);
assert.ok((deviation.relativeIncrease ?? 0) > 2.8);
assert.match(deviation.limitations.join(" "), /not calibrated for production/);
const insufficientBaseline = evaluateBaselineDeviation({
  observed: 42,
  baselineSamples: [10, 11, 12],
  independentSourceCount: 3,
  facilityCount: 5,
  minimumObserved: 15,
  minimumIndependentSources: 2,
  minimumRelativeIncrease: 0.75,
  minimumStandardDeviations: 2,
});
assert.equal(insufficientBaseline.detected, false);
assert.equal(insufficientBaseline.expected, null);
assert.equal(insufficientBaseline.relativeIncrease, null);

const privacy = enforceAggregatePrivacy([
  {
    cellId: "facility:small",
    regionId: "SYN-REGION-DFW",
    facilityCount: 1,
    independentSourceCount: 1,
    count: 4,
    centroid: { latitude: 32.8, longitude: -96.8 },
    precision: "facility",
  },
  {
    cellId: "facility:visible",
    regionId: "SYN-REGION-DFW",
    facilityCount: 1,
    independentSourceCount: 2,
    count: 5,
    centroid: { latitude: 32.9, longitude: -96.9 },
    precision: "facility",
  },
], 5);
assert.equal(privacy[0].suppressed, true);
assert.equal(privacy[0].displayedCount, null);
assert.equal(privacy[0].centroid, null);
assert.equal(privacy[1].suppressed, false);
assert.equal(privacy[1].displayedCount, 5);

assert.equal(signalTransitionAllowed("detected", "under_review"), true);
assert.equal(signalTransitionAllowed("detected", "verified_event"), false);
assert.equal(signalTransitionAllowed("false_signal", "under_review"), false);
assert.deepEqual(
  signalOutcomeTransitionPath("under_review", "laboratory_confirmed"),
  ["probable_cluster", "verified_event"],
);
assert.deepEqual(
  signalOutcomeTransitionPath("watch", "inconclusive"),
  ["under_review", "inconclusive"],
);
assert.deepEqual(
  signalOutcomeTransitionPath("active_response", "laboratory_confirmed"),
  [],
);
assert.throws(
  () => signalOutcomeTransitionPath("active_response", "false_signal"),
  /signal_outcome_transition_not_allowed/,
);

const matches = matchClinicians(
  {
    diseaseConceptIds: [],
    phenotypeConceptIds: ["atlas:phenotype:high-volume-diarrhea"],
    careSetting: "emergency_department",
    language: "English",
    asOf: anchor.toISOString(),
  },
  [
    {
      clinicianId: "SYN-CLINICIAN-OUTCOME",
      displayName: "Outcome clinician",
      specialties: ["infectious_disease"],
      careSettings: ["emergency_department"],
      languages: ["English"],
      available: true,
      conflicts: [],
      evidence: [{
        evidenceId: "SYN-EVIDENCE-OUTCOME",
        clinicianId: "SYN-CLINICIAN-OUTCOME",
        evidenceType: "outcome_confirmed_case",
        diseaseConceptIds: [],
        phenotypeConceptIds: ["atlas:phenotype:high-volume-diarrhea"],
        careSettings: ["emergency_department"],
        verified: true,
        outcomeConfirmed: true,
        occurredAt: anchor.toISOString(),
      }],
    },
    {
      clinicianId: "SYN-CLINICIAN-UNVERIFIED",
      displayName: "Unverified clinician",
      specialties: ["infectious_disease"],
      careSettings: ["emergency_department"],
      languages: ["English"],
      available: true,
      conflicts: [],
      evidence: [{
        evidenceId: "SYN-EVIDENCE-SELF",
        clinicianId: "SYN-CLINICIAN-UNVERIFIED",
        evidenceType: "peer_endorsement",
        diseaseConceptIds: [],
        phenotypeConceptIds: ["atlas:phenotype:high-volume-diarrhea"],
        careSettings: ["emergency_department"],
        verified: false,
        outcomeConfirmed: false,
        occurredAt: anchor.toISOString(),
      }],
    },
    {
      clinicianId: "SYN-CLINICIAN-CONFLICT",
      displayName: "Conflicted clinician",
      specialties: ["infectious_disease"],
      careSettings: ["emergency_department"],
      languages: ["English"],
      available: true,
      conflicts: ["synthetic_conflict"],
      evidence: [{
        evidenceId: "SYN-EVIDENCE-CONFLICT",
        clinicianId: "SYN-CLINICIAN-CONFLICT",
        evidenceType: "confirmed_diagnostic_pivot",
        diseaseConceptIds: [],
        phenotypeConceptIds: ["atlas:phenotype:high-volume-diarrhea"],
        careSettings: ["emergency_department"],
        verified: true,
        outcomeConfirmed: true,
        occurredAt: anchor.toISOString(),
      }],
    },
  ],
);
assert.equal(matches[0].clinicianId, "SYN-CLINICIAN-OUTCOME");
assert.equal(matches[0].eligible, true);
assert.equal(
  matches.find(match => match.clinicianId === "SYN-CLINICIAN-UNVERIFIED")
    ?.eligible,
  false,
);
assert.equal(
  matches.find(match => match.clinicianId === "SYN-CLINICIAN-CONFLICT")
    ?.eligible,
  false,
);

const provenance = {
  sourceId: "SYN-SOURCE-WAVE2-PROOF",
  sourceSystem: "atlas.synthetic.proof",
  permittedUses: ["synthetic_validation"],
  limitations: ["SYNTHETIC DATA"],
};
function event(
  id: string,
  type: string,
  aggregateType: string,
  aggregateIdKey: string,
  sequence: number,
  payload: Record<string, unknown>,
): CanonicalProjectionEvent {
  return {
    eventId: id,
    tenantId: "synthetic-tenant",
    organizationId: "synthetic-organization",
    dataEnvironment: "synthetic_validation",
    streamId: `${aggregateType}:${String(payload[aggregateIdKey])}`,
    streamSequence: sequence,
    eventType: type,
    actorId: "synthetic-reviewer",
    occurredAt: anchor,
    recordedAt: anchor,
    provenance,
    verification: "clinician_verified",
    confidence: null,
    payload: { ...payload, synthetic: true },
  };
}
const projectionEvents = [
  event(
    "evt-signal",
    "atlas.command.signal.detected.v1",
    "signal",
    "signalId",
    1,
    {
      signalId: "SYN-SIGNAL-1",
      lifecycleState: "detected",
      signalType: "symptom_anomaly",
    },
  ),
  event(
    "evt-signal-review",
    "atlas.command.signal.transitioned.v1",
    "signal",
    "signalId",
    2,
    {
      signalId: "SYN-SIGNAL-1",
      lifecycleState: "under_review",
      previousLifecycleState: "detected",
      reviewerId: "synthetic-reviewer",
    },
  ),
  event(
    "evt-investigation",
    "atlas.command.investigation.opened.v1",
    "investigation",
    "investigationId",
    1,
    {
      investigationId: "SYN-INVESTIGATION-1",
      state: "open",
    },
  ),
  event(
    "evt-hypothesis",
    "atlas.command.investigation.hypothesis.proposed.v1",
    "hypothesis",
    "hypothesisId",
    1,
    {
      hypothesisId: "SYN-HYPOTHESIS-1",
      investigationId: "SYN-INVESTIGATION-1",
    },
  ),
  event(
    "evt-contribution",
    "atlas.command.investigation.contribution.added.v1",
    "contribution",
    "contributionId",
    1,
    {
      contributionId: "SYN-CONTRIBUTION-1",
      investigationId: "SYN-INVESTIGATION-1",
      revealGroupId: "SYN-REVEAL-1",
    },
  ),
  event(
    "evt-reveal",
    "atlas.command.investigation.huddle.revealed.v1",
    "huddle-reveal",
    "revealGroupId",
    1,
    {
      revealGroupId: "SYN-REVEAL-1",
      investigationId: "SYN-INVESTIGATION-1",
      revealedAt: anchor.toISOString(),
    },
  ),
  event(
    "evt-decision",
    "atlas.command.investigation.decision.recorded.v1",
    "decision",
    "decisionId",
    1,
    {
      decisionId: "SYN-DECISION-1",
      investigationId: "SYN-INVESTIGATION-1",
    },
  ),
  event(
    "evt-outcome",
    "atlas.command.investigation.outcome.confirmed.v1",
    "outcome",
    "outcomeId",
    1,
    {
      outcomeId: "SYN-OUTCOME-1",
      investigationId: "SYN-INVESTIGATION-1",
    },
  ),
  event(
    "evt-reanalysis",
    "atlas.command.cold_case_reanalysis.triggered.v1",
    "reanalysis",
    "reanalysisId",
    1,
    {
      reanalysisId: "SYN-REANALYSIS-1",
      outcomeId: "SYN-OUTCOME-1",
    },
  ),
];
const replay = () =>
  projectionEvents.reduce(
    reduceCanonicalEvent,
    emptyCanonicalProjectionState(),
  );
assert.deepEqual(replay(), replay());
const state = replay();
assert.equal(state.signals["SYN-SIGNAL-1"].lifecycleState, "under_review");
assert.equal(
  state.contributions["SYN-CONTRIBUTION-1"].revealedAt,
  anchor.toISOString(),
);
assert.ok(state.outcomes["SYN-OUTCOME-1"]);
assert.ok(state.reanalysisRuns["SYN-REANALYSIS-1"]);

const migrationPath = new URL(
  "../../migrations/0004_atlas_command_continuous_workflow.sql",
  import.meta.url,
);
const migration = fs.readFileSync(migrationPath, "utf8");
for (const table of [
  "connector_definitions",
  "connector_instances",
  "connector_sync_runs",
  "connector_inbox",
  "locations",
  "regions",
  "geocoding_reviews",
  "signal_memberships",
  "syndromic_baselines",
  "projection_generations",
  "projection_generation_rows",
  "projection_aliases",
  "investigation_contributions",
  "investigation_decisions",
  "investigation_outcomes",
  "clinicians",
  "expertise_evidence",
  "notification_deliveries",
  "cold_case_reanalysis_runs",
]) {
  assert.match(migration, new RegExp(`CREATE TABLE IF NOT EXISTS ${table}`));
}
assert.match(migration, /CREATE EXTENSION IF NOT EXISTS postgis/);
assert.match(migration, /USING gist\(point\)/);
assert.match(migration, /USING gist\(boundary\)/);
assert.match(migration, /FORCE ROW LEVEL SECURITY/);
assert.match(migration, /uq_connector_inbox_source_event/);
assert.match(migration, /uq_notification_delivery_dedup/);
assert.match(migration, /data_environment IN \('demo', 'synthetic_validation', 'development'\)/);
assert.doesNotMatch(migration, /DEFAULT\s+0\s+.*deaths/i);

const checksum = createHash("sha256").update(migration).digest("hex");
const migrationRunner = fs.readFileSync(
  new URL("../db/command-continuous-workflow.ts", import.meta.url),
  "utf8",
);
assert.match(migrationRunner, new RegExp(checksum));
const buildSource = fs.readFileSync(
  new URL("../../script/build.ts", import.meta.url),
  "utf8",
);
assert.match(buildSource, /dist\/migrations/);
assert.match(buildSource, /cp\("migrations"/);

const signalsSource = fs.readFileSync(new URL("./signals.ts", import.meta.url), "utf8");
assert.match(signalsSource, /patientLocationsReturned: false/);
assert.match(
  signalsSource,
  /synthetic_signal_membership_forbidden_in_production_like_environment/,
);
assert.match(signalsSource, /visibleAggregatePatientCount/);
assert.match(signalsSource, /Etiology unconfirmed/);
assert.match(signalsSource, /hospitalizations: null/);
assert.doesNotMatch(signalsSource, /cholera outbreak/i);
assert.doesNotMatch(signalsSource, /deaths\s*[:=]\s*Math\./);
const connectorSource = fs.readFileSync(
  new URL("./connectors.ts", import.meta.url),
  "utf8",
);
assert.match(connectorSource, /payload_fingerprint/);
assert.match(connectorSource, /completed_with_conflicts/);
assert.match(connectorSource, /liveCoverage: false/);
const workflowSource = fs.readFileSync(
  new URL("./workflow.ts", import.meta.url),
  "utf8",
);
assert.match(workflowSource, /outcome_confirmer_must_match_authenticated_actor/);
assert.match(workflowSource, /huddle_reveal_group_not_ready/);
assert.match(workflowSource, /No diagnosis is inferred or written/);
const routesSource = fs.readFileSync(
  new URL("./wave2-routes.ts", import.meta.url),
  "utf8",
);
assert.match(routesSource, /reviewerId: context\.principal\.actorId/);
assert.match(routesSource, /confirmedBy: context\.principal\.actorId/);
const commandUi = fs.readFileSync(
  new URL("../../client/src/pages/command.tsx", import.meta.url),
  "utf8",
);
assert.match(commandUi, /production activation blocked/i);
assert.match(commandUi, /human review required/i);
assert.match(commandUi, /InvestigationWorkspace/);
const investigationUi = fs.readFileSync(
  new URL(
    "../../client/src/components/command/investigation-workspace.tsx",
    import.meta.url,
  ),
  "utf8",
);
assert.match(investigationUi, /INDEPENDENT JUDGMENT · CONTROLLED REVEAL/);
assert.match(investigationUi, /Record reviewed outcome/);
const postgisProof = fs.readFileSync(
  new URL("../../scripts/verify-wave2-postgis.mjs", import.meta.url),
  "utf8",
);
assert.match(postgisProof, /crossTenantDenied/);
assert.match(postgisProof, /USING gist/);
const mapUi = fs.readFileSync(
  new URL("../../client/src/components/command/aggregate-map.tsx", import.meta.url),
  "utf8",
);
assert.match(mapUi, /PATIENT DOTS DISABLED/);

console.log(
  "Atlas Command Wave 2 proof passed (3 synthetic sources, 5 facilities, 42 encounters, baseline deviation, privacy suppression, controlled reveal, outcome reanalysis, checked PostGIS migration).",
);

const reputationEvidence = {
  evidenceId: "SYN-REPUTATION-1", sourceEventId: "SYN-EVENT-REPUTATION-1",
  clinicianId: "SYN-CLINICIAN-1", evidenceType: "outcome_confirmed_case" as const,
  diseaseConceptIds: [], phenotypeConceptIds: [], careSettings: [],
  verified: true, outcomeConfirmed: true, occurredAt: "2026-01-01T00:00:00Z", expiresAt: null,
};
const cutoff = "2026-02-01T00:00:00Z";
const reputation = (evidence: typeof reputationEvidence[]) =>
  projectEvidenceReputation("SYN-CLINICIAN-1", cutoff, evidence);
assert.equal(reputation([reputationEvidence]).score, 6);
assert.deepEqual(reputation([reputationEvidence, reputationEvidence]), reputation([reputationEvidence]));
assert.deepEqual(reputation([reputationEvidence]), reputation([reputationEvidence]));
assert.equal(reputation([{ ...reputationEvidence, verified: false }]).score, null);
assert.equal(reputation([{ ...reputationEvidence, outcomeConfirmed: false }]).score, null);
assert.equal(reputation([{ ...reputationEvidence, clinicianId: "SYN-OTHER" }]).score, null);
assert.equal(reputation([{ ...reputationEvidence, occurredAt: "2027-01-01" }]).score, null);
assert.equal(projectEvidenceReputation("SYN-CLINICIAN-1", "invalid", [reputationEvidence]).score, null);
assert.equal(projectEvidenceReputation("SYN-CLINICIAN-1", cutoff,
  [{ ...reputationEvidence, expiresAt: cutoff }]).score, null);
assert.equal(reputation([reputationEvidence, { ...reputationEvidence, verified: false }]).score, null);
assert.deepEqual(reputation([reputationEvidence]).sourceEventIds, ["SYN-EVENT-REPUTATION-1"]);
console.log("Evidence reputation projection passed duplicate/replay, correction, expiry and clinician isolation.");
