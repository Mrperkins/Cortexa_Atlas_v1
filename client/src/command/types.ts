export interface Wave2Status {
  dataEnvironment: string;
  synthetic: boolean;
  bannerLabel: string | null;
  productionActivation: "blocked";
  phase: "continuous_workflow";
  projector: string;
  featureFlags: {
    syntheticIngest: boolean;
    signalPipeline: boolean;
    aggregateMap: boolean;
    projectionRebuild: boolean;
  };
  postgis: {
    available: boolean;
    version: string | null;
  };
  boundaries: {
    syntheticOnly: true;
    realConnectors: false;
    externalNotifications: false;
    writeBack: false;
    patientDots: false;
    productionClinicalUse: false;
  };
}

export interface CommandQueueItem {
  id: string;
  kind: "signal" | "investigation" | "action" | "data_quality";
  title: string;
  state: string;
  sort_priority: number;
  occurred_at: string;
  detail: Record<string, unknown>;
}

export interface CommandSignal {
  id: string;
  signalType: string;
  lifecycleState: string;
  title: string;
  observedCount: number | null;
  observedAvailability: string;
  expectedCount: number | null;
  expectedAvailability: string;
  absoluteDifference: number | null;
  relativeIncrease: number | null;
  timeWindowStart: string;
  timeWindowEnd: string;
  geographicPrecision: string;
  facilityIds: string[];
  independentSourceCount: number | null;
  confidence: number | null;
  limitations: string[];
  confounders: string[];
  investigationId: string | null;
  affectedPatientCount: number;
  affectedEncounterCount: number;
  verification: string;
  synthetic: boolean;
}

export interface ConnectorHealth {
  id: string;
  connectorKey: string;
  displayName: string;
  state: string;
  authenticated: boolean;
  lastSuccessfulSyncAt: string | null;
  lastAttemptedSyncAt: string | null;
  recordsImported: number;
  currentLagSeconds: number | null;
  errorState: string | null;
  license: Record<string, unknown>;
  permittedUses: string[];
  dataQuality: string;
  geographicCoverage: Record<string, unknown>;
  synthetic: boolean;
  syntheticTestAdapter: boolean;
}

export interface CommandOverview {
  dataEnvironment: string;
  synthetic: boolean;
  regionId: string;
  queue: CommandQueueItem[];
  signals: CommandSignal[];
  connectors: ConnectorHealth[];
  timeline: CommandTimelineEvent[];
  limitations: string[];
}

export interface CommandTimelineEvent {
  eventId: string;
  eventType: string;
  actorId: string;
  aggregateType: string;
  occurredAt: string;
  recordedAt: string;
  verification: string;
}

export interface AggregateMapCell {
  cellId: string;
  regionId: string;
  facilityCount: number;
  independentSourceCount: number;
  count: number;
  centroid: { latitude: number; longitude: number } | null;
  precision: string;
  suppressed: boolean;
  displayedCount: number | null;
  suppressionReason: string | null;
}

export interface AggregateMapResponse {
  mode: "symptom_activity" | "disease_burden";
  regionId: string;
  cells: AggregateMapCell[];
  visibleAggregatePatientCount?: number;
  suppressedCellCount: number;
  minimumCellSize: number;
  patientLocationsReturned: false;
  limitations: string[];
}

export interface InvestigationSummary {
  id: string;
  title: string;
  state: string;
  priority?: string;
}

export interface InvestigationWorkspaceResponse {
  dataEnvironment: string;
  synthetic: boolean;
  investigation: {
    id: string;
    title: string;
    state: string;
    priority: string;
    owner_id: string | null;
    detection_summary: string;
    scope: Record<string, unknown>;
    updated_at: string;
    source_event_id?: string;
    projection_version?: number;
  };
  links: Array<Record<string, unknown>>;
  evidenceBoard: Array<Record<string, unknown>>;
  contributions: Array<Record<string, unknown> & {
    id: string;
    contribution_type: string;
    body: string;
    author_id: string;
    independent_initial_opinion: boolean;
    reveal_group_id: string | null;
    revealed_at: string | null;
    hidden: boolean;
  }>;
  decisions: Array<Record<string, unknown>>;
  actions: Array<Record<string, unknown>>;
  outcome: Record<string, unknown> | null;
  timeline: Array<{
    eventId: string;
    eventType: string;
    actorId: string;
    occurredAt: string;
    verification: string;
  }>;
  limitations: string[];
}

export interface ClinicianMatch {
  clinicianId: string;
  displayName: string;
  score: number;
  eligible: boolean;
  reasons: string[];
  limitations: string[];
  evidenceIds: string[];
  credentialBoundary: string;
  reputation?: { policy: string; score: number | null; evidenceIds: string[]; sourceEventIds: string[] };
}

export interface SignalMember {
  patientId: string;
  pseudonym: string;
  demographics: Record<string, unknown>;
  encounterId: string;
  facilityId: string;
  observationId: string;
  originalWording: string;
  phenotypeConceptId: string;
  observedAt: string;
  sourceId: string;
  membershipReason: string;
}

export interface Wave3Status {
  dataEnvironment: string;
  synthetic: boolean;
  bannerLabel: string | null;
  productionActivation: "blocked";
  phase: "longitudinal_enterprise";
  projector: string;
  featureFlags: {
    syntheticLongitudinalScenario: boolean;
    patientReviewSignals: boolean;
    enterpriseOperations: boolean;
    federationPrivacyPreview: boolean;
    sandboxActionLifecycle: boolean;
    projectionReplay: boolean;
  };
  roles: string[];
  navigation: string[];
  patientSelfScopeCount: number;
  boundaries: {
    syntheticOnly: true;
    reviewSignalsAreDiagnoses: false;
    realConnectors: false;
    realPatientData: false;
    externalNetworkDelivery: false;
    productionWriteBack: false;
    federationTransport: false;
    researchExport: false;
    productionModelUse: false;
    patientSpeculation: false;
  };
  activationRequirements: string[];
}

