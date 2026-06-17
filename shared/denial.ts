/**
 * Cortexa Atlas — Denial-prevention engine types (Phase 2 / WS-2b).
 *
 * The denial engine validates an encounter's documentation against a set of rules and
 * returns a denial-risk assessment + CDI-style clarification queries. It is profile-
 * pluggable: EMS (NEMSIS + ground-ambulance) vs hospital (ICD-10-CM/CPT) share one
 * engine and scoring, differing only in their rule packs.
 *
 * This is the Atlas-hosted home of the "shield" that Co-pilot and the Epic-store app
 * call as thin clients (the same client/engine split already used for DDx grounding).
 *
 * NOTE: the seed rule pack + any ICD-10 examples are a starter set, clearly labelled,
 * to be expanded/validated against payer policy and the official code dictionaries.
 * The engine (rule evaluation + scoring + CDI generation) is independent of that data.
 */

export type BillingProfile = "ems" | "hospital";

/** Profile-agnostic, de-identified encounter signals the engine reasons over. */
export interface DenialEncounterInput {
  profile: BillingProfile;
  /** Optional payer id — selects a payer-specific rule configuration when present. */
  payerId?: string;
  chiefComplaint?: string;
  primaryImpression?: string;
  /** Free-text narrative (used for keyword presence checks, e.g. "12-lead ECG"). */
  narrativeText?: string;
  age?: number;
  /** Which vitals were captured, e.g. ["hr","sbp","rr","spo2"]. */
  vitalsCaptured?: string[];
  proceduresPerformed?: string[];
  medicationsGiven?: string[];
  /** EMS: destination facility for a transport claim. */
  transportDestination?: string;
  /** EMS: whether the patient was transported (drives transport medical-necessity rules). */
  transported?: boolean;
  /** Whether allergy status (incl. NKDA) was documented at all. */
  allergyStatusDocumented?: boolean;
}

export type DenialSeverity = "info" | "warning" | "critical";

export type DenialCategory =
  | "pertinent_negative"
  | "specificity"
  | "medical_necessity"
  | "completeness"
  | "coding";

/** Illustrative code suggestion attached to a finding (examples, not authoritative). */
export interface CodeSuggestion {
  system: "ICD-10-CM" | "CPT" | "NEMSIS";
  code?: string;
  label: string;
}

export interface DenialFinding {
  ruleId: string;
  category: DenialCategory;
  severity: DenialSeverity;
  message: string;
  suggestion: string;
  codeSuggestion?: CodeSuggestion;
}

/** A compliant, non-leading CDI clarification query generated from a finding. */
export interface CdiQuery {
  findingRuleId: string;
  question: string;
}

export type RiskBand = "low" | "moderate" | "high";

export interface DenialAssessment {
  profile: BillingProfile;
  /** Name of the payer rule configuration applied, if any. */
  appliedPayer?: string;
  findings: DenialFinding[];
  cdiQueries: CdiQuery[];
  /** 0–100; higher = more likely to be denied or to trigger a payer/CDI query. */
  riskScore: number;
  riskBand: RiskBand;
}

/** Per-rule override a payer config can apply (e.g. make a rule critical). */
export interface PayerRuleOverride {
  weight?: number;
  severity?: DenialSeverity;
}

/**
 * A payer-specific rule configuration. Lets "Payer A vs Payer B" require different things
 * (pain point #20) by enabling a subset of rules and/or overriding their weight/severity —
 * all as data, so configs can be loaded/updated without code changes.
 */
export interface PayerRuleConfig {
  payerId: string;
  name: string;
  profile: BillingProfile;
  /** If present, only these rule ids are active for this payer. */
  enabledRuleIds?: string[];
  /** Per-rule weight/severity overrides. */
  overrides?: Record<string, PayerRuleOverride>;
}

/** Aggregate denial-risk analytics for an RCM/CFO view (WS-2c). */
export interface RcmSummary {
  totalEncounters: number;
  byRiskBand: Record<RiskBand, number>;
  highRiskCount: number;
  averageRiskScore: number;
  /** Most frequent findings across the batch. */
  topFindings: Array<{ ruleId: string; message: string; count: number }>;
  /** Estimated rework exposure = high-risk encounters × per-claim rework cost. */
  estimatedReworkCost: number;
  perClaimReworkCost: number;
}

/** A documentation package suitable for attaching to an RFI / appeal (#14). */
export interface DocumentationPackage {
  profile: BillingProfile;
  appliedPayer?: string;
  riskBand: RiskBand;
  riskScore: number;
  gaps: DenialFinding[];
  cdiQueries: CdiQuery[];
  /** Human-readable, RFI-ready summary text. */
  summary: string;
}

/**
 * A single denial rule. Rules are data (static message/suggestion/code/query) plus a
 * pure `triggered` predicate, so a pack can be swapped or loaded from config to handle
 * payer-rule volatility without code changes.
 */
export interface DenialRule {
  id: string;
  profile: BillingProfile | "all";
  category: DenialCategory;
  severity: DenialSeverity;
  /** Contribution to the risk score when triggered. */
  weight: number;
  message: string;
  suggestion: string;
  codeSuggestion?: CodeSuggestion;
  /** Optional CDI clarification query text emitted when the rule triggers. */
  cdiQuery?: string;
  triggered: (e: DenialEncounterInput) => boolean;
}
