export const DATA_ENVIRONMENTS = [
  "demo",
  "synthetic_validation",
  "development",
  "staging",
  "production",
] as const;

export type DataEnvironment = (typeof DATA_ENVIRONMENTS)[number];

export interface RuntimeInfo {
  dataEnvironment: DataEnvironment;
  demoDataEnabled: boolean;
  bannerRequired: boolean;
  bannerLabel: string | null;
}

export type SignalSeverity = "critical" | "high" | "moderate" | "watch" | "unknown";
export type SignalType =
  | "archive_pattern"
  | "symptom_anomaly"
  | "disease_incidence_change"
  | "chronic_disease_burden"
  | "patient_deterioration"
  | "treatment_failure"
  | "adverse_event"
  | "environmental_exposure"
  | "healthcare_associated_event"
  | "capacity_pressure"
  | "confirmed_infectious_outbreak";

export interface ArchivePatternSignal {
  id: string;
  recordKind: "signal";
  signalType: "archive_pattern";
  dataEnvironment: DataEnvironment;
  synthetic: boolean;
  isEpidemiologicalEvent: false;
  source: "Cortexa case archive";
  sourceCount: 1;
  title: string;
  disease: string;
  country: string;
  region: string;
  geographicPrecision: "country" | "multi_country" | "unknown";
  lat: null;
  lng: null;
  severity: "unknown";
  dclass: "unknown";
  date: null;
  cases: null;
  deaths: null;
  novel: null;
  observedCount: number;
  unresolvedRecordCount: number;
  summary: string;
  limitations: string[];
}

export interface MetadataOnlyLiteratureRecord {
  id: string;
  recordType: "metadata_only";
  dataEnvironment: DataEnvironment;
  synthetic: boolean;
  clinicalMatchingEligible: false;
  modelEvaluationEligible: false;
  reviewStatus: "requires_full_text_or_human_review";
  title: string;
  source: string;
  pmid: string | null;
  sourceUrl: string | null;
  sourceAuthors: string | null;
  sourceJournal: string | null;
  sourcePubDate: string | null;
  limitation: string;
}
