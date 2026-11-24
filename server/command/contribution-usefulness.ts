import { sql, type SQL } from "drizzle-orm";
import { evaluatePolicy, type AtlasRequestContext } from "../../shared/security.ts";
import { workflowFingerprint } from "../../shared/continuous-workflow.ts";
import { outcomeContributionReviewSchema } from "../../shared/outcome-attribution.ts";
import {
  contributionUsefulnessInputSchema, contributionUsefulnessRecordSchema, usefulnessBlockers,
  type ContributionUsefulnessInput, type ContributionUsefulnessOverview,
} from "../../shared/contribution-usefulness.ts";
import { assertSyntheticActorLinkAccess, readClinicianActorLinks } from "./clinician-actor-links.ts";
import { resolveOutcomeContributionReview } from "./outcome-attribution.ts";
import type { SyntheticCommandInput } from "./commands.ts";
import { projectSyntheticContributionExpertise } from "../../shared/synthetic-contribution-expertise.ts";

export const CONTRIBUTION_USEFULNESS_EVENT = "atlas.identity.synthetic_contribution_usefulness.recorded.v1";
type Database = { execute(query: SQL): Promise<{ rows: unknown[] }> };
function assertAccess(context: AtlasRequestContext, investigationId: string) {
  assertSyntheticActorLinkAccess(context);
  if (!evaluatePolicy(context.principal, {
    permission: "investigation:write", allowedPurposes: ["healthcare_operations","system_operations"],
    resource: { tenantId: context.principal.tenantId, dataEnvironment: context.dataEnvironment, investigationId },
  }).allowed) throw new Error("contribution_usefulness_access_denied");
}
function reviewIdFor(input: { investigationId: string; outcomeId: string; contributionId: string }) {
  return "SYN-USEFUL-" + workflowFingerprint({
    investigationId: input.investigationId, outcomeId: input.outcomeId, contributionId: input.contributionId,
  });
}
export async function resolveUsefulnessSource(database: Database, context: AtlasRequestContext,
  input: { investigationId: string; outcomeId: string; contributionId: string }) {
  assertAccess(context, input.investigationId);
  const unavailable = () => new Error("contribution_usefulness_source_not_ready");
  const result = await database.execute(sql`
    SELECT event.event_id AS "outcomeEventId", event.payload->>'certainty' AS certainty,
      event.payload->'decisiveContributionReview' AS review
    FROM investigation_outcomes AS outcome
    JOIN domain_events AS event ON event.event_id = outcome.source_event_id
      AND event.tenant_id = outcome.tenant_id AND event.data_environment = outcome.data_environment
    WHERE outcome.tenant_id = ${context.principal.tenantId}
      AND outcome.data_environment = ${context.dataEnvironment}
      AND outcome.investigation_id = ${input.investigationId} AND outcome.id = ${input.outcomeId}
      AND outcome.synthetic = true AND event.actor_type = 'synthetic'
      AND event.stream_id = ${'outcome:' + input.outcomeId}
      AND event.event_type = 'atlas.command.investigation.outcome.confirmed.v1'
      AND event.source_system = 'atlas.synthetic.command'
      AND event.payload->>'synthetic' = 'true'
      AND event.payload->>'outcomeId' = outcome.id
      AND event.payload->>'investigationId' = outcome.investigation_id
      AND event.payload->>'confirmedBy' = event.actor_id
      AND event.payload->'decisiveContributionReview'->>'reviewerActorId' = event.actor_id
      AND event.payload->'decisiveContributionReview'->>'reviewedAt' = event.payload->>'confirmedAt'
      AND event.payload->>'certainty' = outcome.certainty
      AND event.occurred_at <= NOW() AND event.recorded_at <= NOW()
  `);
  if (result.rows.length !== 1) throw unavailable();
  const row = result.rows[0] as { outcomeEventId: string; certainty: string; review: unknown };
  const parsed = outcomeContributionReviewSchema.safeParse(row.review);
  if (!parsed.success) throw unavailable();
  const attributed = parsed.data.contributions.filter(value => value.contributionId === input.contributionId);
  if (attributed.length !== 1) throw unavailable();
  const current = await resolveOutcomeContributionReview(database, context, {
    investigationId: input.investigationId, decisiveContributionIds: [input.contributionId],
    confirmedAt: new Date().toISOString(),
  });
  if (current.contributions[0]?.sourceEventId !== attributed[0].sourceEventId ||
      current.contributions[0]?.authorId !== attributed[0].authorId) throw unavailable();
  return { outcomeEventId: row.outcomeEventId, certainty: row.certainty,
    authorId: attributed[0].authorId, contributionEventId: attributed[0].sourceEventId };
}

