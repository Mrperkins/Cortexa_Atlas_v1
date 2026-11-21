import React from "react";
import { outcomeContributionReviewSchema } from "../../../../shared/outcome-attribution";
import type { InvestigationWorkspaceResponse } from "../../command/types";

export function OutcomeContributionSelection({ contributions, selectedIds, onChange }: {
  contributions: InvestigationWorkspaceResponse["contributions"];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
}) {
  const visible = contributions.filter(value => !value.hidden);
  return <fieldset style={{ border: "1px solid #314458", borderRadius: 8, padding: 9 }}>
    <legend>Decisive contributions (optional)</legend>
    <p>Attribute reviewed contributions to this outcome. This does not award reputation or verify credentials.</p>
    {visible.length === 0 && <p role="status">No visible contributions available for attribution.</p>}
    {visible.map(value => <label key={value.id} style={{ display: "block", padding: "5px 0" }}>
      <input type="checkbox" checked={selectedIds.includes(value.id)}
        onChange={event => onChange(event.target.checked
          ? [...new Set([...selectedIds, value.id])]
          : selectedIds.filter(id => id !== value.id))} />
      {" "}{value.body} · {value.id}
    </label>)}
  </fieldset>;
}

export function OutcomeContributionAttribution({ review }: { review: unknown }) {
  const parsed = outcomeContributionReviewSchema.safeParse(review);
  if (!parsed.success) return <p role="status">Reviewed contribution attribution unavailable.</p>;
  const value = parsed.data;
  return <section aria-label="Reviewed contribution attribution">
    <p>Attribution reviewed by {value.reviewerActorId} at <time dateTime={value.reviewedAt}>{value.reviewedAt}</time>.</p>
    {value.contributions.length === 0
      ? <p>No decisive contributions were attributed.</p>
      : <ul>{value.contributions.map(item => <li key={item.contributionId}>
          Contribution {item.contributionId} · Author {item.authorId} · Source event {item.sourceEventId}
        </li>)}</ul>}
    <p>Attribution does not award reputation or verify credentials.</p>
  </section>;
}

