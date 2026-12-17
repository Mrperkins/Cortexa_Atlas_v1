import { useEffect, useState } from "react";
import { queryClient } from "@/lib/queryClient";
import { createRealtimeConnection, invalidateRealtimeQueries, type RealtimeStatus } from "@/lib/realtime-client";

export function useSSE() {
  const [status, setStatus] = useState<RealtimeStatus>("disconnected");
  const [lastEvent, setLastEvent] = useState<{ type: string; time: number } | null>(null);
  useEffect(() => {
    if (import.meta.env.MODE === "pages") return;
    const connection = createRealtimeConnection({ onStatus: setStatus, onEvent: setLastEvent,
      invalidate: path => { invalidateRealtimeQueries(queryClient, path); } });
    return () => connection.stop();
  }, []);
  return { status, lastEvent };
}
