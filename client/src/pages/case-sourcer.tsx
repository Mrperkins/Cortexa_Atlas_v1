import { useState, useRef, useCallback } from "react";
import { useLocation } from "wouter";
import { G } from "@/lib/constants";
import { apiRequest } from "@/lib/queryClient";
import { queryClient } from "@/lib/queryClient";
import { ArrowLeft, Search, ChevronDown, ChevronUp, ExternalLink, Trash2, Download, Upload, CheckSquare, Square } from "lucide-react";

interface PubMedArticle {
  pmid: string;
  title: string;
  authors: string;
  journal: string;
  pubDate: string;
  url: string;
  abstract?: string;
}

interface ExtractedCase {
  id: string;
  title?: string;
  symptoms: string;
  tags: string[];
  specialty: string;
  loc: string;
  country: string;
  flag: string;
  resolved: boolean;
  dx: string | null;
  cracked: string | null;
  crackedBy: string | null;
  crackedBySpec?: string | null;
  diagnosisTime: string | null;
  keyMarker?: string | null;
  response?: string | null;
  outcome?: string | null;
  presentation?: string | null;
  differential?: { num: string; name: string; status: string }[];
  pearl?: string | null;
  treatment?: string | null;
  followUp?: string | null;
  pivot?: string;
  authorSpec?: string;
  emoji?: string;
  source?: string;
  pmid?: string;
  sourceUrl?: string;
  sourceAuthors?: string;
  sourceJournal?: string;
  sourcePubDate?: string;
  date?: string;
}

interface LogEntry {
  msg: string;
  type: string;
  color: string;
  ts: string;
}

type Status = "idle" | "searching" | "extracting" | "done" | "error";

const SPECIALTIES = [
  "Rare Disease / Genetics", "Neurology", "Infectious Disease",
  "Tropical Medicine", "Rheumatology", "Haematology", "Oncology",
  "Cardiology", "Endocrinology", "Gastroenterology", "Paediatrics",
  "Pulmonology", "Nephrology", "Dermatology",
];

const REGIONS = [
  "Sub-Saharan Africa", "North Africa / Middle East", "South Asia",
  "Southeast Asia", "East Asia", "Latin America", "Eastern Europe",
  "Western Europe", "North America", "Oceania",
];

const SEARCH_PRESETS = [
  { label: "Rare Disease -- Africa", query: "rare genetic disease Africa case report", specialty: "Rare Disease / Genetics", region: "Sub-Saharan Africa" },
  { label: "Neurology -- Southeast Asia", query: "neurological disorder Southeast Asia case report", specialty: "Neurology", region: "Southeast Asia" },
  { label: "Tropical Infectious -- Brazil", query: "tropical infectious disease Brazil case report", specialty: "Tropical Medicine", region: "Latin America" },
  { label: "Rheumatology -- Middle East", query: "autoimmune rheumatology Middle East case report", specialty: "Rheumatology", region: "North Africa / Middle East" },
  { label: "Haematology -- South Asia", query: "hematology blood disorder India case report", specialty: "Haematology", region: "South Asia" },
  { label: "Paediatrics -- East Africa", query: "pediatric rare disease East Africa case report", specialty: "Paediatrics", region: "Sub-Saharan Africa" },
  { label: "Genetics -- Japan/Korea", query: "genetic syndrome Japan case report rare", specialty: "Rare Disease / Genetics", region: "East Asia" },
  { label: "Infectious -- Eastern Europe", query: "infectious disease Eastern Europe case report", specialty: "Infectious Disease", region: "Eastern Europe" },
];

function StatusBadge({ status }: { status: Status }) {
  const map: Record<Status, { label: string; color: string }> = {
    idle: { label: "READY", color: G.muted },
    searching: { label: "SEARCHING PUBMED", color: G.cyan },
    extracting: { label: "AI EXTRACTING", color: G.amber },
    done: { label: "COMPLETE", color: "#16A34A" },
    error: { label: "ERROR", color: G.critical },
  };
  const s = map[status];
  return (
    <span
      data-testid="badge-status"
      style={{
        fontFamily: G.mono, fontSize: 9, color: s.color,
        background: `${s.color}12`, border: `1px solid ${s.color}30`,
        borderRadius: 4, padding: "2px 7px", fontWeight: 700, letterSpacing: "0.07em",
      }}
    >
      {s.label}
    </span>
  );
}