export async function prepareContributionUsefulness(database: Database, context: AtlasRequestContext,
  candidate: ContributionUsefulnessInput): Promise<SyntheticCommandInput> {
  const input = contributionUsefulnessInputSchema.parse(candidate);
  assertAccess(context, input.investigationId);
  const reviewId = reviewIdFor(input);
  let source: { authorId: string; contributionEventId: string; outcomeEventId: string };
  if (input.verdict === "withdrawn") {
    // Withdrawal survives source removal; retain prior immutable lineage.
    const prior = await database.execute(sql`
      SELECT stream_id, event_id, stream_sequence, actor_id, recorded_at, payload FROM domain_events
      WHERE tenant_id = ${context.principal.tenantId} AND data_environment = ${context.dataEnvironment}
        AND stream_id = ${"contribution_usefulness:" + reviewId}
        AND event_type = ${CONTRIBUTION_USEFULNESS_EVENT}
        AND source_system = 'atlas.synthetic.command' AND actor_type = 'synthetic'
      ORDER BY stream_sequence DESC LIMIT 1
    `);
    const value = parseReviewRow(prior.rows[0] as Record<string, unknown>);
    if (!value || value.reviewId !== reviewId) throw new Error("contribution_usefulness_source_not_ready");
    source = { authorId: value.authorId, contributionEventId: value.contributionEventId, outcomeEventId: value.outcomeEventId };
  } else {
    const resolved = await resolveUsefulnessSource(database, context, input);
    source = { authorId: resolved.authorId, contributionEventId: resolved.contributionEventId, outcomeEventId: resolved.outcomeEventId };
  }
  if (source.authorId === context.principal.actorId) throw new Error("contribution_usefulness_self_review_access_denied");
  return {
    aggregateType: "contribution_usefulness", aggregateId: reviewId,
    eventType: CONTRIBUTION_USEFULNESS_EVENT, idempotencyKey: input.idempotencyKey,
    expectedStreamSequence: input.expectedSequence,
    payload: { policy: "synthetic_contribution_usefulness_v1", reviewId,
      investigationId: input.investigationId, outcomeId: input.outcomeId, contributionId: input.contributionId,
      verdict: input.verdict, reason: input.reason, ...source,
      reviewerActorId: context.principal.actorId },
  };
}

function parseReviewRow(row?: Record<string, unknown>) {
  if (!row) return null;
  const date = row.recorded_at instanceof Date ? row.recorded_at.getTime() : Date.parse(String(row.recorded_at));
  const parsed = contributionUsefulnessRecordSchema.safeParse({
    ...(row.payload as object), eventId: row.event_id, sequence: Number(row.stream_sequence),
    recordedAt: Number.isFinite(date) ? new Date(date).toISOString() : "invalid",
  });
  if (!parsed.success || parsed.data.reviewId !== reviewIdFor(parsed.data) ||
      row.stream_id !== "contribution_usefulness:" + parsed.data.reviewId ||
      row.actor_id !== parsed.data.reviewerActorId || parsed.data.authorId === row.actor_id) return null;
  return parsed.data;
}

export async function readContributionUsefulness(database: Database, context: AtlasRequestContext,
  investigationId: string): Promise<ContributionUsefulnessOverview> {
  assertAccess(context, investigationId);
  const asOf = new Date().toISOString();
  const events = await database.execute(sql`
    WITH latest AS (
      SELECT DISTINCT ON (stream_id) stream_id, event_id, stream_sequence, actor_id, recorded_at, payload
      FROM domain_events WHERE tenant_id = ${context.principal.tenantId}
        AND data_environment = ${context.dataEnvironment} AND event_type = ${CONTRIBUTION_USEFULNESS_EVENT}
        AND source_system = 'atlas.synthetic.command' AND actor_type = 'synthetic'
      ORDER BY stream_id, stream_sequence DESC
    ) SELECT * FROM latest WHERE payload->>'investigationId' = ${investigationId} ORDER BY stream_id
  `);
  const links = await readClinicianActorLinks(database, context);
  const reviews: ContributionUsefulnessOverview["reviews"] = [];
  let unavailableCount = 0;
  for (const row of events.rows as Record<string, unknown>[]) {
    const value = parseReviewRow(row);
    if (!value) { unavailableCount++; continue; }
    let certainty: string | null = null, sourceCurrent = false;
    try {
      const current = await resolveUsefulnessSource(database, context, value);
      certainty = current.certainty;
      sourceCurrent = current.outcomeEventId === value.outcomeEventId &&
        current.contributionEventId === value.contributionEventId && current.authorId === value.authorId;
    } catch (error) {
      if (!(error instanceof Error) || !["contribution_usefulness_source_not_ready","outcome_contribution_reference_not_ready"].includes(error.message)) throw error;
    }
    const link = links.links.find(link => link.actorId === value.authorId && link.state === "linked" &&
      Date.parse(link.recordedAt) <= Date.parse(asOf));
    const clinicianId = link?.clinicianId ?? null;
    const blockers = usefulnessBlockers(value.verdict, certainty, sourceCurrent, clinicianId);
    reviews.push({ ...value, clinicianId, clinicianLinkEventId: link?.eventId ?? null,
      blockers, syntheticPrerequisitesMet: blockers.length === 0 });
  }
  return { reviews, unavailableCount,
    syntheticExpertise: projectSyntheticContributionExpertise(reviews, asOf, unavailableCount + links.unavailableCount),
    creditAwarded: false, realIdentityVerified: false, clinicalUseAuthorized: false };
}
