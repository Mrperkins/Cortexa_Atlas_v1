import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { G } from "@/lib/constants";
import type { CaseStudy } from "@shared/schema";

export default function CaseStudyLibrary() {
  const [, navigate] = useLocation();
  const { data: studies = [] } = useQuery<CaseStudy[]>({ queryKey: ["/api/case-studies"] });
  const [search, setSearch] = useState("");
  const [selectedStudy, setSelectedStudy] = useState<CaseStudy | null>(null);
  const [filter, setFilter] = useState("ALL");

  const specialties = ["ALL", ...new Set(studies.map(s => s.specialty))];

  const filtered = studies.filter(s => {
    const mf = filter === "ALL" || s.specialty === filter;
    const mq = !search || [s.title, s.author, s.loc, s.specialty, s.pivot].some(x => x.toLowerCase().includes(search.toLowerCase()));
    return mf && mq;
  });

  if (selectedStudy) {
    return (
      <div style={{ flex: 1, overflowY: "auto", paddingBottom: 80, background: G.bg }}>
        <div style={{ padding: "12px 18px", borderBottom: `1px solid ${G.border}`, background: G.white, display: "flex", alignItems: "center", gap: 12 }}>
          <button data-testid="button-back-study-detail" onClick={() => setSelectedStudy(null)} style={{ background: "none", border: "none", color: G.teal, fontFamily: G.mono, fontSize: 13, cursor: "pointer" }}>← Back</button>
          <div style={{ fontFamily: G.mono, fontWeight: 700, fontSize: 11, letterSpacing: "0.1em", color: G.text }}>{selectedStudy.id}</div>
        </div>

        <div style={{ padding: "16px 18px" }}>
          <div style={{ fontSize: 14, marginBottom: 8 }}>{selectedStudy.emoji}</div>
          <div style={{ fontFamily: G.mono, fontSize: 8, color: G.teal, letterSpacing: "0.1em", fontWeight: 700, marginBottom: 6 }}>{selectedStudy.specialty}</div>
          <div style={{ fontFamily: G.serif, fontSize: 22, color: G.text, lineHeight: 1.3, marginBottom: 12 }}>{selectedStudy.title}</div>

          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 16 }}>
            <span style={{ fontSize: 14 }}>{selectedStudy.flag}</span>
            <span style={{ fontFamily: G.mono, fontSize: 10, color: G.muted }}>{selectedStudy.loc}</span>
            <span style={{ fontFamily: G.mono, fontSize: 9, color: G.muted }}>· {selectedStudy.date}</span>
          </div>

          <div style={{ background: G.navy, borderRadius: 12, padding: "16px", marginBottom: 14, border: `1px solid ${G.teal}30` }}>
            <div style={{ fontFamily: G.mono, fontSize: 8, color: G.teal, letterSpacing: "0.14em", fontWeight: 700, marginBottom: 8 }}>⚡ DIAGNOSTIC PIVOT</div>
            <div style={{ fontSize: 13, color: "#C5CDD8", lineHeight: 1.7 }}>{selectedStudy.pivot}</div>
          </div>

          <div style={{ background: G.white, border: `1px solid ${G.border}`, borderRadius: 10, padding: "14px", marginBottom: 14 }}>
            <div style={{ fontFamily: G.mono, fontSize: 8, color: G.muted, letterSpacing: "0.12em", fontWeight: 700, marginBottom: 8 }}>AUTHOR</div>
            <div style={{ fontSize: 13, fontWeight: 600, color: G.text }}>{selectedStudy.author}</div>
            <div style={{ fontFamily: G.mono, fontSize: 10, color: G.muted, marginTop: 2 }}>{selectedStudy.authorSpec}</div>
          </div>

          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {selectedStudy.tags.map(tag => (
              <span key={tag} style={{ fontFamily: G.mono, fontSize: 8, color: G.teal, background: `${G.teal}10`, border: `1px solid ${G.teal}25`, borderRadius: 4, padding: "2px 8px", letterSpacing: "0.08em" }}>
                {tag.toUpperCase()}
              </span>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ flex: 1, overflowY: "auto", paddingBottom: 80, background: G.bg }}>
      <div style={{ padding: "12px 18px", borderBottom: `1px solid ${G.border}`, background: G.white, display: "flex", alignItems: "center", gap: 12 }}>
        <button data-testid="button-back-library" onClick={() => navigate(-1 as any)} style={{ background: "none", border: "none", color: G.teal, fontFamily: G.mono, fontSize: 13, cursor: "pointer" }}>← Back</button>
        <div>
          <div style={{ fontFamily: G.mono, fontWeight: 700, fontSize: 13, letterSpacing: "0.1em", color: G.text }}>CASE STUDY LIBRARY</div>
          <div style={{ fontFamily: G.mono, fontSize: 9, color: G.muted, letterSpacing: "0.08em" }}>{studies.length} published studies</div>
        </div>
      </div>

      <div style={{ padding: "12px 18px 0" }}>
        <div style={{ display: "flex", gap: 8, alignItems: "center", background: G.white, border: `1px solid ${G.border}`, borderRadius: 9, padding: "9px 14px", marginBottom: 10 }}>
          <span style={{ color: G.muted, fontSize: 16 }}>⌕</span>
          <input
            data-testid="input-search-studies"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search case studies…"
            style={{ border: "none", background: "none", flex: 1, fontSize: 13, color: G.text, outline: "none" }}
          />
        </div>
        <div style={{ display: "flex", gap: 6, marginBottom: 14, flexWrap: "wrap" }}>
          {specialties.map(s => (
            <button
              key={s}
              data-testid={`filter-specialty-${s}`}
              onClick={() => setFilter(s)}
              style={{
                background: filter === s ? G.navy : G.white,
                color: filter === s ? G.teal : G.muted,
                border: `1px solid ${filter === s ? G.navy : G.border}`,
                borderRadius: 6,
                padding: "4px 10px",
                fontFamily: G.mono,
                fontSize: 9,
                cursor: "pointer",
                letterSpacing: "0.07em",
                transition: "all 0.12s",
              }}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div style={{ padding: "0 18px" }}>
        {filtered.map((s, i) => (
          <div
            key={s.id}
            data-testid={`study-card-${s.id}`}
            onClick={() => setSelectedStudy(s)}
            className="animate-fade-up"
            style={{
              background: G.white,
              border: `1px solid ${G.border}`,
              borderRadius: 10,
              padding: "14px",
              marginBottom: 8,
              cursor: "pointer",
              transition: "all 0.12s",
              animationDelay: `${i * 0.04}s`,
            }}
          >
            <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
              <div style={{ fontSize: 22, flexShrink: 0, marginTop: 2 }}>{s.emoji}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                  <span style={{ fontFamily: G.mono, fontSize: 8, color: G.teal, letterSpacing: "0.1em", fontWeight: 700 }}>{s.specialty}</span>
                  <span style={{ fontFamily: G.mono, fontSize: 8, color: G.muted }}>·</span>
                  <span style={{ fontFamily: G.mono, fontSize: 8, color: G.muted }}>{s.flag} {s.loc}</span>
                </div>
                <div style={{ fontSize: 13, fontWeight: 600, color: G.text, lineHeight: 1.4, marginBottom: 6 }}>{s.title}</div>
                <div style={{ fontFamily: G.mono, fontSize: 9, color: G.muted }}>{s.author} · {s.date}</div>
              </div>
              <span style={{ color: G.teal, fontSize: 14, flexShrink: 0 }}>→</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
