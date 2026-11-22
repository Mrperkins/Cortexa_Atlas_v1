import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "../../lib/queryClient";
import type { ClinicianActorLinkInput, ClinicianActorLinkOverview } from "../../../../shared/clinician-actor-links";

const endpoint = "/api/v1/command/clinician-actor-links";
export function ClinicianActorLinksView({ data, pending, failed, onSave }: {
  data?: ClinicianActorLinkOverview; pending: boolean; failed: boolean;
  onSave: (input: ClinicianActorLinkInput) => void;
}) {
  const [actorId, setActorId] = useState("");
  const [contributionId, setContributionId] = useState("");
  const [clinicianId, setClinicianId] = useState("");
  const [reason, setReason] = useState("");
  const current = data?.links.find(link => link.actorId === actorId.trim());
  return <section aria-label="Synthetic clinician account links"
    style={{ padding: 14, borderRadius: 14, border: "1px solid #314458", background: "#0a1828", overflowWrap: "anywhere" }}>
    <h3>Synthetic clinician account links</h3>
    <p>This links a synthetic contributor account for testing. It does not verify a real identity or credentials, award reputation, or enable clinical routing.</p>
    {!data && <p role="status">Account-link data unavailable.</p>}
    {failed && <p role="alert">Account-link request failed. Refresh the current version before retrying.</p>}
    {!!data?.unavailableCount && <p role="status">Some account-link records are unavailable and require review.</p>}
    <ul>{data?.links.map(link => <li key={link.linkId}>
      {link.actorId} · {link.state === "linked" ? link.clinicianId : "Link revoked"} · version {link.sequence}
      <div>Reviewer {link.reviewerActorId} · recorded {link.recordedAt}</div>
      <div>Link event {link.eventId} · contribution {link.contributionId} · source event {link.contributionEventId}</div>
      {link.state === "linked" && <button type="button" disabled={pending}
        onClick={() => onSave({ actorId: link.actorId, contributionId: link.contributionId,
          clinicianId: null, state: "revoked", reason: "Administrator withdrew this synthetic account link.",
          expectedSequence: link.sequence, idempotencyKey: crypto.randomUUID() })}>Revoke account link</button>}
    </li>)}</ul>
    <form style={{ display: "grid", gap: 8 }} onSubmit={event => {
      event.preventDefault();
      onSave({ actorId: actorId.trim(), contributionId: contributionId.trim(),
        clinicianId, state: "linked", reason: reason.trim(),
        expectedSequence: current?.sequence ?? 0, idempotencyKey: crypto.randomUUID() });
    }}>
      <label>Account actor ID <input required value={actorId} maxLength={100} onChange={e => setActorId(e.target.value)} /></label>
      <label>Source contribution ID <input required value={contributionId} maxLength={100} onChange={e => setContributionId(e.target.value)} /></label>
      <label>Synthetic clinician <select required value={clinicianId} onChange={e => setClinicianId(e.target.value)}>
        <option value="">Choose a synthetic clinician</option>
        {data?.clinicians.map(value => <option key={value.id} value={value.id}>{value.displayName}</option>)}
      </select></label>
      <label>Review reason <textarea required minLength={10} maxLength={1000} value={reason} onChange={e => setReason(e.target.value)} /></label>
      <p>Current account-link version: {current?.sequence ?? 0}</p>
      <button type="submit" disabled={pending || !data || !actorId.trim() || !contributionId.trim() || !clinicianId || reason.trim().length < 10}>Record synthetic account link</button>
    </form>
  </section>;
}
export function ClinicianActorLinksPanel({ enabled }: { enabled: boolean }) {
  const client = useQueryClient();
  const query = useQuery<ClinicianActorLinkOverview>({
    queryKey: [endpoint], queryFn: async () => (await apiRequest("GET", endpoint)).json(), enabled,
  });
  const mutation = useMutation({
    mutationFn: async (input: ClinicianActorLinkInput) => (await apiRequest("POST", endpoint, input)).json(),
    onSuccess: () => client.invalidateQueries({ queryKey: [endpoint] }),
    onError: () => client.invalidateQueries({ queryKey: [endpoint] }),
  });
  if (!enabled) return null;
  return <ClinicianActorLinksView data={query.isError ? undefined : query.data}
    pending={mutation.isPending} failed={query.isError || mutation.isError} onSave={input => mutation.mutate(input)} />;
}

