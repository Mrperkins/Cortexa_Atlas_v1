import { useState, useEffect } from "react";
import { G } from "@/lib/constants";

interface PatientContext {
  displayName: string;
  age: number;
  ageRange: string;
  sex: string;
  country: string;
  chiefComplaint: string;
  conditionNames: string[];
  medNames: string[];
  abnormalObs: string[];
  allergyNames: string[];
  narrative: string;
  patientId: string;
}

interface DxItem {
  diagnosis: string;
  category?: string;
  confidence: number;
  rationale?: string;
  keyTests?: string[];
}

interface DDxResult {
  differential: DxItem[];
  redFlags?: string[];
  pivot?: string;
  immediateActions?: string[];
}

interface SpecialistResult {
  specialist: string;
  differential?: Array<{ diagnosis: string; confidence: number; rationale: string }>;
}

interface PanelResult {
  panel: SpecialistResult[];
  synthesis?: {
    consensus?: string;
    topDiagnoses?: string[];
    pivot?: string;
    immediateActions?: string[];
    redFlags?: string[];
  };
}

function Mono({ children, size = 9, color = G.muted, bold = false }: {
  children: React.ReactNode; size?: number; color?: string; bold?: boolean;
}) {
  return (
    <span style={{ fontFamily: G.mono, fontSize: size, color, fontWeight: bold ? 700 : 400, letterSpacing: "0.06em" }}>
      {children}
    </span>
  );
}

function ConfidenceBar({ value }: { value: number }) {
  const color = value >= 80 ? G.teal : value >= 60 ? G.amber : G.muted;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
      <div style={{ flex: 1, height: 3, background: "rgba(0,0,0,0.08)", borderRadius: 2 }}>
        <div style={{ width: `${value}%`, height: "100%", background: color, borderRadius: 2, transition: "width 0.4s" }} />
      </div>
      <Mono size={9} color={color} bold>{value}%</Mono>
    </div>
  );
}

function Spinner() {
  return (
    <div style={{
      width: 16, height: 16, borderRadius: "50%",
      border: `2px solid ${G.teal}`, borderTopColor: "transparent",
      animation: "spin 0.8s linear infinite", flexShrink: 0,
    }} />
  );
}

function PatientBanner({ ctx }: { ctx: PatientContext }) {
  return (
    <div style={{ padding: "10px 14px", background: G.navy, borderBottom: `1px solid rgba(255,255,255,0.07)` }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 6, marginBottom: 4 }}>
        <span style={{ fontFamily: G.serif, fontSize: 14, color: "#fff", fontWeight: 700 }}>
          {ctx.displayName}
        </span>
        <Mono color="rgba(255,255,255,0.45)">{ctx.age > 0 ? `${ctx.age}yo` : ""} {ctx.sex}</Mono>
      </div>
      {ctx.chiefComplaint && (
        <div style={{ marginBottom: 5 }}>
          <Mono color={G.gold}>CC: </Mono>
          <Mono color="rgba(255,255,255,0.85)">{ctx.chiefComplaint}</Mono>
        </div>
      )}
      {ctx.conditionNames.length > 0 && (
        <div style={{ marginBottom: 4 }}>
          <Mono color="rgba(255,255,255,0.35)">ACTIVE: </Mono>
          <Mono color="rgba(255,255,255,0.7)">{ctx.conditionNames.slice(0, 4).join(" · ")}</Mono>
        </div>
      )}
      {ctx.abnormalObs.length > 0 && (
        <div style={{ marginBottom: 4 }}>
          <Mono color={G.amber}>FLAGGED: </Mono>
          <Mono color="rgba(255,255,255,0.6)">{ctx.abnormalObs.slice(0, 3).join(" · ")}</Mono>
        </div>
      )}
      {ctx.medNames.length > 0 && (
        <div>
          <Mono color="rgba(255,255,255,0.35)">MEDS: </Mono>
          <Mono color="rgba(255,255,255,0.5)">{ctx.medNames.slice(0, 3).join(", ")}</Mono>
        </div>
      )}
    </div>
  );
}

