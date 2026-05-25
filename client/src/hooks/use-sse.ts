import { useEffect, useRef, useState, useCallback } from "react";
import { queryClient } from "@/lib/queryClient";

type SSEStatus = "connected" | "reconnecting" | "disconnected";

export function useSSE() {
  const [status, setStatus] = useState<SSEStatus>("disconnected");
  const [lastEvent, setLastEvent] = useState<{ type: string; time: number } | null>(null);
  const esRef = useRef<EventSource | null>(null);
  const retryRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryCountRef = useRef(0);

  const connect = useCallback(() => {
    if (esRef.current) {
      esRef.current.close();
    }

    const es = new EventSource("/api/events");
    esRef.current = es;

    es.onopen = () => {
      setStatus("connected");
    };

    const handleEvent = (type: string) => {
      if (type === "connected") {
        retryCountRef.current = 0;
        setStatus("connected");
        return;
      }

      setLastEvent({ type, time: Date.now() });

      if (type === "case:new" || type === "case:resolved") {
        queryClient.invalidateQueries({ queryKey: ["/api/cases"] });
        queryClient.invalidateQueries({ queryKey: ["/api/case-studies"] });
      }
      if (type === "alert:new") {
        queryClient.invalidateQueries({ queryKey: ["/api/alerts"] });
        queryClient.invalidateQueries({ queryKey: ["/api/notifications"] });
      }
      if (type === "stats:update") {
        queryClient.invalidateQueries({ queryKey: ["/api/vectors"] });
        queryClient.invalidateQueries({ queryKey: ["/api/specialists"] });
        queryClient.invalidateQueries({ queryKey: ["/api/leaderboard"] });
        queryClient.invalidateQueries({ queryKey: ["/api/profile"] });
      }
      if (type === "outbreak:update") {
        queryClient.invalidateQueries({ queryKey: ["/api/outbreaks"] });
      }
    };

    const eventTypes = ["connected", "case:new", "case:resolved", "alert:new", "stats:update", "outbreak:update"];
    for (const type of eventTypes) {
      es.addEventListener(type, (event) => {
        try { handleEvent(type); } catch {}
      });
    }

    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type) handleEvent(data.type);
      } catch {}
    };

    es.onerror = () => {
      setStatus("reconnecting");
      es.close();
      esRef.current = null;
      const delay = Math.min(30000, 1000 * Math.pow(2, retryCountRef.current));
      retryCountRef.current += 1;
      retryRef.current = setTimeout(connect, delay);
    };
  }, []);

  useEffect(() => {
    connect();
    return () => {
      if (esRef.current) esRef.current.close();
      if (retryRef.current) clearTimeout(retryRef.current);
    };
  }, [connect]);

  return { status, lastEvent };
}
