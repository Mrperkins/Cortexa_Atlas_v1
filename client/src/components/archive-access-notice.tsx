import React, { useSyncExternalStore } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { isLegacyArchiveQuery } from "../../../shared/archive-access.ts";

export function ArchiveAccessMessage({ unavailable }: { unavailable: boolean }) {
  return unavailable ? <aside role="alert" aria-label="Case evidence unavailable" style={{ padding: "12px 16px", background: "#29251d", color: "#f1dfb8", fontSize: 13 }}>
    Case evidence is unavailable. Previously loaded results for this request have been hidden. This does not mean the archive is empty.
  </aside> : null;
}
export function ArchiveAccessNotice() {
  const cache = useQueryClient().getQueryCache();
  const unavailable = useSyncExternalStore(listener => cache.subscribe(listener),
    () => cache.getAll().some(query => isLegacyArchiveQuery(query.queryKey) && query.getObserversCount() > 0 && query.state.status === "error"), () => false);
  return <ArchiveAccessMessage unavailable={unavailable} />;
}
