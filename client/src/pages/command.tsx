import { useMemo, useState } from "react";
import { useLocation } from "wouter";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock3,
  Database,
  GitBranch,
  Loader2,
  MapPinned,
  ShieldCheck,
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { G } from "@/lib/constants";
import {
  CommandShell,
} from "@/components/command/command-shell";
import {
  AggregateMap,
} from "@/components/command/aggregate-map";
import {
  DiseaseExplorer,
  EXPLORER_SELECTIONS,
  type ExplorerSelection,
} from "@/components/command/disease-explorer";
import {
  InvestigationWorkspace,
} from "@/components/command/investigation-workspace";
import {
  AffectedPatients,
} from "@/components/command/affected-patients";
import {
  PatientIntelligence,
  PatientSelfSummary,
} from "@/components/command/patient-intelligence";
import {
  EnterpriseOperations,
} from "@/components/command/enterprise-operations";
import {
  GovernanceCenter,
} from "@/components/command/governance-center";
import type {
  AggregateMapCell,
  AggregateMapResponse,
  CommandOverview,
  CommandQueueItem,
  CommandSignal,
  EnterpriseOverview,
  InvestigationSummary,
  PatientReviewSignal,
  PatientReviewSignalsResponse,
  PatientVerifiedSummary,
  Wave2Status,
  Wave3Status,
} from "@/command/types";

async function jsonRequest<T>(
  method: string,
  url: string,
  body?: unknown,
): Promise<T> {
  const response = await apiRequest(method, url, body);
  return response.json() as Promise<T>;
}

function Panel({
  title,
  eyebrow,
  children,
  className,
}: {
  title: string;
  eyebrow?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={className}
      style={{
        minWidth: 0,
        border: "1px solid rgba(255,255,255,.08)",
        borderRadius: 14,
        background: "#0a1828",
        overflow: "hidden",
      }}
    >
      <div style={{ padding: "13px 14px", borderBottom: "1px solid rgba(255,255,255,.07)" }}>
        {eyebrow && (
          <div style={{ color: "#6f879b", fontFamily: G.mono, fontSize: 8, letterSpacing: ".12em" }}>
            {eyebrow}
          </div>
        )}
        <h2 style={{ margin: eyebrow ? "5px 0 0" : 0, fontSize: 14, color: "#edf4f8" }}>{title}</h2>
      </div>
      {children}
    </section>
  );
}

function GuardedState({
  title,
  detail,
}: {
  title: string;
  detail: string;
}) {
  return (
    <section
      role="alert"
      style={{
        margin: "0 18px 18px",
        minHeight: 240,
        padding: 28,
        borderRadius: 14,
        border: "1px solid rgba(205,145,64,.22)",
        background: "rgba(205,145,64,.07)",
        display: "grid",
        placeItems: "center",
        textAlign: "center",
      }}
    >
      <div>
        <ShieldCheck size={26} color="#d5a25f" />
        <h2 style={{ margin: "10px 0 5px", fontSize: 15 }}>{title}</h2>
        <div style={{ color: "#b7a589", fontSize: 10, lineHeight: 1.6 }}>
          {detail}
        </div>
      </div>
    </section>
  );
}

function QueueCard({
  item,
  selected,
  onClick,
}: {
  item: CommandQueueItem;
  selected: boolean;
  onClick: () => void;
}) {
  const urgent = item.sort_priority <= 2;
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        width: "100%",
        minHeight: 70,
        padding: "11px 12px",
        border: 0,
        borderBottom: "1px solid rgba(255,255,255,.06)",
        borderLeft: `3px solid ${
          urgent ? G.amber : selected ? G.teal : "transparent"
        }`,
        background: selected ? "rgba(10,124,110,.15)" : "transparent",
        textAlign: "left",
        color: "#dce7ef",
        cursor: "pointer",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", gap: 7 }}>
        <span style={{ fontFamily: G.mono, fontSize: 8, letterSpacing: ".09em", color: urgent ? "#ffcf7a" : "#7690a6" }}>
          {item.kind.replaceAll("_", " ").toUpperCase()}
        </span>
        <span style={{ fontFamily: G.mono, fontSize: 8, color: "#71869a" }}>
          {item.state.replaceAll("_", " ").toUpperCase()}
        </span>
      </div>
      <div style={{ fontSize: 12, fontWeight: 700, marginTop: 7, lineHeight: 1.4 }}>
        {item.title}
      </div>
    </button>
  );
}

