import { useState, useEffect, useRef, useCallback } from "react";
import { useLocation } from "wouter";
import { G } from "@/lib/constants";
import { apiRequest } from "@/lib/queryClient";

interface UploadedFile {
  id: string;
  name: string;
  size: number;
  type: string;
  filename: string;
  status: "pending" | "uploading" | "done" | "error";
  file?: File;
  progress?: number;
}

const G2 = { text2: "#5A544C", borderStrong: "rgba(28,25,21,0.16)" };

interface DxItem {
  diagnosis: string;
  category?: string;
  confidence: number;
  rationale?: string;
  keyTests?: string[];
}

interface DDxResultData {
  differential: DxItem[];
  redFlags?: string[];
  pivot?: string;
  immediateActions?: string[];
}

function Mono({ children, size = 9, color = G.muted, spacing = "0.06em" }: { children: React.ReactNode; size?: number; color?: string; spacing?: string }) {
  return <span style={{ fontFamily: G.mono, fontSize: size, color, letterSpacing: spacing }}>{children}</span>;
}

function Label({ children, color = G.muted }: { children: React.ReactNode; color?: string }) {
  return <div style={{ fontFamily: G.mono, fontSize: 7.5, color, letterSpacing: "0.14em", marginBottom: 8 }}>{children}</div>;
}

function Tag({ children, color = G.teal }: { children: React.ReactNode; color?: string }) {
  return <span style={{ fontFamily: G.mono, fontSize: 8, color, background: `${color}18`, border: `1px solid ${color}28`, borderRadius: 4, padding: "2px 7px", letterSpacing: "0.08em", whiteSpace: "nowrap" }}>{children}</span>;
}

function Spinner({ light }: { light?: boolean }) {
  return <div style={{ width: 16, height: 16, border: `2px solid ${light ? "rgba(255,255,255,0.15)" : G.border}`, borderTop: `2px solid ${light ? "#fff" : G.teal}`, borderRadius: "50%", animation: "spin 0.8s linear infinite", flexShrink: 0 }} />;
}

function LiveDot({ color = G.teal, size = 6 }: { color?: string; size?: number }) {
  return (
    <span style={{ position: "relative", display: "inline-flex", alignItems: "center", justifyContent: "center", width: size + 8, height: size + 8, flexShrink: 0 }}>
      <span style={{ position: "absolute", inset: 0, borderRadius: "50%", background: color, opacity: 0.2, animation: "pulseRing 2.2s infinite" }} />
      <span style={{ width: size, height: size, borderRadius: "50%", background: color, display: "block", animation: "pulseDot 2.5s infinite", flexShrink: 0 }} />
    </span>
  );
}