function DdxCard({ item, rank }: { item: DxItem; rank: number }) {
  const [expanded, setExpanded] = useState(rank === 1);
  return (
    <div
      onClick={() => setExpanded(e => !e)}
      style={{
        background: "#fff",
        borderRadius: 10,
        padding: "11px 13px",
        cursor: "pointer",
        borderLeft: rank === 1 ? `3px solid ${G.teal}` : `3px solid transparent`,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
        <Mono size={8} color={G.muted}>{rank}</Mono>
        <span style={{ fontFamily: G.serif, fontSize: 13, color: G.text, flex: 1, fontWeight: rank === 1 ? 700 : 500 }}>
          {item.diagnosis}
        </span>
        {item.category && (
          <span style={{
            fontFamily: G.mono, fontSize: 7, color: G.teal,
            background: "rgba(0,166,166,0.08)", borderRadius: 4,
            padding: "2px 5px", letterSpacing: "0.06em",
          }}>
            {item.category.toUpperCase()}
          </span>
        )}
      </div>
      <ConfidenceBar value={item.confidence} />
      {expanded && item.rationale && (
        <p style={{ fontFamily: G.sans, fontSize: 11, color: G.muted, margin: "8px 0 4px", lineHeight: 1.5 }}>
          {item.rationale}
        </p>
      )}
      {expanded && item.keyTests && item.keyTests.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 6 }}>
          {item.keyTests.map((t, i) => (
            <span key={i} style={{
              fontFamily: G.mono, fontSize: 8, color: G.navy,
              background: "rgba(10,25,47,0.06)", borderRadius: 4,
              padding: "2px 6px",
            }}>{t}</span>
          ))}
        </div>
      )}
    </div>
  );
}

