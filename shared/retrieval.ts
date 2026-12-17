export type RetrievalMethodState = "not_ready" | "not_attempted" | "succeeded" | "failed";
export interface CaseGrounding {
  status: "available" | "degraded" | "no_matches" | "unavailable";
  caseCount: number;
  vector: RetrievalMethodState;
  text: RetrievalMethodState;
}

// Retrieval availability is not diagnostic confidence or clinical verification.
export function summarizeCaseRetrieval(caseCount: number, vector: RetrievalMethodState, text: RetrievalMethodState): CaseGrounding {
  const successful = vector === "succeeded" || text === "succeeded";
  const limited = vector !== "succeeded" || text === "failed";
  return {
    status: !successful ? "unavailable" : limited ? "degraded" : caseCount === 0 ? "no_matches" : "available",
    caseCount, vector, text,
  };
}
