import {
  buildPatientReviewSignal,
  computePersonalizedBaseline,
  connectorRetryDelaySeconds,
  detectPatientChanges,
  enforceFederatedAggregatePrivacy,
  governedModelSchema,
  researchCohortRequestSchema,
  type BaselineSample,
  type DiseaseMonitoringModuleId,
  type PatientChangePolicy,
} from "../../shared/longitudinal-enterprise.ts";

const DAY_MS = 86_400_000;

interface SyntheticLongitudinalDefinition {
  patientId: string;
  pseudonym: string;
  moduleId: DiseaseMonitoringModuleId;
  observationCode: string;
  unit: string;
  baselineValues: number[];
  recentValues: number[];
  contradictions: string[];
  dataQualityLimitations: string[];
}

const POLICY: PatientChangePolicy = {
  policyVersion: "1.0",
  abruptRobustZ: 3,
  driftMadUnits: 3,
  variabilityRatio: 2,
  repeatedEpisodeCount: 2,
  failureToBaselineCount: 3,
  recentWindowSamples: 8,
};

const DEFINITIONS: SyntheticLongitudinalDefinition[] = [
  {
    patientId: "SYN-PAT-LONG-HF",
    pseudonym: "Synthetic HF trajectory",
    moduleId: "heart_failure",
    observationCode: "body_weight",
    unit: "kg",
    baselineValues: [77.8, 78.1, 78.4, 77.9, 78.2, 78, 78.3, 77.7],
    recentValues: [79.1, 80.4, 81.8, 83.2],
    contradictions: [
      "No verified admission, BNP result, or clinician-confirmed edema finding is present.",
    ],
    dataQualityLimitations: [
      "Synthetic home-scale values do not establish volume overload.",
    ],
  },
  {
    patientId: "SYN-PAT-LONG-STROKE",
    pseudonym: "Synthetic stroke trajectory",
    moduleId: "stroke",
    observationCode: "systolic_blood_pressure",
    unit: "mmHg",
    baselineValues: [126, 132, 128, 130, 127, 134, 129, 131],
    recentValues: [148, 154, 161, 158],
    contradictions: [
      "No verified new focal neurologic symptom is present in the synthetic record.",
    ],
    dataQualityLimitations: [
      "Synthetic readings do not include cuff validation or measurement position.",
    ],
  },
  {
    patientId: "SYN-PAT-LONG-MS",
    pseudonym: "Synthetic MS trajectory",
    moduleId: "multiple_sclerosis",
    observationCode: "mobility_score",
    unit: "points",
    baselineValues: [82, 84, 83, 81, 85, 82, 84, 83],
    recentValues: [78, 73, 69, 66],
    contradictions: [
      "No verified new lesion, relapse diagnosis, or infection result is present.",
    ],
    dataQualityLimitations: [
      "Synthetic mobility scores may vary with fatigue, device use, or collection setting.",
    ],
  },
  {
    patientId: "SYN-PAT-LONG-DEMENTIA",
    pseudonym: "Synthetic cognitive trajectory",
    moduleId: "dementia",
    observationCode: "cognitive_score",
    unit: "points",
    baselineValues: [25, 26, 25, 24, 26, 25, 24, 25],
    recentValues: [23, 21, 19, 18],
    contradictions: [
      "No verified delirium assessment or reversible-cause evaluation is present.",
    ],
    dataQualityLimitations: [
      "Synthetic scores do not establish a dementia diagnosis or rate of progression.",
    ],
  },
];

function sampleSeries(input: {
  patientId: string;
  observationCode: string;
  unit: string;
  values: number[];
  anchor: Date;
  firstOffsetDays: number;
  sourcePrefix: string;
}): BaselineSample[] {
  return input.values.map((value, index) => ({
    observationId:
      `SYN-OBS-${input.patientId.replace("SYN-PAT-", "")}-${input.sourcePrefix}-${index + 1}`,
    observationCode: input.observationCode,
    observedAt: new Date(
      input.anchor.getTime() +
      (input.firstOffsetDays + index * 3) * DAY_MS,
    ).toISOString(),
    value,
    unit: input.unit,
    sourceId: `SYN-SOURCE-${input.sourcePrefix}-${(index % 2) + 1}`,
    verification: "source_verified",
    dataQuality: "complete",
  }));
}

