import assert from "node:assert/strict";
import fs from "node:fs";
import {
  ATLAS_CONCEPT_REGISTRY_VERSION,
  CLINICAL_CONCEPTS,
  descendantsOf,
  getClinicalConcept,
  resolveClinicalConcepts,
} from "../../shared/clinical-concepts.ts";
import {
  emptyCanonicalProjectionState,
  reduceCanonicalEvent,
  type CanonicalProjectionEvent,
} from "./reducer.ts";
import {
  actionTransitionAllowed,
  investigationTransitionAllowed,
} from "./transitions.ts";

const provenance = {
  sourceId: "atlas:source:synthetic-command",
  sourceSystem: "atlas.synthetic.command",
  permittedUses: ["synthetic_validation"],
  limitations: ["SYNTHETIC DATA"],
};

function event(
  eventId: string,
  streamSequence: number,
  eventType: string,
  payload: Record<string, unknown>,
  dataEnvironment: CanonicalProjectionEvent["dataEnvironment"] = "synthetic_validation",
): CanonicalProjectionEvent {
  const at = new Date(`2026-01-01T00:00:0${streamSequence}.000Z`);
  const streamDefinition: Record<string, [string, string]> = {
    "atlas.command.facility.registered.v1": ["facility", "facilityId"],
    "atlas.command.patient.registered.v1": ["patient", "patientId"],
    "atlas.command.encounter.recorded.v1": ["encounter", "encounterId"],
    "atlas.command.observation.recorded.v1": ["observation", "observationId"],
    "atlas.command.diagnosis.asserted.v1": ["diagnosis-assertion", "assertionId"],
    "atlas.command.case.opened.v1": ["case", "caseId"],
    "atlas.command.signal.detected.v1": ["signal", "signalId"],
    "atlas.command.investigation.opened.v1": ["investigation", "investigationId"],
    "atlas.command.investigation.transitioned.v1": ["investigation", "investigationId"],
    "atlas.command.action.assigned.v1": ["action", "actionId"],
    "atlas.command.action.transitioned.v1": ["action", "actionId"],
    "atlas.command.saved_view.created.v1": ["saved-view", "savedViewId"],
    "atlas.command.subscription.created.v1": ["subscription", "subscriptionId"],
  };
  const [aggregateType, idKey] =
    streamDefinition[eventType] ?? ["unknown", "id"];
  return {
    eventId,
    tenantId: "synthetic-tenant",
    organizationId: "synthetic-organization",
    dataEnvironment,
    streamId: `${aggregateType}:${String(payload[idKey] ?? "SYN-UNKNOWN")}`,
    streamSequence,
    eventType,
    actorId: "synthetic-user",
    occurredAt: at,
    recordedAt: at,
    provenance,
    verification: "unverified",
    confidence: null,
    payload: { ...payload, synthetic: true },
  };
}

assert.equal(ATLAS_CONCEPT_REGISTRY_VERSION, "atlas-concepts-2026.1");
assert.ok(CLINICAL_CONCEPTS.length >= 80);
assert.equal(
  getClinicalConcept("atlas:disease:heart-failure")?.preferredName,
  "Heart failure",
);
assert.ok(
  descendantsOf("atlas:disease:cardiovascular")
    .some(concept => concept.id === "atlas:disease:hfpef"),
);
assert.ok(
  CLINICAL_CONCEPTS.every(concept => concept.terminologyCodes.length === 0),
  "The starter registry must not invent terminology codes",
);
assert.ok(
  CLINICAL_CONCEPTS.every(concept => concept.status === "draft"),
  "Roadmap-derived concepts must remain draft until clinical terminology review",
);

const heartAttack = resolveClinicalConcepts("heart attack", { kind: "disease" });
assert.equal(heartAttack.candidates[0]?.concept.id, "atlas:disease:myocardial-infarction");
const originalPhrase = resolveClinicalConcepts("water pouring diarrhea", {
  kind: "phenotype",
});
assert.equal(
  originalPhrase.candidates[0]?.concept.id,
  "atlas:phenotype:high-volume-diarrhea",
);
const ms = resolveClinicalConcepts("MS", { kind: "disease" });
assert.equal(ms.candidates[0]?.concept.id, "atlas:disease:multiple-sclerosis");
assert.equal(ms.requiresDisambiguation, true);
assert.match(ms.ambiguityReason ?? "", /context-dependent/);

