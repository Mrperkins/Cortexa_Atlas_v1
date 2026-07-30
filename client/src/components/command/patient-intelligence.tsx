import { useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Brain,
  CheckCircle2,
  HeartPulse,
  ShieldCheck,
  Waves,
} from "lucide-react";
import type {
  PatientReviewSignal,
  PatientVerifiedSummary,
} from "@/command/types";
import { G } from "@/lib/constants";

const MODULES = {
  heart_failure: {
    label: "Heart failure",
    icon: HeartPulse,
    color: "#ef8d77",
  },
  stroke: {
    label: "Stroke",
    icon: Activity,
    color: "#d7a85f",
  },
  multiple_sclerosis: {
    label: "Multiple sclerosis",
    icon: Waves,
    color: "#6bc7df",
  },
  dementia: {
    label: "Dementia",
    icon: Brain,
    color: "#aa9cea",
  },
} as const;

export function PatientIntelligence({
  signals,
  loading,
  onReview,
  reviewingId,
}: {
  signals: PatientReviewSignal[];
  loading: boolean;
  onReview: (
    signal: PatientReviewSignal,
    decision: "acknowledged" | "under_review" | "dismissed",
  ) => void;
  reviewingId: string | null;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = useMemo(
    () => signals.find(signal => signal.id === selectedId) ?? signals[0] ?? null,
    [selectedId, signals],
  );

  return (
    <section
      className="atlas-wave3-patient-grid"
      aria-label="Longitudinal patient intelligence"
      style={{
        margin: "0 18px 18px",
        gap: 12,
      }}
    >
      <div style={{ border: "1px solid rgba(255,255,255,.08)", borderRadius: 14, background: "#0a1828", overflow: "hidden" }}>
        <div style={{ padding: 14, borderBottom: "1px solid rgba(255,255,255,.07)" }}>
          <div style={{ fontFamily: G.mono, fontSize: 8, letterSpacing: ".12em", color: "#70879b" }}>
            REVIEW QUEUE
          </div>
          <h2 style={{ margin: "5px 0 0", fontSize: 15 }}>
            Change from personal baseline
          </h2>
        </div>
        {loading ? (
          <div style={{ padding: 18, color: "#8ea3b5", fontSize: 11 }}>
            Loading governed review signals…
          </div>
        ) : signals.length === 0 ? (
          <div style={{ padding: 18, color: "#8ea3b5", fontSize: 11, lineHeight: 1.6 }}>
            Install the Wave 3 synthetic scenario to validate explainable
            longitudinal review without real patient data.
          </div>
        ) : (
          signals.map(signal => {
            const module = MODULES[signal.moduleId];
            const Icon = module.icon;
            const selectedRow = signal.id === selected?.id;
            return (
              <button
                type="button"
                key={signal.id}
                onClick={() => setSelectedId(signal.id)}
                aria-pressed={selectedRow}
                style={{
                  width: "100%",
                  padding: 13,
                  display: "grid",
                  gridTemplateColumns: "32px minmax(0,1fr)",
                  gap: 10,
                  border: 0,
                  borderBottom: "1px solid rgba(255,255,255,.06)",
                  borderLeft: `3px solid ${selectedRow ? module.color : "transparent"}`,
                  background: selectedRow ? "rgba(255,255,255,.035)" : "transparent",
                  color: "#e8f0f5",
                  textAlign: "left",
                  cursor: "pointer",
                }}
              >
                <div style={{ width: 30, height: 30, borderRadius: 9, display: "grid", placeItems: "center", color: module.color, background: `${module.color}18` }}>
                  <Icon size={16} aria-hidden="true" />
                </div>
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                    <strong style={{ fontSize: 11 }}>{module.label}</strong>
                    <span style={{ fontFamily: G.mono, fontSize: 7, color: signal.reviewPriority === "prompt" ? "#f2bd71" : "#7891a5" }}>
                      {signal.reviewPriority.toUpperCase()}
                    </span>
                  </div>
                  <div style={{ marginTop: 5, color: "#859caf", fontFamily: G.mono, fontSize: 8 }}>
                    {signal.patientId} · {signal.state.replaceAll("_", " ")}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>

      <div style={{ border: "1px solid rgba(255,255,255,.08)", borderRadius: 14, background: "#0a1828", minWidth: 0, overflow: "hidden" }}>
        {!selected ? (
          <div style={{ minHeight: 430, display: "grid", placeItems: "center", color: "#8196a8", fontSize: 12 }}>
            No synthetic review signal selected.
          </div>
        ) : (
          <>
            <div style={{ padding: 15, borderBottom: "1px solid rgba(255,255,255,.07)", display: "flex", justifyContent: "space-between", gap: 14, flexWrap: "wrap" }}>
              <div>
                <div style={{ fontFamily: G.mono, fontSize: 8, letterSpacing: ".1em", color: MODULES[selected.moduleId].color }}>
                  {MODULES[selected.moduleId].label.toUpperCase()} · REVIEW SIGNAL
                </div>
                <h2 style={{ margin: "6px 0 3px", fontSize: 17 }}>{selected.title}</h2>
                <div style={{ color: "#8da3b5", fontSize: 10 }}>
                  {selected.patientId} · {selected.verification.replaceAll("_", " ")}
                </div>
              </div>
              <div style={{ padding: "8px 10px", borderRadius: 9, background: "#071321", alignSelf: "start" }}>
                <div style={{ fontFamily: G.mono, fontSize: 7, color: "#6f879b" }}>CONFIDENCE</div>
                <div style={{ marginTop: 3, fontSize: 11, color: "#d9e5ec" }}>
                  {selected.confidence === null ? "Uncalibrated" : `${Math.round(selected.confidence * 100)}%`}
                </div>
              </div>
            </div>
            <div style={{ padding: 15, display: "grid", gap: 14 }}>
              <div className="atlas-wave3-four" style={{ gap: 7 }}>
                {[
                  ["Median", `${selected.baseline.median} ${selected.baseline.unit}`],
                  ["MAD", selected.baseline.medianAbsoluteDeviation],
                  ["Samples", selected.baseline.sampleCount],
                  ["Sources", selected.baseline.independentSourceCount],
                ].map(([label, value]) => (
                  <div key={String(label)} style={{ padding: 9, borderRadius: 8, background: "#071321" }}>
                    <div style={{ color: "#f1f7fa", fontFamily: G.serif, fontSize: 18 }}>{value}</div>
                    <div style={{ marginTop: 2, color: "#688096", fontFamily: G.mono, fontSize: 7 }}>{label}</div>
                  </div>
                ))}
              </div>
              <div>
                <div style={{ fontFamily: G.mono, fontSize: 8, letterSpacing: ".1em", color: "#70879b" }}>WHAT CHANGED</div>
                <div style={{ display: "grid", gap: 7, marginTop: 7 }}>
                  {selected.whatChanged.slice(0, 4).map(change => (
                    <div key={change} style={{ padding: 9, borderRadius: 8, border: "1px solid rgba(255,255,255,.07)", color: "#c9d6df", fontSize: 10, lineHeight: 1.55 }}>
                      {change}
                    </div>
                  ))}
                </div>
              </div>
              <div className="atlas-wave3-two" style={{ gap: 9 }}>
                <div style={{ padding: 11, borderRadius: 9, background: "rgba(98,178,168,.08)", border: "1px solid rgba(98,178,168,.18)" }}>
                  <div style={{ display: "flex", gap: 6, alignItems: "center", color: "#8cdbcf", fontFamily: G.mono, fontSize: 8 }}>
                    <CheckCircle2 size={12} /> REVIEW QUESTION
                  </div>
                  <p style={{ margin: "7px 0 0", color: "#c6d8dc", fontSize: 10, lineHeight: 1.55 }}>
                    {selected.reviewQuestion}
                  </p>
                </div>
                <div style={{ padding: 11, borderRadius: 9, background: "rgba(207,151,58,.08)", border: "1px solid rgba(207,151,58,.18)" }}>
                  <div style={{ display: "flex", gap: 6, alignItems: "center", color: "#e8bc76", fontFamily: G.mono, fontSize: 8 }}>
                    <AlertTriangle size={12} /> CONTRADICTING / MISSING
                  </div>
                  <p style={{ margin: "7px 0 0", color: "#d0c2a8", fontSize: 10, lineHeight: 1.55 }}>
                    {selected.contradictions[0] ?? "No contradictory evidence recorded."}
                  </p>
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {selected.state === "detected" && (
                  <>
                    <button
                      type="button"
                      disabled={reviewingId === selected.id}
                      onClick={() => onReview(selected, "acknowledged")}
                      style={{ minHeight: 40, padding: "0 13px", borderRadius: 8, border: `1px solid ${G.teal}`, background: G.teal, color: "white", fontWeight: 800, cursor: "pointer" }}
                    >
                      Acknowledge for review
                    </button>
                    <button
                      type="button"
                      disabled={reviewingId === selected.id}
                      onClick={() => onReview(selected, "under_review")}
                      style={{ minHeight: 40, padding: "0 13px", borderRadius: 8, border: "1px solid rgba(255,255,255,.15)", background: "#10243a", color: "#dce8ef", cursor: "pointer" }}
                    >
                      Begin structured review
                    </button>
                    <button
                      type="button"
                      disabled={reviewingId === selected.id}
                      onClick={() => onReview(selected, "dismissed")}
                      style={{ minHeight: 40, padding: "0 13px", borderRadius: 8, border: "1px solid rgba(255,255,255,.1)", background: "transparent", color: "#9bb0c2", cursor: "pointer" }}
                    >
                      Dismiss with reason
                    </button>
                  </>
                )}
                {selected.state !== "detected" && (
                  <div style={{ display: "flex", alignItems: "center", gap: 7, color: "#8ed9cd", fontSize: 11 }}>
                    <ShieldCheck size={15} />
                    Human disposition recorded: {selected.state.replaceAll("_", " ")}
                  </div>
                )}
              </div>
              <div style={{ color: "#758da1", fontSize: 9, lineHeight: 1.55 }}>
                Baseline fingerprint {selected.baseline.fingerprint}. The detector
                is uncalibrated, production-ineligible, and cannot create a
                diagnosis or treatment recommendation.
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

export function PatientSelfSummary({
  summary,
  loading,
}: {
  summary: PatientVerifiedSummary | undefined;
  loading: boolean;
}) {
  return (
    <section style={{ margin: "0 18px 18px", borderRadius: 14, border: "1px solid rgba(255,255,255,.08)", background: "#0a1828", minHeight: 400, overflow: "hidden" }}>
      <div style={{ padding: 15, borderBottom: "1px solid rgba(255,255,255,.07)" }}>
        <div style={{ fontFamily: G.mono, fontSize: 8, letterSpacing: ".11em", color: "#75cabc" }}>
          VERIFIED PATIENT VIEW
        </div>
        <h2 style={{ margin: "6px 0 3px", fontSize: 17 }}>
          Your Atlas information
        </h2>
        <div style={{ color: "#879caf", fontSize: 10 }}>
          Unreviewed signals, hypotheses, and speculative diagnoses are excluded.
        </div>
      </div>
      {loading ? (
        <div style={{ padding: 18, color: "#879caf", fontSize: 11 }}>
          Loading your verified information…
        </div>
      ) : !summary ? (
        <div style={{ padding: 18, color: "#879caf", fontSize: 11, lineHeight: 1.6 }}>
          No authorized patient scope or verified information is available.
        </div>
      ) : (
        <div style={{ padding: 15, display: "grid", gap: 12 }}>
          <div style={{ color: "#dce7ee", fontSize: 11 }}>
            Patient reference: <span style={{ fontFamily: G.mono }}>{summary.patientId}</span>
          </div>
          {summary.verifiedBaselines.map(baseline => (
            <div key={`${baseline.observation_code}:${baseline.as_of}`} style={{ padding: 11, borderRadius: 9, background: "#071321", display: "flex", justifyContent: "space-between", gap: 10 }}>
              <div>
                <strong style={{ fontSize: 10 }}>{baseline.observation_code.replaceAll("_", " ")}</strong>
                <div style={{ marginTop: 4, color: "#8096a9", fontSize: 9 }}>
                  {baseline.sample_count} verified samples · {baseline.unit}
                </div>
              </div>
              <span style={{ fontFamily: G.mono, color: baseline.available ? "#7bcfc2" : "#d3a46a", fontSize: 8 }}>
                {baseline.available ? "BASELINE AVAILABLE" : "BASELINE UNAVAILABLE"}
              </span>
            </div>
          ))}
          {summary.verifiedBaselines.length === 0 && (
            <div style={{ color: "#8298aa", fontSize: 10 }}>
              No verified baseline summaries are available.
            </div>
          )}
          <div style={{ padding: 11, borderRadius: 9, border: "1px solid rgba(97,181,167,.2)", background: "rgba(97,181,167,.07)", color: "#a9d3cc", fontSize: 9, lineHeight: 1.6 }}>
            A baseline summarizes available data; it is not a clinical finding,
            diagnosis, or reference range. Contact your care team for clinical
            interpretation.
          </div>
        </div>
      )}
    </section>
  );
}
