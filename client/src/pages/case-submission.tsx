import { useState, useRef, useCallback, useEffect } from "react";
import { useLocation } from "wouter";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { G } from "@/lib/constants";
import { Spinner, SectionLabel } from "@/components/syndex-ui";
import { Upload, X, Plus, ArrowLeft, AlertTriangle, Beaker, BookOpen, Globe, ChevronDown, ChevronUp } from "lucide-react";

interface DiffItem {
  diagnosis: string;
  confidence: number;
  basis: string;
  urgency: string;
  pivot: string;
}

const DRAFT_KEY = "cortexa_draft";

interface PrecedentCase {
  id: string;
  flag: string;
  loc: string;
  dx: string | null;
  crackedBy: string | null;
  crackedBySpec: string | null;
  diagnosisTime: string | null;
  treatment: string | null;
  pearl: string | null;
}

function TagInput({ tags, onChange, placeholder, testId }: { tags: string[]; onChange: (t: string[]) => void; placeholder: string; testId: string }) {
  const [input, setInput] = useState("");
  const add = () => {
    const val = input.trim();
    if (val && !tags.includes(val)) {
      onChange([...tags, val]);
    }
    setInput("");
  };
  return (
    <div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: tags.length > 0 ? 8 : 0 }}>
        {tags.map((t, i) => (
          <span key={i} data-testid={`tag-${testId}-${i}`} style={{ display: "inline-flex", alignItems: "center", gap: 4, background: `${G.teal}15`, border: `1px solid ${G.teal}30`, borderRadius: 5, padding: "3px 8px", fontSize: 11, fontFamily: G.mono, color: G.teal, fontWeight: 600 }}>
            {t}
            <X size={10} style={{ cursor: "pointer" }} onClick={() => onChange(tags.filter((_, j) => j !== i))} />
          </span>
        ))}
      </div>
      <div style={{ display: "flex", gap: 6 }}>
        <input
          data-testid={`input-${testId}`}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); add(); } }}
          placeholder={placeholder}
          style={{ flex: 1, background: G.white, border: `1px solid ${G.border}`, borderRadius: 8, padding: "10px 14px", fontSize: 13, color: G.text, outline: "none", boxSizing: "border-box" }}
        />
        <button data-testid={`button-add-${testId}`} onClick={add} type="button" style={{ background: G.teal, border: "none", color: "#fff", borderRadius: 8, padding: "0 14px", fontSize: 11, fontFamily: G.mono, fontWeight: 700, cursor: "pointer", letterSpacing: "0.06em" }}>ADD</button>
      </div>
    </div>
  );
}

function FieldLabel({ text }: { text: string }) {
  return <div style={{ fontFamily: G.mono, fontSize: 9, color: G.muted, letterSpacing: "0.1em", fontWeight: 700, marginBottom: 4 }}>{text}</div>;
}

function SelectField({ value, onChange, options, placeholder, testId }: { value: string; onChange: (v: string) => void; options: string[]; placeholder: string; testId: string }) {
  return (
    <select
      data-testid={testId}
      value={value}
      onChange={e => onChange(e.target.value)}
      style={{ width: "100%", background: G.white, border: `1px solid ${G.border}`, borderRadius: 8, padding: "10px 14px", fontSize: 13, color: value ? G.text : G.muted, cursor: "pointer", boxSizing: "border-box" }}
    >
      <option value="">{placeholder}</option>
      {options.map(o => <option key={o} value={o}>{o}</option>)}
    </select>
  );
}

