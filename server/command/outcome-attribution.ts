import { sql, type SQL } from "drizzle-orm";
import type { AtlasRequestContext } from "../../shared/security.ts";
import { outcomeContributionReviewSchema, type OutcomeContributionReview } from "../../shared/outcome-attribution.ts";

// Read-only provenance resolution. The caller still enforces command permission,
// synthetic-only admission and the investigation transition before any write.
export async function resolveOutcomeContributionReview(
  database: { execute(query: SQL): Promise<{ rows: unknown[] }> },
  context: AtlasRequestContext,
  input: { investigationId: string; decisiveContributionIds: string[]; confirmedAt: string },
): Promise<OutcomeContributionReview> {
  const ids = [...new Set(input.decisiveContributionIds)].sort();
  const unavailable = () => new Error("outcome_contribution_reference_not_ready");
  if (ids.length !== input.decisiveContributionIds.length || ids.length > 100 ||
      !Number.isFinite(Date.parse(input.confirmedAt))) throw unavailable();
  let rows: unknown[] = [];
  if (ids.length > 0) {
    const result = await database.execute(sql`
      SELECT contribution.id AS "contributionId",
        contribution.author_id AS "authorId",
        contribution.source_event_id AS "sourceEventId"
      FROM investigation_contributions AS contribution
      JOIN domain_events AS event
        ON event.tenant_id = contribution.tenant_id
        AND event.data_environment = contribution.data_environment
        AND event.event_id = contribution.source_event_id
      WHERE contribution.organization_id = ${context.principal.organizationId}
        AND contribution.tenant_id = ${context.principal.tenantId}
        AND contribution.data_environment = ${context.dataEnvironment}
        AND contribution.investigation_id = ${input.investigationId}
        AND contribution.synthetic = true
        AND contribution.id IN (${sql.join(ids.map(id => sql`${id}`), sql`, `)})
        AND event.event_type = 'atlas.command.investigation.contribution.added.v1'
        AND event.source_system = 'atlas.synthetic.command'
        AND event.organization_id = ${context.principal.organizationId}
        AND event.actor_id = contribution.author_id
        AND event.payload->>'authorId' = contribution.author_id
        AND event.payload->>'contributionId' = contribution.id
        AND event.payload->>'investigationId' = contribution.investigation_id
        AND event.payload->>'synthetic' = 'true'
        AND event.payload->>'independentInitialOpinion' = contribution.independent_initial_opinion::text
        AND event.occurred_at <= ${input.confirmedAt}
        AND event.recorded_at <= ${input.confirmedAt}
        AND (
          contribution.independent_initial_opinion = false
          OR contribution.author_id = ${context.principal.actorId}
          OR (contribution.revealed_at <= ${input.confirmedAt} AND EXISTS (
            SELECT 1 FROM domain_events AS reveal
            WHERE reveal.tenant_id = contribution.tenant_id
              AND reveal.data_environment = contribution.data_environment
              AND reveal.event_type = 'atlas.command.investigation.huddle.revealed.v1'
              AND reveal.source_system = 'atlas.synthetic.command'
              AND reveal.organization_id = ${context.principal.organizationId}
              AND reveal.payload->>'synthetic' = 'true'
              AND reveal.payload->>'investigationId' = contribution.investigation_id
              AND reveal.payload->>'revealGroupId' = contribution.reveal_group_id
              AND reveal.occurred_at <= ${input.confirmedAt}
              AND reveal.recorded_at <= ${input.confirmedAt}
          ))
        )
      ORDER BY contribution.id
    `);
    rows = result.rows;
  }
  const parsed = outcomeContributionReviewSchema.safeParse({
    policy: "outcome_attribution_v1",
    reviewerActorId: context.principal.actorId,
    reviewedAt: input.confirmedAt,
    contributions: rows,
  });
  if (!parsed.success || parsed.data.contributions.length !== ids.length ||
      parsed.data.contributions.some((row, index) => row.contributionId !== ids[index])) throw unavailable();
  return parsed.data;
}

