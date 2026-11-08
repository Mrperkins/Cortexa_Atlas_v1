import React from "react";
import type { CaseGrounding } from "../../../shared/retrieval";

export function CaseGroundingNotice({ grounding }: { grounding: CaseGrounding | null }) {
  if (!grounding || grounding.status === "available") return null;
  const message = grounding.status === "unavailable"
    ? "Case evidence could not be retrieved. This response has no case-archive grounding."
    : grounding.caseCount === 0
      ? "No matching case evidence was retrieved. This does not exclude a diagnosis."
      : grounding.vector !== "succeeded"
        ? "Limited case grounding: text matches were retrieved; vector matching is unavailable."
        : "Limited case grounding: vector matches were retrieved; text search is unavailable.";
  return <div role="status" aria-live="polite" data-testid="case-grounding-notice"
    style={{ border: "1px solid rgba(155,105,30,0.35)", background: "rgba(155,105,30,0.08)", borderRadius: 10, padding: "12px 14px", marginBottom: 16, fontSize: 13, lineHeight: 1.5 }}>
    {message}{grounding.caseCount === 0 && grounding.status === "degraded" ? " Some retrieval methods were unavailable." : ""}
  </div>;
}
