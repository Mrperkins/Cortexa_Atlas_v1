/**
 * Denial analytics + RFI packaging (Phase 2 / WS-2c).
 *
 * - summarizeAssessments: aggregate denial-risk across many encounters for an RCM/CFO
 *   view (risk distribution, top findings, estimated rework exposure).
 * - buildDocumentationPackage: turn one assessment into an RFI/appeal-ready summary (#14).
 *
 * Pure and dependency-free for offline verification.
 */

import type {
  DenialAssessment,
  DenialEncounterInput,
  DocumentationPackage,
  RcmSummary,
  RiskBand,
} from "../../shared/denial.ts";

/** Industry-cited average cost to rework/appeal a denied claim (USD). */
export const DEFAULT_PER_CLAIM_REWORK = 25;

export function summarizeAssessments(
  assessments: DenialAssessment[],
  perClaimReworkCost: number = DEFAULT_PER_CLAIM_REWORK,
): RcmSummary {
  const byRiskBand: Record<RiskBand, number> = { low: 0, moderate: 0, high: 0 };
  const findingCounts = new Map<string, { message: string; count: number }>();
  let scoreSum = 0;

  for (const a of assessments) {
    byRiskBand[a.riskBand] += 1;
    scoreSum += a.riskScore;
    for (const f of a.findings) {
      const cur = findingCounts.get(f.ruleId) ?? { message: f.message, count: 0 };
      cur.count += 1;
      findingCounts.set(f.ruleId, cur);
    }
  }

  const total = assessments.length;
  const topFindings = Array.from(findingCounts.entries())
    .map(([ruleId, v]) => ({ ruleId, message: v.message, count: v.count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  return {
    totalEncounters: total,
    byRiskBand,
    highRiskCount: byRiskBand.high,
    averageRiskScore: total > 0 ? Math.round(scoreSum / total) : 0,
    topFindings,
    perClaimReworkCost,
    estimatedReworkCost: byRiskBand.high * perClaimReworkCost,
  };
}

export function buildDocumentationPackage(
  input: DenialEncounterInput,
  assessment: DenialAssessment,
): DocumentationPackage {
  const lines: string[] = [];
  lines.push(`Profile: ${input.profile}${assessment.appliedPayer ? ` | Payer: ${assessment.appliedPayer}` : ""}`);
  lines.push(`Denial risk: ${assessment.riskBand} (${assessment.riskScore}/100)`);

  if (assessment.findings.length === 0) {
    lines.push("No documentation gaps detected.");
  } else {
    lines.push(`${assessment.findings.length} documentation gap(s):`);
    for (const f of assessment.findings) {
      lines.push(`- [${f.severity}] ${f.message} — ${f.suggestion}`);
    }
  }

  if (assessment.cdiQueries.length > 0) {
    lines.push("CDI clarification queries:");
    for (const q of assessment.cdiQueries) lines.push(`- ${q.question}`);
  }

  return {
    profile: input.profile,
    appliedPayer: assessment.appliedPayer,
    riskBand: assessment.riskBand,
    riskScore: assessment.riskScore,
    gaps: assessment.findings,
    cdiQueries: assessment.cdiQueries,
    summary: lines.join("\n"),
  };
}
