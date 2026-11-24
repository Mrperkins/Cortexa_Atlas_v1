import { projectEvidenceReputation, workflowFingerprint } from "./continuous-workflow.ts";
import type { ContributionUsefulnessOverview } from "./contribution-usefulness.ts";

export interface SyntheticContributionExpertise {
  policy: "synthetic_reviewed_outcomes_v1";
  asOf: string;
  scope: "current_investigation";
  status: "available" | "unavailable";
  clinicians: Array<{
    clinicianId: string;
    score: number | null;
    cases: Array<{
      evidenceId: string; outcomeId: string; outcomeEventId: string; lastReviewRecordedAt: string;
      reviewEventIds: string[]; contributionEventIds: string[]; clinicianLinkEventIds: string[];
    }>;
  }>;
  realReputationCreditAwarded: false;
  clinicalRoutingAllowed: false;
}

// This is a read-only synthetic calculation. Never write these temporary inputs
// into expertise_evidence or use this result to route a consultation. A reviewed
// contribution supports case experience, not a demonstrated diagnostic pivot.
export function projectSyntheticContributionExpertise(
  reviews: ContributionUsefulnessOverview["reviews"], asOf: string, unavailableCount: number,
): SyntheticContributionExpertise {
  const result: SyntheticContributionExpertise = {
    policy: "synthetic_reviewed_outcomes_v1", asOf, scope: "current_investigation",
    status: "available", clinicians: [], realReputationCreditAwarded: false, clinicalRoutingAllowed: false,
  };
  const cutoff = Date.parse(asOf);
  // A damaged latest record could invalidate a previously positive review.
  // Never show a partial total as a complete score in that situation.
  if (!Number.isFinite(cutoff) || unavailableCount !== 0) return { ...result, status: "unavailable" };
  const ids = [...new Set(reviews.flatMap(value => value.clinicianId ? [value.clinicianId] : []))].sort();
  const unique = (values: string[]) => [...new Set(values)].sort();
  result.clinicians = ids.map(clinicianId => {
    const admitted = reviews.filter(value => value.clinicianId === clinicianId &&
      value.syntheticPrerequisitesMet && value.blockers.length === 0 && value.verdict === "useful" &&
      value.synthetic && !!value.clinicianLinkEventId && value.authorId !== value.reviewerActorId &&
      Number.isFinite(Date.parse(value.recordedAt)) && Date.parse(value.recordedAt) <= cutoff);
    const outcomeIds = unique(admitted.map(value => value.outcomeId));
    const cases = outcomeIds.flatMap(outcomeId => {
      const sources = admitted.filter(value => value.outcomeId === outcomeId);
      const outcomeEvents = unique(sources.map(value => value.outcomeEventId));
      // Two different current versions of one outcome require reconciliation.
      if (outcomeEvents.length !== 1) return [];
      return [{ evidenceId: "SYN-REVIEWED-EXPERTISE-" + workflowFingerprint({ clinicianId, outcomeId }),
        outcomeId, outcomeEventId: outcomeEvents[0],
        lastReviewRecordedAt: [...sources].sort((a, b) => Date.parse(b.recordedAt) - Date.parse(a.recordedAt))[0].recordedAt,
        reviewEventIds: unique(sources.map(value => value.eventId)),
        contributionEventIds: unique(sources.map(value => value.contributionEventId)),
        clinicianLinkEventIds: unique(sources.map(value => value.clinicianLinkEventId!)) }];
    });
    // One case per clinician/outcome, regardless of contribution/review count.
    // Reuse the existing six-point outcome experience weight, never a counter.
    const projection = projectEvidenceReputation(clinicianId, asOf, cases.map(value => ({
      evidenceId: value.evidenceId, clinicianId, sourceEventId: value.outcomeEventId,
      evidenceType: "outcome_confirmed_case", diseaseConceptIds: [], phenotypeConceptIds: [], careSettings: [],
      verified: true, outcomeConfirmed: true, occurredAt: value.lastReviewRecordedAt, expiresAt: null,
    })));
    return { clinicianId, score: projection.score, cases };
  });
  return result;
}