const events = [
  event("evt-facility", 1, "atlas.command.facility.registered.v1", {
    facilityId: "SYN-FACILITY-1",
    displayName: "Synthetic Medical Center",
  }),
  event("evt-patient", 1, "atlas.command.patient.registered.v1", {
    patientId: "SYN-PATIENT-1",
    pseudonym: "SYN-PSEUDONYM-1",
    demographics: { ageBand: "adult_40_64" },
    linkageState: "tenant_local",
  }),
  event("evt-case", 1, "atlas.command.case.opened.v1", {
    caseId: "SYN-CASE-1",
    patientId: "SYN-PATIENT-1",
    subjectType: "patient",
    title: "Synthetic mystery case",
  }),
  event("evt-investigation-open", 1, "atlas.command.investigation.opened.v1", {
    investigationId: "SYN-INVESTIGATION-1",
    state: "open",
    title: "Synthetic neurologic investigation",
  }),
  event("evt-investigation-active", 2, "atlas.command.investigation.transitioned.v1", {
    investigationId: "SYN-INVESTIGATION-1",
    state: "active",
    reason: "Synthetic reviewer accepted the investigation.",
  }),
  event("evt-action", 1, "atlas.command.action.assigned.v1", {
    actionId: "SYN-ACTION-1",
    status: "assigned",
    reason: "Request a structured synthetic review.",
  }),
  event("evt-action-complete", 2, "atlas.command.action.transitioned.v1", {
    actionId: "SYN-ACTION-1",
    status: "completed",
    completionResult: { result: "Synthetic review complete" },
  }),
  event("evt-signal", 1, "atlas.command.signal.detected.v1", {
    signalId: "SYN-SIGNAL-1",
    signalType: "symptom_anomaly",
    lifecycleState: "detected",
    observed: { availability: "unavailable", value: null },
    expected: { availability: "unknown", value: null },
  }),
];

const replay = () =>
  events.reduce(reduceCanonicalEvent, emptyCanonicalProjectionState());
assert.deepEqual(replay(), replay(), "Projection replay must be deterministic");
const projected = replay();
assert.equal(
  projected.facilities["SYN-FACILITY-1"]?.displayName,
  "Synthetic Medical Center",
);
assert.equal(projected.cases["SYN-CASE-1"]?.subjectType, "patient");
assert.equal(projected.investigations["SYN-INVESTIGATION-1"]?.state, "active");
assert.equal(projected.actions["SYN-ACTION-1"]?.status, "completed");
assert.deepEqual(
  projected.signals["SYN-SIGNAL-1"]?.observed,
  { availability: "unavailable", value: null },
);

