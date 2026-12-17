export interface ReputationReconciliation {
  policy: "reputation_reconciliation_dry_run_v1";
  calculatedAt: string;
  historicalReconstruction: "unavailable_without_reviewed_lineage";
  legacy: Array<{
    specialistId: string; storedScore: number | null;
    valueState: "recorded_unverified" | "invalid_unavailable";
    replacementScore: null;
    disposition: "preserve_unresolved";
  }>;
  currentSyntheticEvidence: Array<{
    clinicianId: string; score: number | null; evidenceIds: string[]; sourceEventIds: string[];
  }>;
  truncated: { legacy: boolean; currentSyntheticEvidence: boolean };
  changesApplied: false;
  identityMappingEstablished: false;
  clinicalRoutingAllowed: false;
}
