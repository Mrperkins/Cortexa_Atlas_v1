import type { CaseGrounding } from "../../../shared/retrieval";

interface DdxStreamEvent {
  grounding?: CaseGrounding;
  delta?: string;
  done?: boolean;
}

export function parseDdxStreamEvent(payload: string): DdxStreamEvent | null {
  let event: Record<string, unknown>;
  try {
    const value = JSON.parse(payload);
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    event = value;
  } catch {
    return null; // Ignore malformed frames, not valid error events.
  }
  if (event.error) throw new Error("Differential stream unavailable");
  return event as DdxStreamEvent;
}
