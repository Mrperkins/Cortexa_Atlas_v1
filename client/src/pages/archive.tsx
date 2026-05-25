import { useState, useCallback, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { G } from "@/lib/constants";
import { Dot, Pill } from "@/components/syndex-ui";
import type { Case } from "@shared/schema";

interface PaginatedCases {
  items: Case[];
  total: number;
  page: number;
  pages: number;
}

export default function Archive() {
  const [, navigate] = useLocation();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [region, setRegion] = useState("ALL REGIONS");
  const [page, setPage] = useState(1);
  const [hoveredRow, setHoveredRow] = useState<string | null>(null);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleSearch = useCallback((val: string) => {
    setSearch(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setDebouncedSearch(val);
      setPage(1);
    }, 300);
  }, []);

  const statusParam = filter === "RESOLVED" ? "resolved" : filter === "OPEN" ? "open" : "";
  const regionParam = region === "ALL REGIONS" ? "" : region;

  const queryStr = `/api/cases?page=${page}&limit=30${debouncedSearch ? `&search=${encodeURIComponent(debouncedSearch)}` : ""}${statusParam ? `&status=${statusParam}` : ""}${regionParam ? `&region=${encodeURIComponent(regionParam)}` : ""}`;

  const { data } = useQuery<PaginatedCases>({ queryKey: ["/api/cases", page, debouncedSearch, filter, region] , queryFn: () => fetch(queryStr).then(r => r.json()) });
  const { data: stats } = useQuery<{ totalCases: number; countries: number; resolved: number }>({ queryKey: ["/api/stats/aggregate"] });

  const cases = data?.items || [];
  const totalPages = data?.pages || 1;
  const total = data?.total || 0;

  return (
    <div style={{ flex: 1, overflowY: "auto", paddingBottom: 80, background: G.bg }}>
      <div style={{ background: G.white, borderBottom: `1px solid ${G.border}`, padding: "14px 18px", position: "sticky", top: 0, zIndex: 10 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 2 }}>
          <div style={{ fontFamily: G.mono, fontWeight: 700, fontSize: 13, letterSpacing: "0.1em", color: G.text }}>GLOBAL ARCHIVE</div>
          <button
            data-testid="button-case-studies-archive"
            onClick={() => navigate("/case-studies")}
            style={{ background: `${G.teal}10`, border: `1px solid ${G.teal}30`, color: G.teal, borderRadius: 7, padding: "5px 12px", fontFamily: G.mono, fontSize: 9, fontWeight: 700, cursor: "pointer", letterSpacing: "0.08em" }}
          >
            CASE STUDIES →
          </button>
        </div>
        <div data-testid="text-archive-stats" style={{ fontFamily: G.sans, fontSize: 9, color: G.muted }}>
          {(stats?.totalCases || total).toLocaleString()} cases -- {stats?.countries || 0} countries -- {stats && stats.totalCases > 0 ? Math.round((stats.resolved / stats.totalCases) * 100) : 0}% resolution
        </div>
      </div>

      <div style={{ padding: "12px 18px 0" }}>
        <div style={{ display: "flex", gap: 8, alignItems: "center", background: G.white, border: `1px solid ${G.border}`, borderRadius: 9, padding: "9px 14px", marginBottom: 10 }}>
          <span style={{ color: G.muted, fontSize: 16 }}>⌕</span>
          <input
            data-testid="input-search-archive"
            value={search}
            onChange={e => handleSearch(e.target.value)}
            placeholder="Search symptoms, region, diagnosis, ID…"
            style={{ border: "none", background: "none", flex: 1, fontSize: 13, color: G.text, outline: "none" }}
          />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 10 }}>
          <select
            data-testid="select-region"
            value={region}
            onChange={e => { setRegion(e.target.value); setPage(1); }}
            style={{ border: `1px solid ${G.border}`, borderRadius: 7, padding: "8px 10px", fontSize: 11, color: G.text, background: G.white, cursor: "pointer" }}
          >
            {["ALL REGIONS", "United Kingdom", "Singapore", "Egypt", "Nigeria", "Brazil", "Indonesia"].map(r => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
          <select
            data-testid="select-status"
            value={filter}
            onChange={e => { setFilter(e.target.value); setPage(1); }}
            style={{ border: `1px solid ${G.border}`, borderRadius: 7, padding: "8px 10px", fontSize: 11, color: G.text, background: G.white, cursor: "pointer" }}
          >
            {["ALL", "RESOLVED", "OPEN"].map(f => (
              <option key={f} value={f}>{f}</option>
            ))}
          </select>
        </div>
        <div style={{ display: "flex", gap: 6, marginBottom: 12 }}>
          {["ALL", "RESOLVED", "OPEN"].map(f => (
            <button
              key={f}
              data-testid={`button-filter-${f.toLowerCase()}`}
              onClick={() => { setFilter(f); setPage(1); }}
              style={{
                background: filter === f ? G.navy : G.white,
                color: filter === f ? G.white : G.muted,
                border: `1px solid ${filter === f ? G.navy : G.border}`,
                borderRadius: 6,
                padding: "5px 14px",
                fontFamily: G.mono,
                fontSize: 10,
                cursor: "pointer",
                letterSpacing: "0.07em",
                transition: "all 0.12s",
              }}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      <div style={{ margin: "0 18px", background: G.navy, borderRadius: "9px 9px 0 0", display: "grid", gridTemplateColumns: "72px 1fr 100px", padding: "9px 14px" }}>
        {["ID", "PRIMARY SYMPTOMS", "DIAGNOSIS"].map(h => (
          <div key={h} style={{ fontFamily: G.mono, fontSize: 8, color: "#6B7280", letterSpacing: "0.12em", fontWeight: 700 }}>{h}</div>
        ))}
      </div>
      <div style={{ margin: "0 18px", border: `1px solid ${G.border}`, borderTop: "none", borderRadius: "0 0 9px 9px", overflow: "hidden" }}>
        {cases.map((c: any, i: number) => (
          <div
            key={c.id}
            data-testid={`archive-row-${c.id}`}
            onClick={() => navigate(`/case/${c.id}`)}
            onMouseEnter={() => setHoveredRow(c.id)}
            onMouseLeave={() => setHoveredRow(null)}
            className="animate-fade-up"
            style={{ background: hoveredRow === c.id ? G.warm : G.white, borderBottom: i < cases.length - 1 ? "1px solid #F0ECE5" : "none", cursor: "pointer", transition: "background 0.12s", animationDelay: `${i * 0.04}s` }}
          >
            <div style={{ display: "grid", gridTemplateColumns: "72px 1fr 100px", padding: "12px 14px 6px", gap: 4, alignItems: "start" }}>
              <div>
                <div style={{ fontFamily: G.mono, fontSize: 11, color: G.teal, letterSpacing: "0.04em" }}>{c.id}</div>
                <div style={{ marginTop: 2 }}><span style={{ fontFamily: G.mono, fontSize: 13, fontWeight: 700, color: G.text, letterSpacing: "0.04em" }}>{c.flag}</span> <span style={{ fontFamily: G.sans, fontSize: 11, color: "#5A544C" }}>{c.loc}</span></div>
              </div>
              <div style={{ fontSize: 12, color: G.text, lineHeight: 1.45, paddingRight: 8 }}>{c.symptoms}</div>
              <div>
                {c.resolved ? (
                  <div style={{ fontFamily: G.serif, fontSize: 15, color: G.navy, fontStyle: "italic", lineHeight: 1.35 }}>{c.dx}</div>
                ) : (
                  <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                    <Dot color={G.amber} pulse />
                    <span style={{ fontFamily: G.serif, fontSize: 15, color: G.amber, fontStyle: "italic" }}>Pending…</span>
                  </div>
                )}
                <div style={{ marginTop: 5 }}>
                  <Pill label={c.resolved ? "RESOLVED" : "OPEN"} type={c.resolved ? "resolved" : "open"} small />
                </div>
              </div>
            </div>
            {c.cracked && (
              <div style={{ padding: "0 14px 10px", display: "flex", alignItems: "flex-start", gap: 6 }}>
                <span style={{ fontFamily: G.mono, fontSize: 9, color: G.teal, flexShrink: 0, marginTop: 1 }}>+</span>
                <span style={{ fontSize: 10, color: "#6B7280" }}>
                  <span style={{ fontFamily: G.mono, fontWeight: 700, letterSpacing: "0.07em", color: G.text }}>CRACKED: </span>
                  <span>{c.cracked.slice(0, 70)}{c.cracked.length > 70 ? "…" : ""}</span>
                  <span style={{ color: G.muted }}> — {c.crackedBy}</span>
                </span>
              </div>
            )}
            {!c.resolved && c.aiNote && (
              <div style={{ padding: "0 14px 8px", display: "flex", gap: 6 }}>
                <span style={{ fontFamily: G.mono, fontSize: 9, color: G.amber, flexShrink: 0 }}>◎</span>
                <span style={{ fontFamily: G.sans, fontSize: 9, color: G.muted }}>{c.aiNote}</span>
              </div>
            )}
            {!c.resolved && (
              <div style={{ padding: "0 14px 12px" }}>
                <button
                  data-testid={`button-contribute-${c.id}`}
                  style={{ background: "none", border: `1px solid ${G.teal}`, color: G.teal, borderRadius: 6, padding: "5px 13px", fontFamily: G.mono, fontSize: 10, fontWeight: 700, cursor: "pointer", letterSpacing: "0.07em" }}
                >
                  + CONTRIBUTE INSIGHT
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {totalPages > 1 && (
        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 12, padding: "16px 18px" }}>
          <button
            data-testid="button-prev-page"
            disabled={page <= 1}
            onClick={() => setPage(p => Math.max(1, p - 1))}
            style={{ background: page <= 1 ? G.warm : G.white, border: `1px solid ${G.border}`, borderRadius: 6, padding: "6px 14px", fontFamily: G.mono, fontSize: 10, cursor: page <= 1 ? "default" : "pointer", color: page <= 1 ? G.muted : G.text }}
          >
            PREV
          </button>
          <span style={{ fontFamily: G.mono, fontSize: 11, color: G.text }}>
            {page} / {totalPages}
          </span>
          <button
            data-testid="button-next-page"
            disabled={page >= totalPages}
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            style={{ background: page >= totalPages ? G.warm : G.white, border: `1px solid ${G.border}`, borderRadius: 6, padding: "6px 14px", fontFamily: G.mono, fontSize: 10, cursor: page >= totalPages ? "default" : "pointer", color: page >= totalPages ? G.muted : G.text }}
          >
            NEXT
          </button>
        </div>
      )}
    </div>
  );
}
