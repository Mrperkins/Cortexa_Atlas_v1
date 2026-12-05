import type {ContextReferenceOperation} from "./investigation-context-references";
import {InvestigationCasePlacePanel} from "./investigation-case-place";
import { ContributionUsefulnessPanel } from "./contribution-usefulness";
import { type FormEvent, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Clock3,
  Eye,
  EyeOff,
  FlaskConical,
  Network,
  Send,
  ShieldCheck,
  UserRoundSearch,
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { G } from "@/lib/constants";
import { OutcomeContributionSelection, OutcomeContributionAttribution } from "./outcome-contribution-attribution";
import type {
  ClinicianMatch,
  InvestigationSummary,
  InvestigationWorkspaceResponse,
} from "@/command/types";

async function jsonRequest<T>(
  method: string,
  url: string,
  body?: unknown,
): Promise<T> {
  const response = await apiRequest(method, url, body);
  return response.json() as Promise<T>;
}

function syntheticId(prefix: string): string {
  return `SYN-${prefix}-${globalThis.crypto.randomUUID()}`;
}

function Section({
  title,
  eyebrow,
  children,
}: {
  title: string;
  eyebrow: string;
  children: React.ReactNode;
}) {
  return (
    <section
      style={{
        border: "1px solid rgba(255,255,255,.08)",
        borderRadius: 12,
        background: "#091728",
        overflow: "hidden",
      }}
    >
      <header
        style={{
          padding: "11px 13px",
          borderBottom: "1px solid rgba(255,255,255,.07)",
        }}
      >
        <div
          style={{
            color: "#6f879b",
            fontFamily: G.mono,
            fontSize: 7,
            letterSpacing: ".12em",
          }}
        >
          {eyebrow}
        </div>
        <h3 style={{ margin: "4px 0 0", color: "#edf4f8", fontSize: 13 }}>
          {title}
        </h3>
      </header>
      {children}
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        padding: 15,
        color: "#8095a8",
        fontSize: 10,
        lineHeight: 1.6,
      }}
    >
      {children}
    </div>
  );
}

function EvidenceBoard({
  hypotheses,
}: {
  hypotheses: Array<Record<string, unknown>>;
}) {
  if (hypotheses.length === 0) {
    return (
      <Empty>
        No hypothesis has been recorded. Unknown etiology remains unknown until
        a reviewer proposes a testable explanation.
      </Empty>
    );
  }
  return (
    <div style={{ display: "grid", gap: 9, padding: 11 }}>
      {hypotheses.map(value => {
        const evidence =
          value.evidence && typeof value.evidence === "object"
            ? value.evidence as Record<string, unknown>
            : {};
        const columns = [
          ["Supporting", evidence.supporting],
          ["Contradicting", evidence.contradicting],
          ["Missing", evidence.missing],
        ] as const;
        return (
          <article
            key={String(value.id)}
            style={{
              borderRadius: 9,
              border: "1px solid rgba(255,255,255,.07)",
              background: "#071321",
              padding: 11,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 8,
              }}
            >
              <strong style={{ color: "#e5edf3", fontSize: 11 }}>
                {String(
                  value.disease_concept_id ??
                    value.free_text ??
                    "Unspecified hypothesis",
                )}
              </strong>
              <span
                style={{
                  color: "#7fd8c9",
                  fontFamily: G.mono,
                  fontSize: 7,
                }}
              >
                {String(value.consensus_state ?? "unreviewed").toUpperCase()}
              </span>
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(3,minmax(0,1fr))",
                gap: 7,
                marginTop: 10,
              }}
            >
              {columns.map(([label, raw]) => {
                const values = Array.isArray(raw) ? raw.map(String) : [];
                return (
                  <div
                    key={label}
                    style={{
                      minWidth: 0,
                      padding: 8,
                      borderRadius: 7,
                      background: "rgba(255,255,255,.025)",
                    }}
                  >
                    <div
                      style={{
                        color: "#6f879b",
                        fontFamily: G.mono,
                        fontSize: 7,
                      }}
                    >
                      {label.toUpperCase()}
                    </div>
                    <div
                      style={{
                        marginTop: 5,
                        color: "#aebdca",
                        fontSize: 9,
                        lineHeight: 1.5,
                      }}
                    >
                      {values.length > 0
                        ? values.slice(0, 3).join(" · ")
                        : "None recorded"}
                    </div>
                  </div>
                );
              })}
            </div>
          </article>
        );
      })}
    </div>
  );
}