function IntelligencePanel({
  item,
  signal,
  cell,
  onOpenInvestigation,
  opening,
}: {
  item: CommandQueueItem | null;
  signal: CommandSignal | null;
  cell: AggregateMapCell | null;
  onOpenInvestigation: (signalId: string) => void;
  opening: boolean;
}) {
  const activeSignal =
    signal ??
    (item?.kind === "signal"
      ? null
      : null);
  return (
    <Panel
      title="Intelligence"
      eyebrow="WHY IT MATTERS"
      className="atlas-command-intelligence"
    >
      <div style={{ padding: 14, display: "grid", gap: 14 }}>
        {!item && !activeSignal && !cell && (
          <div style={{ color: "#8ca1b3", fontSize: 12, lineHeight: 1.65 }}>
            Select a signal, queue item, or aggregate cell to inspect evidence,
            source coverage, confidence, limitations, and next actions.
          </div>
        )}
        {cell && (
          <div>
            <div style={{ color: "#f1f7fa", fontWeight: 800, fontSize: 13 }}>
              {cell.cellId.replace("facility:", "").replaceAll("-", " ")}
            </div>
            <div style={{ color: "#9eb0bf", fontSize: 11, lineHeight: 1.6, marginTop: 6 }}>
              {cell.displayedCount} authorized aggregate record(s) ·{" "}
              {cell.independentSourceCount} independent source(s) · precision{" "}
              {cell.precision}
            </div>
          </div>
        )}
        {item && (
          <div>
            <div style={{ color: "#f1f7fa", fontWeight: 800, fontSize: 13 }}>{item.title}</div>
            <div style={{ color: "#9eb0bf", fontSize: 11, lineHeight: 1.6, marginTop: 6 }}>
              State: {item.state.replaceAll("_", " ")}. This item is shown because
              it is active, assigned, urgent, or requires data-quality review.
            </div>
          </div>
        )}
        {activeSignal && (
          <>
            <div>
              <div style={{ color: "#f1f7fa", fontWeight: 800, fontSize: 13 }}>
                {activeSignal.title}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 8, marginTop: 11 }}>
                {[
                  ["Observed", activeSignal.observedCount ?? "Unavailable"],
                  ["Expected", activeSignal.expectedCount ?? "Unavailable"],
                  ["Facilities", activeSignal.facilityIds.length],
                  ["Sources", activeSignal.independentSourceCount ?? "Unknown"],
                ].map(([label, value]) => (
                  <div key={String(label)} style={{ padding: 9, background: "#071321", borderRadius: 8 }}>
                    <div style={{ fontFamily: G.serif, fontSize: 20, color: "white" }}>{value}</div>
                    <div style={{ fontFamily: G.mono, fontSize: 7, color: "#71879b", letterSpacing: ".09em" }}>{label}</div>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <div style={{ fontFamily: G.mono, fontSize: 8, color: "#71879b", letterSpacing: ".1em" }}>CONFIDENCE</div>
              <div style={{ marginTop: 5, color: "#c8d4dc", fontSize: 11 }}>
                {activeSignal.confidence === null
                  ? "Unknown — this method has not been calibrated for production."
                  : `${Math.round(activeSignal.confidence * 100)}%`}
              </div>
            </div>
            <div>
              <div style={{ fontFamily: G.mono, fontSize: 8, color: "#71879b", letterSpacing: ".1em" }}>LIMITATIONS</div>
              <ul style={{ paddingLeft: 18, margin: "7px 0 0", color: "#9eb0bf", fontSize: 10, lineHeight: 1.55 }}>
                {activeSignal.limitations.slice(0, 4).map(limit => <li key={limit}>{limit}</li>)}
              </ul>
            </div>
            {!activeSignal.investigationId && activeSignal.lifecycleState === "detected" && (
              <button
                type="button"
                onClick={() => onOpenInvestigation(activeSignal.id)}
                disabled={opening}
                style={{
                  minHeight: 42,
                  borderRadius: 9,
                  border: `1px solid ${G.teal}`,
                  background: G.teal,
                  color: "white",
                  fontWeight: 800,
                  cursor: opening ? "wait" : "pointer",
                }}
              >
                {opening ? "Opening…" : "Open human-reviewed investigation"}
              </button>
            )}
          </>
        )}
        <div
          style={{
            padding: 10,
            borderRadius: 9,
            background: "rgba(201,148,58,.09)",
            border: "1px solid rgba(201,148,58,.23)",
            color: "#d8c49f",
            fontSize: 10,
            lineHeight: 1.55,
          }}
        >
          Etiology remains unconfirmed unless authorized human review records
          confirming evidence. No map cell represents an individual patient.
        </div>
      </div>
    </Panel>
  );
}

function BoundaryStrip({
  status,
  wave3,
}: {
  status: Wave2Status | undefined;
  wave3: Wave3Status | undefined;
}) {
  const flags = status?.featureFlags;
  const items = [
    { label: "PostGIS", ready: status?.postgis.available ?? false },
    { label: "Synthetic ingest", ready: flags?.syntheticIngest ?? false },
    { label: "Signal pipeline", ready: flags?.signalPipeline ?? false },
    { label: "Privacy map", ready: flags?.aggregateMap ?? false },
    { label: "Projection rebuild", ready: flags?.projectionRebuild ?? false },
    {
      label: "Longitudinal",
      ready: wave3?.featureFlags.patientReviewSignals ?? false,
    },
  ];
  return (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      {items.map(item => (
        <span
          key={item.label}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 5,
            minHeight: 28,
            padding: "0 8px",
            borderRadius: 7,
            border: `1px solid ${item.ready ? `${G.teal}55` : "rgba(255,255,255,.09)"}`,
            background: item.ready ? `${G.teal}15` : "rgba(255,255,255,.025)",
            color: item.ready ? "#b8eee5" : "#778c9e",
            fontFamily: G.mono,
            fontSize: 8,
          }}
        >
          {item.ready ? <CheckCircle2 size={12} /> : <ShieldCheck size={12} />}
          {item.label}
        </span>
      ))}
    </div>
  );
}

