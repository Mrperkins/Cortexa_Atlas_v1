/**
 * Denial-prevention engine (Phase 2 / WS-2b).
 *
 * Evaluates an encounter against its profile's rule pack and returns a denial-risk
 * assessment: the triggered findings, a 0–100 risk score (weighted by severity), a
 * risk band, and compliant CDI clarification queries generated from the findings.
 *
 * Pure and dependency-free (no DB/network) so it runs under the offline verify script.
 */

import type {
  CdiQuery,
  DenialAssessment,
  DenialEncounterInput,
  DenialFinding,
  RiskBand,
} from "../../shared/denial.ts";
import { resolvePayerRules } from "./payerConfig.ts";

const RISK_CAP = 100;

function bandFor(score: number): RiskBand {
  if (score >= 50) return "high";
  if (score >= 20) return "moderate";
  return "low";
}

/** Run the denial review for a single encounter (optionally payer-specific). */
export function reviewEncounter(input: DenialEncounterInput): DenialAssessment {
  const { rules, appliedPayer } = resolvePayerRules(input.profile, input.payerId);
  const findings: DenialFinding[] = [];
  const cdiQueries: CdiQuery[] = [];
  let score = 0;

  for (const rule of rules) {
    let triggered = false;
    try {
      triggered = rule.triggered(input);
    } catch {
      // A faulty rule predicate must never break the whole review.
      triggered = false;
    }
    if (!triggered) continue;

    findings.push({
      ruleId: rule.id,
      category: rule.category,
      severity: rule.severity,
      message: rule.message,
      suggestion: rule.suggestion,
      codeSuggestion: rule.codeSuggestion,
    });
    score += rule.weight;
    if (rule.cdiQuery) {
      cdiQueries.push({ findingRuleId: rule.id, question: rule.cdiQuery });
    }
  }

  const riskScore = Math.min(RISK_CAP, score);
  // A critical finding (e.g. a hard denial driver) is high-risk regardless of score.
  const hasCritical = findings.some((f) => f.severity === "critical");
  return {
    profile: input.profile,
    appliedPayer,
    findings,
    cdiQueries,
    riskScore,
    riskBand: hasCritical ? "high" : bandFor(riskScore),
  };
}
