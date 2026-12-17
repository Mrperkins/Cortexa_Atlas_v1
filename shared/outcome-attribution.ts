import { z } from "zod";

const nonEmptyId = z.string().trim().min(1).max(160);
// Browser-safe attribution DTO: no event hashing or Node dependencies.
// Human attribution is neither credential verification nor a reputation award.
export const outcomeContributionReviewSchema = z.object({
  policy: z.literal("outcome_attribution_v1"),
  reviewerActorId: nonEmptyId,
  reviewedAt: z.string().datetime({ offset: true }),
  contributions: z.array(z.object({
    contributionId: z.string().trim().regex(/^SYN-[A-Za-z0-9._:-]{1,120}$/),
    authorId: nonEmptyId,
    sourceEventId: nonEmptyId,
  }).strict()).max(100),
}).strict();
export type OutcomeContributionReview = z.infer<typeof outcomeContributionReviewSchema>;
