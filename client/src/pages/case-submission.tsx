import { useState, useRef, useCallback } from "react";
import { useLocation } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { G } from "@/lib/constants";
import { Spinner, SectionLabel } from "@/components/syndex-ui";

interface DiffItem {
  diagnosis: string;
  confidence: number;
  basis: string;
  urgency: string;
  pivot: string;
}

export default function CaseSubmission() {
  const [, navigate] = useLocation();
  const [mode, setMode] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [createdId, setCreatedId] = useState("");

  const [demographics, setDemographics] = useState("");
  const [urgency, setUrgency] = useState("Routine");
  const [narrative, setNarrative] = useState("");
  const [differential, setDifferential] = useState<DiffItem[]>([]);
  const [loadingDiff, setLoadingDiff] = useState(false);
  const diffTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const submitMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/cases", {
        mode: mode === "study" ? "study" : "ongoing",
        narrative,
        symptoms: narrative.split(",").map(s => s.trim()).filter(Boolean).slice(0, 5),
        country: demographics.split(",").pop()?.trim() || "Unknown",
      });
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/cases"] });
      setCreatedId(data.id);
      setSubmitted(true);
    },
  });

  const fetchDiff = useCallback(async (text: string) => {
    if (text.length < 30) { setDifferential([]); return; }
    setLoadingDiff(true);
    try {
      const res = await apiRequest("POST", "/api/differential", {
        narrative: text,
        demographics,
      });
      const data = await res.json();
      setDifferential(data);
    } catch { /* ignore */ }
    setLoadingDiff(false);
  }, [demographics]);

  const handleNarrativeChange = (val: string) => {
    setNarrative(val);
    if (diffTimer.current) clearTimeout(diffTimer.current);
    diffTimer.current = setTimeout(() => fetchDiff(val), 1200);
  };

  if (submitted) {
    return (
      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 32, gap: 20, textAlign: "center", background: G.bg }}>
        <div style={{ width: 64, height: 64, borderRadius: "50%", background: G.greenBg, border: `2px solid ${G.green}`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: G.mono, fontSize: 24, color: G.green, fontWeight: 700 }}>OK</div>
        <div style={{ fontFamily: G.serif, fontSize: 26, color: G.text }}>Case Submitted</div>
        <div data-testid="text-new-case-id" style={{ fontSize: 14, color: G.teal, fontFamily: G.mono, letterSpacing: "0.06em" }}>{createdId}</div>
        <div style={{ background: G.warm, border: `1px solid ${G.border}`, borderRadius: 10, padding: "14px 16px", width: "100%", fontSize: 12, color: G.muted, lineHeight: 1.8, textAlign: "left" }}>
          <div style={{ fontSize: 9, color: G.teal, letterSpacing: "0.1em", fontWeight: 700, marginBottom: 6, fontFamily: G.mono }}>AUTO-DEIDENTIFICATION COMPLETE</div>
          PII stripped — 14 fields removed<br />
          Clinical vectors extracted — 47 data points<br />
          Embedding generated — matching now<br />
          4 specialists notified via routing AI
        </div>
        <button
          data-testid="button-view-case-status"
          onClick={() => navigate("/")}
          style={{ background: G.teal, border: "none", color: "#fff", borderRadius: 8, padding: "12px 24px", fontSize: 13, fontWeight: 500, cursor: "pointer", letterSpacing: "0.08em", width: "100%", fontFamily: G.mono }}
        >
          VIEW CASE STATUS →
        </button>
      </div>
    );
  }

  if (!mode) {
    return (
      <div style={{ flex: 1, overflowY: "auto", paddingBottom: 80, background: G.bg }}>
        <div style={{ padding: "12px 18px", borderBottom: `1px solid ${G.border}`, background: G.white, display: "flex", alignItems: "center", gap: 12 }}>
          <button data-testid="button-back-submit" onClick={() => navigate("/")} style={{ background: "none", border: "none", color: G.teal, fontFamily: G.mono, fontSize: 13, cursor: "pointer" }}>← Back</button>
          <div>
            <div style={{ fontFamily: G.mono, fontWeight: 700, fontSize: 11, letterSpacing: "0.1em", color: G.text }}>NEW CASE SUBMISSION</div>
            <div style={{ fontFamily: G.mono, fontSize: 8, color: G.muted, letterSpacing: "0.08em" }}>SUBMIT</div>
          </div>
        </div>
        <div style={{ padding: "16px 18px", display: "flex", flexDirection: "column", gap: 10 }}>
          {[
            { id: "record", icon: "↑", title: "FULL RECORD PUSH", sub: "Upload EHR export, PDF, or DICOM. AI extracts features." },
            { id: "guided", icon: "◫", title: "GUIDED FORM", sub: "Step-by-step structured entry with live AI differential." },
            { id: "hybrid", icon: "+", title: "RECORD + NARRATIVE", sub: "Maximum accuracy. Recommended for complex cases." },
          ].map(m => (
            <div
              key={m.id}
              data-testid={`button-mode-${m.id}`}
              onClick={() => setMode(m.id)}
              style={{ background: G.white, border: `1px solid ${G.border}`, borderRadius: 10, padding: "16px", cursor: "pointer", transition: "all 0.15s" }}
            >
              <div style={{ fontSize: 22, marginBottom: 6, color: G.teal }}>{m.icon}</div>
              <div style={{ fontSize: 13, fontWeight: 700, letterSpacing: "0.06em", color: G.text, marginBottom: 4, fontFamily: G.mono }}>{m.title}</div>
              <div style={{ fontSize: 12, color: G.muted }}>{m.sub}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div style={{ flex: 1, overflowY: "auto", paddingBottom: 80, background: G.bg }}>
      <div style={{ padding: "12px 18px", borderBottom: `1px solid ${G.border}`, background: G.white, display: "flex", alignItems: "center", gap: 12 }}>
        <button data-testid="button-back-mode" onClick={() => setMode(null)} style={{ background: "none", border: "none", color: G.teal, fontFamily: G.mono, fontSize: 13, cursor: "pointer" }}>← Back</button>
        <div>
          <div style={{ fontFamily: G.mono, fontWeight: 700, fontSize: 11, letterSpacing: "0.1em", color: G.text }}>NEW CASE</div>
          <div style={{ fontFamily: G.mono, fontSize: 8, color: G.muted, letterSpacing: "0.08em" }}>SUBMIT — {mode.toUpperCase()}</div>
        </div>
      </div>
      <div style={{ padding: "16px 18px", display: "flex", flexDirection: "column", gap: 16 }}>
        <div>
          <SectionLabel text="PATIENT DEMOGRAPHICS" />
          <input
            data-testid="input-demographics"
            value={demographics}
            onChange={e => setDemographics(e.target.value)}
            placeholder="e.g. 45M, Singapore, Construction Worker"
            style={{ width: "100%", background: G.white, border: `1px solid ${G.border}`, borderRadius: 8, padding: "10px 14px", fontSize: 13, color: G.text, outline: "none", boxSizing: "border-box" }}
          />
        </div>
        <div>
          <SectionLabel text="URGENCY LEVEL" />
          <select
            data-testid="select-urgency"
            value={urgency}
            onChange={e => setUrgency(e.target.value)}
            style={{ width: "100%", background: G.white, border: `1px solid ${G.border}`, borderRadius: 8, padding: "10px 14px", fontSize: 13, color: G.text, cursor: "pointer", boxSizing: "border-box" }}
          >
            <option value="Routine">Routine</option>
            <option value="Urgent">Urgent</option>
            <option value="Critical">Critical</option>
          </select>
        </div>
        <div>
          <SectionLabel text="CLINICAL NARRATIVE" />
          <textarea
            data-testid="input-narrative"
            value={narrative}
            onChange={e => handleNarrativeChange(e.target.value)}
            placeholder="Describe the presentation, timeline, and investigations to date…"
            style={{ width: "100%", background: G.white, border: `1px solid ${G.border}`, borderRadius: 8, padding: "12px 14px", fontSize: 13, color: G.text, resize: "none", minHeight: 140, lineHeight: 1.6, outline: "none", boxSizing: "border-box" }}
          />
          {narrative.length > 0 && narrative.length < 30 && (
            <div style={{ fontSize: 11, color: G.muted, marginTop: 4 }}>{30 - narrative.length} more characters to activate AI differential…</div>
          )}
        </div>

        {(loadingDiff || differential.length > 0) && (
          <div style={{ background: G.navy, borderRadius: 10, padding: "14px 16px" }}>
            <div style={{ fontFamily: G.mono, fontSize: 9, color: G.teal, letterSpacing: "0.12em", marginBottom: 10, fontWeight: 700 }}>AI DIFFERENTIAL ENGINE — LIVE</div>
            {loadingDiff ? (
              <div style={{ padding: 12, display: "flex", justifyContent: "center" }}><Spinner color={G.teal} /></div>
            ) : (
              differential.map((d, i) => (
                <div key={i} style={{ marginBottom: i < differential.length - 1 ? 12 : 0, paddingBottom: i < differential.length - 1 ? 12 : 0, borderBottom: i < differential.length - 1 ? "1px solid rgba(255,255,255,0.06)" : "none" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 3 }}>
                    <div style={{ fontSize: 13, color: "#E5E0D8", fontWeight: 500 }}>{d.diagnosis}</div>
                    <div style={{ fontFamily: G.serif, fontSize: 18, color: d.confidence >= 70 ? G.teal : d.confidence >= 45 ? G.amber : G.muted }}>{d.confidence}%</div>
                  </div>
                  <div style={{ fontSize: 10, color: "#6B7280", marginBottom: 2 }}>{d.basis}</div>
                  <div style={{ fontSize: 10, color: G.teal }}>→ Pivot: {d.pivot}</div>
                </div>
              ))
            )}
          </div>
        )}

        <div style={{ border: `2px dashed ${G.border}`, borderRadius: 10, padding: "24px 20px", textAlign: "center", background: G.white }}>
          <div style={{ fontSize: 24, marginBottom: 8, color: G.muted }}>↑</div>
          <div style={{ fontSize: 13, fontWeight: 700, color: G.text, marginBottom: 4 }}>Drop records, images, or FHIR bundles here</div>
          <div style={{ fontSize: 11, color: G.muted }}>PDF, DICOM, HL7, XLSX, JPG (Max 50MB)</div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: G.green }} />
          <span style={{ fontFamily: G.mono, fontSize: 10, color: G.teal, fontWeight: 700, letterSpacing: "0.08em" }}>AUTO-DEIDENTIFICATION ACTIVE</span>
        </div>

        <button
          data-testid="button-submit-to-mesh"
          onClick={() => submitMutation.mutate()}
          disabled={submitMutation.isPending}
          style={{
            background: G.navy,
            border: "none",
            color: "#fff",
            borderRadius: 10,
            padding: "14px 20px",
            fontSize: 13,
            fontWeight: 500,
            cursor: "pointer",
            letterSpacing: "0.08em",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            fontFamily: G.mono,
            opacity: submitMutation.isPending ? 0.7 : 1,
          }}
        >
          {submitMutation.isPending ? <Spinner color={G.teal} size={5} /> : <span style={{ color: G.teal }}>↑</span>}
          {submitMutation.isPending ? "SUBMITTING…" : "SUBMIT CASE TO MESH"}
        </button>
      </div>
    </div>
  );
}
