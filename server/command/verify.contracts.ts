import assert from "node:assert/strict";
import {
  explorerQuerySchema,
  queryFingerprint,
} from "../../shared/command.ts";
import {
  actionAssignedCommandSchema,
  diagnosisAssertedCommandSchema,
  investigationTransitionCommandSchema,
  signalDetectedCommandSchema,
} from "./contracts.ts";

const explorerA = explorerQuerySchema.parse({
  scope: { subject: "population" },
  concepts: {
    diseases: [
      {
        conceptId: "atlas:disease:heart-failure",
        includeDescendants: true,
        assertionStates: ["probable", "clinician_confirmed"],
      },
      {
        conceptId: "atlas:disease:ischemic-stroke",
        assertionStates: ["clinician_confirmed"],
      },
    ],
    phenotypes: [],
  },
  signalMode: "total_burden",
});
const explorerB = explorerQuerySchema.parse({
  scope: { subject: "population" },
  concepts: {
    diseases: [...explorerA.concepts.diseases].reverse(),
    phenotypes: [],
  },
  signalMode: "total_burden",
});
assert.equal(
  queryFingerprint(explorerA),
  queryFingerprint(explorerB),
  "Explorer fingerprints must be stable for order-insensitive selections",
);

assert.equal(
  signalDetectedCommandSchema.safeParse({
    idempotencyKey: "signal-negative-count",
    signalId: "SYN-SIGNAL-NEGATIVE",
    signalType: "symptom_anomaly",
    lifecycleState: "detected",
    title: "Synthetic invalid signal",
    subjectScope: { subject: "population" },
    observed: { availability: "available", value: -1 },
    expected: { availability: "unknown", value: null },
    timeWindowStart: "2026-01-01T00:00:00.000Z",
    timeWindowEnd: "2026-01-02T00:00:00.000Z",
    geography: {},
    geographicPrecision: "unknown",
    method: "synthetic-proof",
    methodVersion: "1",
  }).success,
  false,
);
assert.equal(
  signalDetectedCommandSchema.safeParse({
    idempotencyKey: "signal-confirmed-outbreak",
    signalId: "SYN-SIGNAL-OUTBREAK",
    signalType: "confirmed_infectious_outbreak",
    lifecycleState: "detected",
    title: "Synthetic invalid outbreak claim",
    subjectScope: { subject: "population" },
    observed: { availability: "unavailable", value: null },
    expected: { availability: "unknown", value: null },
    timeWindowStart: "2026-01-01T00:00:00.000Z",
    timeWindowEnd: "2026-01-02T00:00:00.000Z",
    geography: {},
    geographicPrecision: "unknown",
    method: "synthetic-proof",
    methodVersion: "1",
  }).success,
  false,
);
assert.equal(
  diagnosisAssertedCommandSchema.safeParse({
    idempotencyKey: "diagnosis-model-confirmed",
    assertionId: "SYN-DIAGNOSIS-MODEL",
    patientId: "SYN-PATIENT-1",
    diseaseConceptId: "atlas:disease:multiple-sclerosis",
    assertionState: "laboratory_confirmed",
    assertionMethod: "model_inferred",
    effectiveAt: "2026-01-01T00:00:00.000Z",
    verification: "unverified",
  }).success,
  false,
);
assert.equal(
  investigationTransitionCommandSchema.safeParse({
    idempotencyKey: "investigation-close-without-outcome",
    state: "closed",
    reason: "Synthetic closure missing a required outcome.",
    transitionedAt: "2026-01-01T00:00:00.000Z",
  }).success,
  false,
);
assert.equal(
  actionAssignedCommandSchema.safeParse({
    idempotencyKey: "action-mismatched-investigation",
    actionId: "SYN-ACTION-MISMATCH",
    investigationId: "SYN-INVESTIGATION-1",
    actionType: "request_review",
    reason: "Synthetic action with mismatched investigation target.",
    targetType: "investigation",
    targetId: "SYN-INVESTIGATION-2",
  }).success,
  false,
);

console.log(
  "Atlas Command contract proof passed (stable queries; clinical and signal invariants).",
);