assert.throws(
  () => reduceCanonicalEvent(
    emptyCanonicalProjectionState(),
    event(
      "evt-prod",
      1,
      "atlas.command.patient.registered.v1",
      { patientId: "SYN-PATIENT-PROD" },
      "production",
    ),
  ),
  /synthetic_projection_forbidden/,
);
assert.throws(
  () => reduceCanonicalEvent(
    emptyCanonicalProjectionState(),
    event("evt-orphan-transition", 1, "atlas.command.action.transitioned.v1", {
      actionId: "SYN-MISSING",
      status: "completed",
    }),
  ),
  /projection_action_not_assigned/,
);
assert.throws(
  () => reduceCanonicalEvent(
    emptyCanonicalProjectionState(),
    event("evt-unknown", 1, "atlas.command.unknown.v1", {
      id: "SYN-UNKNOWN",
    }),
  ),
  /unsupported_command_event_type/,
);
assert.throws(
  () => {
    const invalid = event(
      "evt-wrong-stream",
      1,
      "atlas.command.patient.registered.v1",
      { patientId: "SYN-PATIENT-WRONG-STREAM" },
    );
    invalid.streamId = "patient:SYN-DIFFERENT";
    reduceCanonicalEvent(emptyCanonicalProjectionState(), invalid);
  },
  /projection_stream_identity_mismatch/,
);
assert.throws(
  () => {
    const initial = reduceCanonicalEvent(
      emptyCanonicalProjectionState(),
      event("evt-action-sequence-open", 1, "atlas.command.action.assigned.v1", {
        actionId: "SYN-ACTION-SEQUENCE",
      }),
    );
    reduceCanonicalEvent(
      initial,
      event("evt-action-sequence-skip", 3, "atlas.command.action.transitioned.v1", {
        actionId: "SYN-ACTION-SEQUENCE",
        status: "completed",
      }),
    );
  },
  /projection_action_sequence_invalid/,
);
assert.throws(
  () => {
    const initial = reduceCanonicalEvent(
      emptyCanonicalProjectionState(),
      event("evt-action-illegal-open", 1, "atlas.command.action.assigned.v1", {
        actionId: "SYN-ACTION-ILLEGAL",
      }),
    );
    const completed = reduceCanonicalEvent(
      initial,
      event("evt-action-illegal-complete", 2, "atlas.command.action.transitioned.v1", {
        actionId: "SYN-ACTION-ILLEGAL",
        status: "completed",
      }),
    );
    reduceCanonicalEvent(
      completed,
      event("evt-action-illegal-reopen", 3, "atlas.command.action.transitioned.v1", {
        actionId: "SYN-ACTION-ILLEGAL",
        status: "in_progress",
      }),
    );
  },
  /invalid_action_transition/,
);
assert.equal(actionTransitionAllowed("assigned", "completed"), true);
assert.equal(actionTransitionAllowed("completed", "in_progress"), false);
assert.equal(investigationTransitionAllowed("open", "active"), true);
assert.equal(investigationTransitionAllowed("closed", "active"), false);

const migration = fs.readFileSync(
  new URL("../../migrations/0003_atlas_command_clinical_core.sql", import.meta.url),
  "utf8",
);
for (const table of [
  "disease_concepts",
  "phenotype_concepts",
  "patients",
  "encounters",
  "observations",
  "diagnosis_assertions",
  "clinical_signals",
  "investigations",
  "command_actions",
  "saved_views",
  "subscriptions",
]) {
  assert.match(migration, new RegExp(`CREATE TABLE IF NOT EXISTS ${table}`));
}
assert.match(migration, /FORCE ROW LEVEL SECURITY/);
assert.ok(
  (migration.match(/PRIMARY KEY \(tenant_id, data_environment, id\)/g) ?? [])
    .length >= 13,
  "Canonical object identities must be tenant/environment scoped",
);
assert.match(migration, /event_position bigint/);
assert.match(migration, /last_event_position bigint/);
assert.match(migration, /data_environment IN \('demo', 'synthetic_validation', 'development'\)/);
assert.match(migration, /chk_clinical_signals_observed/);
assert.match(migration, /chk_clinical_signals_expected/);
assert.match(migration, /chk_clinical_signals_observation_times/);
assert.match(migration, /concept_status varchar\(20\) NOT NULL DEFAULT 'draft'/);

const commandsSource = fs.readFileSync(
  new URL("./commands.ts", import.meta.url),
  "utf8",
);
assert.match(commandsSource, /ATLAS_CANONICAL_WRITE/);
assert.match(commandsSource, /synthetic_principals_only/);
assert.match(commandsSource, /excluded from federation, governed export, and model evaluation/);

const auditSource = fs.readFileSync(
  new URL("../security/audit.ts", import.meta.url),
  "utf8",
);
assert.match(auditSource, /atlas-domain-event-global-position-v1/);
assert.match(auditSource, /expectedStreamSequence/);
assert.match(auditSource, /event_stream_sequence_conflict/);

const explorerSource = fs.readFileSync(
  new URL("./explorer.ts", import.meta.url),
  "utf8",
);
assert.match(explorerSource, /minimumCellSize/);
assert.match(explorerSource, /baseline_not_selected_or_available/);
assert.match(explorerSource, /patientMembershipReturned: false/);
assert.doesNotMatch(explorerSource, /expectedCount:\s*0/);

console.log(
  `Atlas Command proof passed (${CLINICAL_CONCEPTS.length} roadmap-derived starter concepts; deterministic replay; production synthetic guard; truthful suppression).`,
);
