import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { modelReadinessSchema, type ModelReadiness } from "../../../../shared/model-readiness.ts";

export function ModelReadinessView({ data, failed }: { data?: ModelReadiness; failed: boolean }) {
  return <section aria-label="Model readiness" style={{ padding: 12, lineHeight: 1.6, fontSize: 12, overflowWrap: "anywhere" }}>
    <h3>Model readiness</h3>
    {failed ? <p role="alert">Model readiness unavailable. Previous registry results are hidden.</p> : !data ? <p role="status">Model readiness loading or unavailable.</p> : <>
      <p>Environment: {data.dataEnvironment}. Clinical model use is not authorized by this view. No model calls were made.</p>
      <p>Synthetic evaluation registry read: {data.registryState}. These records do not bind or approve legacy provider calls; real deployment approval is not assessed here.</p>
      <ul>{data.profiles.map(p => <li key={p.workflowId}>
        <strong>{p.workflowId.replaceAll("_", " ")}</strong>: {p.modelId}, workflow {p.workflowVersion}{p.dimensions ? `, ${p.dimensions} dimensions` : ""}.
        <div>{p.allowed ? "Development compatibility only; model remains unadmitted." : "Remote invocation blocked until an evaluated registry binding exists."} Registry binding: unavailable. {!p.mounted && "This legacy chat route is not mounted."}</div>
      </li>)}</ul>
      {data.registryState !== "available" ? <p>Registry candidates are unavailable; no previous or partial list is shown.</p> : !data.registryModels.length ? <p>No synthetic evaluation model records returned for this scope. This does not approve a default model.</p> : <ul>{data.registryModels.map(m => <li key={m.modelId}>{m.modelId} · {m.name} · {m.modelVersion} · {m.workflowVersion} · {m.stage}. Production eligibility: denied.</li>)}</ul>}
      <p>Provider availability, rights, evaluation, prompt/preprocessing versions, consent and clinical approval remain separate requirements. A synthetic registered or approved stage cannot authorize production inference.</p>
    </>}
  </section>;
}
export function ModelReadinessPanel({ enabled }: { enabled: boolean }) {
  const endpoint = "/api/v1/command/model-readiness";
  const [instance] = useState(() => crypto.randomUUID());
  const query = useQuery<ModelReadiness>({ queryKey: [endpoint, instance], enabled, gcTime: 0, staleTime: 0, refetchOnMount: "always", retry: false,
    queryFn: async () => modelReadinessSchema.parse(await (await apiRequest("GET", endpoint)).json()) });
  if (!enabled) return null;
  return <ModelReadinessView data={query.isError || query.isFetching ? undefined : query.data} failed={query.isError} />;
}
