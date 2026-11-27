import React, { useSyncExternalStore } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { isLegacyArchiveQuery, isLegacyDerivedQuery } from "../../../shared/archive-access.ts";

export function ArchiveAccessMessage({ unavailable }: { unavailable: boolean }) {
  return unavailable ? <aside role="alert" aria-label="Archive evidence unavailable" style={{ padding: "12px 16px", background: "#29251d", color: "#f1dfb8", fontSize: 13 }}>
    Case or archive-derived evidence is unavailable. Previously loaded results for this request have been hidden. This does not mean the archive is empty.
  </aside> : null;
}
export function ArchiveAccessNotice() {
  const cache = useQueryClient().getQueryCache();
  const unavailable = useSyncExternalStore(listener => cache.subscribe(listener),
    () => cache.getAll().some(query => (isLegacyArchiveQuery(query.queryKey) || isLegacyDerivedQuery(query.queryKey)) && query.getObserversCount() > 0 && query.state.status === "error"), () => false);
  return <ArchiveAccessMessage unavailable={unavailable} />;
}

export function formatArchiveCount(value: number | null | undefined): string {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value.toLocaleString() : "Unavailable";
}
export function formatArchiveResolution(stats: { totalCases: number; resolved: number } | null | undefined): string {
  if (!stats) return "Unavailable";
  return stats.totalCases > 0 ? `${Math.round(stats.resolved / stats.totalCases * 100)}%` : "Not measured";
}
export function ArchiveAggregateSummary({ stats }: { stats?: { totalCases: number; countries: number; resolved: number } }) {
  return <span>{stats ? `${formatArchiveCount(stats.totalCases)} cases -- ${formatArchiveCount(stats.countries)} countries -- ${formatArchiveResolution(stats)} resolution` : "Archive totals unavailable"}</span>;
}