export interface PatientReviewSignal {
  id: string;
  patientId: string;
  moduleId: "heart_failure" | "stroke" | "multiple_sclerosis" | "dementia";
  baselineId: string;
  state: string;
  title: string;
  whatChanged: string[];
  comparedWith: string;
  reviewQuestion: string;
  possibleExplanations: string[];
  contradictions: string[];
  evidence: Array<{
    kind: string;
    observationCode: string;
    observedValue: number | null;
    baselineMedian: number;
    baselineMad: number;
    robustZ: number | null;
    windowStart: string;
    windowEnd: string;
    supportingObservationIds: string[];
    explanation: string;
    limitations: string[];
  }>;
  dataQualityLimitations: string[];
  limitations: string[];
  reviewPriority: string;
  confidence: number | null;
  clinicalReviewStatus: string;
  productionEligible: false;
  detectedAt: string | null;
  lastReviewedAt: string | null;
  lastReviewedBy: string | null;
  verification: string;
  projectionVersion: number;
  reviewCount: number;
  baseline: {
    observationCode: string;
    unit: string;
    sampleCount: number;
    sampleObservationIds: string[];
    independentSourceCount: number;
    sourceIds: string[];
    median: number;
    medianAbsoluteDeviation: number;
    fingerprint: string;
    asOf: string | null;
  };
}

export interface PatientReviewSignalsResponse {
  dataEnvironment: string;
  synthetic: boolean;
  diagnosticBoundary: string;
  signals: PatientReviewSignal[];
}

export interface PatientVerifiedSummary {
  dataEnvironment: string;
  synthetic: boolean;
  patientId: string;
  verifiedBaselines: Array<{
    observation_code: string;
    unit: string;
    available: boolean;
    sample_count: number;
    as_of: string;
    verification: string;
    limitations: string[];
  }>;
  verifiedFindings: [];
  reviewSignals: [];
  limitations: string[];
}

export interface EnterpriseOverview {
  dataEnvironment: string;
  synthetic: boolean;
  capacity: Array<{
    id: string;
    facilityId: string;
    metric: string;
    observedAt: string | null;
    value: number | null;
    unit: string | null;
    availability: string;
    sourceId: string;
    verified: boolean;
    limitations: string[];
  }>;
  transfers: Array<{
    id: string;
    patientId: string | null;
    originFacilityId: string;
    destinationFacilityId: string | null;
    requestedAt: string | null;
    acceptedAt: string | null;
    departedAt: string | null;
    arrivedAt: string | null;
    status: string;
    reason: string;
    delayReason: string | null;
  }>;
  connectorRecovery: Array<{
    id: string;
    connectorInstanceId: string;
    attemptNumber: number;
    state: string;
    reason: string;
    scheduledAt: string | null;
    startedAt: string | null;
    completedAt: string | null;
    nextAttemptAt: string | null;
    errorState: string | null;
  }>;
  connectorSandboxes: Array<{
    key: string;
    standard: string;
    capabilities: readonly string[];
    implementation: "contract_only_no_transport";
  }>;
  externalActions: Array<{
    id: string;
    actionType: string;
    targetSystem: string;
    targetResourceId: string;
    reason: string;
    payloadSummary: Record<string, unknown>;
    state: string;
    previewedBy: string;
    previewedAt: string | null;
    approvedBy: string | null;
    approvedAt: string | null;
    committedAt: string | null;
    confirmedAt: string | null;
    reconciliation: Record<string, unknown> | null;
    productionEligible: false;
    projectionVersion: number;
  }>;
  federationPeers: Array<{
    id: string;
    peerOrganizationId: string;
    displayName: string;
    state: string;
    capabilities: string[];
    permittedUses: string[];
    minimumCellSize: number;
    minimumOrganizations: number;
    lastVerifiedAt: string | null;
    revokedAt: string | null;
  }>;
  federatedPrivacyPreview: Array<{
    cellId: string;
    count: number | null;
    sourceOrganizationCount: number | null;
    suppressed: boolean;
    suppressionReason: string | null;
  }>;
  researchCohorts: Array<{
    id: string;
    requestedBy: string;
    name: string;
    purpose: string;
    queryFingerprint: string;
    registryVersion: string;
    projectionVersion: string;
    asOf: string | null;
    requestedAt: string | null;
    expiresAt: string | null;
    minimumCellSize: number;
    permittedUses: string[];
    licenseIds: string[];
    reviewState: string;
    reviewedBy: string | null;
    reviewedAt: string | null;
    denialReason: string | null;
    exportEligible: false;
  }>;
  models: Array<{
    id: string;
    name: string;
    modelVersion: string;
    workflowVersion: string;
    intendedUse: string;
    prohibitedUses: string[];
    lifecycleStage: string;
    outcomeConfirmedLabelsOnly: true;
    productionEligible: false;
    ownerId: string;
  }>;
  boundaries: {
    realConnectors: false;
    realPatientData: false;
    externalNetworkDelivery: false;
    productionWriteBack: false;
    federationTransport: false;
    researchExport: false;
    productionModelUse: false;
  };
}