function Spinner({ color = G.teal, size = 6 }: { color?: string; size?: number }) {
  return (
    <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
      {[0, 1, 2].map(i => (
        <div key={i} style={{
          width: size, height: size, borderRadius: "50%", background: color,
          animation: `bounce 1.2s ${i * 0.2}s infinite`,
        }} />
      ))}
    </div>
  );
}

export default function CaseSourcer() {
  const [, navigate] = useLocation();
  const [query, setQuery] = useState("");
  const [specialty, setSpecialty] = useState(SPECIALTIES[0]);
  const [region, setRegion] = useState(REGIONS[0]);
  const [maxResults, setMaxResults] = useState(6);
  const [status, setStatus] = useState<Status>("idle");
  const [searchResults, setSearchResults] = useState<PubMedArticle[]>([]);
  const [extractedCases, setExtractedCases] = useState<ExtractedCase[]>([]);
  const [selectedArticles, setSelectedArticles] = useState<Set<string>>(new Set());
  const [log, setLog] = useState<LogEntry[]>([]);
  const [activeTab, setActiveTab] = useState<"search" | "extracted" | "export">("search");
  const [extractingId, setExtractingId] = useState<string | null>(null);
  const [expandedCase, setExpandedCase] = useState<string | null>(null);
  const logRef = useRef<HTMLDivElement>(null);

  const addLog = useCallback((msg: string, type = "info") => {
    const colors: Record<string, string> = { info: G.muted, success: "#16A34A", error: G.critical, ai: G.teal, search: G.cyan };
    setLog(l => [...l.slice(-80), { msg, type, color: colors[type] || G.muted, ts: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }) }]);
    setTimeout(() => logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: "smooth" }), 50);
  }, []);

  const applyPreset = (preset: typeof SEARCH_PRESETS[0]) => {
    setQuery(preset.query);
    setSpecialty(preset.specialty);
    setRegion(preset.region);
  };

  const runSearch = async () => {
    if (!query.trim()) return;
    setStatus("searching");
    setSearchResults([]);
    setSelectedArticles(new Set());
    addLog(`Searching PubMed: "${query}"`, "search");
    try {
      const res = await fetch(`/api/sourcer/search?query=${encodeURIComponent(query)}&maxResults=${maxResults}`);
      if (!res.ok) throw new Error("Search failed");
      const results: PubMedArticle[] = await res.json();
      addLog(`Found ${results.length} articles`, "success");
      setSearchResults(results);
      setSelectedArticles(new Set(results.map(r => r.pmid)));
      setActiveTab("search");
    } catch (e: any) {
      addLog(`Search error: ${e.message}`, "error");
    }
    setStatus("idle");
  };

  const extractSelected = async () => {
    const toExtract = searchResults.filter(r => selectedArticles.has(r.pmid));
    if (!toExtract.length) return;
    setStatus("extracting");
    addLog(`Starting extraction of ${toExtract.length} articles...`, "ai");

    for (const article of toExtract) {
      if (extractedCases.find(c => c.pmid === article.pmid)) {
        addLog(`Skipping ${article.pmid} -- already extracted`, "info");
        continue;
      }
      setExtractingId(article.pmid);
      addLog(`Fetching abstract: PMID ${article.pmid}`, "search");
      try {
        const absRes = await fetch(`/api/sourcer/abstract/${article.pmid}`);
        if (!absRes.ok) throw new Error(`Failed to fetch abstract for PMID ${article.pmid}`);
        const absData = await absRes.json();
        const enriched = { ...article, abstract: absData.abstract };
        addLog(`Extracting: "${article.title.slice(0, 60)}..."`, "ai");

        const extractRes = await apiRequest("POST", "/api/sourcer/extract", {
          article: enriched, specialty, region,
        });
        const parsed: ExtractedCase = await extractRes.json();
        setExtractedCases(prev => [...prev, parsed]);
        addLog(`[OK] Extracted: ${parsed.dx || parsed.title?.slice(0, 40) || "Unknown"}`, "success");
        await new Promise(r => setTimeout(r, 800));
      } catch (e: any) {
        addLog(`[FAIL] PMID ${article.pmid} -- ${e.message}`, "error");
      }
    }
    setExtractingId(null);
    setStatus("done");
    setActiveTab("extracted");
    addLog(`Extraction complete.`, "success");
    setTimeout(() => setStatus("idle"), 3000);
  };

  const removeCase = (idx: number) => {
    setExtractedCases(prev => prev.filter((_, i) => i !== idx));
  };

  const toggleSelect = (pmid: string) => {
    setSelectedArticles(prev => {
      const next = new Set(prev);
      next.has(pmid) ? next.delete(pmid) : next.add(pmid);
      return next;
    });
  };

  const importToSyndex = async () => {
    if (!extractedCases.length) return;
    addLog(`Importing ${extractedCases.length} cases to Syndex...`, "ai");
    try {
      const res = await apiRequest("POST", "/api/sourcer/import", { cases: extractedCases });
      const data = await res.json();
      addLog(`[OK] Imported ${data.count} cases. Total: ${data.totalCases} cases, ${data.totalStudies} studies.`, "success");
      queryClient.invalidateQueries({ queryKey: ["/api/cases"] });
      queryClient.invalidateQueries({ queryKey: ["/api/case-studies"] });
    } catch (e: any) {
      addLog(`Import error: ${e.message}`, "error");
    }
  };

  const exportJSON = () => {
    const blob = new Blob([JSON.stringify(extractedCases, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "syndex_cases.json";
    a.click();
    addLog(`Exported ${extractedCases.length} cases to syndex_cases.json`, "success");
  };

  const tabs = [
    { id: "search" as const, label: "SEARCH RESULTS", count: searchResults.length },
    { id: "extracted" as const, label: "EXTRACTED", count: extractedCases.length },
    { id: "export" as const, label: "EXPORT / IMPORT", count: 0 },
  ];

  return (
    <div style={{ background: G.bg, minHeight: "100vh", fontFamily: G.sans }}>
      <style>{`
        @keyframes bounce{0%,80%,100%{transform:scale(0)}40%{transform:scale(1)}}
      `}</style>

      <div style={{
        background: G.navy, borderBottom: "1px solid rgba(255,255,255,0.07)",
        padding: "12px 24px", display: "flex", alignItems: "center",
        justifyContent: "space-between", position: "sticky", top: 0, zIndex: 50,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <button
            data-testid="button-back-sourcer"
            onClick={() => navigate("/")}
            style={{ background: "none", border: "none", color: G.teal, cursor: "pointer", display: "flex", alignItems: "center" }}
          >
            <ArrowLeft size={18} />
          </button>
          <svg viewBox="0 0 22 22" width="20" height="20">
            <circle cx="11" cy="5" r="2.5" fill={G.teal} />
            <circle cx="4" cy="17" r="2.5" fill={G.blue} />
            <circle cx="18" cy="17" r="2.5" fill={G.cyan} />
            <circle cx="11" cy="12" r="1.8" fill={G.teal} opacity="0.5" />
            <line x1="11" y1="7.5" x2="11" y2="10.2" stroke={G.teal} strokeWidth="1.2" />
            <line x1="9.5" y1="11" x2="5.5" y2="15.5" stroke={G.blue} strokeWidth="1.2" />
            <line x1="12.5" y1="11" x2="16.5" y2="15.5" stroke={G.cyan} strokeWidth="1.2" />
          </svg>
          <div>
            <div style={{ fontFamily: G.mono, fontSize: 13, fontWeight: 700, color: "#fff", letterSpacing: "0.1em" }}>SYNDEX CASE SOURCER</div>
            <div style={{ fontFamily: G.sans, fontSize: 9, color: "#6B7280" }}>PUBMED -- CLAUDE -- SYNDEX</div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <StatusBadge status={status} />
          {extractedCases.length > 0 && (
            <div style={{ fontFamily: G.mono, fontSize: 10, color: G.teal, background: `${G.teal}15`, border: `1px solid ${G.teal}30`, borderRadius: 5, padding: "4px 10px" }}>
              {extractedCases.length} CASES
            </div>
          )}
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "340px 1fr", gap: 0, height: "calc(100vh - 57px)" }}>

        <div style={{ borderRight: `1px solid ${G.border}`, overflowY: "auto", background: G.white }}>
          <div style={{ padding: "18px 18px 0" }}>
            <div style={{ fontFamily: G.mono, fontSize: 9, color: G.teal, letterSpacing: "0.14em", fontWeight: 700, marginBottom: 10 }}>
              SEARCH CONFIGURATION
            </div>

            <div style={{ marginBottom: 14 }}>
              <div style={{ fontFamily: G.mono, fontSize: 8, color: G.muted, letterSpacing: "0.12em", marginBottom: 8 }}>QUICK PRESETS</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                {SEARCH_PRESETS.map(p => (
                  <button
                    key={p.label}
                    data-testid={`preset-${p.label.replace(/\s+/g, "-").toLowerCase()}`}
                    onClick={() => applyPreset(p)}
                    style={{
                      background: G.bg, border: `1px solid ${G.border}`, borderRadius: 7,
                      padding: "7px 10px", fontFamily: G.sans, fontSize: 11, color: G.text,
                      cursor: "pointer", textAlign: "left", transition: "all 0.15s",
                    }}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ marginBottom: 12 }}>
              <div style={{ fontFamily: G.mono, fontSize: 8, color: G.muted, letterSpacing: "0.1em", marginBottom: 5 }}>PUBMED SEARCH QUERY</div>
              <textarea
                data-testid="input-search-query"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="e.g. rare disease case report Nigeria Wilson Disease"
                rows={3}
                style={{
                  width: "100%", border: `1px solid ${G.border}`, borderRadius: 8,
                  padding: "9px 12px", fontSize: 12, color: G.text, background: G.bg,
                  resize: "vertical", lineHeight: 1.6, fontFamily: G.sans, boxSizing: "border-box",
                }}
              />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 12 }}>
              <div>
                <div style={{ fontFamily: G.mono, fontSize: 8, color: G.muted, letterSpacing: "0.1em", marginBottom: 4 }}>SPECIALTY</div>
                <select
                  data-testid="select-specialty"
                  value={specialty}
                  onChange={e => setSpecialty(e.target.value)}
                  style={{
                    width: "100%", border: `1px solid ${G.border}`, borderRadius: 7,
                    padding: "7px 9px", fontSize: 11, color: G.text, background: G.bg,
                    cursor: "pointer", fontFamily: G.sans,
                  }}
                >
                  {SPECIALTIES.map(o => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>
              <div>
                <div style={{ fontFamily: G.mono, fontSize: 8, color: G.muted, letterSpacing: "0.1em", marginBottom: 4 }}>REGION</div>
                <select
                  data-testid="select-region"
                  value={region}
                  onChange={e => setRegion(e.target.value)}
                  style={{
                    width: "100%", border: `1px solid ${G.border}`, borderRadius: 7,
                    padding: "7px 9px", fontSize: 11, color: G.text, background: G.bg,
                    cursor: "pointer", fontFamily: G.sans,
                  }}
                >
                  {REGIONS.map(o => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>
            </div>

            <div style={{ marginBottom: 14 }}>
              <div style={{ fontFamily: G.mono, fontSize: 8, color: G.muted, letterSpacing: "0.1em", marginBottom: 4 }}>MAX RESULTS: {maxResults}</div>
              <input
                data-testid="input-max-results"
                type="range" min={2} max={15} value={maxResults}
                onChange={e => setMaxResults(+e.target.value)}
                style={{ width: "100%", accentColor: G.teal }}
              />
            </div>

            <button
              data-testid="button-search"
              onClick={runSearch}
              disabled={!query.trim() || status === "searching"}
              style={{
                width: "100%", background: G.navy, border: "none", color: "#fff",
                borderRadius: 9, padding: "12px", fontFamily: G.mono, fontSize: 12,
                fontWeight: 700, cursor: !query.trim() ? "default" : "pointer",
                letterSpacing: "0.08em", display: "flex", alignItems: "center",
                justifyContent: "center", gap: 8,
                opacity: !query.trim() ? 0.5 : 1, marginBottom: 10, transition: "all 0.15s",
              }}
            >
              {status === "searching" ? <><Spinner color="#fff" size={5} /> SEARCHING...</> : <><Search size={14} /> SEARCH PUBMED</>}
            </button>

            {searchResults.length > 0 && (
              <button
                data-testid="button-extract"
                onClick={extractSelected}
                disabled={!selectedArticles.size || status === "extracting"}
                style={{
                  width: "100%", background: G.teal, border: "none", color: "#fff",
                  borderRadius: 9, padding: "12px", fontFamily: G.mono, fontSize: 12,
                  fontWeight: 700, cursor: !selectedArticles.size ? "default" : "pointer",
                  letterSpacing: "0.08em", display: "flex", alignItems: "center",
                  justifyContent: "center", gap: 8,
                  opacity: !selectedArticles.size ? 0.5 : 1, marginBottom: 14, transition: "all 0.15s",
                }}
              >
                {status === "extracting"
                  ? <><Spinner color="#fff" size={5} /> EXTRACTING...</>
                  : `EXTRACT ${selectedArticles.size} SELECTED`
                }
              </button>
            )}
          </div>

          {extractedCases.length > 0 && (
            <div style={{ padding: "0 18px 18px", borderTop: `1px solid ${G.border}`, paddingTop: 16, marginTop: 4 }}>
              <div style={{ fontFamily: G.mono, fontSize: 9, color: G.gold, letterSpacing: "0.14em", fontWeight: 700, marginBottom: 10 }}>
                EXPORT / IMPORT
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <button
                  data-testid="button-import-syndex"
                  onClick={importToSyndex}
                  style={{
                    width: "100%", background: G.teal, border: "none", color: "#fff",
                    borderRadius: 8, padding: "10px", fontFamily: G.mono, fontSize: 11,
                    fontWeight: 700, cursor: "pointer", letterSpacing: "0.08em",
                    display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                  }}
                >
                  <Upload size={13} /> IMPORT TO SYNDEX ({extractedCases.length})
                </button>
                <button
                  data-testid="button-export-json"
                  onClick={exportJSON}
                  style={{
                    width: "100%", background: G.white, border: `1px solid ${G.border}`,
                    color: G.text, borderRadius: 8, padding: "10px", fontFamily: G.mono,
                    fontSize: 11, fontWeight: 700, cursor: "pointer", letterSpacing: "0.08em",
                    display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                  }}
                >
                  <Download size={13} /> DOWNLOAD JSON
                </button>
              </div>
            </div>
          )}

          <div style={{ borderTop: `1px solid ${G.border}`, padding: "12px 18px" }}>
            <div style={{ fontFamily: G.mono, fontSize: 9, color: G.muted, letterSpacing: "0.14em", fontWeight: 700, marginBottom: 8 }}>
              ACTIVITY LOG
            </div>
            <div
              ref={logRef}
              data-testid="log-panel"
              style={{
                height: 180, overflowY: "auto", background: G.navy,
                borderRadius: 8, padding: "10px 12px", fontFamily: G.mono, fontSize: 10,
              }}
            >
              {log.length === 0 && (
                <div style={{ color: "#4B5563", fontSize: 10 }}>Waiting for activity...</div>
              )}
              {log.map((l, i) => (
                <div key={i} style={{ marginBottom: 4, display: "flex", gap: 8, lineHeight: 1.5 }}>
                  <span style={{ color: "#4B5563", flexShrink: 0 }}>{l.ts}</span>
                  <span style={{ color: l.color }}>{l.msg}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div style={{ overflowY: "auto", display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", gap: 0, borderBottom: `1px solid ${G.border}`, background: G.white, flexShrink: 0 }}>
            {tabs.map(t => (
              <button
                key={t.id}
                data-testid={`tab-${t.id}`}
                onClick={() => setActiveTab(t.id)}
                style={{
                  flex: 1, background: "none", border: "none",
                  borderBottom: `2px solid ${activeTab === t.id ? G.teal : "transparent"}`,
                  color: activeTab === t.id ? G.teal : G.muted, padding: "12px 0",
                  fontFamily: G.mono, fontSize: 10, fontWeight: 700, cursor: "pointer",
                  letterSpacing: "0.08em", transition: "all 0.15s",
                  display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                }}
              >
                {t.label}
                {t.count > 0 && (
                  <span style={{
                    background: activeTab === t.id ? `${G.teal}20` : `${G.muted}15`,
                    borderRadius: 8, padding: "1px 6px", fontSize: 9,
                  }}>
                    {t.count}
                  </span>
                )}
              </button>
            ))}
          </div>

          <div style={{ flex: 1, overflowY: "auto", padding: "16px 20px" }}>

            {activeTab === "search" && (
              <>
                {searchResults.length === 0 && status !== "searching" && (
                  <div style={{ textAlign: "center", padding: "60px 20px" }}>
                    <Search size={40} color={G.border} style={{ marginBottom: 16 }} />
                    <div style={{ fontFamily: G.serif, fontSize: 20, color: G.text, marginBottom: 8 }}>Search PubMed</div>
                    <div style={{ fontSize: 13, color: G.muted, lineHeight: 1.6, maxWidth: 360, margin: "0 auto" }}>
                      Use a preset or enter a custom query to find published case reports. Claude AI will extract structured clinical data from the abstracts.
                    </div>
                  </div>
                )}
                {status === "searching" && (
                  <div style={{ textAlign: "center", padding: "60px 20px" }}>
                    <Spinner color={G.cyan} size={8} />
                    <div style={{ fontFamily: G.mono, fontSize: 11, color: G.cyan, marginTop: 12, letterSpacing: "0.08em" }}>SEARCHING PUBMED...</div>
                  </div>
                )}
                {searchResults.map(a => {
                  const selected = selectedArticles.has(a.pmid);
                  const isExtracting = extractingId === a.pmid;
                  return (
                    <div
                      key={a.pmid}
                      data-testid={`article-${a.pmid}`}
                      style={{
                        background: G.white, border: `1px solid ${isExtracting ? G.amber : selected ? `${G.teal}40` : G.border}`,
                        borderRadius: 10, padding: "14px 16px", marginBottom: 10,
                        opacity: isExtracting ? 0.7 : 1, transition: "all 0.15s",
                      }}
                    >
                      <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                        <button
                          data-testid={`checkbox-${a.pmid}`}
                          onClick={() => toggleSelect(a.pmid)}
                          style={{ background: "none", border: "none", cursor: "pointer", flexShrink: 0, padding: 0, marginTop: 2, color: selected ? G.teal : G.muted }}
                        >
                          {selected ? <CheckSquare size={18} /> : <Square size={18} />}
                        </button>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 600, color: G.text, lineHeight: 1.4, marginBottom: 6 }}>
                            {a.title}
                          </div>
                          <div style={{ fontSize: 11, color: G.muted, marginBottom: 4 }}>{a.authors}</div>
                          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                            <span style={{ fontFamily: G.mono, fontSize: 9, color: G.cyan, background: `${G.cyan}12`, border: `1px solid ${G.cyan}25`, borderRadius: 4, padding: "2px 7px", fontWeight: 700 }}>
                              PMID:{a.pmid}
                            </span>
                            <span style={{ fontSize: 10, color: G.muted }}>{a.journal}</span>
                            <span style={{ fontSize: 10, color: G.muted }}>{a.pubDate}</span>
                            <a href={a.url} target="_blank" rel="noopener noreferrer" style={{ color: G.teal, fontSize: 10, display: "flex", alignItems: "center", gap: 3 }}>
                              <ExternalLink size={10} /> PubMed
                            </a>
                          </div>
                          {isExtracting && (
                            <div style={{ marginTop: 8, display: "flex", alignItems: "center", gap: 6 }}>
                              <Spinner color={G.amber} size={4} />
                              <span style={{ fontFamily: G.mono, fontSize: 9, color: G.amber, letterSpacing: "0.08em" }}>EXTRACTING...</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </>
            )}

            {activeTab === "extracted" && (
              <>
                {extractedCases.length === 0 && (
                  <div style={{ textAlign: "center", padding: "60px 20px" }}>
                    <div style={{ fontFamily: G.serif, fontSize: 20, color: G.text, marginBottom: 8 }}>No Cases Extracted</div>
                    <div style={{ fontSize: 13, color: G.muted, lineHeight: 1.6 }}>
                      Search PubMed and extract articles to populate this panel.
                    </div>
                  </div>
                )}
                {extractedCases.map((c, idx) => {
                  const isExpanded = expandedCase === c.id;
                  return (
                    <div
                      key={c.id}
                      data-testid={`extracted-case-${c.id}`}
                      style={{
                        background: G.white, border: `1px solid ${G.border}`,
                        borderRadius: 10, marginBottom: 10, overflow: "hidden",
                      }}
                    >
                      <div
                        style={{
                          padding: "14px 16px", cursor: "pointer",
                          display: "flex", gap: 12, alignItems: "flex-start",
                        }}
                        onClick={() => setExpandedCase(isExpanded ? null : c.id)}
                      >
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 6, flexWrap: "wrap" }}>
                            <span style={{ fontFamily: G.mono, fontSize: 9, color: G.teal, background: `${G.teal}12`, border: `1px solid ${G.teal}25`, borderRadius: 4, padding: "2px 7px", fontWeight: 700, letterSpacing: "0.08em" }}>
                              {c.id}
                            </span>
                            <span style={{ fontFamily: G.mono, fontSize: 9, color: G.muted }}>{c.flag} {c.loc}</span>
                            {c.dx && <span style={{ fontFamily: G.mono, fontSize: 9, color: "#16A34A", fontWeight: 700 }}>RESOLVED</span>}
                          </div>
                          <div style={{ fontFamily: G.serif, fontSize: 16, color: G.text, lineHeight: 1.35, marginBottom: 6 }}>
                            {c.title || c.dx || "Untitled Case"}
                          </div>
                          <div style={{ fontSize: 12, color: G.muted, marginBottom: 6 }}>{c.symptoms}</div>
                          {c.cracked && (
                            <div style={{
                              borderLeft: `3px solid ${G.teal}`, background: `${G.teal}08`,
                              borderRadius: "0 6px 6px 0", padding: "6px 10px",
                            }}>
                              <div style={{ fontFamily: G.mono, fontSize: 8, color: G.teal, letterSpacing: "0.12em", fontWeight: 700, marginBottom: 3 }}>
                                DIAGNOSTIC PIVOT
                              </div>
                              <div style={{ fontSize: 11, color: G.text, lineHeight: 1.5 }}>
                                {c.cracked.length > 120 ? c.cracked.slice(0, 120) + "..." : c.cracked}
                              </div>
                            </div>
                          )}
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", gap: 4, alignItems: "center", flexShrink: 0 }}>
                          {isExpanded ? <ChevronUp size={16} color={G.muted} /> : <ChevronDown size={16} color={G.muted} />}
                          <button
                            data-testid={`button-remove-case-${idx}`}
                            onClick={e => { e.stopPropagation(); removeCase(idx); }}
                            style={{ background: "none", border: "none", color: G.muted, cursor: "pointer", padding: 2 }}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div style={{ padding: "0 16px 16px", borderTop: `1px solid ${G.border}` }}>
                          {c.presentation && (
                            <div style={{ marginTop: 12 }}>
                              <div style={{ fontFamily: G.mono, fontSize: 8, color: G.muted, letterSpacing: "0.12em", fontWeight: 700, marginBottom: 4 }}>PRESENTATION</div>
                              <div style={{ fontSize: 12, color: G.text, lineHeight: 1.6 }}>{c.presentation}</div>
                            </div>
                          )}
                          {c.differential && c.differential.length > 0 && (
                            <div style={{ marginTop: 12 }}>
                              <div style={{ fontFamily: G.mono, fontSize: 8, color: G.muted, letterSpacing: "0.12em", fontWeight: 700, marginBottom: 6 }}>DIFFERENTIAL</div>
                              {c.differential.map((d, i) => (
                                <div key={i} style={{ display: "flex", gap: 8, padding: "4px 0", fontSize: 12 }}>
                                  <span style={{ fontFamily: G.mono, fontSize: 10, color: G.muted, width: 20 }}>{d.num}</span>
                                  <span style={{ color: d.status === "final" ? G.teal : G.text, textDecoration: d.status === "ruled-out" ? "line-through" : "none" }}>
                                    {d.name}
                                  </span>
                                  <span style={{ fontFamily: G.mono, fontSize: 8, color: d.status === "final" ? G.teal : G.muted, marginLeft: "auto" }}>
                                    {d.status.toUpperCase()}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                          {c.keyMarker && (
                            <div style={{ marginTop: 12 }}>
                              <div style={{ fontFamily: G.mono, fontSize: 8, color: G.muted, letterSpacing: "0.12em", fontWeight: 700, marginBottom: 4 }}>KEY MARKER</div>
                              <div style={{ fontSize: 12, color: G.text }}>{c.keyMarker}</div>
                            </div>
                          )}
                          {c.treatment && (
                            <div style={{ marginTop: 12 }}>
                              <div style={{ fontFamily: G.mono, fontSize: 8, color: G.muted, letterSpacing: "0.12em", fontWeight: 700, marginBottom: 4 }}>TREATMENT</div>
                              <div style={{ fontSize: 12, color: G.text, lineHeight: 1.6 }}>{c.treatment}</div>
                            </div>
                          )}
                          {c.pearl && (
                            <div style={{ marginTop: 12, background: `${G.gold}10`, border: `1px solid ${G.gold}30`, borderLeft: `3px solid ${G.gold}`, borderRadius: 8, padding: "10px 12px" }}>
                              <div style={{ fontFamily: G.mono, fontSize: 8, color: G.gold, letterSpacing: "0.12em", fontWeight: 700, marginBottom: 4 }}>CLINICAL PEARL</div>
                              <div style={{ fontSize: 12, color: G.text, lineHeight: 1.6 }}>{c.pearl}</div>
                            </div>
                          )}
                          {c.pmid && (
                            <div style={{ marginTop: 12, display: "flex", gap: 8, alignItems: "center" }}>
                              <span style={{ fontFamily: G.mono, fontSize: 9, color: G.cyan }}>PMID:{c.pmid}</span>
                              {c.sourceUrl && (
                                <a href={c.sourceUrl} target="_blank" rel="noopener noreferrer" style={{ color: G.teal, fontSize: 10, display: "flex", alignItems: "center", gap: 3 }}>
                                  <ExternalLink size={10} /> View on PubMed
                                </a>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </>
            )}

            {activeTab === "export" && (
              <div>
                {extractedCases.length === 0 ? (
                  <div style={{ textAlign: "center", padding: "60px 20px" }}>
                    <div style={{ fontFamily: G.serif, fontSize: 20, color: G.text, marginBottom: 8 }}>No Cases to Export</div>
                    <div style={{ fontSize: 13, color: G.muted, lineHeight: 1.6 }}>
                      Extract cases first, then use this panel to import them into Syndex or download as JSON.
                    </div>
                  </div>
                ) : (
                  <>
                    <div style={{ display: "flex", gap: 10, marginBottom: 16 }}>
                      <button
                        data-testid="button-import-syndex-main"
                        onClick={importToSyndex}
                        style={{
                          flex: 1, background: G.teal, border: "none", color: "#fff",
                          borderRadius: 9, padding: "14px", fontFamily: G.mono, fontSize: 12,
                          fontWeight: 700, cursor: "pointer", letterSpacing: "0.08em",
                          display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                        }}
                      >
                        <Upload size={14} /> IMPORT {extractedCases.length} CASES TO SYNDEX
                      </button>
                      <button
                        data-testid="button-export-json-main"
                        onClick={exportJSON}
                        style={{
                          background: G.white, border: `1px solid ${G.border}`, color: G.text,
                          borderRadius: 9, padding: "14px 20px", fontFamily: G.mono, fontSize: 12,
                          fontWeight: 700, cursor: "pointer", letterSpacing: "0.08em",
                          display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                        }}
                      >
                        <Download size={14} /> JSON
                      </button>
                    </div>
                    <div style={{ fontFamily: G.mono, fontSize: 9, color: G.muted, letterSpacing: "0.12em", fontWeight: 700, marginBottom: 8 }}>
                      JSON PREVIEW
                    </div>
                    <pre style={{
                      background: G.navy, color: "#C5CDD8", borderRadius: 10, padding: "16px",
                      fontSize: 10, fontFamily: G.mono, lineHeight: 1.6, overflowX: "auto",
                      maxHeight: 500, overflowY: "auto",
                    }}>
                      {JSON.stringify(extractedCases, null, 2)}
                    </pre>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