export function buildSyntheticLongitudinalEnterpriseScenario(anchor: Date) {
  const patients = DEFINITIONS.map((definition, ordinal) => {
    const baselineSamples = sampleSeries({
      patientId: definition.patientId,
      observationCode: definition.observationCode,
      unit: definition.unit,
      values: definition.baselineValues,
      anchor,
      firstOffsetDays: -70,
      sourcePrefix: `BASE-${ordinal + 1}`,
    });
    const baseline = computePersonalizedBaseline(
      {
        definitionVersion: "1.0",
        patientId: definition.patientId,
        observationCode: definition.observationCode,
        unit: definition.unit,
        method: "median_mad",
        minimumSamples: 8,
        lookbackDays: 365,
        asOf: anchor.toISOString(),
      },
      baselineSamples,
    );
    const recentSamples = sampleSeries({
      patientId: definition.patientId,
      observationCode: definition.observationCode,
      unit: definition.unit,
      values: definition.recentValues,
      anchor,
      firstOffsetDays: -10,
      sourcePrefix: `RECENT-${ordinal + 1}`,
    });
    const changes = detectPatientChanges({
      baseline,
      recentSamples,
      policy: POLICY,
    });
    if (!baseline.available || changes.length === 0) {
      throw new Error("synthetic_longitudinal_fixture_did_not_trigger");
    }
    const baselineId = `SYN-BASELINE-${definition.moduleId.toUpperCase()}`;
    const signalId = `SYN-PATIENT-SIGNAL-${definition.moduleId.toUpperCase()}`;
    return {
      patientId: definition.patientId,
      pseudonym: definition.pseudonym,
      moduleId: definition.moduleId,
      baselineId,
      baselineSamples,
      recentSamples,
      baseline,
      signal: buildPatientReviewSignal({
        signalId,
        patientId: definition.patientId,
        moduleId: definition.moduleId,
        baselineId,
        detectedAt: anchor.toISOString(),
        changeEvidence: changes,
        contradictions: definition.contradictions,
        dataQualityLimitations: definition.dataQualityLimitations,
      }),
    };
  });

  const capacity = [
    {
      snapshotId: "SYN-CAPACITY-ED-1",
      facilityId: "SYN-FAC-NORTH",
      metric: "ed_volume" as const,
      observedAt: anchor.toISOString(),
      value: 37,
      unit: "active_encounters",
      availability: "available" as const,
      sourceId: "SYN-SOURCE-OPS-1",
      verified: true,
      limitations: ["Synthetic capacity snapshot; not a live facility census."],
    },
    {
      snapshotId: "SYN-CAPACITY-ICU-1",
      facilityId: "SYN-FAC-CENTRAL",
      metric: "icu_pressure" as const,
      observedAt: anchor.toISOString(),
      value: 88,
      unit: "percent_occupied",
      availability: "available" as const,
      sourceId: "SYN-SOURCE-OPS-2",
      verified: true,
      limitations: ["Synthetic capacity snapshot; not a transfer directive."],
    },
    {
      snapshotId: "SYN-CAPACITY-LAB-1",
      facilityId: "SYN-FAC-WEST",
      metric: "lab_capability" as const,
      observedAt: anchor.toISOString(),
      value: null,
      unit: null,
      availability: "delayed" as const,
      sourceId: "SYN-SOURCE-OPS-3",
      verified: true,
      limitations: ["Synthetic capability delay without operational consequence."],
    },
  ];

  const transfers = [
    {
      transferId: "SYN-TRANSFER-1",
      patientId: "SYN-PAT-LONG-STROKE",
      originFacilityId: "SYN-FAC-NORTH",
      destinationFacilityId: "SYN-FAC-CENTRAL",
      requestedAt: new Date(anchor.getTime() - 65 * 60_000).toISOString(),
      acceptedAt: new Date(anchor.getTime() - 40 * 60_000).toISOString(),
      status: "accepted" as const,
      reason: "Synthetic neurovascular capability routing validation.",
      delayReason: "Synthetic receiving-bed coordination interval.",
    },
  ];

  const recovery = [
    {
      recoveryId: "SYN-RECOVERY-FHIR-1",
      connectorInstanceId: "SYN-CONNECTOR-FHIR",
      attemptNumber: 1,
      state: "queued" as const,
      reason: "Synthetic timeout injected to verify bounded retry and truthful health.",
      scheduledAt: anchor.toISOString(),
      nextAttemptAt: new Date(
        anchor.getTime() + connectorRetryDelaySeconds(1) * 1_000,
      ).toISOString(),
    },
  ];

  const externalAction = {
    transactionId: "SYN-EXTERNAL-ACTION-1",
    actionType: "ehr_writeback" as const,
    targetSystem: "Synthetic FHIR sandbox",
    targetResourceId: "SYN-PAT-LONG-HF",
    reason:
      "Preview a synthetic clinician review task without contacting an external system.",
    payloadSummary: {
      resourceType: "Task",
      intent: "order",
      status: "draft",
      patientReference: "synthetic-only",
    },
    idempotencyKey: "wave3-synthetic-writeback-preview-v1",
    previewedAt: anchor.toISOString(),
  };

  const research = researchCohortRequestSchema.parse({
    cohortId: "SYN-COHORT-LONGITUDINAL-1",
    name: "Synthetic longitudinal review cohort",
    purpose:
      "Validate privacy, provenance, expiry, and export-denial controls without real records.",
    queryFingerprint: "q1-deadbeef",
    registryVersion: "atlas-clinical-concepts-v1",
    projectionVersion: "atlas-wave3-projector-v1",
    asOf: anchor.toISOString(),
    requestedAt: anchor.toISOString(),
    expiresAt: new Date(anchor.getTime() + 7 * DAY_MS).toISOString(),
    minimumCellSize: 10,
    permittedUses: ["synthetic_validation"],
    licenseIds: ["atlas-synthetic-validation-license"],
  });

  const model = governedModelSchema.parse({
    modelId: "SYN-MODEL-LONGITUDINAL-1",
    name: "Synthetic median/MAD change detector",
    modelVersion: "1.0.0",
    workflowVersion: "atlas-wave3-review-v1",
    intendedUse:
      "Offline validation of explainable patient-review signals using synthetic observations.",
    prohibitedUses: [
      "Diagnosis",
      "Autonomous treatment recommendation",
      "Production patient prioritization",
      "Federated model evaluation",
    ],
    stage: "offline_evaluation",
    outcomeConfirmedLabelsOnly: true,
    productionEligible: false,
  });

  const federatedPrivacyPreview = enforceFederatedAggregatePrivacy(
    [
      { cellId: "region:north", sourceOrganizationCount: 3, count: 18 },
      { cellId: "region:central", sourceOrganizationCount: 1, count: 22 },
      { cellId: "region:west", sourceOrganizationCount: 2, count: 4 },
    ],
    10,
    2,
  );

  return {
    anchor: anchor.toISOString(),
    patients,
    capacity,
    transfers,
    recovery,
    externalAction,
    research,
    model,
    federationPeer: {
      peerId: "SYN-FEDERATION-PEER-1",
      peerOrganizationId: "SYN-ORG-REGIONAL-1",
      displayName: "Synthetic regional aggregate sandbox",
      state: "sandbox_only",
      capabilities: ["aggregate_query", "correction_receipt"],
      permittedUses: ["synthetic_validation"],
      minimumCellSize: 10,
      minimumOrganizations: 2,
    },
    federatedPrivacyPreview,
  };
}
