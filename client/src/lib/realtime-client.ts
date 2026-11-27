import type { QueryClient } from "@tanstack/react-query";
export type RealtimeStatus = "connected" | "reconnecting" | "disconnected";
const INVALIDATIONS: Record<string, string[]> = {
  "case:new": ["/api/cases", "/api/case-studies", "/api/signals", "/api/stats/aggregate", "/api/stats/accuracy", "/api/vectors"],
  "case:resolved": ["/api/cases", "/api/case-studies", "/api/signals", "/api/stats/aggregate", "/api/stats/accuracy", "/api/vectors"],
  "alert:new": ["/api/alerts", "/api/notifications"],
  "alert:confirmed": ["/api/alerts", "/api/notifications"],
  "stats:update": ["/api/stats/aggregate", "/api/stats/accuracy", "/api/vectors", "/api/specialists", "/api/leaderboard", "/api/profile"],
  "signal:update": ["/api/signals"], "outbreak:update": ["/api/outbreaks", "/api/signals"],
  "ontology_progress": ["/api/cases"], "ontology_complete": ["/api/cases"],
  "atlas.domain_event": ["/api/v1/command"],
  "atlas.security.break_glass_review_required": ["/api/notifications"],
};
interface Source { onerror: ((event?: unknown) => void) | null; onmessage: ((event: { data: string }) => void) | null; addEventListener(type: string, callback: (event: any) => void): void; close(): void }
interface Dependencies { open(): Source; schedule(callback: () => void, ms: number): ReturnType<typeof setTimeout>; cancel(timer: ReturnType<typeof setTimeout>): void; now(): number }
export interface RealtimeClientOptions { invalidate(path: string): void; onStatus(status: RealtimeStatus): void; onEvent(event: { type: string; time: number }): void }

/** Strict invalidation-only consumer. It never commits server event payloads as
 * case/clinical facts. Reconnect revalidates queries missed while disconnected.
 */
export function createRealtimeConnection(options: RealtimeClientOptions, dependencies: Partial<Dependencies> = {}) {
  const deps: Dependencies = { open: () => new EventSource("/api/events") as unknown as Source,
    schedule: (fn, ms) => setTimeout(fn, ms), cancel: t => clearTimeout(t), now: () => Date.now(), ...dependencies };
  let current: Source | null = null, retry: ReturnType<typeof setTimeout> | null = null, stopped = false;
  function reconnect() {
    current?.close(); current = null;
    if (retry) deps.cancel(retry);
    if (stopped) return;
    options.onStatus("reconnecting"); retry = deps.schedule(() => { retry = null; connect(); }, 3000);
  }
  function connect() {
    if (stopped) return;
    let source: Source;
    try { source = deps.open(); } catch { reconnect(); return; }
    current = source;
    const receive = (raw: string, named?: string) => {
      if (stopped || current !== source) return;
      let data: any; try { data = JSON.parse(raw); } catch { return; }
      if (!data || typeof data !== "object" || Array.isArray(data) || data.version !== 1 || typeof data.type !== "string" || (named && data.type !== named)) return;
      if (data.type === "connected") {
        if (Object.keys(data).some(k => !["type", "version", "refreshAt"].includes(k)) || !Number.isFinite(Date.parse(data.refreshAt))) return;
        options.onStatus("connected");
        for (const path of new Set(Object.values(INVALIDATIONS).flat())) options.invalidate(path);
      } else if (["session:refresh", "session:expired"].includes(data.type)) {
        if (Object.keys(data).some(k => !["type", "version"].includes(k))) return;
        reconnect();
      } else if (Object.hasOwn(INVALIDATIONS, data.type) && data.kind === "invalidation") {
        if (Object.keys(data).some(k => !["type", "kind", "version", "eventId"].includes(k)) ||
          (data.eventId !== undefined && (typeof data.eventId !== "string" || !/^[0-9a-f-]{36}$/i.test(data.eventId)))) return;
        options.onEvent({ type: data.type, time: deps.now() });
        for (const path of INVALIDATIONS[data.type]) options.invalidate(path);
      }
    };
    for (const type of [...Object.keys(INVALIDATIONS), "session:refresh", "session:expired"]) source.addEventListener(type, event => receive(event.data, type));
    source.onmessage = event => receive(event.data);
    source.onerror = () => { if (current === source) reconnect(); };
  }
  connect();
  return { stop() { stopped = true; current?.close(); current = null; if (retry) deps.cancel(retry); retry = null; options.onStatus("disconnected"); } };
}

export function invalidateRealtimeQueries(client: Pick<QueryClient, "invalidateQueries">, path: string) {
  if (path === "/api/v1/command") return client.invalidateQueries({ predicate: query =>
    typeof query.queryKey[0] === "string" && query.queryKey[0].startsWith(path + "/") });
  return client.invalidateQueries({ queryKey: [path] });
}