function LiveEventTimeline({
  events,
}: {
  events: CommandOverview["timeline"];
}) {
  return (
    <section
      style={{
        margin: "0 18px 18px",
        borderRadius: 14,
        border: "1px solid rgba(255,255,255,.08)",
        background: "#0a1828",
        overflow: "hidden",
      }}
    >
      <header
        style={{
          padding: "12px 14px",
          borderBottom: "1px solid rgba(255,255,255,.07)",
          display: "flex",
          justifyContent: "space-between",
        }}
      >
        <div>
          <div
            style={{
              color: "#6f879b",
              fontFamily: G.mono,
              fontSize: 7,
              letterSpacing: ".12em",
            }}
          >
            CANONICAL EVENT STREAM
          </div>
          <h2 style={{ margin: "4px 0 0", fontSize: 13, color: "#edf4f8" }}>
            Live workflow timeline
          </h2>
        </div>
        <span style={{ color: "#71879b", fontFamily: G.mono, fontSize: 8 }}>
          METADATA ONLY · LATEST {Math.min(events.length, 12)}
        </span>
      </header>
      {events.length === 0 ? (
        <div style={{ padding: 15, color: "#8095a8", fontSize: 10 }}>
          No canonical workflow events have been recorded.
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(230px,1fr))",
          }}
        >
          {events.slice(0, 12).map(event => (
            <div
              key={event.eventId}
              style={{
                display: "grid",
                gridTemplateColumns: "18px 1fr",
                gap: 7,
                padding: 11,
                borderRight: "1px solid rgba(255,255,255,.05)",
                borderBottom: "1px solid rgba(255,255,255,.05)",
              }}
            >
              <Clock3 size={12} color="#668095" />
              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    color: "#b7c5cf",
                    fontSize: 9,
                    lineHeight: 1.45,
                    overflowWrap: "anywhere",
                  }}
                >
                  {event.eventType
                    .replace("atlas.command.", "")
                    .replace(".v1", "")
                    .replaceAll(".", " ")}
                </div>
                <div
                  style={{
                    marginTop: 4,
                    color: "#60798e",
                    fontFamily: G.mono,
                    fontSize: 7,
                  }}
                >
                  {event.aggregateType.toUpperCase()} ·{" "}
                  {new Date(event.occurredAt).toLocaleString()} ·{" "}
                  {event.verification}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default function CommandPage() {
  const [location, navigate] = useLocation();
  const queryClient = useQueryClient();
  const routePath = location.split("?")[0];
  const active = routePath.split("/")[2] || "command";
  const selectedInvestigationFromUrl = new URLSearchParams(
    location.split("?")[1] ?? "",
  ).get("selected");
  const [selection, setSelection] = useState<ExplorerSelection>(
    EXPLORER_SELECTIONS[0],
  );
  const [selectedQueueId, setSelectedQueueId] = useState<string | null>(null);
  const [selectedSignalId, setSelectedSignalId] = useState<string | null>(null);
  const [selectedCell, setSelectedCell] = useState<AggregateMapCell | null>(null);
  const [asOf] = useState(() => new Date());

  const statusQuery = useQuery<Wave2Status>({
    queryKey: ["/api/v1/command/wave2/status"],
  });
  const wave3StatusQuery = useQuery<Wave3Status>({
    queryKey: ["/api/v1/command/wave3/status"],
  });
  const patientOnly =
    wave3StatusQuery.data?.roles.length === 1 &&
    wave3StatusQuery.data.roles[0] === "patient";
  const overviewQuery = useQuery<CommandOverview>({
    queryKey: ["/api/v1/command/overview"],
    enabled: !!wave3StatusQuery.data && !patientOnly,
  });
  const patientSignalsQuery = useQuery<PatientReviewSignalsResponse>({
    queryKey: ["/api/v1/command/wave3/patient-review-signals"],
    enabled:
      wave3StatusQuery.data?.featureFlags.patientReviewSignals === true &&
      wave3StatusQuery.data.navigation.includes("patients") &&
      !patientOnly,
  });
  const patientSelfQuery = useQuery<PatientVerifiedSummary>({
    queryKey: ["/api/v1/command/wave3/patient-self/verified-summary"],
    enabled:
      patientOnly === true &&
      (wave3StatusQuery.data?.patientSelfScopeCount ?? 0) > 0,
  });
  const operationsQuery = useQuery<EnterpriseOverview>({
    queryKey: ["/api/v1/command/wave3/enterprise-overview"],
    enabled:
      wave3StatusQuery.data?.featureFlags.enterpriseOperations === true &&
      wave3StatusQuery.data.navigation.includes("operations"),
  });
  const governanceEndpoint = wave3StatusQuery.data?.roles.includes("administrator")
    ? "/api/v1/command/wave3/governance-overview"
    : wave3StatusQuery.data?.roles.includes("researcher")
      ? "/api/v1/command/wave3/research-governance-overview"
      : "/api/v1/command/wave3/privacy-governance-overview";
  const governanceQuery = useQuery<EnterpriseOverview>({
    queryKey: [governanceEndpoint],
    enabled:
      wave3StatusQuery.data?.featureFlags.enterpriseOperations === true &&
      wave3StatusQuery.data.navigation.includes("administration"),
  });
  const mapBody = useMemo(() => {
    const days = selection.mode === "symptom_activity" ? 7 : 30;
    const start = new Date(asOf.getTime() - days * 24 * 60 * 60_000).toISOString();
    const base = {
      start,
      end: asOf.toISOString(),
      regionId: overviewQuery.data?.regionId ?? "SYN-REGION-DFW",
      minimumCellSize: 5,
    };
    return selection.mode === "symptom_activity"
      ? {
          ...base,
          phenotypeConceptIds: selection.children,
        }
      : {
          ...base,
          diseaseConceptIds: [selection.id],
          assertionStates: [
            "probable",
            "clinician_confirmed",
            "laboratory_confirmed",
            "pathology_confirmed",
            "genetically_confirmed",
          ],
        };
  }, [asOf, overviewQuery.data?.regionId, selection]);
  const mapQuery = useQuery<AggregateMapResponse>({
    queryKey: [
      selection.mode === "symptom_activity"
        ? "/api/v1/command/map/symptom-activity"
        : "/api/v1/command/map/disease-burden",
      selection.id,
      asOf.toISOString(),
    ],
    queryFn: () =>
      jsonRequest(
        "POST",
        selection.mode === "symptom_activity"
          ? "/api/v1/command/map/symptom-activity"
          : "/api/v1/command/map/disease-burden",
        mapBody,
      ),
    enabled:
      active === "command" &&
      statusQuery.data?.featureFlags.aggregateMap === true &&
      wave3StatusQuery.data?.navigation.includes("command") !== false,
  });

  const invalidateCommand = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["/api/v1/command/overview"] }),
      queryClient.invalidateQueries({ queryKey: ["/api/v1/command/map/symptom-activity"] }),
      queryClient.invalidateQueries({ queryKey: ["/api/v1/command/map/disease-burden"] }),
    ]);
  };
  const invalidateWave3 = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["/api/v1/command/wave3/patient-review-signals"],
      }),
      queryClient.invalidateQueries({
        queryKey: ["/api/v1/command/wave3/enterprise-overview"],
      }),
      queryClient.invalidateQueries({
        queryKey: [governanceEndpoint],
      }),
      queryClient.invalidateQueries({
        queryKey: ["/api/v1/command/wave3/status"],
      }),
    ]);
  };
  const installMutation = useMutation({
    mutationFn: () =>
      jsonRequest(
        "POST",
        "/api/v1/command/scenarios/gi-multifacility/install",
        { anchor: new Date().toISOString() },
      ),
    onSuccess: invalidateCommand,
  });
  const detectMutation = useMutation({
    mutationFn: () =>
      jsonRequest(
        "POST",
        "/api/v1/command/signals/detect/acute-gastrointestinal",
        { windowEnd: new Date().toISOString() },
      ),
    onSuccess: async data => {
      const signalId =
        data && typeof data === "object" && "signalId" in data
          ? String(data.signalId)
          : null;
      setSelectedSignalId(signalId);
      await invalidateCommand();
    },
  });
  const investigationMutation = useMutation({
    mutationFn: (signalId: string) =>
      jsonRequest(
        "POST",
        `/api/v1/command/signals/${signalId}/investigation`,
        {
          priority: "high",
          reason:
            "Synthetic reviewer accepted the multi-source deviation for structured investigation.",
          openedAt: new Date().toISOString(),
          idempotencyKey: `ui-open-${signalId}`,
        },
      ),
    onSuccess: async data => {
      await invalidateCommand();
      if (
        data &&
        typeof data === "object" &&
        "investigationId" in data
      ) {
        navigate(`/command/investigations?selected=${String(data.investigationId)}`);
      }
    },
  });
  const wave3InstallMutation = useMutation({
    mutationFn: () =>
      jsonRequest(
        "POST",
        "/api/v1/command/wave3/scenarios/longitudinal-enterprise/install",
        { anchor: asOf.toISOString() },
      ),
    onSuccess: invalidateWave3,
  });
  const patientReviewMutation = useMutation({
    mutationFn: (input: {
      signal: PatientReviewSignal;
      decision: "acknowledged" | "under_review" | "dismissed";
    }) =>
      jsonRequest(
        "POST",
        `/api/v1/command/wave3/patient-review-signals/${input.signal.id}/reviews`,
        {
          patientId: input.signal.patientId,
          decision: input.decision,
          reason:
            input.decision === "dismissed"
              ? "Synthetic reviewer dismissed the signal after confirming a non-clinical fixture explanation."
              : "Synthetic reviewer accepted the explainable change for governed human review.",
          reviewedAt: new Date().toISOString(),
          idempotencyKey:
            `ui-review-${input.signal.id}-${input.decision}-v${input.signal.projectionVersion}`,
        },
      ),
    onSuccess: invalidateWave3,
  });
  const externalActionMutation = useMutation({
    mutationFn: (input: {
      actionId: string;
      targetResourceId: string;
      state: string;
      projectionVersion: number;
    }) =>
      jsonRequest(
        "POST",
        `/api/v1/command/wave3/external-actions/${input.actionId}/transitions`,
        {
          targetResourceId: input.targetResourceId,
          state: input.state,
          transitionedAt: new Date().toISOString(),
          reason:
            "Advance the synthetic no-network adapter to verify the governed lifecycle.",
          idempotencyKey:
            `ui-external-${input.actionId}-${input.state}-v${input.projectionVersion}`,
          reconciliation: {
            adapter: "synthetic_no_network",
            externalDelivery: false,
          },
        },
      ),
    onSuccess: invalidateWave3,
  });

  const overview = overviewQuery.data;
  const queue = overview?.queue ?? [];
  const signals = overview?.signals ?? [];
  const investigations: InvestigationSummary[] = queue
    .filter(item => item.kind === "investigation")
    .map(item => ({
      id: item.id.replace("investigation:", ""),
      title: item.title,
      state: item.state,
      priority:
        typeof item.detail.priority === "string"
          ? item.detail.priority
          : undefined,
    }));
  const selectedQueue =
    queue.find(item => item.id === selectedQueueId) ?? queue[0] ?? null;
  const selectedSignal =
    signals.find(signal => signal.id === selectedSignalId) ??
    (selectedQueue?.kind === "signal"
      ? signals.find(signal => `signal:${signal.id}` === selectedQueue.id) ?? null
      : signals[0] ?? null);
  const workflowReady =
    statusQuery.data?.featureFlags.syntheticIngest &&
    statusQuery.data?.featureFlags.signalPipeline;
  const activeAuthorized =
    !wave3StatusQuery.data ||
    wave3StatusQuery.data.navigation.includes(active);

  return (
    <CommandShell
      active={active}
      environment={statusQuery.data?.dataEnvironment ?? "unverified"}
      allowedDomains={wave3StatusQuery.data?.navigation}
    >
      <header style={{ padding: "20px 20px 14px", display: "flex", justifyContent: "space-between", gap: 16, alignItems: "flex-start", flexWrap: "wrap" }}>
        <div>
          <div style={{ fontFamily: G.mono, color: "#68bcb2", fontSize: 8, letterSpacing: ".14em" }}>
            ATLAS COMMAND · CONTINUOUS · LONGITUDINAL · ENTERPRISE
          </div>
          <h1 style={{ margin: "5px 0 5px", fontFamily: G.serif, fontSize: 29, fontWeight: 500, color: "white" }}>
            {active === "command"
              ? "Healthcare intelligence command"
              : active[0].toUpperCase() + active.slice(1)}
          </h1>
          <div style={{ color: "#8fa3b5", fontSize: 11 }}>
            Synthetic validation only · production activation blocked · human review required
          </div>
        </div>
        <BoundaryStrip
          status={statusQuery.data}
          wave3={wave3StatusQuery.data}
        />
      </header>

      {!activeAuthorized ? (
        <section style={{ margin: "0 18px 18px", minHeight: 360, display: "grid", placeItems: "center", borderRadius: 14, border: "1px solid rgba(255,255,255,.08)", background: "#0a1828", textAlign: "center", padding: 30 }}>
          <div>
            <ShieldCheck size={30} color={G.teal} />
            <h2 style={{ margin: "12px 0 6px", fontFamily: G.serif }}>
              Role boundary enforced
            </h2>
            <p style={{ color: "#8fa3b5", fontSize: 11 }}>
              This workspace is not included in the authenticated role projection.
            </p>
          </div>
        </section>
      ) : active === "command" ? (
        <>
          <div style={{ padding: "0 18px 14px" }}>
            <DiseaseExplorer selection={selection} onChange={value => {
              setSelection(value);
              setSelectedCell(null);
            }} />
          </div>
          <div className="atlas-command-grid">
            <Panel title="Command queue" eyebrow={`${queue.length} ACTIVE ITEM(S)`}>
              <div style={{ maxHeight: 542, overflow: "auto" }}>
                {queue.length === 0 ? (
                  <div style={{ padding: 18, color: "#8095a8", fontSize: 11, lineHeight: 1.6 }}>
                    No active canonical queue items. Install the governed synthetic
                    scenario to exercise the continuous workflow.
                  </div>
                ) : (
                  queue.map(item => (
                    <QueueCard
                      key={item.id}
                      item={item}
                      selected={item.id === selectedQueue?.id}
                      onClick={() => {
                        setSelectedQueueId(item.id);
                        setSelectedCell(null);
                        if (item.kind === "signal") {
                          setSelectedSignalId(item.id.replace("signal:", ""));
                        }
                      }}
                    />
                  ))
                )}
              </div>
            </Panel>

            <div style={{ minWidth: 0, display: "grid", gap: 12, alignContent: "start" }}>
              {mapQuery.isError ? (
                <div style={{ minHeight: 390, borderRadius: 14, border: "1px solid rgba(255,255,255,.08)", background: "#0a1a2d", display: "grid", placeItems: "center", color: "#879caf", padding: 30, textAlign: "center" }}>
                  Aggregate map is unavailable until PostGIS and the privacy gate
                  are explicitly enabled.
                </div>
              ) : (
                <AggregateMap
                  cells={mapQuery.data?.cells ?? []}
                  mode={selection.mode}
                  minimumCellSize={mapQuery.data?.minimumCellSize ?? 5}
                  onSelect={cell => {
                    setSelectedCell(cell);
                    setSelectedQueueId(null);
                  }}
                />
              )}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3,minmax(0,1fr))", gap: 8 }}>
                {[
                  {
                    icon: Database,
                    label: "Connector records",
                    value: overview?.connectors.reduce((sum, connector) => sum + Number(connector.recordsImported), 0) ?? 0,
                  },
                  {
                    icon: MapPinned,
                    label: "Visible aggregate cells",
                    value: mapQuery.data?.cells.filter(cell => !cell.suppressed).length ?? 0,
                  },
                  {
                    icon: GitBranch,
                    label: "Active investigations",
                    value: queue.filter(item => item.kind === "investigation").length,
                  },
                ].map(metric => {
                  const Icon = metric.icon;
                  return (
                    <div key={metric.label} style={{ padding: 11, borderRadius: 10, border: "1px solid rgba(255,255,255,.07)", background: "#0a1828" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", color: "#6d8498" }}>
                        <span style={{ fontFamily: G.mono, fontSize: 7, letterSpacing: ".08em" }}>{metric.label.toUpperCase()}</span>
                        <Icon size={13} />
                      </div>
                      <div style={{ marginTop: 7, fontFamily: G.serif, fontSize: 22, color: "white" }}>{metric.value}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            <IntelligencePanel
              item={selectedQueue}
              signal={selectedSignal}
              cell={selectedCell}
              onOpenInvestigation={signalId =>
                investigationMutation.mutate(signalId)
              }
              opening={investigationMutation.isPending}
            />
          </div>

          <section style={{ margin: "0 18px 18px", padding: 14, borderRadius: 14, border: "1px solid rgba(255,255,255,.08)", background: "#0a1828" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 14, flexWrap: "wrap", alignItems: "center" }}>
              <div>
                <div style={{ fontFamily: G.mono, fontSize: 8, letterSpacing: ".12em", color: "#6f879b" }}>SYNTHETIC WORKFLOW LAB</div>
                <div style={{ marginTop: 5, fontSize: 12, color: "#dbe6ed" }}>
                  Ingest 42 synthetic encounters from five facilities and three independent test sources, then evaluate the governed baseline.
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  type="button"
                  disabled={!statusQuery.data?.featureFlags.syntheticIngest || installMutation.isPending}
                  onClick={() => installMutation.mutate()}
                  style={{
                    minHeight: 40,
                    padding: "0 13px",
                    borderRadius: 8,
                    border: "1px solid rgba(255,255,255,.12)",
                    background: "#10243a",
                    color: "#dce7ee",
                    cursor: installMutation.isPending ? "wait" : "pointer",
                    opacity: statusQuery.data?.featureFlags.syntheticIngest ? 1 : .45,
                  }}
                >
                  {installMutation.isPending ? "Installing…" : "1 · Install synthetic data"}
                </button>
                <button
                  type="button"
                  disabled={!workflowReady || detectMutation.isPending}
                  onClick={() => detectMutation.mutate()}
                  style={{
                    minHeight: 40,
                    padding: "0 13px",
                    borderRadius: 8,
                    border: `1px solid ${G.teal}`,
                    background: G.teal,
                    color: "white",
                    fontWeight: 800,
                    cursor: detectMutation.isPending ? "wait" : "pointer",
                    opacity: workflowReady ? 1 : .45,
                  }}
                >
                  {detectMutation.isPending ? "Evaluating…" : "2 · Detect deviation"}
                </button>
                <button
                  type="button"
                  disabled={
                    !wave3StatusQuery.data?.featureFlags
                      .syntheticLongitudinalScenario ||
                    wave3InstallMutation.isPending
                  }
                  onClick={() => wave3InstallMutation.mutate()}
                  style={{
                    minHeight: 40,
                    padding: "0 13px",
                    borderRadius: 8,
                    border: "1px solid rgba(125,184,218,.55)",
                    background: "rgba(70,126,164,.18)",
                    color: "#d8efff",
                    fontWeight: 800,
                    cursor: wave3InstallMutation.isPending ? "wait" : "pointer",
                    opacity:
                      wave3StatusQuery.data?.featureFlags
                        .syntheticLongitudinalScenario
                        ? 1
                        : .45,
                  }}
                >
                  {wave3InstallMutation.isPending
                    ? "Installing Wave 3…"
                    : "3 · Install longitudinal + enterprise"}
                </button>
              </div>
            </div>
            {(
              installMutation.isError ||
              detectMutation.isError ||
              wave3InstallMutation.isError
            ) && (
              <div role="alert" style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 11, color: "#ffbd8d", fontSize: 10 }}>
                <AlertTriangle size={14} />
                The synthetic workflow stopped at a guarded prerequisite. No partial
                production activation occurred.
              </div>
            )}
          </section>
          <LiveEventTimeline events={overview?.timeline ?? []} />
        </>
      ) : active === "patients" ? (
        patientOnly ? (
          patientSelfQuery.isError ? (
            <GuardedState
              title="Verified patient view unavailable"
              detail="Patient scope, consent, or the verified projection did not authorize this request. No speculative fallback is shown."
            />
          ) : (
            <PatientSelfSummary
              summary={patientSelfQuery.data}
              loading={patientSelfQuery.isLoading}
            />
          )
        ) : patientSignalsQuery.isError ? (
          <GuardedState
            title="Patient review queue unavailable"
            detail="The role, purpose, consent, patient scope, or Wave 3 feature gate did not authorize this queue."
          />
        ) : (
          <>
            <PatientIntelligence
              signals={patientSignalsQuery.data?.signals ?? []}
              loading={patientSignalsQuery.isLoading}
              onReview={(signal, decision) =>
                patientReviewMutation.mutate({ signal, decision })
              }
              reviewingId={
                patientReviewMutation.isPending
                  ? patientReviewMutation.variables?.signal.id ?? null
                : null
              }
            />
            {patientReviewMutation.isError && (
              <GuardedState
                title="Review transition rejected"
                detail="The signal changed, the patient scope did not match, or a lifecycle guard rejected the transition. Refresh before trying again."
              />
            )}
            <AffectedPatients signals={signals} />
          </>
        )
      ) : active === "operations" ? (
        operationsQuery.isError ? (
          <GuardedState
            title="Enterprise operations unavailable"
            detail="Facility scope, purpose, or the synthetic enterprise feature gate did not authorize this view."
          />
        ) : (
          <EnterpriseOperations
            enterprise={operationsQuery.data}
            connectors={overview?.connectors ?? []}
          />
        )
      ) : active === "administration" ? (
        governanceQuery.isError ? (
          <GuardedState
            title="Governance view unavailable"
            detail="Administration, research, or privacy-review purpose and permission did not authorize this projection."
          />
        ) : (
          <>
            <GovernanceCenter
              status={wave3StatusQuery.data}
              enterprise={governanceQuery.data}
              advancingActionId={
                externalActionMutation.isPending
                  ? externalActionMutation.variables?.actionId ?? null
                  : null
              }
              onAdvanceAction={(actionId, state) => {
                const action = governanceQuery.data?.externalActions.find(
                  candidate => candidate.id === actionId,
                );
                if (!action) return;
                externalActionMutation.mutate({
                  actionId,
                  targetResourceId: action.targetResourceId,
                  state,
                  projectionVersion: action.projectionVersion,
                });
              }}
            />
            {externalActionMutation.isError && (
              <GuardedState
                title="Synthetic action transition rejected"
                detail="The action state changed, the target scope did not match, or the no-network lifecycle guard rejected the transition."
              />
            )}
          </>
        )
      ) : ["investigations", "network"].includes(active) ? (
        <InvestigationWorkspace
          investigations={investigations}
          initialInvestigationId={selectedInvestigationFromUrl}
          networkFocus={active === "network"}
          canReviewUsefulness={!wave3StatusQuery.isError && wave3StatusQuery.data?.synthetic === true && wave3StatusQuery.data.roles.includes("administrator")}
        />
      ) : (
        <section style={{ margin: "0 18px 18px", borderRadius: 14, border: "1px solid rgba(255,255,255,.08)", background: "#0a1828", minHeight: 430 }}>
          {active === "signals" && (
            <div>
              {signals.map(signal => (
                <button
                  key={signal.id}
                  type="button"
                  onClick={() => {
                    setSelectedSignalId(signal.id);
                    navigate("/command");
                  }}
                  style={{ width: "100%", padding: 15, textAlign: "left", background: "transparent", color: "#e5edf3", border: 0, borderBottom: "1px solid rgba(255,255,255,.06)", cursor: "pointer" }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                    <strong>{signal.title}</strong>
                    <span style={{ fontFamily: G.mono, fontSize: 8, color: "#88a0b3" }}>{signal.lifecycleState.toUpperCase()}</span>
                  </div>
                  <div style={{ marginTop: 7, color: "#90a4b5", fontSize: 11 }}>
                    {signal.observedCount ?? "Unavailable"} observed · {signal.expectedCount ?? "Unknown"} expected · {signal.independentSourceCount ?? "Unknown"} source(s)
                  </div>
                </button>
              ))}
            </div>
          )}
          {active !== "signals" && (
            <div style={{ minHeight: 430, display: "grid", placeItems: "center", padding: 32, textAlign: "center" }}>
              <div>
                {statusQuery.isLoading ? <Loader2 size={24} className="animate-spin" /> : <ShieldCheck size={30} color={G.teal} />}
                <div style={{ marginTop: 12, fontFamily: G.serif, fontSize: 23, color: "white" }}>
                  {active[0].toUpperCase() + active.slice(1)} workspace
                </div>
                <p style={{ maxWidth: 520, color: "#8fa3b5", fontSize: 12, lineHeight: 1.7 }}>
                  This role-aware view uses the same canonical ontology and remains
                  additive to existing case, DDx, consult, literature, outcome, and
                  profile routes. Select Command to run the synthetic continuous workflow.
                </p>
                <button
                  type="button"
                  onClick={() => navigate("/command")}
                  style={{ minHeight: 40, padding: "0 14px", borderRadius: 8, border: `1px solid ${G.teal}`, background: `${G.teal}20`, color: "#cafff7", cursor: "pointer" }}
                >
                  Return to Command <ArrowRight size={13} style={{ verticalAlign: "middle", marginLeft: 5 }} />
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </CommandShell>
  );
}
