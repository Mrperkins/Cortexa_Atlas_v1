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
