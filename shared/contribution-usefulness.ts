import { z } from "zod";
import type { SyntheticContributionExpertise } from "./synthetic-contribution-expertise.ts";

const id = z.string().trim().min(1).max(100);
const syntheticId = id.regex(/^SYN-[A-Za-z0-9._:-]+$/);
const fields = {
  investigationId: syntheticId, outcomeId: syntheticId, contributionId: syntheticId,
  verdict: z.enum(["useful", "not_useful", "uncertain", "withdrawn"]),
  reason: z.string().trim().min(10).max(1000),
};
export const contributionUsefulnessInputSchema = z.object({
  ...fields, expectedSequence: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  idempotencyKey: z.string().trim().min(8).max(180),
}).strict();
export type ContributionUsefulnessInput = z.infer<typeof contributionUsefulnessInputSchema>;
export const contributionUsefulnessRecordSchema = z.object({
  ...fields, policy: z.literal("synthetic_contribution_usefulness_v1"),
  reviewId: syntheticId, authorId: id, contributionEventId: id, outcomeEventId: id,
  reviewerActorId: id, synthetic: z.literal(true), eventId: id,
  sequence: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  recordedAt: z.string().datetime({ offset: true }),
}).strict();
export type ContributionUsefulnessRecord = z.infer<typeof contributionUsefulnessRecordSchema>;
export interface ContributionUsefulnessOverview {
  reviews: Array<ContributionUsefulnessRecord & {
    syntheticPrerequisitesMet: boolean; blockers: string[]; clinicianId: string | null;
    clinicianLinkEventId: string | null;
  }>;
  unavailableCount: number;
  syntheticExpertise: SyntheticContributionExpertise;
  creditAwarded: false;
  realIdentityVerified: false;
  clinicalUseAuthorized: false;
}

// A confirmed label is a necessary synthetic prerequisite, not proof of clinical
// evidence entitlement, usefulness, credentials or permission to award credit.
export function usefulnessBlockers(verdict: string, certainty: string | null,
  sourceCurrent: boolean, clinicianId: string | null): string[] {
  const blockers: string[] = [];
  if (verdict !== "useful") blockers.push(verdict === "withdrawn" ? "review_withdrawn" : "not_reviewed_as_useful");
  if (!sourceCurrent) blockers.push("source_unavailable_or_changed");
  if (!["clinician_confirmed","laboratory_confirmed","pathology_confirmed","genetically_confirmed"].includes(certainty ?? "")) {
    blockers.push("outcome_not_confirmed");
  }
  if (!clinicianId) blockers.push("clinician_link_unavailable");
  return blockers;
}
