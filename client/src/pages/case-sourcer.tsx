import { useState, useRef, useCallback } from "react";
import { useLocation } from "wouter";
import { G } from "@/lib/constants";
import { apiRequest } from "@/lib/queryClient";
import { queryClient } from "@/lib/queryClient";
import { canQueueSourceImport, summarizeSourceImport } from "@shared/import-admission";
import { SourceImportNotice } from "@/components/source-import-notice";
import { ArrowLeft, Search, ChevronDown, ChevronUp, ExternalLink, Trash2, Download, Upload, CheckSquare, Square } from "lucide-react";

interface PubMedArticle {
  pmid: string;
  title: string;
  authors: string;
  journal: string;
  pubDate: string;
  url: string;
  abstract?: string;
  source?: string;
  epSource?: string;
  doi?: string;
}

interface ExtractedCase {
  id: string;
  license?: string;
  recordType?: "clinical_case_extraction" | "metadata_only";
  dataEnvironment?: "demo" | "synthetic_validation" | "development" | "staging" | "production";
  synthetic?: boolean;
  clinicalMatchingEligible?: boolean;
  modelEvaluationEligible?: boolean;
  reviewStatus?: "requires_full_text_or_human_review";
  limitation?: string;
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

const SEARCH_PRESETS = [
  { label: "Rare Genetic Disease", query: "rare genetic disease case report diagnosis" },
  { label: "Neurology", query: "neurological disorder case report rare diagnosis" },
  { label: "Infectious Disease", query: "infectious disease unusual case report diagnosis" },
  { label: "Tropical Medicine", query: "tropical disease case report emerging pathogen" },
  { label: "Autoimmune / Rheumatology", query: "autoimmune rheumatology unusual case report" },
  { label: "Haematology", query: "hematology blood disorder rare case report" },
  { label: "Paediatrics", query: "pediatric rare disease case report diagnosis" },
  { label: "Oncology", query: "oncology rare tumor case report diagnosis" },
];

function StatusBadge({ status }: { status: Status }) {
  const map: Record<Status, { label: string; color: string }> = {
    idle: { label: "READY", color: G.muted },
    searching: { label: "SEARCHING...", color: G.cyan },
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
  const [maxResults, setMaxResults] = useState(6);
  const [dataSource, setDataSource] = useState<"pubmed" | "europepmc" | "openalex" | "semanticscholar" | "crossref" | "who">("pubmed");
  const [status, setStatus] = useState<Status>("idle");
  const [searchResults, setSearchResults] = useState<PubMedArticle[]>([]);
  const [extractedCases, setExtractedCases] = useState<ExtractedCase[]>([]);
  const [selectedArticles, setSelectedArticles] = useState<Set<string>>(new Set());
  const [log, setLog] = useState<LogEntry[]>([]);
  const [activeTab, setActiveTab] = useState<"search" | "extracted" | "export">("search");
  const [extractingId, setExtractingId] = useState<string | null>(null);
  const [expandedCase, setExpandedCase] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(true);
  const [logOpen, setLogOpen] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);

  const addLog = useCallback((msg: string, type = "info") => {
    const colors: Record<string, string> = { info: G.muted, success: "#16A34A", error: G.critical, ai: G.teal, search: G.cyan };
    setLog(l => [...l.slice(-80), { msg, type, color: colors[type] || G.muted, ts: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }) }]);
    setTimeout(() => logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: "smooth" }), 50);
  }, []);

  const applyPreset = (preset: typeof SEARCH_PRESETS[0]) => {
    setQuery(preset.query);
  };

  const SOURCE_MAP: Record<string, { label: string; endpoint: string }> = {
    pubmed: { label: "PubMed", endpoint: "/api/sourcer/search" },
    europepmc: { label: "Europe PMC", endpoint: "/api/sourcer/europepmc/search" },
    openalex: { label: "OpenAlex", endpoint: "/api/sourcer/openalex/search" },
    semanticscholar: { label: "Semantic Scholar", endpoint: "/api/sourcer/semanticscholar/search" },
    crossref: { label: "CrossRef", endpoint: "/api/sourcer/crossref/search" },
    who: { label: "WHO DON", endpoint: "/api/sourcer/who/search" },
  };

  const runSearch = async () => {
    if (!query.trim()) return;
    setStatus("searching");
    setSearchResults([]);
    setSelectedArticles(new Set());
    const src = SOURCE_MAP[dataSource];
    addLog(`Searching ${src.label}: "${query}"`, "search");
    try {
      const endpoint = `${src.endpoint}?query=${encodeURIComponent(query)}&maxResults=${maxResults}`;
      const res = await fetch(endpoint);
      if (!res.ok) throw new Error("Search failed");
      const results: PubMedArticle[] = await res.json();
      addLog(`Found ${results.length} articles from ${src.label}`, "success");
      setSearchResults(results);
      setSelectedArticles(new Set(results.map(r => r.pmid)));
      setActiveTab("search");
      setSearchOpen(false);
    } catch (e: any) {
      addLog(`Search error: ${e.message}`, "error");
      setStatus("error");
      setTimeout(() => setStatus("idle"), 4000);
      return;
    }
    setStatus("idle");
  };

  const runBulkPull = async () => {
    if (!query.trim()) return;
    setStatus("searching");
    setSearchResults([]);
    setSelectedArticles(new Set());
    addLog(`BULK PULL from all 6 sources: "${query}"`, "search");
    try {
      const res = await apiRequest("POST", "/api/sourcer/bulk-pull", {
        query: query,
        maxPerSource: maxResults,
      });
      const data = await res.json();
      const articles: PubMedArticle[] = data.articles || [];
      const breakdown: Record<string, number> = data.breakdown || {};
      const parts = Object.entries(breakdown).map(([k, v]) => `${k}: ${v}`).join(", ");
      addLog(`Bulk pull complete: ${data.total} articles (${parts})`, "success");
      setSearchResults(articles);
      setSelectedArticles(new Set(articles.map((r: any) => r.pmid)));
      setActiveTab("search");
      setSearchOpen(false);
    } catch (e: any) {
      addLog(`Bulk pull error: ${e.message}`, "error");
      setStatus("error");
      setTimeout(() => setStatus("idle"), 4000);
      return;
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
      try {
        let enriched = article;
        const artSource = (article as any).source || SOURCE_MAP[dataSource]?.label || "PubMed";
        if (article.abstract) {
          addLog(`Using inline abstract (${artSource})`, "search");
          enriched = { ...article, source: artSource };
        } else if (artSource === "Europe PMC") {
          addLog(`Fetching abstract from Europe PMC: ${article.pmid}`, "search");
          const src = (article as any).epSource || "MED";
          const absRes = await fetch(`/api/sourcer/europepmc/abstract/${src}/${article.pmid}`);
          if (absRes.ok) {
            const absData = await absRes.json();
            enriched = { ...article, abstract: absData.abstract, source: "Europe PMC" };
          } else {
            addLog(`Abstract unavailable; retaining ${article.pmid} as metadata only`, "info");
            enriched = { ...article, source: "Europe PMC" };
          }
        } else if (artSource === "PubMed") {
          addLog(`Fetching abstract: PMID ${article.pmid}`, "search");
          const absRes = await fetch(`/api/sourcer/abstract/${article.pmid}`);
          if (absRes.ok) {
            const absData = await absRes.json();
            enriched = { ...article, abstract: absData.abstract, source: "PubMed" };
          } else {
            addLog(`Abstract unavailable; retaining PMID ${article.pmid} as metadata only`, "info");
            enriched = { ...article, source: "PubMed" };
          }
        } else {
          addLog(`No sufficient clinical text from ${artSource}; retaining bibliographic metadata only`, "info");
          enriched = { ...article, source: artSource };
        }
        addLog(`Evaluating clinical content: "${article.title.slice(0, 60)}..."`, "ai");

        const extractRes = await apiRequest("POST", "/api/sourcer/extract", {
          article: enriched,
        });
        const parsed: ExtractedCase = await extractRes.json();
        setExtractedCases(prev => [...prev, parsed]);
        if (parsed.recordType === "metadata_only") {
          addLog(`[SAFE] Metadata only; excluded from case matching: ${parsed.title?.slice(0, 40) || article.pmid}`, "info");
        } else {
          addLog(`[OK] Extracted: ${parsed.dx || parsed.title?.slice(0, 40) || "Unknown"}`, "success");
        }
        await new Promise(r => setTimeout(r, 1000));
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

  const importToCortexa = async () => {
    const importableCases = extractedCases.filter(canQueueSourceImport);
    if (!importableCases.length) {
      addLog("No cases pass the minimum import check. Metadata-only records and unknown/restricted licenses remain excluded.", "info");
      return;
    }
    addLog(`Submitting ${importableCases.length} cases for import admission...`, "ai");
    try {
      const res = await apiRequest("POST", "/api/sourcer/import", { cases: importableCases });
      const data = await res.json();
      const summary = summarizeSourceImport(data);
      addLog(summary.message, summary.level);
      queryClient.invalidateQueries({ queryKey: ["/api/cases"] });
      queryClient.invalidateQueries({ queryKey: ["/api/case-studies"] });
    } catch (e: any) {
      addLog(`Import error: ${e.message}`, "error");
    }
  };

  const exportJSON = () => {
    const exportable = extractedCases.filter(c => !c.synthetic);
    if (!exportable.length) {
      addLog("Export blocked: synthetic-environment records cannot be exported.", "error");
      return;
    }
    const blob = new Blob([JSON.stringify(exportable, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "cortexa_cases.json";
    a.click();
    addLog(`Exported ${exportable.length} non-synthetic records to cortexa_cases.json`, "success");
  };

  const tabs = [
    { id: "search" as const, label: "RESULTS", count: searchResults.length },
    { id: "extracted" as const, label: "EXTRACTED", count: extractedCases.length },
    { id: "export" as const, label: "EXPORT", count: 0 },
  ];

  const selectedCount = selectedArticles.size;
  const importableCount = extractedCases.filter(canQueueSourceImport).length;

  return (
    <div style={{ background: G.bg, minHeight: "100vh", fontFamily: G.sans }}>
      <style>{`
        @keyframes bounce{0%,80%,100%{transform:scale(0)}40%{transform:scale(1)}}
      `}</style>

      <div style={{
        background: G.navy, borderBottom: "1px solid rgba(255,255,255,0.07)",
        padding: "10px 16px", display: "flex", alignItems: "center",
        justifyContent: "space-between", position: "sticky", top: 0, zIndex: 50,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button
            data-testid="button-back-sourcer"
            onClick={() => navigate("/feed")}
            style={{ background: "none", border: "none", color: G.teal, cursor: "pointer", display: "flex", alignItems: "center" }}
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <div style={{ fontFamily: G.mono, fontSize: 12, fontWeight: 700, color: "#fff", letterSpacing: "0.1em" }}>CASE SOURCER</div>
            <div style={{ fontFamily: G.sans, fontSize: 8, color: "#6B7280" }}>PUBMED -- CLAUDE -- CORTEXA</div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <StatusBadge status={status} />
          {extractedCases.length > 0 && (
            <div style={{ fontFamily: G.mono, fontSize: 9, color: G.teal, background: `${G.teal}15`, border: `1px solid ${G.teal}30`, borderRadius: 5, padding: "3px 8px" }}>
              {extractedCases.length}
            </div>
          )}
        </div>
      </div>

      <div style={{ maxWidth: 640, margin: "0 auto" }}>
        <SourceImportNotice eligibleCount={importableCount} excludedCount={extractedCases.length - importableCount} />

        <div style={{ background: G.white, borderBottom: `1px solid ${G.border}` }}>
          <button
            data-testid="button-toggle-search"
            onClick={() => setSearchOpen(!searchOpen)}
            style={{
              width: "100%", background: "none", border: "none", padding: "12px 16px",
              display: "flex", alignItems: "center", justifyContent: "space-between",
              cursor: "pointer", fontFamily: G.mono, fontSize: 10, color: G.teal,
              letterSpacing: "0.12em", fontWeight: 700,
            }}
          >
            SEARCH
            {searchOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>

          {searchOpen && (
            <div style={{ padding: "0 16px 14px" }}>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
                {SEARCH_PRESETS.map(p => (
                  <button
                    key={p.label}
                    data-testid={`preset-${p.label.replace(/\s+/g, "-").toLowerCase()}`}
                    onClick={() => applyPreset(p)}
                    style={{
                      background: query === p.query ? `${G.teal}12` : G.bg,
                      border: `1px solid ${query === p.query ? `${G.teal}40` : G.border}`,
                      borderRadius: 20, padding: "5px 10px", fontFamily: G.sans, fontSize: 11,
                      color: query === p.query ? G.teal : G.text, cursor: "pointer",
                      transition: "all 0.15s",
                    }}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginBottom: 12 }}>
                {(["pubmed", "europepmc", "openalex", "semanticscholar", "crossref", "who"] as const).map(src => (
                  <button
                    key={src}
                    data-testid={`source-${src}`}
                    onClick={() => setDataSource(src)}
                    style={{
                      background: dataSource === src ? G.navy : G.bg,
                      border: `1px solid ${dataSource === src ? G.navy : G.border}`,
                      borderRadius: 6, padding: "6px 10px", fontFamily: G.mono, fontSize: 9,
                      fontWeight: 700, letterSpacing: "0.08em", cursor: "pointer",
                      color: dataSource === src ? "#fff" : G.muted, transition: "all 0.15s",
                    }}
                  >
                    {SOURCE_MAP[src].label.toUpperCase()}
                  </button>
                ))}
              </div>

              <textarea
                data-testid="input-search-query"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="e.g. rare disease case report Wilson Disease"
                rows={2}
                style={{
                  width: "100%", border: `1px solid ${G.border}`, borderRadius: 8,
                  padding: "9px 12px", fontSize: 13, color: G.text, background: G.bg,
                  resize: "vertical", lineHeight: 1.5, fontFamily: G.sans, boxSizing: "border-box",
                  marginBottom: 10,
                }}
              />

              <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 12 }}>
                <div style={{ fontFamily: G.mono, fontSize: 9, color: G.muted, letterSpacing: "0.08em", flexShrink: 0 }}>MAX: {maxResults}</div>
                <input
                  data-testid="input-max-results"
                  type="range" min={2} max={25} value={maxResults}
                  onChange={e => setMaxResults(+e.target.value)}
                  style={{ flex: 1, accentColor: G.teal }}
                />
              </div>

              <div style={{ display: "flex", gap: 8 }}>
                <button
                  data-testid="button-search"
                  onClick={runSearch}
                  disabled={!query.trim() || status === "searching"}
                  style={{
                    flex: 1, background: G.navy, border: "none", color: "#fff",
                    borderRadius: 8, padding: "12px", fontFamily: G.mono, fontSize: 11,
                    fontWeight: 700, cursor: !query.trim() ? "default" : "pointer",
                    letterSpacing: "0.08em", display: "flex", alignItems: "center",
                    justifyContent: "center", gap: 8,
                    opacity: !query.trim() ? 0.5 : 1, transition: "all 0.15s",
                  }}
                >
                  {status === "searching" ? <><Spinner color="#fff" size={5} /> SEARCHING...</> : <><Search size={14} /> SEARCH {SOURCE_MAP[dataSource].label.toUpperCase()}</>}
                </button>
                <button
                  data-testid="button-bulk-pull"
                  onClick={runBulkPull}
                  disabled={!query.trim() || status === "searching"}
                  style={{
                    flex: 1, background: G.teal, border: "none", color: "#fff",
                    borderRadius: 8, padding: "12px", fontFamily: G.mono, fontSize: 11,
                    fontWeight: 700, cursor: !query.trim() ? "default" : "pointer",
                    letterSpacing: "0.08em", display: "flex", alignItems: "center",
                    justifyContent: "center", gap: 8,
                    opacity: !query.trim() ? 0.5 : 1, transition: "all 0.15s",
                  }}
                >
                  {status === "searching" ? <><Spinner color="#fff" size={5} /> PULLING...</> : <><Search size={14} /> PULL ALL SOURCES</>}
                </button>
              </div>
            </div>
          )}
        </div>

        {searchResults.length > 0 && (
          <div style={{ padding: "10px 16px", background: G.white, borderBottom: `1px solid ${G.border}`, display: "flex", gap: 8 }}>
            <button
              data-testid="button-extract"
              onClick={extractSelected}
              disabled={!selectedCount || status === "extracting"}
              style={{
                flex: 1, background: G.teal, border: "none", color: "#fff",
                borderRadius: 8, padding: "10px", fontFamily: G.mono, fontSize: 11,
                fontWeight: 700, cursor: !selectedCount ? "default" : "pointer",
                letterSpacing: "0.08em", display: "flex", alignItems: "center",
                justifyContent: "center", gap: 6,
                opacity: !selectedCount ? 0.5 : 1, transition: "all 0.15s",
              }}
            >
              {status === "extracting"
                ? <><Spinner color="#fff" size={4} /> EXTRACTING...</>
                : `EXTRACT ${selectedCount} SELECTED`
              }
            </button>
            {extractedCases.length > 0 && (
              <button
                data-testid="button-import-syndex"
                onClick={importToCortexa}
                disabled={importableCount === 0}
                style={{
                  background: G.navy, border: `1px solid ${G.teal}40`, color: G.teal,
                  borderRadius: 8, padding: "10px 14px", fontFamily: G.mono, fontSize: 11,
                  fontWeight: 700, cursor: importableCount ? "pointer" : "default", letterSpacing: "0.08em",
                  display: "flex", alignItems: "center", gap: 6,
                  opacity: importableCount ? 1 : 0.5,
                }}
              >
                <Upload size={12} /> IMPORT {importableCount}
              </button>
            )}
          </div>
        )}

        <div style={{ display: "flex", gap: 0, borderBottom: `1px solid ${G.border}`, background: G.white, flexShrink: 0 }}>
          {tabs.map(t => (
            <button
              key={t.id}
              data-testid={`tab-${t.id}`}
              onClick={() => setActiveTab(t.id)}
              style={{
                flex: 1, background: "none", border: "none",
                borderBottom: `2px solid ${activeTab === t.id ? G.teal : "transparent"}`,
                color: activeTab === t.id ? G.teal : G.muted, padding: "10px 0",
                fontFamily: G.mono, fontSize: 9, fontWeight: 700, cursor: "pointer",
                letterSpacing: "0.08em", transition: "all 0.15s",
                display: "flex", alignItems: "center", justifyContent: "center", gap: 5,
              }}
            >
              {t.label}
              {t.count > 0 && (
                <span style={{
                  background: activeTab === t.id ? `${G.teal}20` : `${G.muted}15`,
                  borderRadius: 8, padding: "1px 5px", fontSize: 9,
                }}>
                  {t.count}
                </span>
              )}
            </button>
          ))}
        </div>

        <div style={{ padding: "12px 16px", minHeight: 300 }}>

          {activeTab === "search" && (
            <>
              {searchResults.length === 0 && status !== "searching" && (
                <div style={{ textAlign: "center", padding: "40px 16px" }}>
                  <Search size={32} color={G.border} style={{ marginBottom: 12 }} />
                  <div style={{ fontFamily: G.serif, fontSize: 18, color: G.text, marginBottom: 6 }}>Search PubMed</div>
                  <div style={{ fontSize: 13, color: G.muted, lineHeight: 1.6 }}>
                    Use a preset or enter a custom query to find published case reports.
                  </div>
                </div>
              )}
              {status === "searching" && (
                <div style={{ textAlign: "center", padding: "40px 16px" }}>
                  <Spinner color={G.cyan} size={8} />
                  <div style={{ fontFamily: G.mono, fontSize: 11, color: G.cyan, marginTop: 10, letterSpacing: "0.08em" }}>SEARCHING {dataSource === "pubmed" ? "PUBMED" : "EUROPE PMC"}...</div>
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
                      borderRadius: 10, padding: "12px 14px", marginBottom: 8,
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
                        <div style={{ fontSize: 13, fontWeight: 600, color: G.text, lineHeight: 1.4, marginBottom: 5 }}>
                          {a.title}
                        </div>
                        <div style={{ fontSize: 11, color: G.muted, marginBottom: 4 }}>{a.authors}</div>
                        <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                          {(a as any).source && (
                            <span style={{ fontFamily: G.mono, fontSize: 8, color: G.amber, background: `${G.amber}12`, border: `1px solid ${G.amber}25`, borderRadius: 4, padding: "1px 5px", fontWeight: 700, letterSpacing: "0.06em" }}>
                              {(a as any).source.toUpperCase()}
                            </span>
                          )}
                          <span style={{ fontFamily: G.mono, fontSize: 9, color: G.cyan, background: `${G.cyan}12`, border: `1px solid ${G.cyan}25`, borderRadius: 4, padding: "2px 6px", fontWeight: 700 }}>
                            {a.pmid.length > 20 ? a.pmid.slice(0, 20) + "..." : a.pmid}
                          </span>
                          <span style={{ fontSize: 10, color: G.muted }}>{a.journal}</span>
                          <a href={a.url} target="_blank" rel="noopener noreferrer" style={{ color: G.teal, fontSize: 10, display: "flex", alignItems: "center", gap: 2, marginLeft: "auto" }}>
                            <ExternalLink size={10} />
                          </a>
                        </div>
                        {isExtracting && (
                          <div style={{ marginTop: 6, display: "flex", alignItems: "center", gap: 6 }}>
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
                <div style={{ textAlign: "center", padding: "40px 16px" }}>
                  <div style={{ fontFamily: G.serif, fontSize: 18, color: G.text, marginBottom: 6 }}>No Cases Extracted</div>
                  <div style={{ fontSize: 13, color: G.muted, lineHeight: 1.6 }}>
                    Search and extract articles to populate this panel.
                  </div>
                </div>
              )}
              {extractedCases.length > 0 && (
                <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
                  <button
                    data-testid="button-import-syndex-main"
                    onClick={importToCortexa}
                    disabled={importableCount === 0}
                    style={{
                      flex: 1, background: G.teal, border: "none", color: "#fff",
                      borderRadius: 8, padding: "10px", fontFamily: G.mono, fontSize: 11,
                      fontWeight: 700, cursor: importableCount ? "pointer" : "default", letterSpacing: "0.08em",
                      display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                      opacity: importableCount ? 1 : 0.5,
                    }}
                  >
                    <Upload size={13} /> IMPORT {importableCount} ELIGIBLE
                  </button>
                  <button
                    data-testid="button-export-json"
                    onClick={exportJSON}
                    style={{
                      background: G.white, border: `1px solid ${G.border}`, color: G.text,
                      borderRadius: 8, padding: "10px 14px", fontFamily: G.mono, fontSize: 11,
                      fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", gap: 6,
                    }}
                  >
                    <Download size={13} />
                  </button>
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
                      borderRadius: 10, marginBottom: 8, overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        padding: "12px 14px", cursor: "pointer",
                        display: "flex", gap: 10, alignItems: "flex-start",
                      }}
                      onClick={() => setExpandedCase(isExpanded ? null : c.id)}
                    >
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: "flex", gap: 5, alignItems: "center", marginBottom: 4, flexWrap: "wrap" }}>
                          <span style={{ fontFamily: G.mono, fontSize: 9, color: G.teal, background: `${G.teal}12`, border: `1px solid ${G.teal}25`, borderRadius: 4, padding: "1px 6px", fontWeight: 700, letterSpacing: "0.06em" }}>
                            {c.id}
                          </span>
                          <span style={{ fontFamily: G.mono, fontSize: 9, color: G.muted }}>{c.flag}</span>
                          {c.dx && <span style={{ fontFamily: G.mono, fontSize: 8, color: "#16A34A", fontWeight: 700 }}>RESOLVED</span>}
                          {c.recordType === "metadata_only" && (
                            <span style={{ fontFamily: G.mono, fontSize: 8, color: G.amber, fontWeight: 700 }}>METADATA ONLY · NOT MATCHABLE</span>
                          )}
                          {c.synthetic && (
                            <span style={{ fontFamily: G.mono, fontSize: 8, color: G.critical, fontWeight: 700 }}>SYNTHETIC · NO EXPORT</span>
                          )}
                        </div>
                        <div style={{ fontFamily: G.serif, fontSize: 15, color: G.text, lineHeight: 1.35, marginBottom: 4 }}>
                          {c.title || c.dx || "Untitled Case"}
                        </div>
                        <div style={{ fontSize: 11, color: G.muted, marginBottom: 4 }}>{c.symptoms}</div>
                        {c.cracked && !isExpanded && (
                          <div style={{ fontSize: 11, color: G.teal, borderLeft: `2px solid ${G.teal}40`, paddingLeft: 8 }}>
                            {c.cracked.length > 80 ? c.cracked.slice(0, 80) + "..." : c.cracked}
                          </div>
                        )}
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: 4, alignItems: "center", flexShrink: 0 }}>
                        {isExpanded ? <ChevronUp size={14} color={G.muted} /> : <ChevronDown size={14} color={G.muted} />}
                        <button
                          data-testid={`button-remove-case-${idx}`}
                          onClick={e => { e.stopPropagation(); removeCase(idx); }}
                          style={{ background: "none", border: "none", color: G.muted, cursor: "pointer", padding: 2 }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div style={{ padding: "0 14px 14px", borderTop: `1px solid ${G.border}` }}>
                        {c.presentation && (
                          <div style={{ marginTop: 10 }}>
                            <div style={{ fontFamily: G.mono, fontSize: 8, color: G.muted, letterSpacing: "0.12em", fontWeight: 700, marginBottom: 3 }}>PRESENTATION</div>
                            <div style={{ fontSize: 12, color: G.text, lineHeight: 1.6 }}>{c.presentation}</div>
                          </div>
                        )}
                        {c.limitation && (
                          <div style={{ marginTop: 10, background: `${G.amber}10`, border: `1px solid ${G.amber}30`, borderRadius: 8, padding: "8px 10px" }}>
                            <div style={{ fontFamily: G.mono, fontSize: 8, color: G.amber, letterSpacing: "0.12em", fontWeight: 700, marginBottom: 3 }}>CLINICAL USE LIMITATION</div>
                            <div style={{ fontSize: 12, color: G.text, lineHeight: 1.5 }}>{c.limitation}</div>
                          </div>
                        )}
                        {c.differential && c.differential.length > 0 && (
                          <div style={{ marginTop: 10 }}>
                            <div style={{ fontFamily: G.mono, fontSize: 8, color: G.muted, letterSpacing: "0.12em", fontWeight: 700, marginBottom: 4 }}>DIFFERENTIAL</div>
                            {c.differential.map((d, i) => (
                              <div key={i} style={{ display: "flex", gap: 6, padding: "3px 0", fontSize: 12 }}>
                                <span style={{ fontFamily: G.mono, fontSize: 10, color: G.muted, width: 18 }}>{d.num}</span>
                                <span style={{ color: d.status === "final" ? G.teal : G.text, textDecoration: d.status === "ruled-out" ? "line-through" : "none", flex: 1 }}>
                                  {d.name}
                                </span>
                                <span style={{ fontFamily: G.mono, fontSize: 8, color: d.status === "final" ? G.teal : G.muted }}>
                                  {d.status.toUpperCase()}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                        {c.cracked && (
                          <div style={{ marginTop: 10, borderLeft: `3px solid ${G.teal}`, background: `${G.teal}08`, borderRadius: "0 6px 6px 0", padding: "6px 10px" }}>
                            <div style={{ fontFamily: G.mono, fontSize: 8, color: G.teal, letterSpacing: "0.12em", fontWeight: 700, marginBottom: 3 }}>DIAGNOSTIC PIVOT</div>
                            <div style={{ fontSize: 12, color: G.text, lineHeight: 1.5 }}>{c.cracked}</div>
                          </div>
                        )}
                        {c.pearl && (
                          <div style={{ marginTop: 10, background: `${G.gold}10`, border: `1px solid ${G.gold}30`, borderLeft: `3px solid ${G.gold}`, borderRadius: 8, padding: "8px 10px" }}>
                            <div style={{ fontFamily: G.mono, fontSize: 8, color: G.gold, letterSpacing: "0.12em", fontWeight: 700, marginBottom: 3 }}>CLINICAL PEARL</div>
                            <div style={{ fontSize: 12, color: G.text, lineHeight: 1.5 }}>{c.pearl}</div>
                          </div>
                        )}
                        {c.treatment && (
                          <div style={{ marginTop: 10 }}>
                            <div style={{ fontFamily: G.mono, fontSize: 8, color: G.muted, letterSpacing: "0.12em", fontWeight: 700, marginBottom: 3 }}>TREATMENT</div>
                            <div style={{ fontSize: 12, color: G.text, lineHeight: 1.5 }}>{c.treatment}</div>
                          </div>
                        )}
                        {c.pmid && (
                          <div style={{ marginTop: 10, display: "flex", gap: 6, alignItems: "center" }}>
                            <span style={{ fontFamily: G.mono, fontSize: 9, color: G.cyan }}>PMID:{c.pmid}</span>
                            {c.sourceUrl && (
                              <a href={c.sourceUrl} target="_blank" rel="noopener noreferrer" style={{ color: G.teal, fontSize: 10, display: "flex", alignItems: "center", gap: 2 }}>
                                <ExternalLink size={10} /> PubMed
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
                <div style={{ textAlign: "center", padding: "40px 16px" }}>
                  <div style={{ fontFamily: G.serif, fontSize: 18, color: G.text, marginBottom: 6 }}>No Cases to Export</div>
                  <div style={{ fontSize: 13, color: G.muted, lineHeight: 1.6 }}>
                    Extract cases first, then import to Cortexa or download as JSON.
                  </div>
                </div>
              ) : (
                <>
                  <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
                    <button
                      data-testid="button-import-syndex-export"
                      onClick={importToCortexa}
                      disabled={importableCount === 0}
                      style={{
                        flex: 1, background: G.teal, border: "none", color: "#fff",
                        borderRadius: 8, padding: "12px", fontFamily: G.mono, fontSize: 11,
                        fontWeight: 700, cursor: importableCount ? "pointer" : "default", letterSpacing: "0.08em",
                        display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                        opacity: importableCount ? 1 : 0.5,
                      }}
                    >
                      <Upload size={13} /> IMPORT {importableCount} ELIGIBLE
                    </button>
                    <button
                      data-testid="button-export-json-main"
                      onClick={exportJSON}
                      style={{
                        background: G.white, border: `1px solid ${G.border}`, color: G.text,
                        borderRadius: 8, padding: "12px 16px", fontFamily: G.mono, fontSize: 11,
                        fontWeight: 700, cursor: "pointer",
                        display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                      }}
                    >
                      <Download size={13} /> JSON
                    </button>
                  </div>
                  <pre style={{
                    background: G.navy, color: "#C5CDD8", borderRadius: 10, padding: "12px",
                    fontSize: 10, fontFamily: G.mono, lineHeight: 1.5, overflowX: "auto",
                    maxHeight: 400, overflowY: "auto",
                  }}>
                    {JSON.stringify(extractedCases, null, 2)}
                  </pre>
                </>
              )}
            </div>
          )}
        </div>

        <div style={{ borderTop: `1px solid ${G.border}`, background: G.white }}>
          <button
            data-testid="button-toggle-log"
            onClick={() => setLogOpen(!logOpen)}
            style={{
              width: "100%", background: "none", border: "none", padding: "10px 16px",
              display: "flex", alignItems: "center", justifyContent: "space-between",
              cursor: "pointer", fontFamily: G.mono, fontSize: 9, color: G.muted,
              letterSpacing: "0.12em", fontWeight: 700,
            }}
          >
            <span>ACTIVITY LOG {log.length > 0 && `(${log.length})`}</span>
            {logOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          </button>
          {logOpen && (
            <div
              ref={logRef}
              data-testid="log-panel"
              style={{
                height: 150, overflowY: "auto", background: G.navy,
                margin: "0 16px 12px", borderRadius: 8, padding: "8px 10px",
                fontFamily: G.mono, fontSize: 10,
              }}
            >
              {log.length === 0 && (
                <div style={{ color: "#4B5563", fontSize: 10 }}>Waiting for activity...</div>
              )}
              {log.map((l, i) => (
                <div key={i} style={{ marginBottom: 3, display: "flex", gap: 6, lineHeight: 1.5 }}>
                  <span style={{ color: "#4B5563", flexShrink: 0, fontSize: 9 }}>{l.ts}</span>
                  <span style={{ color: l.color, wordBreak: "break-word" }}>{l.msg}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