function PanelSummary({ result }: { result: PanelResult }) {
  const { synthesis } = result;
  if (!synthesis) return null;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {synthesis.topDiagnoses && synthesis.topDiagnoses.length > 0 && (
        <div style={{ background: "#fff", borderRadius: 10, padding: "11px 13px" }}>
          <Mono size={8} color={G.teal} bold>PANEL CONSENSUS</Mono>
          <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 5 }}>
            {synthesis.topDiagnoses.slice(0, 4).map((dx, i) => (
              <div key={i} style={{ display: "flex", gap: 8, alignItems: "baseline" }}>
                <Mono size={8} color={G.muted}>{i + 1}</Mono>
                <span style={{ fontFamily: G.serif, fontSize: 12, color: G.text }}>{dx}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      {synthesis.pivot && (
        <div style={{ background: `rgba(0,166,166,0.06)`, borderRadius: 10, padding: "11px 13px", borderLeft: `3px solid ${G.teal}` }}>
          <Mono size={8} color={G.teal} bold>PANEL PIVOT</Mono>
          <p style={{ fontFamily: G.sans, fontSize: 11, color: G.text, margin: "6px 0 0", lineHeight: 1.6 }}>
            {synthesis.pivot}
          </p>
        </div>
      )}
      {synthesis.redFlags && synthesis.redFlags.length > 0 && (
        <div style={{ background: "rgba(220,38,38,0.05)", borderRadius: 10, padding: "10px 13px", borderLeft: `3px solid ${G.critical}` }}>
          <Mono size={8} color={G.critical} bold>RED FLAGS</Mono>
          <ul style={{ margin: "6px 0 0", paddingLeft: 16 }}>
            {synthesis.redFlags.map((f, i) => (
              <li key={i} style={{ fontFamily: G.sans, fontSize: 11, color: G.critical, marginBottom: 3 }}>{f}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default function SmartApp() {
  const [ctx, setCtx] = useState<PatientContext | null>(null);
  const [loadErr, setLoadErr] = useState("");
  const [mode, setMode] = useState<"quick" | "panel">("quick");
  const [ddxResult, setDdxResult] = useState<DDxResult | null>(null);
  const [panelResult, setPanelResult] = useState<PanelResult | null>(null);
  const [ddxLoading, setDdxLoading] = useState(false);
  const [ddxError, setDdxError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submitLoading, setSubmitLoading] = useState(false);
  const [submittedId, setSubmittedId] = useState("");

  useEffect(() => {
    fetch("/smart/patient-context", { credentials: "include" })
      .then(async r => {
        if (!r.ok) {
          const body = await r.json().catch(() => ({ error: r.statusText }));
          const msg = body.error === "session_expired"
            ? "Session expired — close this panel and relaunch Cortexa from your Epic chart."
            : (body.message ?? body.error ?? r.statusText);
          throw new Error(msg);
        }
        return r.json();
      })
      .then(setCtx)
      .catch(e => setLoadErr(e.message));
  }, []);

  const handleDdx = async () => {
    if (!ctx || ddxLoading) return;
    setDdxLoading(true);
    setDdxError("");
    setDdxResult(null);
    setPanelResult(null);
    try {
      const res = await fetch("/smart/ddx", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ presentation: ctx.narrative, mode }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? `HTTP ${res.status}`);
      }
      const data = await res.json();
      if (mode === "panel") setPanelResult(data);
      else setDdxResult(data);
    } catch (e: any) {
      setDdxError(e.message);
    } finally {
      setDdxLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!ctx || submitLoading || submitted) return;
    setSubmitLoading(true);
    try {
      const res = await fetch("/smart/submit-case", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          narrative: ctx.narrative,
          symptoms: ctx.conditionNames,
          ageRange: ctx.ageRange,
          sex: ctx.sex,
          country: ctx.country,
          workingDx: ddxResult?.differential?.[0]?.diagnosis ?? "",
        }),
      });
      const data = await res.json();
      if (data.id) {
        setSubmitted(true);
        setSubmittedId(data.id);
      }
    } catch {
      // silent — user can retry
    } finally {
      setSubmitLoading(false);
    }
  };

  // ── Error / loading states ────────────────────────────────────────────────────
  if (loadErr) {
    return (
      <div style={{
        minHeight: "100svh", background: G.bg, display: "flex",
        flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, padding: 24,
      }}>
        <Mono size={10} color={G.critical} bold>SESSION ERROR</Mono>
        <p style={{ fontFamily: G.sans, fontSize: 12, color: G.muted, textAlign: "center", maxWidth: 280 }}>
          {loadErr}
        </p>
        <p style={{ fontFamily: G.mono, fontSize: 10, color: G.muted, textAlign: "center" }}>
          Close this panel and relaunch Cortexa from your Epic chart.
        </p>
      </div>
    );
  }

  if (!ctx) {
    return (
      <div style={{
        minHeight: "100svh", background: G.navy, display: "flex",
        alignItems: "center", justifyContent: "center", gap: 12,
      }}>
        <Spinner />
        <Mono size={10} color={G.teal}>LOADING PATIENT...</Mono>
      </div>
    );
  }

  const hasResult = ddxResult || panelResult;

  return (
    <div style={{ background: G.bg, minHeight: "100svh", display: "flex", flexDirection: "column", fontFamily: G.sans }}>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>

      {/* Header */}
      <div style={{
        background: G.navy, padding: "8px 14px",
        display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0,
      }}>
        <Mono size={10} color={G.teal} bold>CORTEXA ATLAS</Mono>
        <Mono size={8} color="rgba(255,255,255,0.3)">{ctx.patientId ? `ID: ${ctx.patientId.slice(0, 12)}…` : "EHR SESSION"}</Mono>
      </div>

      {/* Patient banner */}
      <PatientBanner ctx={ctx} />

      {/* Mode tabs */}
      <div style={{
        display: "flex", background: "#fff", borderBottom: `1px solid ${G.border}`, flexShrink: 0,
      }}>
        {(["quick", "panel"] as const).map(m => (
          <button
            key={m}
            onClick={() => { setMode(m); setDdxResult(null); setPanelResult(null); setDdxError(""); }}
            style={{
              flex: 1, padding: "9px 0",
              fontFamily: G.mono, fontSize: 9, letterSpacing: "0.1em",
              border: "none", cursor: "pointer",
              color: mode === m ? G.teal : G.muted,
              background: "none",
              borderBottom: mode === m ? `2px solid ${G.teal}` : "2px solid transparent",
              fontWeight: mode === m ? 700 : 400,
            }}
          >
            {m === "quick" ? "QUICK DDX" : "PANEL REVIEW"}
          </button>
        ))}
      </div>

      {/* Main content */}
      <div style={{ flex: 1, overflowY: "auto", padding: "14px 12px", display: "flex", flexDirection: "column", gap: 10 }}>

        {/* Narrative preview */}
        {!hasResult && !ddxLoading && (
          <div style={{
            background: "#fff", borderRadius: 10, padding: "11px 13px",
            border: `1px solid ${G.border}`,
          }}>
            <Mono size={8} color={G.teal} bold>CLINICAL CONTEXT</Mono>
            <pre style={{
              fontFamily: G.mono, fontSize: 10, color: G.text,
              margin: "8px 0 0", lineHeight: 1.6, whiteSpace: "pre-wrap", wordBreak: "break-word",
            }}>
              {ctx.narrative}
            </pre>
          </div>
        )}

        {/* Loading state */}
        {ddxLoading && (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, padding: "32px 0" }}>
            <Spinner />
            <Mono size={9} color={G.teal}>
              {mode === "panel" ? "CONVENING 8 SPECIALIST PANEL..." : "GENERATING DIFFERENTIAL..."}
            </Mono>
            {mode === "panel" && <Mono size={8} color={G.muted}>Est. 20–30 seconds</Mono>}
          </div>
        )}

        {/* Error */}
        {ddxError && (
          <div style={{ background: "rgba(220,38,38,0.06)", borderRadius: 10, padding: "11px 13px", borderLeft: `3px solid ${G.critical}` }}>
            <Mono size={9} color={G.critical}>{ddxError}</Mono>
          </div>
        )}

        {/* Quick DDx results */}
        {ddxResult && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <Mono size={8} color={G.muted} bold>DIFFERENTIAL DIAGNOSIS</Mono>
            {ddxResult.differential?.map((item, i) => (
              <DdxCard key={i} item={item} rank={i + 1} />
            ))}
            {ddxResult.redFlags && ddxResult.redFlags.length > 0 && (
              <div style={{ background: "rgba(220,38,38,0.05)", borderRadius: 10, padding: "10px 13px", borderLeft: `3px solid ${G.critical}` }}>
                <Mono size={8} color={G.critical} bold>RED FLAGS</Mono>
                <ul style={{ margin: "6px 0 0", paddingLeft: 16 }}>
                  {ddxResult.redFlags.map((f, i) => (
                    <li key={i} style={{ fontFamily: G.sans, fontSize: 11, color: G.critical, marginBottom: 3 }}>{f}</li>
                  ))}
                </ul>
              </div>
            )}
            {ddxResult.pivot && (
              <div style={{ background: `rgba(0,166,166,0.06)`, borderRadius: 10, padding: "11px 13px", borderLeft: `3px solid ${G.teal}` }}>
                <Mono size={8} color={G.teal} bold>SENIOR PIVOT</Mono>
                <p style={{ fontFamily: G.sans, fontSize: 11, color: G.text, margin: "6px 0 0", lineHeight: 1.6 }}>
                  {ddxResult.pivot}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Panel results */}
        {panelResult && <PanelSummary result={panelResult} />}

        {/* Submit to Atlas */}
        {hasResult && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8, paddingTop: 4 }}>
            {submitted ? (
              <div style={{
                background: "rgba(0,166,166,0.08)", borderRadius: 10,
                padding: "11px 13px", display: "flex", gap: 8, alignItems: "center",
              }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={G.teal} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                <div>
                  <Mono size={9} color={G.teal} bold>SUBMITTED TO ATLAS NETWORK</Mono>
                  {submittedId && <><br /><Mono size={8} color={G.muted}>Case ID: {submittedId}</Mono></>}
                </div>
              </div>
            ) : (
              <button
                onClick={handleSubmit}
                disabled={submitLoading}
                style={{
                  width: "100%", padding: "11px 0",
                  background: G.teal, color: "#fff",
                  border: "none", borderRadius: 10, cursor: submitLoading ? "not-allowed" : "pointer",
                  fontFamily: G.mono, fontSize: 10, letterSpacing: "0.1em", fontWeight: 700,
                  opacity: submitLoading ? 0.7 : 1,
                }}
              >
                {submitLoading ? "SUBMITTING..." : "SUBMIT TO ATLAS NETWORK"}
              </button>
            )}
            <a
              href={submittedId ? `/case/${submittedId}` : "/archive"}
              target="_blank"
              rel="noreferrer"
              style={{
                display: "block", textAlign: "center", padding: "9px 0",
                fontFamily: G.mono, fontSize: 9, color: G.teal,
                border: `1px solid ${G.teal}`, borderRadius: 10,
                textDecoration: "none", letterSpacing: "0.08em",
              }}
            >
              OPEN FULL ATLAS VIEW →
            </a>
          </div>
        )}
      </div>

      {/* Generate button */}
      {!ddxLoading && (
        <div style={{ padding: "12px", flexShrink: 0, borderTop: `1px solid ${G.border}`, background: G.bg }}>
          <button
            onClick={handleDdx}
            style={{
              width: "100%", padding: "12px 0",
              background: G.navy, color: "#fff",
              border: "none", borderRadius: 10, cursor: "pointer",
              fontFamily: G.mono, fontSize: 10, letterSpacing: "0.1em", fontWeight: 700,
            }}
          >
            {hasResult
              ? (mode === "panel" ? "RE-RUN PANEL" : "REGENERATE DDX")
              : (mode === "panel" ? "CONVENE SPECIALIST PANEL" : "GENERATE DIFFERENTIAL")}
          </button>
        </div>
      )}
    </div>
  );
}