function DDxResult({ result, loading, onOpenCase }: { result: DDxResultData | null; loading: boolean; onOpenCase: () => void }) {
  if (loading) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 12, padding: "20px 0" }}>
        {[1, 2, 3].map(i => (
          <div key={i} style={{ background: "white", borderRadius: 12, padding: "14px 16px", opacity: 1 - i * 0.2 }}>
            <div style={{ height: 10, borderRadius: 4, background: "rgba(0,0,0,0.06)", marginBottom: 8, width: `${80 - i * 12}%` }} className="shimmer-line" />
            <div style={{ height: 8, borderRadius: 4, background: "rgba(0,0,0,0.04)", width: "60%" }} className="shimmer-line" />
          </div>
        ))}
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 0" }}>
          <Spinner />
          <Mono color={G.teal} size={9}>AI differential building...</Mono>
        </div>
      </div>
    );
  }

  if (!result) return null;

  return (
    <div data-testid="ddx-results" style={{ display: "flex", flexDirection: "column", gap: 14, animation: "fadeIn 0.4s ease" }}>
      {result.differential?.length > 0 && (
        <div>
          <Label color={G2.text2}>RANKED DIFFERENTIAL</Label>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {result.differential.map((dx, i) => {
              const pct = dx.confidence || (90 - i * 12);
              const color = i === 0 ? G.teal : i === 1 ? G.blue : i === 2 ? G.cyan : G.muted;
              return (
                <div key={i} data-testid={`ddx-item-${i}`} style={{ background: "white", border: `1px solid ${G.border}`, borderLeft: `3px solid ${color}`, borderRadius: 12, padding: "13px 15px", animation: `fadeUp 0.3s ${i * 0.07}s ease both` }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 7 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                      <span style={{ fontFamily: G.serif, fontSize: 22, color, lineHeight: 1 }}>{pct}%</span>
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 700, color: G.text, lineHeight: 1.3 }}>{dx.diagnosis}</div>
                        {dx.category && <Mono color={G.muted} size={8}>{dx.category}</Mono>}
                      </div>
                    </div>
                    {i === 0 && <Tag color={G.teal}>TOP MATCH</Tag>}
                  </div>
                  <div style={{ height: 2, background: "rgba(0,0,0,0.06)", borderRadius: 1, marginBottom: 10 }}>
                    <div style={{ height: "100%", width: `${pct}%`, background: color, borderRadius: 1, transition: "width 0.8s ease" }} />
                  </div>
                  {dx.rationale && <div style={{ fontSize: 12, color: G2.text2, lineHeight: 1.65, marginBottom: 9 }}>{dx.rationale}</div>}
                  {dx.keyTests && dx.keyTests.length > 0 && (
                    <div style={{ background: G.warm, borderRadius: 8, padding: "9px 11px" }}>
                      <Mono color={G.teal} size={7.5}>KEY DISCRIMINATING TESTS</Mono>
                      <div style={{ marginTop: 6, display: "flex", flexDirection: "column", gap: 4 }}>
                        {dx.keyTests.map((t, j) => (
                          <div key={j} style={{ display: "flex", alignItems: "flex-start", gap: 7 }}>
                            <span style={{ color: G.teal, fontSize: 10, marginTop: 1 }}>&#9672;</span>
                            <span style={{ fontSize: 12, color: G.text, lineHeight: 1.5 }}>{t}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {result.redFlags && result.redFlags.length > 0 && (
        <div data-testid="ddx-red-flags" style={{ background: "rgba(192,57,43,0.06)", border: "1px solid rgba(192,57,43,0.2)", borderRadius: 12, padding: "13px 15px" }}>
          <Label color="#C0392B">RED FLAGS -- URGENT ATTENTION</Label>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {result.redFlags.map((f, i) => (
              <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
                <div style={{ width: 5, height: 5, borderRadius: "50%", background: "#C0392B", marginTop: 5, flexShrink: 0 }} />
                <span style={{ fontSize: 13, color: G.text, lineHeight: 1.55 }}>{f}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {result.pivot && (
        <div data-testid="ddx-pivot" style={{ background: G.white, border: `1px solid ${G.border}`, borderRadius: 12, padding: "14px 16px" }}>
          <Label color={G.muted}>WHAT WOULD CRACK THIS CASE</Label>
          <div style={{ fontSize: 14, color: G.text, lineHeight: 1.7, fontStyle: "italic", fontFamily: G.serif }}>{result.pivot}</div>
        </div>
      )}

      {result.immediateActions && result.immediateActions.length > 0 && (
        <div data-testid="ddx-actions" style={{ background: "rgba(10,124,110,0.08)", border: "1px solid rgba(10,124,110,0.18)", borderRadius: 12, padding: "13px 15px" }}>
          <Label color={G.teal}>IMMEDIATE WORKUP</Label>
          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            {result.immediateActions.map((a, i) => (
              <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
                <span style={{ fontFamily: G.mono, fontSize: 9, color: G.teal, minWidth: 18, marginTop: 1 }}>{String(i + 1).padStart(2, "0")}</span>
                <span style={{ fontSize: 13, color: G.text, lineHeight: 1.55 }}>{a}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div style={{ background: G.warm, border: `1px solid ${G2.borderStrong}`, borderRadius: 12, padding: "13px 15px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <div>
          <div style={{ fontSize: 13, fontWeight: 700, color: G.text, marginBottom: 3 }}>Still unsure? Submit for peer review.</div>
          <Mono color={G.muted} size={8}>Open a formal case review and connect with specialists globally.</Mono>
        </div>
        <button data-testid="button-open-case-from-ddx" onClick={onOpenCase} style={{ background: G.teal, border: "none", color: "#fff", borderRadius: 9, padding: "10px 16px", fontFamily: G.mono, fontSize: 9, fontWeight: 700, letterSpacing: "0.1em", whiteSpace: "nowrap", cursor: "pointer" }}>
          OPEN CASE
        </button>
      </div>
    </div>
  );
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

function fileTypeIcon(type: string, name: string): string {
  if (type.startsWith("image/") || name.match(/\.(dcm|dicom)$/i)) return "\u{1F4CB}";
  if (type === "application/pdf") return "\u{1F4C4}";
  if (type.includes("word") || type.includes("document")) return "\u{1F4DD}";
  return "\u{1F4CE}";
}

function BulkUpload({ files, onChange, label }: { files: UploadedFile[]; onChange: (f: UploadedFile[]) => void; label?: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  const uploadFiles = useCallback(async (newFiles: File[]) => {
    const pending: UploadedFile[] = newFiles.map(f => ({
      id: Math.random().toString(36).slice(2),
      name: f.name,
      size: f.size,
      type: f.type,
      filename: "",
      status: "uploading" as const,
      file: f,
    }));
    const merged = [...files, ...pending];
    onChange(merged);

    const formData = new FormData();
    newFiles.forEach(f => formData.append("files", f));

    try {
      const res = await fetch("/api/uploads", { method: "POST", body: formData });
      if (!res.ok) throw new Error("Upload failed");
      const data = await res.json();
      const uploaded: UploadedFile[] = data.files.map((f: any) => ({
        id: f.id,
        name: f.name,
        size: f.size,
        type: f.type,
        filename: f.filename,
        status: "done" as const,
      }));
      onChange([...files, ...uploaded]);
    } catch {
      onChange([...files, ...pending.map(p => ({ ...p, status: "error" as const }))]);
    }
  }, [files, onChange]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const dropped = Array.from(e.dataTransfer.files);
    if (dropped.length) uploadFiles(dropped);
  }, [uploadFiles]);

  const handleSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length) uploadFiles(selected);
    e.target.value = "";
  }, [uploadFiles]);

  const removeFile = (id: string) => {
    onChange(files.filter(f => f.id !== id));
  };

  return (
    <div data-testid="bulk-upload" style={{ marginBottom: 16 }}>
      <Label color={G2.text2}>{label || "ATTACHMENTS -- IMAGING, CHARTS, REPORTS (OPTIONAL)"}</Label>
      <div
        data-testid="upload-dropzone"
        onDragOver={e => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        style={{
          border: `2px dashed ${dragOver ? G.teal : G.border}`,
          borderRadius: 12,
          background: dragOver ? `${G.teal}08` : G.white,
          padding: "20px 16px",
          textAlign: "center",
          cursor: "pointer",
          transition: "all 0.2s",
        }}
      >
        <input ref={inputRef} type="file" multiple onChange={handleSelect}
          accept="image/*,.pdf,.doc,.docx,.txt,.csv,.dcm,.dicom"
          style={{ display: "none" }} data-testid="input-file-upload" />
        <div style={{ marginBottom: 8 }}>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke={dragOver ? G.teal : G.muted} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="17 8 12 3 7 8" />
            <line x1="12" y1="3" x2="12" y2="15" />
          </svg>
        </div>
        <div style={{ fontFamily: G.sans, fontSize: 13, color: dragOver ? G.teal : G2.text2, marginBottom: 4 }}>
          Drop files here or click to browse
        </div>
        <Mono color={G.muted} size={8}>
          Images, DICOM, PDFs, charts, care reports -- up to 25 MB each
        </Mono>
      </div>

      {files.length > 0 && (
        <div data-testid="upload-file-list" style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 10 }}>
          {files.map(f => (
            <div key={f.id} data-testid={`upload-file-${f.id}`} style={{
              display: "flex", alignItems: "center", gap: 10,
              background: G.white, border: `1px solid ${G.border}`, borderRadius: 8,
              padding: "8px 12px",
            }}>
              <span style={{ fontSize: 16, flexShrink: 0 }}>{fileTypeIcon(f.type, f.name)}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 12, color: G.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{f.name}</div>
                <Mono color={G.muted} size={8}>{formatFileSize(f.size)}</Mono>
              </div>
              {f.status === "uploading" && <Spinner />}
              {f.status === "done" && <span style={{ color: G.teal, fontSize: 14 }}>&#10003;</span>}
              {f.status === "error" && <Mono color="#C0392B" size={8}>FAILED</Mono>}
              <button data-testid={`button-remove-file-${f.id}`} onClick={(e) => { e.stopPropagation(); removeFile(f.id); }}
                style={{ background: "none", border: "none", color: G.muted, fontSize: 16, cursor: "pointer", padding: "0 2px", lineHeight: 1 }}>
                &times;
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const EXAMPLE_PROMPTS = [
  "28F with 3 weeks of progressive ataxia, visual auras, and behavioural change. CSF: 12 lymphocytes. MRI: mild T2 changes hippocampi.",
  "45M, returning from West Africa, fever day 7, splenomegaly, thrombocytopenia 48k, ALT 3x normal. Blood film inconclusive.",
  "62F with unexplained 14kg weight loss, night sweats, bilateral hilar adenopathy on CXR. ANA positive 1:160.",
  "8yo with recurrent episodes of peritonitis, no surgical cause found. Parents from Egypt. CRP 180 during episodes.",
];

function DDxGenerator({ onOpenCase }: { onOpenCase: () => void }) {
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<DDxResultData | null>(null);
  const [error, setError] = useState("");
  const [charCount, setCharCount] = useState(0);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const [attachments, setAttachments] = useState<UploadedFile[]>([]);

  const handleGenerate = async () => {
    if (!input.trim() || loading) return;
    setLoading(true);
    setResult(null);
    setError("");
    try {
      const res = await apiRequest("POST", "/api/ddx/generate", { presentation: input });
      const data = await res.json();
      setResult(data);
    } catch (e: any) {
      setError("Could not generate differential. Check your presentation and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
      <div style={{ background: G.bg, padding: "20px 20px 0" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
          <LiveDot size={5} />
          <Mono color={G.muted} size={9}>AI DIFFERENTIAL GENERATOR</Mono>
          <span style={{ marginLeft: "auto", fontFamily: G.mono, fontSize: 8, color: G.muted }}>Powered by Claude</span>
        </div>
        <div data-testid="text-ddx-description" style={{ fontFamily: G.sans, fontSize: 12, color: G2.text2, lineHeight: 1.6, marginBottom: 14 }}>
          Paste a clinical presentation and receive an AI-ranked differential diagnosis with confidence scores, red flags, and recommended workup.
        </div>

        {!result && !loading && (
          <div style={{ textAlign: "center", padding: "16px 20px 20px" }}>
            <div style={{ fontFamily: G.serif, fontSize: 22, fontStyle: "italic", color: G2.text2, marginBottom: 6 }}>
              Describe the case below
            </div>
            <Mono color={G.muted} size={9}>The more clinical detail you provide, the more precise the differential.</Mono>
          </div>
        )}

        <div style={{ background: G.white, border: `1px solid ${G.border}`, borderRadius: 12, overflow: "hidden", marginBottom: 12 }}>
          <textarea
            ref={textRef}
            data-testid="input-ddx-presentation"
            value={input}
            onChange={e => { setInput(e.target.value); setCharCount(e.target.value.length); }}
            onKeyDown={e => { if (e.key === "Enter" && e.metaKey) handleGenerate(); }}
            placeholder={"Describe the clinical presentation as you would to a senior colleague...\n\nInclude: age/sex, duration, key symptoms, relevant vitals, labs, imaging, prior workup, what's been ruled out."}
            rows={5}
            style={{ width: "100%", background: "transparent", border: "none", color: G.text, fontFamily: G.sans, fontSize: 14, lineHeight: 1.7, padding: "14px 16px", resize: "vertical", minHeight: 110 }}
          />
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 14px", borderTop: `1px solid ${G.border}` }}>
            <Mono color={G.muted} size={8}>{charCount} chars</Mono>
            <button data-testid="button-generate-ddx" onClick={handleGenerate} disabled={!input.trim() || loading}
              style={{ display: "flex", alignItems: "center", gap: 8, background: !input.trim() ? "rgba(10,124,110,0.3)" : G.teal,
                border: "none", color: "#fff", borderRadius: 8, padding: "9px 18px",
                fontFamily: G.mono, fontSize: 9, fontWeight: 700, letterSpacing: "0.1em",
                opacity: !input.trim() ? 0.5 : 1, cursor: "pointer" }}>
              {loading ? <><Spinner light /> GENERATING</> : "GENERATE DDx"}
            </button>
          </div>
        </div>

        <BulkUpload files={attachments} onChange={setAttachments} />

        <div style={{ marginBottom: 16 }}>
          <Mono color={G.muted} size={7.5}>QUICK EXAMPLES</Mono>
          <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 8 }}>
            {EXAMPLE_PROMPTS.map((p, i) => (
              <button key={i} data-testid={`button-example-${i}`} onClick={() => { setInput(p); setCharCount(p.length); }}
                style={{ background: G.white, border: `1px solid ${G.border}`, borderRadius: 8,
                  padding: "8px 12px", textAlign: "left", color: G2.text2, fontFamily: G.sans, fontSize: 12,
                  lineHeight: 1.5, cursor: "pointer" }}>
                {p.length > 90 ? p.slice(0, 90) + "..." : p}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div style={{ background: G.bg, padding: "20px" }}>
        {error && (
          <div style={{ background: "rgba(192,57,43,0.08)", border: "1px solid rgba(192,57,43,0.2)", borderRadius: 10, padding: "12px 14px", marginBottom: 16 }}>
            <Mono color="#C0392B" size={9}>{error}</Mono>
          </div>
        )}
        <DDxResult result={result} loading={loading} onOpenCase={onOpenCase} />
      </div>
    </div>
  );
}

const CR_STEPS = ["Patient", "Timeline", "Workup", "Narrative", "Submit"];

function StepDot({ step, current, done }: { step: number; current: number; done: boolean }) {
  const active = step === current;
  const color = done ? G.teal : active ? G.blue : G2.borderStrong;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
      <div style={{ width: 28, height: 28, borderRadius: "50%",
        background: done ? G.teal : active ? G.navy : "transparent",
        border: `2px solid ${color}`,
        display: "flex", alignItems: "center", justifyContent: "center",
        fontFamily: G.mono, fontSize: 10, color: done ? "#fff" : active ? G.blue : G.muted,
        transition: "all 0.25s" }}>
        {done ? "\u2713" : step + 1}
      </div>
      <Mono color={active ? G.text : G.muted} size={7}>{CR_STEPS[step].toUpperCase()}</Mono>
    </div>
  );
}

function FieldGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 18 }}>
      <Label color={G2.text2}>{label}</Label>
      {children}
    </div>
  );
}

function TInput({ value, onChange, placeholder, type = "text" }: { value: string; onChange: (v: string) => void; placeholder: string; type?: string }) {
  return (
    <input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
      style={{ width: "100%", background: "white", border: `1px solid ${G.border}`, borderRadius: 8,
        padding: "10px 13px", fontFamily: G.sans, fontSize: 14, color: G.text }} />
  );
}

function TArea({ value, onChange, placeholder, rows = 4 }: { value: string; onChange: (v: string) => void; placeholder: string; rows?: number }) {
  return (
    <textarea value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} rows={rows}
      style={{ width: "100%", background: "white", border: `1px solid ${G.border}`, borderRadius: 8,
        padding: "10px 13px", fontFamily: G.sans, fontSize: 14, color: G.text, lineHeight: 1.65, resize: "vertical" }} />
  );
}

function SInput({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: string[] }) {
  return (
    <select value={value} onChange={e => onChange(e.target.value)}
      style={{ width: "100%", background: "white", border: `1px solid ${G.border}`, borderRadius: 8,
        padding: "10px 13px", fontFamily: G.sans, fontSize: 14, color: G.text }}>
      {options.map(o => <option key={o} value={o}>{o}</option>)}
    </select>
  );
}

function TagInput({ label, tags, onAdd, onRemove, placeholder }: { label: string; tags: string[]; onAdd: (s: string) => void; onRemove: (s: string) => void; placeholder: string }) {
  const [val, setVal] = useState("");
  const add = () => {
    if (val.trim() && !tags.includes(val.trim())) { onAdd(val.trim()); setVal(""); }
  };
  return (
    <FieldGroup label={label}>
      <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
        <input value={val} onChange={e => setVal(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(); } }}
          placeholder={placeholder}
          style={{ flex: 1, background: "white", border: `1px solid ${G.border}`, borderRadius: 8,
            padding: "9px 12px", fontFamily: G.sans, fontSize: 13, color: G.text }} />
        <button onClick={add}
          style={{ background: G.teal, border: "none", color: "#fff", borderRadius: 7, padding: "9px 14px", fontFamily: G.mono, fontSize: 9, fontWeight: 700, cursor: "pointer" }}>
          ADD
        </button>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
        {tags.map(t => (
          <span key={t} style={{ display: "flex", alignItems: "center", gap: 5, background: `${G.teal}18`,
            border: `1px solid ${G.teal}30`, borderRadius: 6, padding: "4px 9px",
            fontFamily: G.mono, fontSize: 9, color: G.teal }}>
            {t}
            <button onClick={() => onRemove(t)}
              style={{ background: "none", border: "none", color: G.teal, fontSize: 12, lineHeight: 1, padding: 0, cursor: "pointer" }}>&times;</button>
          </span>
        ))}
      </div>
    </FieldGroup>
  );
}

function CaseReviewPortal() {
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [caseId, setCaseId] = useState("");
  const [, navigate] = useLocation();

  const [patient, setPatient] = useState({ age: "", sex: "", country: "", facility: "", specialty: "", urgency: "Urgent", consent: false });
  const [timeline, setTimeline] = useState({ onset: "", duration: "", progression: "", priorEpisodes: "" });
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [ruled, setRuled] = useState<string[]>([]);
  const [labs, setLabs] = useState("");
  const [imaging, setImaging] = useState("");
  const [priorTx, setPriorTx] = useState("");
  const [narrative, setNarrative] = useState("");
  const [question, setQuestion] = useState("");
  const [caseAttachments, setCaseAttachments] = useState<UploadedFile[]>([]);

  const [submitError, setSubmitError] = useState("");
  const handleSubmit = async () => {
    setSubmitting(true);
    setSubmitError("");
    try {
      const doneFiles = caseAttachments.filter(f => f.status === "done");
      const attachmentMeta = doneFiles.map(f => ({ id: f.id, name: f.name, size: f.size, type: f.type, filename: f.filename }));
      const body = {
        mode: "ongoing",
        ageRange: patient.age,
        sex: patient.sex,
        ethnicity: "",
        country: patient.country,
        region: "",
        setting: patient.facility,
        symptoms: symptoms,
        specialty: patient.specialty,
        duration: timeline.duration,
        narrative: `${narrative}\n\nOnset: ${timeline.onset}\nProgression: ${timeline.progression}\nPrior episodes: ${timeline.priorEpisodes}\nLabs: ${labs}\nImaging: ${imaging}\nPrior Tx: ${priorTx}${attachmentMeta.length ? `\n\nAttached files: ${attachmentMeta.map(f => f.name).join(", ")}` : ""}`,
        investigations: [],
        workingDx: "",
        ruledOut: ruled,
        urgency: patient.urgency,
        question: question,
        attachments: attachmentMeta,
      };
      const res = await apiRequest("POST", "/api/cases", body);
      const data = await res.json();
      setCaseId(data.id);
      setSubmitted(true);
    } catch (err: any) {
      setSubmitError(err?.message || "Submission failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const canAdvance = [
    !!(patient.age && patient.sex && patient.country && patient.consent),
    !!(timeline.onset && timeline.duration && timeline.progression),
    symptoms.length > 0,
    narrative.length > 40 && question.length > 10,
  ];

  if (submitted) {
    return (
      <div style={{ padding: "30px 20px", textAlign: "center", animation: "fadeIn 0.5s ease" }}>
        <div style={{ width: 64, height: 64, borderRadius: "50%", background: `${G.teal}18`,
          border: `2px solid ${G.teal}`, display: "flex", alignItems: "center", justifyContent: "center",
          margin: "0 auto 20px", fontSize: 28, color: G.teal }}>{"\u2713"}</div>
        <div style={{ fontFamily: G.serif, fontSize: 26, fontStyle: "italic", color: G.text, marginBottom: 8 }}>
          Case submitted for review
        </div>
        <div data-testid="text-submitted-case-id" style={{ fontFamily: G.mono, fontSize: 12, color: G.teal, marginBottom: 20 }}>{caseId}</div>
        <div style={{ fontSize: 14, color: G2.text2, lineHeight: 1.75, maxWidth: 400, margin: "0 auto 24px" }}>
          Your case is now in the Syndex archive. AI matching is running. You'll receive specialist connections within 24 hours. Critical cases are escalated immediately.
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10, maxWidth: 320, margin: "0 auto" }}>
          {[
            { label: "AI matching", status: "Running", color: G.teal },
            { label: "Specialist routing", status: "Queued", color: G.blue },
            { label: "Archive indexed", status: "Complete", color: G.teal },
          ].map(item => (
            <div key={item.label} style={{ display: "flex", justifyContent: "space-between", alignItems: "center",
              background: "white", borderRadius: 8, padding: "10px 14px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ color: item.color, fontSize: 12 }}>&#9672;</span>
                <Mono color={G2.text2} size={9}>{item.label}</Mono>
              </div>
              <Tag color={item.color}>{item.status}</Tag>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 24 }}>
          <button data-testid="button-submit-another" onClick={() => { setSubmitted(false); setStep(0); setPatient({ age: "", sex: "", country: "", facility: "", specialty: "", urgency: "Urgent", consent: false }); setNarrative(""); setSymptoms([]); setRuled([]); setQuestion(""); setCaseAttachments([]); }}
            style={{ background: "transparent", border: `1px solid ${G2.borderStrong}`, color: G2.text2,
              borderRadius: 9, padding: "11px 22px", fontFamily: G.mono, fontSize: 9, letterSpacing: "0.1em", cursor: "pointer" }}>
            SUBMIT ANOTHER CASE
          </button>
          <button data-testid="button-view-case" onClick={() => navigate(`/case/${caseId}`)}
            style={{ background: G.teal, border: "none", color: "#fff",
              borderRadius: 9, padding: "11px 22px", fontFamily: G.mono, fontSize: 9, fontWeight: 700, letterSpacing: "0.1em", cursor: "pointer" }}>
            VIEW CASE
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div style={{ background: G.navy, padding: "16px 20px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", position: "relative" }}>
          <div style={{ position: "absolute", top: 13, left: "14%", right: "14%", height: 2, background: "rgba(255,255,255,0.07)", zIndex: 0 }}>
            <div style={{ height: "100%", background: G.teal, transition: "width 0.4s ease", width: `${(step / (CR_STEPS.length - 1)) * 100}%` }} />
          </div>
          {CR_STEPS.map((_, i) => (
            <div key={i} style={{ position: "relative", zIndex: 1 }}>
              <StepDot step={i} current={step} done={i < step} />
            </div>
          ))}
        </div>
      </div>

      <div style={{ padding: "20px", minHeight: 400 }}>
        {step === 0 && (
          <div data-testid="step-patient" style={{ animation: "fadeUp 0.3s ease" }}>
            <div style={{ fontFamily: G.serif, fontSize: 20, fontStyle: "italic", color: G.text, marginBottom: 6 }}>Patient & Case Details</div>
            <div data-testid="text-casereview-description" style={{ fontFamily: G.sans, fontSize: 12, color: G2.text2, lineHeight: 1.6, marginBottom: 18 }}>
              Submit a de-identified case to the global Syndex network for specialist matching, peer review, and AI-powered case analysis. Attach imaging, charts, and reports at any step.
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <FieldGroup label="AGE">
                <TInput value={patient.age} onChange={v => setPatient({ ...patient, age: v })} placeholder="e.g. 28" type="number" />
              </FieldGroup>
              <FieldGroup label="SEX">
                <SInput value={patient.sex} onChange={v => setPatient({ ...patient, sex: v })} options={["", "Female", "Male", "Non-binary", "Unknown"]} />
              </FieldGroup>
            </div>
            <FieldGroup label="COUNTRY / REGION OF PRESENTATION">
              <TInput value={patient.country} onChange={v => setPatient({ ...patient, country: v })} placeholder="e.g. Nigeria, Lagos" />
            </FieldGroup>
            <FieldGroup label="YOUR INSTITUTION OR FACILITY (OPTIONAL)">
              <TInput value={patient.facility} onChange={v => setPatient({ ...patient, facility: v })} placeholder="e.g. Lagos University Teaching Hospital" />
            </FieldGroup>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <FieldGroup label="YOUR SPECIALTY">
                <SInput value={patient.specialty} onChange={v => setPatient({ ...patient, specialty: v })}
                  options={["", "Internal Medicine", "Neurology", "Infectious Disease", "Paediatrics", "Rheumatology", "Haematology", "Oncology", "Emergency Medicine", "Other"]} />
              </FieldGroup>
              <FieldGroup label="URGENCY">
                <SInput value={patient.urgency} onChange={v => setPatient({ ...patient, urgency: v })}
                  options={["Urgent", "Standard", "Cold Case"]} />
              </FieldGroup>
            </div>
            <div style={{ background: `${G.teal}18`, border: `1px solid ${G.teal}30`, borderRadius: 10, padding: "12px 14px", marginTop: 4 }}>
              <label style={{ display: "flex", alignItems: "flex-start", gap: 10, cursor: "pointer" }}>
                <input data-testid="checkbox-consent" type="checkbox" checked={patient.consent} onChange={e => setPatient({ ...patient, consent: e.target.checked })}
                  style={{ marginTop: 2, accentColor: G.teal, width: 16, height: 16 }} />
                <span style={{ fontSize: 13, color: G.text, lineHeight: 1.65 }}>
                  I confirm this case has been de-identified in accordance with applicable data protection laws, and I have consent or institutional authority to share this information for clinical consultation purposes.
                </span>
              </label>
            </div>
          </div>
        )}

        {step === 1 && (
          <div data-testid="step-timeline" style={{ animation: "fadeUp 0.3s ease" }}>
            <div style={{ fontFamily: G.serif, fontSize: 20, fontStyle: "italic", color: G.text, marginBottom: 18 }}>Clinical Timeline</div>
            <FieldGroup label="ONSET -- HOW DID IT START?">
              <TArea value={timeline.onset} onChange={v => setTimeline({ ...timeline, onset: v })} rows={2}
                placeholder="Describe the very first symptom or sign -- what the patient or family noticed first, and the circumstances." />
            </FieldGroup>
            <FieldGroup label="DURATION & COURSE">
              <TInput value={timeline.duration} onChange={v => setTimeline({ ...timeline, duration: v })}
                placeholder="e.g. 6 weeks, acutely progressive over 72 hours" />
            </FieldGroup>
            <FieldGroup label="PROGRESSION">
              <TArea value={timeline.progression} onChange={v => setTimeline({ ...timeline, progression: v })} rows={3}
                placeholder="Describe how the illness has evolved. Has it worsened, fluctuated, improved? Any triggers or relieving factors?" />
            </FieldGroup>
            <FieldGroup label="PRIOR EPISODES / RELEVANT HISTORY">
              <TArea value={timeline.priorEpisodes} onChange={v => setTimeline({ ...timeline, priorEpisodes: v })} rows={2}
                placeholder="Any prior similar episodes? Relevant past medical history, family history, travel, exposures, medications." />
            </FieldGroup>
          </div>
        )}

        {step === 2 && (
          <div data-testid="step-workup" style={{ animation: "fadeUp 0.3s ease" }}>
            <div style={{ fontFamily: G.serif, fontSize: 20, fontStyle: "italic", color: G.text, marginBottom: 18 }}>Clinical Workup</div>
            <TagInput label="KEY SYMPTOMS & SIGNS (add one at a time, press Enter)"
              tags={symptoms} onAdd={s => setSymptoms([...symptoms, s])}
              onRemove={s => setSymptoms(symptoms.filter(x => x !== s))}
              placeholder="e.g. Progressive ataxia, Kayser-Fleischer rings, night sweats" />
            <FieldGroup label="LABORATORY RESULTS">
              <TArea value={labs} onChange={setLabs} rows={4}
                placeholder="Paste or describe key labs. Include values and reference ranges where relevant." />
            </FieldGroup>
            <FieldGroup label="IMAGING & PROCEDURES">
              <TArea value={imaging} onChange={setImaging} rows={3}
                placeholder="MRI findings, CT reports, biopsy results, EEG, EMG, or other procedures." />
            </FieldGroup>
            <BulkUpload files={caseAttachments} onChange={setCaseAttachments}
              label="UPLOAD FILES -- IMAGING, PATIENT CHARTS, CARE REPORTS" />
            <FieldGroup label="PRIOR TREATMENTS TRIED">
              <TArea value={priorTx} onChange={setPriorTx} rows={2}
                placeholder="What has been tried? Any response? Include doses where relevant." />
            </FieldGroup>
            <TagInput label="DIAGNOSES ALREADY RULED OUT"
              tags={ruled} onAdd={s => setRuled([...ruled, s])}
              onRemove={s => setRuled(ruled.filter(x => x !== s))}
              placeholder="e.g. Multiple sclerosis, Lupus cerebritis" />
          </div>
        )}

        {step === 3 && (
          <div data-testid="step-narrative" style={{ animation: "fadeUp 0.3s ease" }}>
            <div style={{ fontFamily: G.serif, fontSize: 20, fontStyle: "italic", color: G.text, marginBottom: 18 }}>Your Clinical Narrative</div>
            <FieldGroup label="CASE SUMMARY -- IN YOUR OWN WORDS">
              <TArea value={narrative} onChange={setNarrative} rows={6}
                placeholder="Write this as you would present to a grand rounds or speak to a trusted senior colleague. Include your current working hypothesis and what is making this case difficult." />
            </FieldGroup>
            <FieldGroup label="YOUR SPECIFIC QUESTION TO THE NETWORK">
              <TArea value={question} onChange={setQuestion} rows={3}
                placeholder="What do you most want help with? e.g. 'Has anyone seen anti-GQ1b negative Bickerstaff?'" />
            </FieldGroup>
          </div>
        )}

        {step === 4 && (
          <div data-testid="step-review" style={{ animation: "fadeUp 0.3s ease" }}>
            <div style={{ fontFamily: G.serif, fontSize: 20, fontStyle: "italic", color: G.text, marginBottom: 18 }}>Review & Submit</div>
            <div style={{ background: "white", border: `1px solid ${G.border}`, borderRadius: 12, overflow: "hidden", marginBottom: 16 }}>
              {[
                { l: "PATIENT", v: `${patient.age}${patient.sex ? `, ${patient.sex[0]}` : ""} \u00B7 ${patient.country}` },
                { l: "URGENCY", v: patient.urgency },
                { l: "SPECIALTY", v: patient.specialty || "Not specified" },
                { l: "DURATION", v: timeline.duration },
                { l: "SYMPTOMS", v: symptoms.slice(0, 3).join(", ") + (symptoms.length > 3 ? ` +${symptoms.length - 3} more` : "") },
                { l: "RULED OUT", v: ruled.slice(0, 2).join(", ") || "None listed" },
                { l: "QUESTION", v: question.slice(0, 80) + (question.length > 80 ? "..." : "") },
                { l: "ATTACHMENTS", v: caseAttachments.filter(f => f.status === "done").length > 0 ? `${caseAttachments.filter(f => f.status === "done").length} file(s) uploaded` : "None" },
              ].map((row, i, arr) => (
                <div key={row.l} style={{ display: "flex", gap: 14, padding: "10px 14px", borderBottom: i < arr.length - 1 ? `1px solid ${G.border}` : "none" }}>
                  <Mono color={G.muted} size={8}>{row.l}</Mono>
                  <span style={{ fontSize: 12, color: G.text, flex: 1 }}>{row.v || "\u2014"}</span>
                </div>
              ))}
            </div>

            <div style={{ background: G.navy, borderRadius: 12, padding: "14px 16px", marginBottom: 16 }}>
              <Label color="rgba(255,255,255,0.35)">WHAT HAPPENS AFTER YOU SUBMIT</Label>
              {[
                ["Immediate", "AI extracts and structures your case, runs vector similarity search against the global case archive"],
                ["< 1 hour", "Specialist routing engine identifies the best-matched clinicians globally"],
                ["24 hours", "You receive connections, match alerts, and peer responses"],
                ["Ongoing", "Your case remains in the archive and can trigger future matches as new cases are submitted"],
              ].map(([time, desc]) => (
                <div key={time} style={{ display: "flex", gap: 12, marginBottom: 10 }}>
                  <Mono color={G.teal} size={8}>{time}</Mono>
                  <span style={{ fontSize: 12, color: "rgba(255,255,255,0.7)", lineHeight: 1.55 }}>{desc}</span>
                </div>
              ))}
            </div>

            {submitError && (
              <div data-testid="text-submit-error" style={{ background: "#FEE2E2", border: "1px solid #FECACA", borderRadius: 8,
                padding: "10px 14px", marginBottom: 10, fontFamily: G.sans, fontSize: 12, color: "#991B1B", lineHeight: 1.5 }}>
                {submitError}
              </div>
            )}
            <button data-testid="button-submit-case" onClick={handleSubmit} disabled={submitting}
              style={{ width: "100%", background: G.teal, border: "none", color: "#fff", borderRadius: 10,
                padding: "14px", fontFamily: G.mono, fontSize: 11, fontWeight: 700, letterSpacing: "0.12em",
                display: "flex", alignItems: "center", justifyContent: "center", gap: 10, cursor: "pointer",
                opacity: submitting ? 0.7 : 1 }}>
              {submitting ? <><Spinner light /> SUBMITTING...</> : "SUBMIT TO SYNDEX NETWORK"}
            </button>
          </div>
        )}

        {step < 4 && (
          <div style={{ display: "flex", gap: 10, marginTop: 24 }}>
            {step > 0 && (
              <button data-testid="button-step-back" onClick={() => setStep(step - 1)}
                style={{ flex: 1, background: "transparent", border: `1px solid ${G2.borderStrong}`, color: G2.text2,
                  borderRadius: 9, padding: "12px", fontFamily: G.mono, fontSize: 9, letterSpacing: "0.1em", cursor: "pointer" }}>
                BACK
              </button>
            )}
            <button data-testid="button-step-next" onClick={() => setStep(step + 1)} disabled={!canAdvance[step]}
              style={{ flex: 1, background: canAdvance[step] ? G.teal : G.muted, border: "none", color: "#fff",
                borderRadius: 9, padding: "12px", fontFamily: G.mono, fontSize: 9, fontWeight: 700, letterSpacing: "0.1em",
                opacity: canAdvance[step] ? 1 : 0.4, cursor: canAdvance[step] ? "pointer" : "not-allowed" }}>
              {step === 3 ? "REVIEW" : "CONTINUE"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function DDxPage() {
  const [tab, setTab] = useState<0 | 1>(0);
  const [, navigate] = useLocation();

  return (
    <div style={{ background: G.bg, minHeight: "100svh", fontFamily: G.sans }}>
      <nav style={{
        background: G.white, height: 50, padding: "0 16px", display: "flex", alignItems: "center",
        justifyContent: "space-between", borderBottom: `1px solid ${G.border}`,
        position: "sticky", top: 0, zIndex: 100,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button data-testid="button-back-home" onClick={() => navigate("/")} style={{ background: "none", border: "none", cursor: "pointer", display: "flex", alignItems: "center", gap: 8 }}>
            <svg viewBox="0 0 20 20" width="17" height="17">
              <circle cx="10" cy="4.5" r="2.3" fill={G.teal} />
              <circle cx="3.5" cy="15.5" r="2" fill={G.blue} />
              <circle cx="16.5" cy="15.5" r="2" fill={G.cyan} />
              <circle cx="10" cy="11" r="1.6" fill={G.teal} opacity="0.4" />
              <line x1="10" y1="6.8" x2="3.5" y2="13.5" stroke={G.teal} strokeWidth="0.7" opacity="0.4" />
              <line x1="10" y1="6.8" x2="16.5" y2="13.5" stroke={G.teal} strokeWidth="0.7" opacity="0.4" />
              <line x1="10" y1="6.8" x2="10" y2="9.4" stroke={G.teal} strokeWidth="0.7" opacity="0.5" />
            </svg>
            <span style={{ fontFamily: G.mono, fontSize: 11, fontWeight: 700, letterSpacing: "0.14em", color: G.navy }}>SYNDEX</span>
          </button>
        </div>
        <div style={{ display: "flex", gap: 0, background: G.warm, borderRadius: 7, border: `1px solid ${G.border}`, overflow: "hidden" }}>
          {(["DDx", "CASE REVIEW"] as const).map((label, idx) => (
            <button key={label} data-testid={`tab-${label.toLowerCase().replace(" ", "-")}`}
              onClick={() => setTab(idx as 0 | 1)}
              style={{
                background: tab === idx ? `${G.teal}18` : "transparent",
                border: "none", borderBottom: tab === idx ? `2px solid ${G.teal}` : "2px solid transparent",
                fontFamily: G.mono, fontSize: 8, fontWeight: 700, letterSpacing: "0.1em",
                color: tab === idx ? G.teal : G.muted,
                padding: "8px 14px", cursor: "pointer",
              }}>
              {label}
            </button>
          ))}
        </div>
      </nav>

      <div style={{ maxWidth: 600, margin: "0 auto" }}>
        {tab === 0 && <DDxGenerator onOpenCase={() => setTab(1)} />}
        {tab === 1 && <CaseReviewPortal />}
      </div>
    </div>
  );
}
