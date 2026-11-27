import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "../../lib/queryClient";
import { worldPreviewResponseSchema, type WorldEvidencePreview } from "../../../../shared/world-evidence.ts";

export function WorldEvidencePreviewView({ data, failed }: { data?: WorldEvidencePreview; failed: boolean }) {
  return <section aria-label="World evidence contract preflight" style={{ padding: 14, border: "1px solid #314458", borderRadius: 8, overflowWrap: "anywhere" }}>
    <h3>World evidence contract preflight</h3>
    <p>Synthetic examples only. No public feed, patient exposure or clinical claim is validated. This preview does not import data.</p>
    {failed ? <p role="alert">World evidence preview unavailable. No previous results are shown.</p> : !data ? <p role="status">World evidence preview is loading or unavailable.</p> : <>
      <p>Assessment as of {data.asOf}. Clinical use: blocked.</p>
      {!data.rows.length && <p>No fixture records returned. This does not establish absence of local hazards.</p>}
      <ul>{data.rows.map(row => <li key={row.recordId} style={{ marginBottom: 12 }}>
        <strong>{row.kind.replaceAll("_", " ")}</strong> · {row.evidenceState} · {row.verification.replaceAll("_", " ")}
        <div>{row.recordId} · source {row.sourceId}, version {row.sourceVersion}</div>
        <div>Published {row.publishedAt ?? "unknown"} · coverage {row.coverageState}</div>
        <div>Value {row.value === null ? "unknown or not applicable" : `${row.value} ${row.unit ?? ""}`}</div>
        <div>{row.usableAsContext ? "Context structure passes; clinical validation still required." : `Context unavailable: ${row.reasons.join(", ").replaceAll("_", " ")}`}</div>
      </li>)}</ul>
      {data.limitations.map(note => <p key={note}>{note}</p>)}
    </>}
  </section>;
}

export function WorldEvidencePreviewPanel({ enabled }: { enabled: boolean }) {
  const endpoint = "/api/v1/command/world-evidence-preview";
  const [instance] = useState(() => crypto.randomUUID());
  const query = useQuery<WorldEvidencePreview>({ queryKey: [endpoint, instance], enabled,
    gcTime: 0, staleTime: 0, refetchOnMount: "always", retry: false,
    queryFn: async () => worldPreviewResponseSchema.parse(await (await apiRequest("GET", endpoint)).json()) });
  if (!enabled) return null;
  return <WorldEvidencePreviewView data={query.isError || query.isFetching ? undefined : query.data} failed={query.isError} />;
}
