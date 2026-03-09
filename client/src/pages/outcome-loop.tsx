import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation, useParams } from "wouter";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { G } from "@/lib/constants";
import { SectionLabel, Spinner, Pill } from "@/components/syndex-ui";
import type { Case } from "@shared/schema";

interface PivotSuggestion {
  num: number;
  text: string;
}

interface PivotAnalysis {
  pivots: PivotSuggestion[];
  pearl: string;
}

export default function OutcomeLoop() {
  const { id } = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const { data: caseData } = useQuery<Case>({ queryKey: ["/api/cases", id] });

  const [diagnosis, setDiagnosis] = useState("");
  const [pivot, setPivot] = useState("");
  const [treatment, setTreatment] = useState("");
  const [days, setDays] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [pivotAnalysis, setPivotAnalysis] = useState<PivotAnalysis | null>(null);

  const pivotMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/pivot-suggestions", {
        caseId: id,
        symptoms: caseData?.symptoms || "",
        diagnosis,
        pivot,
      });
      return res.json();
    },
    onSuccess: (data: PivotAnalysis) => {
      setPivotAnalysis(data);
    },
  });

  const submitMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/outcomes", {
        caseId: id,
        diagnosis,
        pivot,
        treatment,
        daysToResolution: days,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cases"] });
      queryClient.invalidateQueries({ queryKey: ["/api/cases", id] });
      setSubmitted(true);
    },
  });

  if (submitted) {
    return (
      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 32, gap: 20, textAlign: "center", background: G.bg }}>
        <div style={{ width: 72, height: 72, borderRadius: "50%", background: `${G.green}20`, border: `3px solid ${G.green}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke={G.green} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </div>
        <div data-testid="text-loop-closed" style={{ fontFamily: G.serif, fontSize: 26, color: G.text }}>Loop Closed</div>
        <div style={{
          background: `${G.gold}12`,
          border: `1px solid ${G.gold}40`,
          borderRadius: 12,
          padding: "16px 24px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 6,
        }}>
          <div style={{ fontFamily: G.mono, fontSize: 9, color: G.gold, letterSpacing: "0.12em", fontWeight: 700 }}>REPUTATION EARNED</div>
          <div data-testid="text-points-earned" style={{ fontFamily: G.serif, fontSize: 36, color: G.gold, fontWeight: 700 }}>+1,000</div>
          <div style={{ fontFamily: G.mono, fontSize: 10, color: G.muted, letterSpacing: "0.08em" }}>POINTS ADDED TO YOUR PROFILE</div>
        </div>
        <div style={{ fontSize: 13, color: G.muted, lineHeight: 1.6, maxWidth: 300 }}>
          This case has been resolved and will be indexed in the global case library for future matching.
        </div>
        <button
          data-testid="button-back-to-case"
          onClick={() => navigate(`/case/${id}`)}
          style={{ background: G.teal, border: "none", color: "#fff", borderRadius: 8, padding: "12px 24px", fontSize: 13, fontWeight: 500, cursor: "pointer", letterSpacing: "0.08em", width: "100%", fontFamily: G.mono }}
        >
          VIEW UPDATED CASE
        </button>
      </div>
    );
  }

  return (
    <div style={{ flex: 1, overflowY: "auto", paddingBottom: 80, background: G.bg }}>
      <div style={{ padding: "12px 18px", borderBottom: `1px solid ${G.border}`, background: G.white, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <button data-testid="button-back-outcome" onClick={() => navigate(`/case/${id}`)} style={{ background: "none", border: "none", color: G.teal, fontFamily: G.mono, fontSize: 13, cursor: "pointer" }}>← Back</button>
          <div>
            <div style={{ fontFamily: G.mono, fontWeight: 700, fontSize: 11, letterSpacing: "0.1em", color: G.text }}>OUTCOME LOOP</div>
            <div style={{ fontFamily: G.mono, fontSize: 8, color: G.muted, letterSpacing: "0.08em" }}>{id} · CLOSE CASE</div>
          </div>
        </div>
        <Pill label="1,000 PTS" type="resolved" />
      </div>

      {caseData && (
        <div style={{ padding: "12px 18px", borderBottom: `1px solid ${G.border}`, background: G.warm }}>
          <div style={{ fontSize: 12, color: G.text, fontWeight: 600 }}>{caseData.symptoms}</div>
          <div style={{ fontFamily: G.sans, fontSize: 9, color: G.muted, marginTop: 2 }}>{caseData.flag} {caseData.loc}</div>
        </div>
      )}

      <div style={{ padding: "16px 18px", display: "flex", flexDirection: "column", gap: 16 }}>
        <div style={{ background: `${G.gold}08`, border: `1px solid ${G.gold}30`, borderRadius: 10, padding: "14px", display: "flex", gap: 10 }}>
          <span style={{ fontFamily: G.mono, fontSize: 14, color: G.gold, fontWeight: 700 }}>PTS</span>
          <div>
            <div style={{ fontFamily: G.mono, fontSize: 9, color: G.gold, letterSpacing: "0.1em", fontWeight: 700, marginBottom: 4 }}>OUTCOME LOOP CLOSURE</div>
            <div style={{ fontSize: 12, color: G.text, lineHeight: 1.5 }}>Closing the outcome loop earns 1,000 reputation points and contributes to the global case matching library.</div>
          </div>
        </div>

        <div>
          <SectionLabel text="FINAL DIAGNOSIS" />
          <input
            data-testid="input-diagnosis"
            value={diagnosis}
            onChange={e => setDiagnosis(e.target.value)}
            placeholder="e.g. Wilson Disease, Anti-NMDA Encephalitis"
            style={{ width: "100%", background: G.white, border: `1px solid ${G.border}`, borderRadius: 8, padding: "10px 14px", fontSize: 13, color: G.text, outline: "none", boxSizing: "border-box" }}
          />
        </div>

        <div>
          <SectionLabel text="WHAT CRACKED IT — DIAGNOSTIC PIVOT" />
          <textarea
            data-testid="input-pivot"
            value={pivot}
            onChange={e => setPivot(e.target.value)}
            placeholder="Describe the key investigation, finding, or insight that led to the diagnosis…"
            style={{ width: "100%", background: G.white, border: `1px solid ${G.border}`, borderRadius: 8, padding: "12px 14px", fontSize: 13, color: G.text, resize: "none", minHeight: 100, lineHeight: 1.6, outline: "none", boxSizing: "border-box" }}
          />
        </div>

        <div>
          <SectionLabel text="TREATMENT / MANAGEMENT" />
          <textarea
            data-testid="input-treatment"
            value={treatment}
            onChange={e => setTreatment(e.target.value)}
            placeholder="Describe the treatment plan and response…"
            style={{ width: "100%", background: G.white, border: `1px solid ${G.border}`, borderRadius: 8, padding: "12px 14px", fontSize: 13, color: G.text, resize: "none", minHeight: 80, lineHeight: 1.6, outline: "none", boxSizing: "border-box" }}
          />
        </div>

        <div>
          <SectionLabel text="DAYS TO RESOLUTION" />
          <input
            data-testid="input-days"
            value={days}
            onChange={e => setDays(e.target.value)}
            placeholder="e.g. 2.2"
            type="text"
            style={{ width: "100%", background: G.white, border: `1px solid ${G.border}`, borderRadius: 8, padding: "10px 14px", fontSize: 13, color: G.text, outline: "none", boxSizing: "border-box" }}
          />
        </div>

        <button
          data-testid="button-generate-pivot"
          onClick={() => pivotMutation.mutate()}
          disabled={pivotMutation.isPending || !diagnosis || !pivot}
          style={{
            background: G.navy,
            border: "none",
            color: "#fff",
            borderRadius: 10,
            padding: "14px",
            fontSize: 13,
            fontWeight: 700,
            cursor: pivotMutation.isPending || !diagnosis || !pivot ? "not-allowed" : "pointer",
            letterSpacing: "0.08em",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            fontFamily: G.mono,
            opacity: pivotMutation.isPending || !diagnosis || !pivot ? 0.5 : 1,
          }}
        >
          {pivotMutation.isPending ? <Spinner color="#fff" size={5} /> : null}
          {pivotMutation.isPending ? "GENERATING..." : "GENERATE AI PIVOT SUGGESTIONS"}
        </button>

        {pivotAnalysis && (
          <div data-testid="panel-pivot-analysis" style={{ background: G.navy, borderRadius: 12, padding: "16px", display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ fontFamily: G.mono, fontSize: 9, letterSpacing: "0.12em", fontWeight: 700, color: G.teal }}>AI PIVOT ANALYSIS</div>

            {pivotAnalysis.pivots.map((p) => (
              <div key={p.num} style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                <div style={{
                  width: 24,
                  height: 24,
                  borderRadius: "50%",
                  background: `${G.teal}30`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontFamily: G.mono,
                  fontSize: 11,
                  fontWeight: 700,
                  color: G.teal,
                  flexShrink: 0,
                }}>
                  {p.num}
                </div>
                <div data-testid={`text-pivot-${p.num}`} style={{ fontSize: 13, color: "#E8E4DC", lineHeight: 1.6 }}>{p.text}</div>
              </div>
            ))}

            <div style={{
              background: `${G.gold}15`,
              border: `1px solid ${G.gold}40`,
              borderLeft: `3px solid ${G.gold}`,
              borderRadius: 8,
              padding: "12px 14px",
              marginTop: 4,
            }}>
              <div style={{ fontFamily: G.mono, fontSize: 9, letterSpacing: "0.1em", fontWeight: 700, color: G.gold, marginBottom: 6 }}>CLINICAL PEARL</div>
              <div data-testid="text-pearl" style={{ fontSize: 13, color: "#E8E4DC", lineHeight: 1.6 }}>{pivotAnalysis.pearl}</div>
            </div>
          </div>
        )}

        <button
          data-testid="button-submit-outcome"
          onClick={() => submitMutation.mutate()}
          disabled={submitMutation.isPending || !diagnosis || !pivot}
          style={{
            background: G.teal,
            border: "none",
            color: "#fff",
            borderRadius: 10,
            padding: "14px",
            fontSize: 13,
            fontWeight: 700,
            cursor: submitMutation.isPending || !diagnosis || !pivot ? "not-allowed" : "pointer",
            letterSpacing: "0.08em",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            fontFamily: G.mono,
            opacity: submitMutation.isPending || !diagnosis || !pivot ? 0.5 : 1,
          }}
        >
          {submitMutation.isPending ? <Spinner color="#fff" size={5} /> : null}
          {submitMutation.isPending ? "SUBMITTING..." : "CONFIRM & CLOSE LOOP — +1,000 PTS"}
        </button>
      </div>
    </div>
  );
}