export function InvestigationWorkspace({
  investigations,
  initialInvestigationId,
  networkFocus = false,
  canReviewUsefulness = false,
}: {
  investigations: InvestigationSummary[];
  initialInvestigationId?: string | null;
  networkFocus?: boolean;
  canReviewUsefulness?: boolean;
}) {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(
    initialInvestigationId ?? investigations[0]?.id ?? null,
  );
  const [contextReferenceOperation,setContextReferenceOperation]=useState<ContextReferenceOperation>({id:""});
  useEffect(()=>setContextReferenceOperation({id:""}),[selectedId]);
  const [contributionType, setContributionType] =
    useState("consider_exposure");
  const [contributionBody, setContributionBody] = useState("");
  const [independentOpinion, setIndependentOpinion] = useState(true);
  const [revealGroupId] = useState(() => syntheticId("HUDDLE"));
  const [hypothesisText, setHypothesisText] = useState("");
  const [decisionText, setDecisionText] = useState("");
  const [outcomeText, setOutcomeText] = useState("");
  const [decisiveContributionIds, setDecisiveContributionIds] = useState<string[]>([]);
  useEffect(() => setDecisiveContributionIds([]), [selectedId]);
  const [outcomeCertainty, setOutcomeCertainty] = useState<
    "probable" | "inconclusive" | "false_signal"
  >("inconclusive");

  useEffect(() => {
    if (
      initialInvestigationId &&
      investigations.some(value => value.id === initialInvestigationId)
    ) {
      setSelectedId(initialInvestigationId);
    } else if (
      selectedId === null ||
      !investigations.some(value => value.id === selectedId)
    ) {
      setSelectedId(investigations[0]?.id ?? null);
    }
  }, [initialInvestigationId, investigations, selectedId]);

  const workspaceQuery = useQuery<InvestigationWorkspaceResponse>({
    queryKey: ["/api/v1/command/workspaces/investigations", selectedId],
    queryFn: () =>
      jsonRequest(
        "GET",
        `/api/v1/command/workspaces/investigations/${selectedId}`,
      ),
    enabled: !!selectedId,
  });
  const clinicianQuery = useQuery<{ matches: ClinicianMatch[] }>({
    queryKey: [
      "/api/v1/command/workspaces/investigations/clinician-matches",
      selectedId,
    ],
    queryFn: () =>
      jsonRequest(
        "POST",
        `/api/v1/command/workspaces/investigations/${selectedId}/clinician-matches`,
        {
          diseaseConceptIds: [],
          phenotypeConceptIds: [
            "atlas:phenotype:gastrointestinal",
            "atlas:phenotype:high-volume-diarrhea",
          ],
          careSetting: "emergency_department",
          language: "English",
          asOf: new Date().toISOString(),
        },
      ),
    enabled: !!selectedId,
  });

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["/api/v1/command/workspaces/investigations", selectedId],
      }),
      queryClient.invalidateQueries({ queryKey: ["/api/v1/command/overview"] }),
    ]);
  };

  const contributionMutation = useMutation({
    mutationFn: () =>
      jsonRequest(
        "POST",
        `/api/v1/command/workspaces/investigations/${selectedId}/contributions`,
        {
          contributionId: syntheticId("CONTRIBUTION"),
          contributionType,
          body: contributionBody,
          evidenceIds: [],
          independentInitialOpinion: independentOpinion,
          revealGroupId: independentOpinion ? revealGroupId : undefined,
          contributedAt: new Date().toISOString(),
          idempotencyKey: syntheticId("IDEMPOTENCY"),
        },
      ),
    onSuccess: async () => {
      setContributionBody("");
      await refresh();
    },
  });
  const hypothesisMutation = useMutation({
    mutationFn: () =>
      jsonRequest(
        "POST",
        `/api/v1/command/workspaces/investigations/${selectedId}/hypotheses`,
        {
          hypothesisId: syntheticId("HYPOTHESIS"),
          freeText: hypothesisText,
          status: "proposed",
          evidence: {
            supporting: [],
            contradicting: [],
            missing: [
              "Independent source confirmation and discriminating evidence",
            ],
          },
          consensusState: "unreviewed",
          proposedAt: new Date().toISOString(),
          idempotencyKey: syntheticId("IDEMPOTENCY"),
        },
      ),
    onSuccess: async () => {
      setHypothesisText("");
      await refresh();
    },
  });
  const revealMutation = useMutation({
    mutationFn: () =>
      jsonRequest(
        "POST",
        `/api/v1/command/workspaces/investigations/${selectedId}/huddle-reveal`,
        {
          revealGroupId,
          reason:
            "Authorized reviewer is revealing the initial opinions for comparative synthesis.",
          revealedAt: new Date().toISOString(),
          idempotencyKey: syntheticId("IDEMPOTENCY"),
        },
      ),
    onSuccess: refresh,
  });
  const decisionMutation = useMutation({
    mutationFn: () =>
      jsonRequest(
        "POST",
        `/api/v1/command/workspaces/investigations/${selectedId}/decisions`,
        {
          decisionId: syntheticId("DECISION"),
          decisionType: "final_synthesis",
          summary: decisionText,
          rationale:
            "The authorized reviewer recorded this synthesis after reviewing the evidence board and preserved dissent.",
          supportingEvidenceIds: [],
          dissentContributionIds: [],
          decidedAt: new Date().toISOString(),
          idempotencyKey: syntheticId("IDEMPOTENCY"),
        },
      ),
    onSuccess: async () => {
      setDecisionText("");
      await refresh();
    },
  });
  const actionMutation = useMutation({
    mutationFn: () =>
      jsonRequest("POST", "/api/v1/command/actions", {
        actionId: syntheticId("ACTION"),
        investigationId: selectedId,
        actionType: "request_review",
        reason:
          "Request structured specialist review of the synthetic multi-source gastrointestinal signal.",
        targetType: "investigation",
        targetId: selectedId,
        dueAt: new Date(Date.now() + 24 * 60 * 60_000).toISOString(),
        evidence: [],
        occurredAt: new Date().toISOString(),
        idempotencyKey: syntheticId("IDEMPOTENCY"),
      }),
    onSuccess: refresh,
  });
  const outcomeMutation = useMutation({
    mutationFn: () =>
      jsonRequest(
        "POST",
        `/api/v1/command/workspaces/investigations/${selectedId}/outcomes`,
        {
          outcomeId: syntheticId("OUTCOME"),
          explanation: outcomeText,
          certainty: outcomeCertainty,
          diseaseConceptIds: [],
          phenotypeConceptIds:
            outcomeCertainty === "probable"
              ? ["atlas:phenotype:gastrointestinal"]
              : [],
          confirmingEvidenceIds: [],
          decisiveContributionIds: decisiveContributionIds.filter(id =>
            workspaceQuery.data?.contributions.some(value => value.id === id && !value.hidden)),
          misleadingHypothesisIds: [],
          teachingUseApproved: false,
          confirmedAt: new Date().toISOString(),
          idempotencyKey: syntheticId("IDEMPOTENCY"),
        },
      ),
    onSuccess: async () => {
      setOutcomeText("");
      setDecisiveContributionIds([]);
      await refresh();
    },
  });

  const workspace = workspaceQuery.isError || workspaceQuery.isFetching || workspaceQuery.data?.investigation.id !== selectedId ? undefined : workspaceQuery.data;
  const matches = workspace && !clinicianQuery.isError && !clinicianQuery.isFetching ? clinicianQuery.data?.matches ?? [] : [];
  const revealReady = (workspace?.contributions ?? []).some(
    value =>
      value.reveal_group_id === revealGroupId &&
      value.independent_initial_opinion &&
      value.revealed_at === null,
  );
  const selectedSummary = useMemo(
    () => investigations.find(value => value.id === selectedId),
    [investigations, selectedId],
  );
  const mutationError =
    contributionMutation.isError ||
    hypothesisMutation.isError ||
    revealMutation.isError ||
    decisionMutation.isError ||
    actionMutation.isError ||
    outcomeMutation.isError;

  if (investigations.length === 0) {
    return (
      <div
        style={{
          minHeight: 430,
          display: "grid",
          placeItems: "center",
          padding: 32,
          textAlign: "center",
        }}
      >
        <div>
          <ShieldCheck size={30} color={G.teal} />
          <div
            style={{
              marginTop: 12,
              fontFamily: G.serif,
              fontSize: 22,
              color: "white",
            }}
          >
            No active investigation
          </div>
          <p
            style={{
              maxWidth: 500,
              color: "#8fa3b5",
              fontSize: 11,
              lineHeight: 1.7,
            }}
          >
            Install the governed synthetic scenario, detect the deviation, and
            open it for human review from Command.
          </p>
        </div>
      </div>
    );
  }

  if (!workspace) {
    return <section aria-live="polite">
      <label>Investigation <select value={selectedId ?? ""} onChange={event => setSelectedId(event.target.value)}>
        {investigations.map(value => <option key={value.id} value={value.id}>{value.id}</option>)}
      </select></label>
      <p>{workspaceQuery.isError ? "Investigation unavailable. Access or evidence could not be verified." : "Checking investigation access and evidence…"}</p>
      <p>Evidence, collaboration and outcome controls remain hidden until the current workspace loads.</p>
      <button type="button" onClick={() => workspaceQuery.refetch()}>Retry workspace</button>
    </section>;
  }

  return (
    <div className="atlas-investigation-grid">
      <Section title="Investigation rail" eyebrow="AUTHORIZED WORK">
        <div>
          {investigations.map(value => (
            <button
              key={value.id}
              type="button"
              onClick={() => setSelectedId(value.id)}
              style={{
                width: "100%",
                padding: "12px 11px",
                textAlign: "left",
                border: 0,
                borderBottom: "1px solid rgba(255,255,255,.06)",
                borderLeft: `3px solid ${
                  value.id === selectedId ? G.teal : "transparent"
                }`,
                background:
                  value.id === selectedId
                    ? "rgba(10,124,110,.14)"
                    : "transparent",
                color: "#dce7ef",
                cursor: "pointer",
              }}
            >
              <div
                style={{
                  color: "#7f96a9",
                  fontFamily: G.mono,
                  fontSize: 7,
                }}
              >
                {value.state.toUpperCase()}
              </div>
              <div
                style={{
                  marginTop: 6,
                  fontSize: 11,
                  fontWeight: 800,
                  lineHeight: 1.45,
                }}
              >
                {value.title}
              </div>
            </button>
          ))}
        </div>
      </Section>

      <div style={{ minWidth: 0, display: "grid", gap: 11, alignContent: "start" }}>
        <Section
          title={workspace?.investigation.title ?? selectedSummary?.title ?? "Investigation"}
          eyebrow="DETECTION SUMMARY"
        >
          <div style={{ padding: 13 }}>
            <div
              style={{
                display: "flex",
                gap: 8,
                flexWrap: "wrap",
                marginBottom: 9,
              }}
            >
              {[
                workspace?.investigation.state ?? selectedSummary?.state,
                workspace?.investigation.priority,
                workspace?.investigation.owner_id
                  ? `owner ${workspace.investigation.owner_id}`
                  : "owner unavailable",
              ]
                .filter(Boolean)
                .map(value => (
                  <span
                    key={String(value)}
                    style={{
                      borderRadius: 6,
                      padding: "5px 7px",
                      background: "rgba(255,255,255,.04)",
                      color: "#8da3b5",
                      fontFamily: G.mono,
                      fontSize: 7,
                    }}
                  >
                    {String(value).replaceAll("_", " ").toUpperCase()}
                  </span>
                ))}
            </div>
            <p
              style={{
                margin: 0,
                color: "#b7c5cf",
                fontSize: 11,
                lineHeight: 1.65,
              }}
            >
              {workspace?.investigation.detection_summary ??
                "Loading canonical investigation evidence…"}
            </p>
          </div>
        </Section>

        {!networkFocus && (
          <>
            <Section title="Hypothesis evidence board" eyebrow="SUPPORT · CONTRADICTION · MISSING">
              <EvidenceBoard hypotheses={workspace?.evidenceBoard ?? []} />
              <InvestigationCasePlacePanel referenceOperation={contextReferenceOperation} onReferenceOperation={setContextReferenceOperation} enabled={canReviewUsefulness && workspace.synthetic && ["demo","synthetic_validation","development"].includes(workspace.dataEnvironment)} investigationId={workspace.investigation.id} investigationEventId={workspace.investigation.source_event_id} investigationSequence={workspace.investigation.projection_version} caseIds={workspace.links.filter(link=>link.targetType==="case"&&link.relationship==="in_scope"&&typeof link.targetId==="string").map(link=>String(link.targetId)).sort()}/>
              {workspace?.investigation.state !== "resolved" && (
                <form
                  onSubmit={(event: FormEvent) => {
                    event.preventDefault();
                    if (hypothesisText.trim().length > 0) {
                      hypothesisMutation.mutate();
                    }
                  }}
                  style={{
                    display: "flex",
                    gap: 7,
                    padding: 11,
                    borderTop: "1px solid rgba(255,255,255,.06)",
                  }}
                >
                  <input
                    value={hypothesisText}
                    onChange={event => setHypothesisText(event.target.value)}
                    placeholder="Propose a testable explanation without asserting a diagnosis"
                    style={{
                      flex: 1,
                      minWidth: 0,
                      minHeight: 38,
                      border: "1px solid rgba(255,255,255,.1)",
                      borderRadius: 8,
                      background: "#071321",
                      color: "#e4edf3",
                      padding: "0 10px",
                    }}
                  />
                  <button
                    type="submit"
                    disabled={
                      hypothesisText.trim().length === 0 ||
                      hypothesisMutation.isPending
                    }
                    style={{
                      border: `1px solid ${G.teal}`,
                      borderRadius: 8,
                      background: `${G.teal}20`,
                      color: "#cafff7",
                      padding: "0 11px",
                    }}
                  >
                    Add
                  </button>
                </form>
              )}
            </Section>

            <Section title="Diagnostic huddle" eyebrow="INDEPENDENT JUDGMENT · CONTROLLED REVEAL">
              <div style={{ display: "grid", gap: 8, padding: 11 }}>
                {(workspace?.contributions ?? []).length === 0 ? (
                  <Empty>No structured contribution has been recorded.</Empty>
                ) : (
                  workspace?.contributions.map(value => (
                    <article
                      key={value.id}
                      style={{
                        borderRadius: 8,
                        padding: 10,
                        border: "1px solid rgba(255,255,255,.07)",
                        background: "#071321",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          gap: 8,
                        }}
                      >
                        <span
                          style={{
                            color: "#7fd8c9",
                            fontFamily: G.mono,
                            fontSize: 7,
                          }}
                        >
                          {value.contribution_type.replaceAll("_", " ").toUpperCase()}
                        </span>
                        <span style={{ color: "#758a9d", fontSize: 8 }}>
                          {value.hidden ? <EyeOff size={12} /> : <Eye size={12} />}
                        </span>
                      </div>
                      <div
                        style={{
                          marginTop: 7,
                          color: value.hidden ? "#788d9f" : "#bdcad3",
                          fontSize: 10,
                          lineHeight: 1.55,
                        }}
                      >
                        {value.body}
                      </div>
                    </article>
                  ))
                )}
                {workspace?.investigation.state !== "resolved" && (
                  <form
                    onSubmit={(event: FormEvent) => {
                      event.preventDefault();
                      if (contributionBody.trim().length > 0) {
                        contributionMutation.mutate();
                      }
                    }}
                    style={{ display: "grid", gap: 7 }}
                  >
                    <div style={{ display: "flex", gap: 7 }}>
                      <select
                        value={contributionType}
                        onChange={event => setContributionType(event.target.value)}
                        style={{
                          minHeight: 36,
                          borderRadius: 8,
                          border: "1px solid rgba(255,255,255,.1)",
                          background: "#071321",
                          color: "#dbe6ed",
                          padding: "0 8px",
                        }}
                      >
                        <option value="consider_exposure">Consider exposure</option>
                        <option value="perform_discriminating_test">Discriminating test</option>
                        <option value="finding_does_not_fit">Finding does not fit</option>
                        <option value="similar_case_difference">Similar case difference</option>
                        <option value="ask_question">Ask a question</option>
                      </select>
                      <label
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 6,
                          color: "#92a6b7",
                          fontSize: 9,
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={independentOpinion}
                          onChange={event =>
                            setIndependentOpinion(event.target.checked)
                          }
                        />
                        Initial opinion
                      </label>
                    </div>
                    <textarea
                      value={contributionBody}
                      onChange={event => setContributionBody(event.target.value)}
                      placeholder="Record the reasoning, important difference, question, or discriminating test"
                      rows={3}
                      style={{
                        resize: "vertical",
                        borderRadius: 8,
                        border: "1px solid rgba(255,255,255,.1)",
                        background: "#071321",
                        color: "#e4edf3",
                        padding: 9,
                      }}
                    />
                    <div style={{ display: "flex", gap: 7 }}>
                      <button
                        type="submit"
                        disabled={
                          contributionBody.trim().length === 0 ||
                          contributionMutation.isPending
                        }
                        style={{
                          minHeight: 37,
                          borderRadius: 8,
                          border: `1px solid ${G.teal}`,
                          background: G.teal,
                          color: "white",
                          padding: "0 11px",
                          fontWeight: 800,
                        }}
                      >
                        <Send size={12} style={{ marginRight: 5 }} />
                        Submit structured opinion
                      </button>
                      <button
                        type="button"
                        onClick={() => revealMutation.mutate()}
                        disabled={!revealReady || revealMutation.isPending}
                        style={{
                          minHeight: 37,
                          borderRadius: 8,
                          border: "1px solid rgba(255,255,255,.1)",
                          background: "#10243a",
                          color: "#bdcad3",
                          padding: "0 10px",
                        }}
                      >
                        Controlled reveal
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </Section>

            <ContributionUsefulnessPanel enabled={canReviewUsefulness && !!selectedId} investigationId={selectedId ?? ""} outcome={workspace?.outcome} />
            <Section title="Decision and outcome" eyebrow="HUMAN REVIEW · LEARNING LOOP">
              <div style={{ display: "grid", gap: 9, padding: 11 }}>
                {(workspace?.decisions ?? []).map(value => (
                  <div
                    key={String(value.id)}
                    style={{
                      padding: 9,
                      borderRadius: 8,
                      background: "#071321",
                      color: "#aebdca",
                      fontSize: 10,
                    }}
                  >
                    <CheckCircle2
                      size={12}
                      color={G.teal}
                      style={{ marginRight: 6, verticalAlign: "middle" }}
                    />
                    {String(value.summary)}
                  </div>
                ))}
                {workspace?.outcome ? (
                  <div
                    style={{
                      padding: 11,
                      borderRadius: 8,
                      border: `1px solid ${G.teal}55`,
                      background: `${G.teal}12`,
                      color: "#c8e7e2",
                      fontSize: 10,
                      lineHeight: 1.6,
                    }}
                  >
                    Outcome recorded: {String(workspace.outcome.explanation)}
                    <OutcomeContributionAttribution review={workspace.outcome.decisiveContributionReview} />
                  </div>
                ) : (
                  <>
                    <div style={{ display: "flex", gap: 7 }}>
                      <input
                        value={decisionText}
                        onChange={event => setDecisionText(event.target.value)}
                        placeholder="Record a synthesis while preserving dissent"
                        style={{
                          flex: 1,
                          minWidth: 0,
                          minHeight: 37,
                          borderRadius: 8,
                          border: "1px solid rgba(255,255,255,.1)",
                          background: "#071321",
                          color: "#e4edf3",
                          padding: "0 9px",
                        }}
                      />
                      <button
                        type="button"
                        disabled={
                          decisionText.trim().length === 0 ||
                          decisionMutation.isPending
                        }
                        onClick={() => decisionMutation.mutate()}
                        style={{
                          borderRadius: 8,
                          border: "1px solid rgba(255,255,255,.1)",
                          background: "#10243a",
                          color: "#d4e0e8",
                          padding: "0 10px",
                        }}
                      >
                        Record synthesis
                      </button>
                    </div>
                    <OutcomeContributionSelection
                      contributions={workspace?.contributions ?? []}
                      selectedIds={decisiveContributionIds}
                      onChange={setDecisiveContributionIds}
                    />
                    <textarea
                      value={outcomeText}
                      onChange={event => setOutcomeText(event.target.value)}
                      placeholder="Record the reviewed explanation and what evidence supports it"
                      rows={3}
                      style={{
                        resize: "vertical",
                        borderRadius: 8,
                        border: "1px solid rgba(255,255,255,.1)",
                        background: "#071321",
                        color: "#e4edf3",
                        padding: 9,
                      }}
                    />
                    <div style={{ display: "flex", gap: 7 }}>
                      <select
                        value={outcomeCertainty}
                        onChange={event =>
                          setOutcomeCertainty(
                            event.target.value as
                              | "probable"
                              | "inconclusive"
                              | "false_signal",
                          )
                        }
                        style={{
                          minHeight: 37,
                          borderRadius: 8,
                          border: "1px solid rgba(255,255,255,.1)",
                          background: "#071321",
                          color: "#dbe6ed",
                          padding: "0 8px",
                        }}
                      >
                        <option value="inconclusive">Inconclusive</option>
                        <option value="false_signal">False signal</option>
                        <option value="probable">Probable syndrome explanation</option>
                      </select>
                      <button
                        type="button"
                        disabled={
                          outcomeText.trim().length < 10 ||
                          outcomeMutation.isPending
                        }
                        onClick={() => outcomeMutation.mutate()}
                        style={{
                          minHeight: 37,
                          borderRadius: 8,
                          border: `1px solid ${G.teal}`,
                          background: G.teal,
                          color: "white",
                          padding: "0 11px",
                          fontWeight: 800,
                        }}
                      >
                        Record reviewed outcome
                      </button>
                    </div>
                  </>
                )}
              </div>
            </Section>
          </>
        )}
      </div>

      <div style={{ minWidth: 0, display: "grid", gap: 11, alignContent: "start" }}>
        <Section title="Relevant clinicians" eyebrow="VERIFIED EVIDENCE · EXPLAINED">
          <div style={{ display: "grid", gap: 8, padding: 10 }}>
            {matches.length === 0 ? (
              <Empty>No eligible verified synthetic expertise match.</Empty>
            ) : (
              matches.map(match => (
                <article
                  key={match.clinicianId}
                  style={{
                    borderRadius: 9,
                    padding: 10,
                    border: `1px solid ${
                      match.eligible ? `${G.teal}55` : "rgba(255,255,255,.07)"
                    }`,
                    background: match.eligible ? `${G.teal}10` : "#071321",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 8,
                    }}
                  >
                    <strong style={{ color: "#e5edf3", fontSize: 11 }}>
                      {match.displayName}
                    </strong>
                    <span
                      style={{
                        color: match.eligible ? "#7fd8c9" : "#7f91a2",
                        fontFamily: G.mono,
                        fontSize: 7,
                      }}
                    >
                      {match.eligible ? "ELIGIBLE" : "NOT ELIGIBLE"} · {match.score}
                    </span>
                  </div>
                  {match.reputation && (
                    <div style={{ color: "#94a8b8", fontSize: 9, marginTop: 7 }}>
                      Reviewed outcome evidence · {match.reputation.score ?? "Unknown"}
                      {match.reputation.evidenceIds.length > 0 && (
                        <div>Evidence · {match.reputation.evidenceIds.join(", ")}</div>
                      )}
                    </div>
                  )}
                  <ul
                    style={{
                      margin: "7px 0 0",
                      paddingLeft: 16,
                      color: "#94a8b8",
                      fontSize: 9,
                      lineHeight: 1.55,
                    }}
                  >
                    {match.reasons.slice(0, 3).map(reason => (
                      <li key={reason}>{reason}</li>
                    ))}
                  </ul>
                </article>
              ))
            )}
            <button
              type="button"
              onClick={() => actionMutation.mutate()}
              disabled={!selectedId || actionMutation.isPending}
              style={{
                minHeight: 39,
                borderRadius: 8,
                border: `1px solid ${G.teal}`,
                background: `${G.teal}20`,
                color: "#cafff7",
                fontWeight: 800,
              }}
            >
              <UserRoundSearch size={13} style={{ marginRight: 5 }} />
              Assign structured review
            </button>
          </div>
        </Section>

        <Section title="Actions" eyebrow="ASSIGNMENT · STATUS · RESULT">
          {(workspace?.actions ?? []).length === 0 ? (
            <Empty>No action assigned to this investigation.</Empty>
          ) : (
            <div style={{ display: "grid" }}>
              {workspace?.actions.map(value => (
                <div
                  key={String(value.id)}
                  style={{
                    padding: 11,
                    borderBottom: "1px solid rgba(255,255,255,.06)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 8,
                    }}
                  >
                    <strong style={{ color: "#dfe8ef", fontSize: 10 }}>
                      {String(value.action_type).replaceAll("_", " ")}
                    </strong>
                    <span
                      style={{
                        color: "#7fd8c9",
                        fontFamily: G.mono,
                        fontSize: 7,
                      }}
                    >
                      {String(value.status).toUpperCase()}
                    </span>
                  </div>
                  <div
                    style={{
                      marginTop: 6,
                      color: "#8fa3b5",
                      fontSize: 9,
                      lineHeight: 1.5,
                    }}
                  >
                    {String(value.reason)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Section>

        <Section title="Canonical timeline" eyebrow="IMMUTABLE EVENTS">
          {(workspace?.timeline ?? []).length === 0 ? (
            <Empty>Timeline is loading.</Empty>
          ) : (
            <div style={{ maxHeight: 310, overflow: "auto" }}>
              {workspace?.timeline
                .slice()
                .reverse()
                .map(value => (
                  <div
                    key={value.eventId}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "18px 1fr",
                      gap: 7,
                      padding: "9px 11px",
                      borderBottom: "1px solid rgba(255,255,255,.05)",
                    }}
                  >
                    <Clock3 size={12} color="#668095" />
                    <div>
                      <div
                        style={{
                          color: "#aebdca",
                          fontSize: 9,
                          lineHeight: 1.45,
                        }}
                      >
                        {value.eventType.replace("atlas.command.", "").replace(".v1", "")}
                      </div>
                      <div
                        style={{
                          marginTop: 3,
                          color: "#61798e",
                          fontFamily: G.mono,
                          fontSize: 7,
                        }}
                      >
                        {new Date(value.occurredAt).toLocaleString()} ·{" "}
                        {value.verification}
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </Section>

        {mutationError && (
          <div
            role="alert"
            style={{
              borderRadius: 9,
              border: "1px solid rgba(217,142,77,.35)",
              background: "rgba(217,142,77,.09)",
              padding: 10,
              color: "#efc18f",
              fontSize: 9,
              lineHeight: 1.5,
            }}
          >
            A governed precondition stopped the operation. The canonical state
            was not silently changed.
          </div>
        )}
        <div
          style={{
            borderRadius: 9,
            border: "1px solid rgba(255,255,255,.07)",
            background: "#071321",
            padding: 10,
            color: "#748b9e",
            fontSize: 9,
            lineHeight: 1.55,
          }}
        >
          <Network size={12} style={{ marginRight: 5, verticalAlign: "middle" }} />
          Synthetic expertise evidence validates ranking behavior only. It does
          not verify a real license or initiate an external consultation.
          <br />
          <FlaskConical
            size={12}
            style={{ marginRight: 5, verticalAlign: "middle", marginTop: 6 }}
          />
          Outcome reanalysis queues normalized-link candidates for human review
          and never writes a diagnosis.
        </div>
      </div>
    </div>
  );
}
