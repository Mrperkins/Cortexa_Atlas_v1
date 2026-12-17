import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "../../lib/queryClient";
import { outcomeContributionReviewSchema } from "../../../../shared/outcome-attribution";
import type { ContributionUsefulnessInput, ContributionUsefulnessOverview } from "../../../../shared/contribution-usefulness";

const labels: Record<string, string> = {
  review_withdrawn: "Review withdrawn",
  not_reviewed_as_useful: "Contribution has not been reviewed as useful",
  source_unavailable_or_changed: "Source changed or is unavailable; a new review is required",
  outcome_not_confirmed: "Outcome is not confirmed",
  clinician_link_unavailable: "Active synthetic clinician account link unavailable",
};
export function ContributionUsefulnessView({ investigationId, outcome, data, pending, failed, onSave }: {
  investigationId: string; outcome: Record<string, unknown> | null | undefined;
  data?: ContributionUsefulnessOverview; pending: boolean; failed: boolean;
  onSave: (input: ContributionUsefulnessInput) => void;
}) {
  const [contributionId, setContributionId] = useState("");
  const [verdict, setVerdict] = useState<ContributionUsefulnessInput["verdict"]>("uncertain");
  const [reason, setReason] = useState("");
  const review = outcomeContributionReviewSchema.safeParse(outcome?.decisiveContributionReview);
  const outcomeId = typeof outcome?.id === "string" ? outcome.id : "";
  const current = data?.reviews.find(value => value.outcomeId === outcomeId && value.contributionId === contributionId);
  return <section aria-label="Synthetic contribution usefulness review" style={{ padding: 11, border: "1px solid #314458", borderRadius: 8, overflowWrap: "anywhere" }}>
    <h3>Synthetic contribution usefulness review</h3>
    <p>Independent review for testing. No reputation credit is awarded and no real identity, credentials or clinical use is authorized.</p>
    {!data && <p role="status">Usefulness review data unavailable.</p>}
    {failed && <p role="alert">Review request failed. Refresh the current version before retrying.</p>}
    {!!data?.unavailableCount && <p role="status">Some review records are unavailable and require investigation.</p>}
    {data && <section aria-label="Synthetic outcome expertise calculation">
      <h4>Synthetic outcome expertise</h4>
      <p>This investigation only. Six test points per confirmed synthetic outcome with a current useful contribution review and clinician link. Multiple contributions to the same outcome count once. These points do not change real reputation or consultation routing.</p>
      <p>Calculated {data.syntheticExpertise.asOf}</p>
      {data.syntheticExpertise.status === "unavailable" ? <p role="status">Expertise calculation unavailable because current source records require reconciliation.</p> : <>
        {data.syntheticExpertise.clinicians.length === 0 && <p>No admitted synthetic expertise.</p>}
        <ul>{data.syntheticExpertise.clinicians.map(value => <li key={value.clinicianId}>
          {value.clinicianId}: {value.score === null ? "No admitted synthetic expertise" : `${value.score} synthetic points`}
          <ul>{value.cases.map(item => <li key={item.evidenceId}>
            Outcome {item.outcomeId} · event {item.outcomeEventId}
            <div>Reviews {item.reviewEventIds.join(", ")} · contributions {item.contributionEventIds.join(", ")} · clinician links {item.clinicianLinkEventIds.join(", ")}</div>
          </li>)}</ul>
        </li>)}</ul>
      </>}
    </section>}
    <ul>{data?.reviews.map(value => <li key={value.reviewId}>
      Contribution {value.contributionId} · {value.verdict} · version {value.sequence}
      <div>Reviewer {value.reviewerActorId} · recorded {value.recordedAt}</div>
      <div>Review event {value.eventId} · outcome event {value.outcomeEventId} · contribution event {value.contributionEventId}</div>
      <p>{value.reason}</p>
      {value.syntheticPrerequisitesMet ? <p>Synthetic prerequisites met. Credit is still not awarded.</p> :
        <ul>{value.blockers.map(blocker => <li key={blocker}>{labels[blocker] ?? "Review prerequisite unavailable"}</li>)}</ul>}
      {value.verdict !== "withdrawn" && <button type="button" disabled={pending} onClick={() => onSave({
        investigationId, outcomeId: value.outcomeId, contributionId: value.contributionId,
        verdict: "withdrawn", reason: "Independent reviewer withdrew this synthetic usefulness review.",
        expectedSequence: value.sequence, idempotencyKey: crypto.randomUUID(),
      })}>Withdraw usefulness review</button>}
    </li>)}</ul>
    <form style={{ display: "grid", gap: 8 }} onSubmit={event => {
      event.preventDefault();
      onSave({ investigationId, outcomeId, contributionId, verdict, reason: reason.trim(),
        expectedSequence: current?.sequence ?? 0, idempotencyKey: crypto.randomUUID() });
    }}>
      <label>Attributed contribution <select required value={contributionId} onChange={event => setContributionId(event.target.value)}>
        <option value="">Choose a contribution</option>
        {review.success && review.data.contributions.map(value => <option key={value.contributionId} value={value.contributionId}>{value.contributionId} · {value.authorId}</option>)}
      </select></label>
      <label>Usefulness <select value={verdict} onChange={event => setVerdict(event.target.value as typeof verdict)}>
        <option value="uncertain">Uncertain</option><option value="useful">Useful</option><option value="not_useful">Not useful</option>
      </select></label>
      <label>Review reason <textarea required minLength={10} maxLength={1000} value={reason} onChange={event => setReason(event.target.value)} /></label>
      <p>Current review version: {current?.sequence ?? 0}</p>
      <button type="submit" disabled={pending || !data || !outcomeId || !review.success || !contributionId || reason.trim().length < 10}>Record usefulness review</button>
    </form>
  </section>;
}
export function ContributionUsefulnessPanel({ enabled, investigationId, outcome }: {
  enabled: boolean; investigationId: string; outcome: Record<string, unknown> | null | undefined;
}) {
  const client = useQueryClient();
  const endpoint = `/api/v1/command/workspaces/investigations/${investigationId}/contribution-usefulness`;
  const query = useQuery<ContributionUsefulnessOverview>({ queryKey: [endpoint], enabled,
    queryFn: async () => (await apiRequest("GET", endpoint)).json() });
  const mutation = useMutation({ mutationFn: async (input: ContributionUsefulnessInput) => (await apiRequest("POST", endpoint, input)).json(),
    onSuccess: () => client.invalidateQueries({ queryKey: [endpoint] }),
    onError: () => client.invalidateQueries({ queryKey: [endpoint] }),
  });
  if (!enabled) return null;
  return <ContributionUsefulnessView key={investigationId + ":" + String(outcome?.id ?? "")}
    investigationId={investigationId} outcome={outcome} data={query.isError ? undefined : query.data}
    pending={mutation.isPending} failed={query.isError || mutation.isError} onSave={input => mutation.mutate(input)} />;
}
