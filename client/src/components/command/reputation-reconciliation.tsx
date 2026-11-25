import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "../../lib/queryClient";
import type { ReputationReconciliation } from "../../../../shared/reputation-reconciliation";

export function ReputationReconciliationView({ data, failed }: { data?: ReputationReconciliation; failed: boolean }) {
  return <section aria-label="Historical reputation reconciliation" style={{ padding: 14, border: "1px solid #314458", borderRadius: 8, overflowWrap: "anywhere" }}>
    <h3>Historical reputation reconciliation</h3>
    <p>Dry run only. Stored legacy totals are unverified and preserved unchanged. Current synthetic evidence is a separate view, not a historical reconstruction or a proposed replacement score. No identity mapping or clinical routing is authorized.</p>
    {failed ? <p role="alert">Reconciliation unavailable. Refresh before reviewing totals.</p> : !data ? <p role="status">Reconciliation data unavailable.</p> : <>
      <p>Calculated {data.calculatedAt}</p>
      {(data.truncated.legacy || data.truncated.currentSyntheticEvidence) && <p role="status">Partial report: each section shows at most 200 records. This is not a complete reconciliation.</p>}
      <h4>Unresolved historical totals</h4>
      {data.legacy.length === 0 && <p>No legacy records in this authorized scope.</p>}
      <ul>{data.legacy.map(row => <li key={row.specialistId}>
        {row.specialistId} · stored unverified total: {row.storedScore === null ? "Unavailable" : row.storedScore}
        <div>Preserve unresolved · replacement unknown · {row.valueState}</div>
      </li>)}</ul>
      <h4>Current source-backed synthetic evidence</h4>
      {data.currentSyntheticEvidence.length === 0 && <p>No current synthetic clinician records in this scope.</p>}
      <ul>{data.currentSyntheticEvidence.map(row => <li key={row.clinicianId}>
        {row.clinicianId} · current synthetic score: {row.score === null ? "Unknown" : row.score}
        <div>Evidence {row.evidenceIds.join(", ") || "unavailable"} · source events {row.sourceEventIds.join(", ") || "unavailable"}</div>
      </li>)}</ul>
    </>}
  </section>;
}
export function ReputationReconciliationPanel({ enabled }: { enabled: boolean }) {
  const endpoint = "/api/v1/command/reputation-reconciliation";
  const [instance] = useState(() => crypto.randomUUID());
  const query = useQuery<ReputationReconciliation>({ queryKey: [endpoint, instance], enabled,
    gcTime: 0, staleTime: 0, refetchOnMount: "always",
    queryFn: async () => (await apiRequest("GET", endpoint)).json() });
  if (!enabled) return null;
  return <ReputationReconciliationView data={query.isError || query.isFetching ? undefined : query.data} failed={query.isError} />;
}