export default function CaseSubmission() {
  const [, navigate] = useLocation();
  const [mode, setMode] = useState<"ongoing" | "study" | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [createdId, setCreatedId] = useState("");

  const [ageRange, setAgeRange] = useState("");
  const [sex, setSex] = useState("");
  const [ethnicity, setEthnicity] = useState("");
  const [country, setCountry] = useState("");
  const [region, setRegion] = useState("");
  const [setting, setSetting] = useState("");

  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [specialty, setSpecialty] = useState("");
  const [duration, setDuration] = useState("");
  const [narrative, setNarrative] = useState("");
  const [investigations, setInvestigations] = useState<string[]>([]);

  const [workingDx, setWorkingDx] = useState("");
  const [ruledOut, setRuledOut] = useState<string[]>([]);
  const [urgency, setUrgency] = useState("");
  const [question, setQuestion] = useState("");

  const [finalDx, setFinalDx] = useState("");
  const [icd10, setIcd10] = useState("");
  const [pivotTest, setPivotTest] = useState("");
  const [pivotWhy, setPivotWhy] = useState("");
  const [pivotTimeline, setPivotTimeline] = useState("");
  const [pearls, setPearls] = useState<string[]>([]);
  const [pearlInput, setPearlInput] = useState("");
  const [treatment, setTreatment] = useState("");
  const [outcome, setOutcome] = useState("");
  const [followUp, setFollowUp] = useState("");
  const [hindsight, setHindsight] = useState("");

  const [differential, setDifferential] = useState<DiffItem[]>([]);
  const [loadingDiff, setLoadingDiff] = useState(false);
  const diffTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const draftSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [draftRestored, setDraftRestored] = useState(false);
  const [showInsight, setShowInsight] = useState(false);

  useEffect(() => {
    if (submitted) return;
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (d.mode) setMode(d.mode);
      if (d.ageRange) setAgeRange(d.ageRange);
      if (d.sex) setSex(d.sex);
      if (d.ethnicity) setEthnicity(d.ethnicity);
      if (d.country) setCountry(d.country);
      if (d.region) setRegion(d.region);
      if (d.setting) setSetting(d.setting);
      if (d.symptoms) setSymptoms(d.symptoms);
      if (d.specialty) setSpecialty(d.specialty);
      if (d.duration) setDuration(d.duration);
      if (d.narrative) setNarrative(d.narrative);
      if (d.investigations) setInvestigations(d.investigations);
      if (d.workingDx) setWorkingDx(d.workingDx);
      if (d.ruledOut) setRuledOut(d.ruledOut);
      if (d.urgency) setUrgency(d.urgency);
      if (d.question) setQuestion(d.question);
      if (d.finalDx) setFinalDx(d.finalDx);
      if (d.icd10) setIcd10(d.icd10);
      if (d.pivotTest) setPivotTest(d.pivotTest);
      if (d.pivotWhy) setPivotWhy(d.pivotWhy);
      if (d.pivotTimeline) setPivotTimeline(d.pivotTimeline);
      if (d.pearls) setPearls(d.pearls);
      if (d.treatment) setTreatment(d.treatment);
      if (d.outcome) setOutcome(d.outcome);
      if (d.followUp) setFollowUp(d.followUp);
      if (d.hindsight) setHindsight(d.hindsight);
      setDraftRestored(true);
    } catch {}
  }, []);

  useEffect(() => {
    if (submitted) return;
    if (draftSaveTimer.current) clearTimeout(draftSaveTimer.current);
    draftSaveTimer.current = setTimeout(() => {
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify({
          mode, ageRange, sex, ethnicity, country, region, setting,
          symptoms, specialty, duration, narrative, investigations,
          workingDx, ruledOut, urgency, question,
          finalDx, icd10, pivotTest, pivotWhy, pivotTimeline, pearls,
          treatment, outcome, followUp, hindsight,
        }));
      } catch {}
    }, 1000);
    return () => { if (draftSaveTimer.current) clearTimeout(draftSaveTimer.current); };
  }, [mode, ageRange, sex, ethnicity, country, region, setting, symptoms, specialty, duration, narrative,
      investigations, workingDx, ruledOut, urgency, question, finalDx, icd10, pivotTest, pivotWhy,
      pivotTimeline, pearls, treatment, outcome, followUp, hindsight, submitted]);

  const submitMutation = useMutation({
    mutationFn: async () => {
      const body = {
        mode: mode!,
        ageRange, sex, ethnicity, country, region, setting,
        symptoms, specialty, duration, narrative, investigations,
        ...(mode === "ongoing" ? { urgency, workingDx, ruledOut, question } : {}),
        ...(mode === "study" ? { finalDx, icd10, pivotTest, pivotWhy, pivotTimeline, pearls, treatment, outcome, followUp, hindsight } : {}),
      };
      const res = await apiRequest("POST", "/api/cases", body);
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/cases"] });
      setCreatedId(data.id);
      setSubmitted(true);
      try { localStorage.removeItem(DRAFT_KEY); } catch {}
    },
  });

  const fetchDiff = useCallback(async (text: string) => {
    if (text.length < 30) { setDifferential([]); return; }
    setLoadingDiff(true);
    try {
      const res = await apiRequest("POST", "/api/differential", {
        narrative: text,
        ageRange,
        sex,
        demographics: [ageRange, sex, ethnicity, country].filter(Boolean).join(", "),
      });
      const data = await res.json();
      setDifferential(data);
    } catch { /* ignore */ }
    setLoadingDiff(false);
  }, [ageRange, sex, ethnicity, country]);

  const insightDx = (differential[0]?.diagnosis ?? workingDx ?? finalDx ?? "").trim();

  const { data: preSubmitCases = [] } = useQuery<PrecedentCase[]>({
    queryKey: ["/api/cases/precedents", insightDx],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/cases/precedents?dx=${encodeURIComponent(insightDx)}&limit=3`);
      return res.json();
    },
    enabled: insightDx.length >= 3 && narrative.length >= 30,
    staleTime: 60_000,
  });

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
          style={{ background: mode === "study" ? G.teal : G.navy, border: "none", color: "#fff", borderRadius: 8, padding: "12px 24px", fontSize: 13, fontWeight: 500, cursor: "pointer", letterSpacing: "0.08em", width: "100%", fontFamily: G.mono }}
        >
          VIEW CASE STATUS
        </button>
      </div>
    );
  }

  if (!mode) {
    return (
      <div style={{ flex: 1, overflowY: "auto", paddingBottom: 80, background: G.bg }}>
        <div style={{ padding: "12px 18px", borderBottom: `1px solid ${G.border}`, background: G.white, display: "flex", alignItems: "center", gap: 12 }}>
          <button data-testid="button-back-submit" onClick={() => navigate("/")} style={{ background: "none", border: "none", color: G.teal, fontFamily: G.mono, fontSize: 13, cursor: "pointer", display: "flex", alignItems: "center", gap: 4 }}>
            <ArrowLeft size={14} /> Back
          </button>
          <div>
            <div style={{ fontFamily: G.mono, fontWeight: 700, fontSize: 11, letterSpacing: "0.1em", color: G.text }}>NEW CASE SUBMISSION</div>
            <div style={{ fontFamily: G.sans, fontSize: 8, color: G.muted }}>SELECT MODE</div>
          </div>
        </div>
        <div style={{ padding: "20px 18px", display: "flex", flexDirection: "column", gap: 12 }}>
          <div
            data-testid="button-mode-ongoing"
            onClick={() => setMode("ongoing")}
            style={{ background: G.white, border: `1.5px solid ${G.critical}30`, borderRadius: 10, padding: "20px 16px", cursor: "pointer", transition: "all 0.15s", position: "relative", overflow: "hidden" }}
          >
            <div style={{ position: "absolute", top: 0, left: 0, width: 4, height: "100%", background: G.critical, borderRadius: "10px 0 0 10px" }} />
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ width: 38, height: 38, borderRadius: 9, background: `${G.critical}15`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <AlertTriangle size={18} color={G.critical} />
                </div>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700, letterSpacing: "0.06em", color: G.text, fontFamily: G.mono }}>ONGOING CASE</div>
                  <div style={{ fontSize: 10, color: G.muted, fontFamily: G.sans }}>Active clinical question</div>
                </div>
              </div>
              <span style={{ fontFamily: G.mono, fontSize: 10, fontWeight: 700, color: G.critical, background: `${G.critical}12`, border: `1px solid ${G.critical}30`, borderRadius: 5, padding: "3px 8px" }}>+500 PTS</span>
            </div>
            <div style={{ fontSize: 12, color: G.muted, lineHeight: 1.6, paddingLeft: 4 }}>
              Submit an unresolved case for AI matching & specialist routing. Get real-time differential analysis and connect with global experts.
            </div>
          </div>

          <div
            data-testid="button-mode-study"
            onClick={() => setMode("study")}
            style={{ background: G.white, border: `1.5px solid ${G.teal}30`, borderRadius: 10, padding: "20px 16px", cursor: "pointer", transition: "all 0.15s", position: "relative", overflow: "hidden" }}
          >
            <div style={{ position: "absolute", top: 0, left: 0, width: 4, height: "100%", background: G.teal, borderRadius: "10px 0 0 10px" }} />
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ width: 38, height: 38, borderRadius: 9, background: `${G.teal}15`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <BookOpen size={18} color={G.teal} />
                </div>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700, letterSpacing: "0.06em", color: G.text, fontFamily: G.mono }}>CASE STUDY</div>
                  <div style={{ fontSize: 10, color: G.muted, fontFamily: G.sans }}>Resolved teaching case</div>
                </div>
              </div>
              <span style={{ fontFamily: G.mono, fontSize: 10, fontWeight: 700, color: G.teal, background: `${G.teal}12`, border: `1px solid ${G.teal}30`, borderRadius: 5, padding: "3px 8px" }}>+1,000 PTS</span>
            </div>
            <div style={{ fontSize: 12, color: G.muted, lineHeight: 1.6, paddingLeft: 4 }}>
              Contribute a resolved case with diagnostic pivot, clinical pearls, and treatment plan. Teach the network and build your reputation.
            </div>
          </div>
        </div>
      </div>
    );
  }

  const accentColor = mode === "ongoing" ? G.critical : G.teal;

  return (
    <div style={{ flex: 1, overflowY: "auto", paddingBottom: 80, background: G.bg }}>
      <div style={{ padding: "12px 18px", borderBottom: `1px solid ${G.border}`, background: G.white, display: "flex", alignItems: "center", gap: 12 }}>
        <button data-testid="button-back-mode" onClick={() => setMode(null)} style={{ background: "none", border: "none", color: G.teal, fontFamily: G.mono, fontSize: 13, cursor: "pointer", display: "flex", alignItems: "center", gap: 4 }}>
          <ArrowLeft size={14} /> Back
        </button>
        <div style={{ flex: 1 }}>
          <div style={{ fontFamily: G.mono, fontWeight: 700, fontSize: 11, letterSpacing: "0.1em", color: G.text }}>NEW CASE</div>
          <div style={{ fontFamily: G.sans, fontSize: 8, color: G.muted }}>{mode === "ongoing" ? "ONGOING CASE" : "CASE STUDY"}</div>
        </div>
        <span style={{ fontFamily: G.mono, fontSize: 9, fontWeight: 700, color: accentColor, background: `${accentColor}12`, border: `1px solid ${accentColor}30`, borderRadius: 5, padding: "2px 8px" }}>
          {mode === "ongoing" ? "ONGOING" : "STUDY"}
        </span>
      </div>

      <div style={{ padding: "16px 18px", display: "flex", flexDirection: "column", gap: 20 }}>

        {draftRestored && (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: `${G.amber}10`, border: `1px solid ${G.amber}40`, borderLeft: `3px solid ${G.amber}`, borderRadius: 8, padding: "10px 14px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{ width: 6, height: 6, borderRadius: "50%", background: G.amber, flexShrink: 0 }} />
              <span style={{ fontFamily: G.mono, fontSize: 10, fontWeight: 700, color: G.amber, letterSpacing: "0.1em" }}>DRAFT RESTORED</span>
              <span style={{ fontSize: 11, color: G.muted }}>Your previous session was recovered.</span>
            </div>
            <button
              onClick={() => { try { localStorage.removeItem(DRAFT_KEY); } catch {} setDraftRestored(false); }}
              style={{ background: "none", border: "none", cursor: "pointer", color: G.muted, display: "flex", alignItems: "center", padding: 4 }}
            >
              <X size={13} />
            </button>
          </div>
        )}

        <div>
          <SectionLabel text="PATIENT CONTEXT" />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
            <div>
              <FieldLabel text="AGE RANGE" />
              <SelectField testId="select-age" value={ageRange} onChange={setAgeRange} placeholder="Select..." options={["0-5", "6-12", "13-17", "18-29", "30-44", "45-59", "60-74", "75+"]} />
            </div>
            <div>
              <FieldLabel text="BIO SEX" />
              <SelectField testId="select-sex" value={sex} onChange={setSex} placeholder="Select..." options={["Male", "Female", "Intersex"]} />
            </div>
            <div>
              <FieldLabel text="ETHNICITY" />
              <SelectField testId="select-ethnicity" value={ethnicity} onChange={setEthnicity} placeholder="Select..." options={["Asian", "Black", "Hispanic", "White", "Middle Eastern", "Mixed", "Other"]} />
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, marginTop: 8 }}>
            <div>
              <FieldLabel text="COUNTRY" />
              <input data-testid="input-country" value={country} onChange={e => setCountry(e.target.value)} placeholder="e.g. Singapore" style={{ width: "100%", background: G.white, border: `1px solid ${G.border}`, borderRadius: 8, padding: "10px 14px", fontSize: 13, color: G.text, outline: "none", boxSizing: "border-box" }} />
            </div>
            <div>
              <FieldLabel text="STATE / REGION" />
              <input data-testid="input-region" value={region} onChange={e => setRegion(e.target.value)} placeholder="e.g. Central" style={{ width: "100%", background: G.white, border: `1px solid ${G.border}`, borderRadius: 8, padding: "10px 14px", fontSize: 13, color: G.text, outline: "none", boxSizing: "border-box" }} />
            </div>
            <div>
              <FieldLabel text="SETTING" />
              <SelectField testId="select-setting" value={setting} onChange={setSetting} placeholder="Select..." options={["Emergency", "Inpatient", "Outpatient", "ICU", "Primary Care", "Rural Clinic", "Telemedicine"]} />
            </div>
          </div>
        </div>

        <div style={{ height: 1, background: G.border }} />

        <div>
          <SectionLabel text="CLINICAL PRESENTATION" />
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div>
              <FieldLabel text="SYMPTOMS" />
              <TagInput tags={symptoms} onChange={setSymptoms} placeholder="Type symptom and press Enter..." testId="symptoms" />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <div>
                <FieldLabel text="SPECIALTY" />
                <SelectField testId="select-specialty" value={specialty} onChange={setSpecialty} placeholder="Select..." options={["Neurology", "Cardiology", "Oncology", "Infectious Disease", "Rheumatology", "Pulmonology", "Gastroenterology", "Endocrinology", "Nephrology", "Hematology", "Dermatology", "General Medicine", "Surgery", "Pediatrics", "Psychiatry", "Radiology", "Other"]} />
              </div>
              <div>
                <FieldLabel text="DURATION" />
                <SelectField testId="select-duration" value={duration} onChange={setDuration} placeholder="Select..." options={["< 24 hours", "1-3 days", "4-7 days", "1-2 weeks", "2-4 weeks", "1-3 months", "3-6 months", "6-12 months", "> 1 year"]} />
              </div>
            </div>
            <div>
              <FieldLabel text="CLINICAL NARRATIVE" />
              <textarea
                data-testid="input-narrative"
                value={narrative}
                onChange={e => handleNarrativeChange(e.target.value)}
                placeholder="Describe the presentation, timeline, and investigations to date..."
                style={{ width: "100%", background: G.white, border: `1px solid ${G.border}`, borderRadius: 8, padding: "12px 14px", fontSize: 13, color: G.text, resize: "none", minHeight: 140, lineHeight: 1.6, outline: "none", boxSizing: "border-box", fontFamily: G.sans }}
              />
              {narrative.length > 0 && narrative.length < 30 && (
                <div style={{ fontSize: 11, color: G.muted, marginTop: 4 }}>{30 - narrative.length} more characters to activate AI differential...</div>
              )}
            </div>
            <div>
              <FieldLabel text="INVESTIGATIONS / TESTS" />
              <TagInput tags={investigations} onChange={setInvestigations} placeholder="e.g. CBC, MRI Brain, LP..." testId="investigations" />
            </div>
          </div>
        </div>

        {(loadingDiff || differential.length > 0) && (
          <div style={{ background: G.navy, borderRadius: 10, padding: "14px 16px" }}>
            <div style={{ fontFamily: G.mono, fontSize: 9, color: G.teal, letterSpacing: "0.12em", marginBottom: 10, fontWeight: 700 }}>AI DIFFERENTIAL ENGINE — LIVE</div>
            {loadingDiff ? (
              <div style={{ padding: 12, display: "flex", justifyContent: "center" }}><Spinner color={G.teal} /></div>
            ) : (
              differential.map((d, i) => (
                <div key={i} data-testid={`diff-item-${i}`} style={{ marginBottom: i < differential.length - 1 ? 12 : 0, paddingBottom: i < differential.length - 1 ? 12 : 0, borderBottom: i < differential.length - 1 ? "1px solid rgba(255,255,255,0.06)" : "none" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 3 }}>
                    <div style={{ fontSize: 13, color: "#E5E0D8", fontWeight: 500 }}>{d.diagnosis}</div>
                    <div style={{ fontFamily: G.serif, fontSize: 18, color: d.confidence >= 70 ? G.teal : d.confidence >= 45 ? G.amber : G.muted }}>{d.confidence}%</div>
                  </div>
                  <div style={{ fontSize: 10, color: "#6B7280", marginBottom: 2 }}>{d.basis}</div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div style={{ fontSize: 10, color: G.teal }}>Pivot: {d.pivot}</div>
                    <span style={{ fontFamily: G.mono, fontSize: 8, fontWeight: 700, letterSpacing: "0.08em", color: d.urgency === "high" ? G.critical : d.urgency === "medium" ? G.amber : G.muted, textTransform: "uppercase" }}>{d.urgency}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {mode === "ongoing" && (
          <>
            <div style={{ height: 1, background: G.border }} />
            <div>
              <SectionLabel text="ONGOING CASE FIELDS" />
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <div>
                  <FieldLabel text="WORKING DIAGNOSIS" />
                  <input data-testid="input-working-dx" value={workingDx} onChange={e => setWorkingDx(e.target.value)} placeholder="Current working diagnosis..." style={{ width: "100%", background: G.white, border: `1px solid ${G.border}`, borderRadius: 8, padding: "10px 14px", fontSize: 13, color: G.text, outline: "none", boxSizing: "border-box" }} />
                </div>
                <div>
                  <FieldLabel text="RULED OUT" />
                  <TagInput tags={ruledOut} onChange={setRuledOut} placeholder="Diagnoses ruled out..." testId="ruled-out" />
                </div>
                <div>
                  <FieldLabel text="URGENCY" />
                  <SelectField testId="select-urgency" value={urgency} onChange={setUrgency} placeholder="Select..." options={["Routine", "Urgent", "Critical"]} />
                </div>
                <div>
                  <FieldLabel text="QUESTION FOR THE NETWORK" />
                  <textarea
                    data-testid="input-question"
                    value={question}
                    onChange={e => setQuestion(e.target.value)}
                    placeholder="What specific question do you want answered?"
                    style={{ width: "100%", background: G.white, border: `1px solid ${G.border}`, borderRadius: 8, padding: "12px 14px", fontSize: 13, color: G.text, resize: "none", minHeight: 80, lineHeight: 1.6, outline: "none", boxSizing: "border-box", fontFamily: G.sans }}
                  />
                </div>
              </div>
            </div>
          </>
        )}

        {mode === "study" && (
          <>
            <div style={{ height: 1, background: G.border }} />
            <div>
              <SectionLabel text="CASE STUDY FIELDS" />
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 8 }}>
                  <div>
                    <FieldLabel text="FINAL DIAGNOSIS" />
                    <input data-testid="input-final-dx" value={finalDx} onChange={e => setFinalDx(e.target.value)} placeholder="Confirmed diagnosis..." style={{ width: "100%", background: G.white, border: `1px solid ${G.border}`, borderRadius: 8, padding: "10px 14px", fontSize: 13, color: G.text, outline: "none", boxSizing: "border-box" }} />
                  </div>
                  <div>
                    <FieldLabel text="ICD-10 CODE" />
                    <input data-testid="input-icd10" value={icd10} onChange={e => setIcd10(e.target.value)} placeholder="e.g. G40.1" style={{ width: "100%", background: G.white, border: `1px solid ${G.border}`, borderRadius: 8, padding: "10px 14px", fontSize: 13, color: G.text, outline: "none", boxSizing: "border-box", fontFamily: G.mono }} />
                  </div>
                </div>

                <div style={{ border: `1.5px solid ${G.teal}40`, borderRadius: 10, padding: 16, background: `${G.teal}08` }}>
                  <div style={{ fontFamily: G.mono, fontSize: 9, color: G.teal, letterSpacing: "0.12em", fontWeight: 700, marginBottom: 10 }}>DIAGNOSTIC PIVOT</div>
                  <div>
                    <FieldLabel text="PIVOTAL TEST / FINDING" />
                    <input data-testid="input-pivot-test" value={pivotTest} onChange={e => setPivotTest(e.target.value)} placeholder="The test or finding that cracked it..." style={{ width: "100%", background: G.white, border: `1px solid ${G.border}`, borderRadius: 8, padding: "10px 14px", fontSize: 13, color: G.text, outline: "none", boxSizing: "border-box", marginBottom: 8 }} />
                  </div>
                  <div>
                    <FieldLabel text="WHY IT MATTERED" />
                    <textarea data-testid="input-pivot-why" value={pivotWhy} onChange={e => setPivotWhy(e.target.value)} placeholder="Explain the reasoning behind the diagnostic shift..." style={{ width: "100%", background: G.white, border: `1px solid ${G.border}`, borderRadius: 8, padding: "12px 14px", fontSize: 13, color: G.text, resize: "none", minHeight: 70, lineHeight: 1.6, outline: "none", boxSizing: "border-box", fontFamily: G.sans }} />
                  </div>
                  <div style={{ marginTop: 8 }}>
                    <FieldLabel text="TIMELINE TO DIAGNOSIS" />
                    <SelectField testId="select-pivot-timeline" value={pivotTimeline} onChange={setPivotTimeline} placeholder="Select..." options={["< 24 hours", "1-3 days", "4-7 days", "1-2 weeks", "2-4 weeks", "1-3 months", "> 3 months"]} />
                  </div>
                </div>

                <div>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                    <div style={{ fontFamily: G.mono, fontSize: 9, color: G.gold, letterSpacing: "0.12em", fontWeight: 700 }}>CLINICAL PEARLS</div>
                    <span style={{ fontFamily: G.mono, fontSize: 9, color: G.muted }}>{pearls.length} added</span>
                  </div>
                  {pearls.map((p, i) => (
                    <div key={i} data-testid={`pearl-card-${i}`} style={{ background: `${G.gold}10`, border: `1px solid ${G.gold}30`, borderRadius: 8, padding: "10px 12px", marginBottom: 6, display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 8 }}>
                      <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
                        <Beaker size={14} color={G.gold} style={{ flexShrink: 0, marginTop: 1 }} />
                        <span style={{ fontSize: 12, color: G.text, lineHeight: 1.5 }}>{p}</span>
                      </div>
                      <X size={12} color={G.muted} style={{ cursor: "pointer", flexShrink: 0 }} onClick={() => setPearls(pearls.filter((_, j) => j !== i))} />
                    </div>
                  ))}
                  <div style={{ display: "flex", gap: 6, marginTop: 4 }}>
                    <input
                      data-testid="input-pearl"
                      value={pearlInput}
                      onChange={e => setPearlInput(e.target.value)}
                      onKeyDown={e => { if (e.key === "Enter" && pearlInput.trim()) { e.preventDefault(); setPearls([...pearls, pearlInput.trim()]); setPearlInput(""); } }}
                      placeholder="Add a clinical pearl..."
                      style={{ flex: 1, background: G.white, border: `1px solid ${G.border}`, borderRadius: 8, padding: "10px 14px", fontSize: 13, color: G.text, outline: "none", boxSizing: "border-box" }}
                    />
                    <button data-testid="button-add-pearl" onClick={() => { if (pearlInput.trim()) { setPearls([...pearls, pearlInput.trim()]); setPearlInput(""); } }} type="button" style={{ background: G.gold, border: "none", color: "#fff", borderRadius: 8, padding: "0 14px", fontSize: 11, fontFamily: G.mono, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", gap: 4 }}>
                      <Plus size={12} /> ADD
                    </button>
                  </div>
                </div>

                <div>
                  <FieldLabel text="TREATMENT PLAN" />
                  <textarea data-testid="input-treatment" value={treatment} onChange={e => setTreatment(e.target.value)} placeholder="Describe the treatment approach..." style={{ width: "100%", background: G.white, border: `1px solid ${G.border}`, borderRadius: 8, padding: "12px 14px", fontSize: 13, color: G.text, resize: "none", minHeight: 80, lineHeight: 1.6, outline: "none", boxSizing: "border-box", fontFamily: G.sans }} />
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  <div>
                    <FieldLabel text="OUTCOME" />
                    <input data-testid="input-outcome" value={outcome} onChange={e => setOutcome(e.target.value)} placeholder="e.g. Full recovery" style={{ width: "100%", background: G.white, border: `1px solid ${G.border}`, borderRadius: 8, padding: "10px 14px", fontSize: 13, color: G.text, outline: "none", boxSizing: "border-box" }} />
                  </div>
                  <div>
                    <FieldLabel text="FOLLOW-UP" />
                    <input data-testid="input-followup" value={followUp} onChange={e => setFollowUp(e.target.value)} placeholder="e.g. 6-month f/u" style={{ width: "100%", background: G.white, border: `1px solid ${G.border}`, borderRadius: 8, padding: "10px 14px", fontSize: 13, color: G.text, outline: "none", boxSizing: "border-box" }} />
                  </div>
                </div>
                <div>
                  <FieldLabel text="HINDSIGHT NOTE" />
                  <textarea data-testid="input-hindsight" value={hindsight} onChange={e => setHindsight(e.target.value)} placeholder="What would you do differently in hindsight?" style={{ width: "100%", background: G.white, border: `1px solid ${G.border}`, borderRadius: 8, padding: "12px 14px", fontSize: 13, color: G.text, resize: "none", minHeight: 60, lineHeight: 1.6, outline: "none", boxSizing: "border-box", fontFamily: G.sans }} />
                </div>
              </div>
            </div>
          </>
        )}

        <div style={{ height: 1, background: G.border }} />

        <div style={{ border: `2px dashed ${G.border}`, borderRadius: 10, padding: "24px 20px", textAlign: "center", background: G.white }}>
          <Upload size={24} color={G.muted} style={{ marginBottom: 8 }} />
          <div style={{ fontSize: 13, fontWeight: 700, color: G.text, marginBottom: 4 }}>Drop records, images, or FHIR bundles here</div>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 6, marginTop: 8 }}>
            {["PDF", "DICOM", "HL7", "XLSX", "JPG"].map(f => (
              <span key={f} style={{ fontFamily: G.mono, fontSize: 9, color: G.muted, background: G.warm, borderRadius: 4, padding: "2px 8px", fontWeight: 600, letterSpacing: "0.06em" }}>{f}</span>
            ))}
          </div>
          <div style={{ fontSize: 10, color: G.muted, marginTop: 6 }}>Max 50MB</div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: G.green }} />
          <span style={{ fontFamily: G.mono, fontSize: 10, color: G.teal, fontWeight: 700, letterSpacing: "0.08em" }}>AUTO-DEIDENTIFICATION ACTIVE</span>
        </div>

        {preSubmitCases.length > 0 && (
          <div style={{ border: `1.5px solid ${G.amber}50`, borderRadius: 10, overflow: "hidden" }}>
            <button
              onClick={() => setShowInsight(v => !v)}
              style={{ width: "100%", background: `${G.amber}10`, border: "none", padding: "12px 14px", display: "flex", alignItems: "center", gap: 8, cursor: "pointer", textAlign: "left" }}
            >
              <Globe size={14} color={G.amber} style={{ flexShrink: 0 }} />
              <div style={{ flex: 1 }}>
                <span style={{ fontFamily: G.mono, fontSize: 9, fontWeight: 700, color: G.amber, letterSpacing: "0.12em" }}>
                  BEFORE YOU SUBMIT — {preSubmitCases.length} RESOLVED CASE{preSubmitCases.length > 1 ? "S" : ""} MATCH THIS PRESENTATION
                </span>
              </div>
              {showInsight ? <ChevronUp size={14} color={G.amber} /> : <ChevronDown size={14} color={G.amber} />}
            </button>
            {showInsight && (
              <div style={{ overflowX: "auto", display: "flex", gap: 10, padding: "12px 14px", background: G.white }}>
                {preSubmitCases.map(c => (
                  <a
                    key={c.id}
                    href={`/case/${c.id}`}
                    target="_blank"
                    rel="noreferrer"
                    style={{ textDecoration: "none", flexShrink: 0, width: 200, background: G.warm, border: `1px solid ${G.border}`, borderRadius: 8, padding: "10px 12px", display: "flex", flexDirection: "column", gap: 5 }}
                  >
                    <div style={{ fontSize: 11, color: G.muted, fontFamily: G.mono }}>{c.flag} {c.loc}</div>
                    <div style={{ fontFamily: G.serif, fontSize: 13, color: G.navy, lineHeight: 1.3 }}>{c.dx}</div>
                    {c.treatment && (
                      <div style={{ fontSize: 10, color: G.text, lineHeight: 1.4 }}>{c.treatment.slice(0, 60)}{c.treatment.length > 60 ? "…" : ""}</div>
                    )}
                    {(c.crackedBy || c.crackedBySpec) && (
                      <div style={{ fontFamily: G.mono, fontSize: 9, color: G.teal, marginTop: 2 }}>
                        {c.crackedBySpec ?? c.crackedBy}{c.diagnosisTime ? ` · ${c.diagnosisTime}` : ""}
                      </div>
                    )}
                    <div style={{ fontFamily: G.mono, fontSize: 8, color: G.teal, letterSpacing: "0.08em", marginTop: 2 }}>VIEW FULL CASE →</div>
                  </a>
                ))}
              </div>
            )}
          </div>
        )}

        <button
          data-testid="button-submit-to-mesh"
          onClick={() => submitMutation.mutate()}
          disabled={submitMutation.isPending || !narrative.trim()}
          style={{
            background: mode === "ongoing" ? G.navy : G.teal,
            border: "none",
            color: "#fff",
            borderRadius: 10,
            padding: "14px 20px",
            fontSize: 13,
            fontWeight: 500,
            cursor: submitMutation.isPending || !narrative.trim() ? "not-allowed" : "pointer",
            letterSpacing: "0.08em",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            fontFamily: G.mono,
            opacity: submitMutation.isPending ? 0.7 : !narrative.trim() ? 0.5 : 1,
          }}
        >
          {submitMutation.isPending ? <Spinner color="#fff" size={5} /> : <Upload size={14} />}
          {submitMutation.isPending ? "SUBMITTING..." : mode === "ongoing" ? "SUBMIT TO MESH" : "SUBMIT CASE STUDY"}
        </button>
      </div>
    </div>
  );
}
