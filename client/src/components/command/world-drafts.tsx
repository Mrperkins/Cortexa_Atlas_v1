import { WorldReferencePanel } from "./world-references";
import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "../../lib/queryClient";
import { worldDraftOverviewSchema, type WorldDraftOverview, type WorldDraftInput } from "../../../../shared/world-drafts.ts";
import { WorldEvidencePreviewView } from "./world-evidence-preview";

export function WorldDraftView({ data, failed, busy, pending, save, reload }: {
  data?: WorldDraftOverview; failed: boolean; busy: boolean; pending: boolean;
  save: () => void; reload: () => void;
}) {
  // Never display prior data after an unavailable/denied request or during a write.
  const visible = !failed && !busy ? data : undefined;
  return <section aria-label="Saved synthetic world drafts">
    <h3>Saved synthetic world drafts</h3>
    <p>Fictional fixtures only. Saves do not admit sources, confirm an exposure or resolve place-to-patient evidence. Clinical use: blocked.</p>
    {failed ? <p role="alert">Draft ledger unavailable. Reload to reconcile a conflict or retry the same save after a connection failure.</p> : !visible ? <p role="status">Loading draft ledger…</p> : <>
      <p>Current version: {visible.current?.sequence ?? "none"}. {visible.current ? `Saved ${visible.current.recordedAt}; fixture as of ${visible.current.asOf}.` : "No saved fixture; this is not evidence of absent hazards."}</p>
      <p>Read-time freshness and availability are assessed against the saved fixture’s one-hour evidence window. No references or clinical claims are admitted.</p>
      <p>{visible.writeEnabled ? "Synthetic writes enabled." : "Synthetic writes disabled by the server."}</p>
      <ul>{visible.history.map(v => <li key={v.eventId}>Version {v.sequence}: {v.eventId}, saved {v.recordedAt}, fixture {v.asOf}</li>)}</ul>
      {visible.historyTruncated && <p>Showing the latest 20 versions. Earlier immutable events remain stored.</p>}
      {visible.fit && <WorldEvidencePreviewView data={visible.fit} failed={false} />}
    </>}
    <button disabled={busy || (!pending && (!visible || !visible.writeEnabled))} onClick={save}>{pending ? "Retry same synthetic save" : "Save synthetic fixture version"}</button>
    <button disabled={busy} onClick={reload}>Reload ledger and clear pending save</button>
  </section>;
}

export function WorldDraftPanel({ enabled }: { enabled: boolean }) {
  const endpoint = "/api/v1/command/world-drafts";
  const [instance] = useState(() => crypto.randomUUID());
  const [pending, setPending] = useState<WorldDraftInput | null>(null);
  const [writing, setWriting] = useState(false);
  const [failed, setFailed] = useState(false);
  const query = useQuery({ queryKey: [endpoint, instance], enabled, retry: false, gcTime: 0, staleTime: 0, refetchOnMount: "always",
    queryFn: async () => worldDraftOverviewSchema.parse(await (await apiRequest("GET", endpoint)).json()) });
  async function save() {
    const input = pending ?? (query.data && !query.isError ? { expectedSequence: query.data.current?.sequence ?? 0,
      asOf: new Date().toISOString(), idempotencyKey: `world-draft-${crypto.randomUUID()}` } : null);
    if (!input) return;
    setPending(input); setWriting(true); setFailed(false);
    try { await apiRequest("POST", endpoint, input); setPending(null); await query.refetch({ throwOnError: true }); }
    catch { setFailed(true); } finally { setWriting(false); }
  }
  async function reload() { setPending(null); setFailed(false); await query.refetch(); }
  if (!enabled) return null;
  return <><WorldDraftView data={query.data} failed={failed || query.isError} busy={writing || query.isFetching}
    pending={pending !== null} save={save} reload={reload} />
    {!failed && !query.isError && !writing && !query.isFetching && query.data?.current && <WorldReferencePanel eventId={query.data.current.eventId} sequence={query.data.current.sequence}/>}
  </>;
}

