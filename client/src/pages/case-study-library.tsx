import { LiteratureSourceEvidence } from "@/components/literature-source-evidence";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { G } from "@/lib/constants";
import type { CaseStudy } from "@shared/schema";
import { Search, ArrowLeft, ArrowRight, Quote, Share2, BookOpen } from "lucide-react";

const FILTER_PILLS = ["All", "Rare Diseases", "Neurology", "Tropical", "Infectious", "Oncology", "Inflammatory"];

const SPECIALTY_MAP: Record<string, string> = {
  "VH": "VIRAL HAEM.",
  "NR": "NEUROLOGY",
  "PD": "PAEDIATRICS",
  "ID": "INFECTIOUS DIS.",
  "GN": "GENETICS",
  "HM": "HAEMATOLOGY",
  "ZN": "ZOONOTIC",
  "OC": "ONCOLOGY",
  "RD": "RARE DISEASE",
  "IM": "IMMUNOLOGY",
  "RH": "RHEUMATOLOGY",
  "CD": "CARDIOLOGY",
  "NI": "NEURO-IMMUNOLOGY",
  "EP": "EPIDEMIOLOGY",
  "DR": "DERMATOLOGY",
  "EN": "ENDOCRINOLOGY",
};

function getSpecialtyAbbrev(emoji: string, specialty: string): string {
  if (SPECIALTY_MAP[emoji]) return SPECIALTY_MAP[emoji];
  return specialty.toUpperCase();
}

function matchesFilter(study: CaseStudy, filter: string): boolean {
  if (filter === "All") return true;
  const f = filter.toLowerCase();
  const fields = [study.specialty, ...study.tags].map(x => x.toLowerCase());
  if (f === "rare diseases") return fields.some(x => x.includes("rare"));
  if (f === "neurology") return fields.some(x => x.includes("neuro"));
  if (f === "tropical") return fields.some(x => x.includes("tropical"));
  if (f === "infectious") return fields.some(x => x.includes("infectious"));
  if (f === "oncology") return fields.some(x => x.includes("oncology"));
  if (f === "inflammatory") return fields.some(x => x.includes("inflammatory"));
  return true;
}

function renderPivotWithDiagnosis(pivotText: string, isDark = false) {
  const diagnosisPatterns = [
    /\b([A-Z][a-z]+(?:'s)?(?:\s+(?:syndrome|disease|fever|virus|encephalitis|meningitis|lymphoma|carcinoma|sarcoma|neuropathy|myopathy|disorder|deficiency|infection|tuberculosis|malaria|leukemia|anemia|hepatitis))+)/g,
    /\b((?:Chronic|Acute|Progressive|Autoimmune|Hereditary|Idiopathic|Familial)\s+[A-Za-z\s]+(?:syndrome|disease|disorder|neuropathy|deficiency))/g,
    /\b([A-Z][a-z]+'s\s+(?:disease|syndrome))/g,
  ];

  const parts: Array<{ text: string; isDiagnosis: boolean }> = [];
  let remaining = pivotText.length > 140 && !isDark ? pivotText.substring(0, 140) + "..." : pivotText;
  let foundMatch = false;

  for (const pattern of diagnosisPatterns) {
    const matches = Array.from(remaining.matchAll(pattern));
    if (matches.length > 0) {
      foundMatch = true;
      let lastIndex = 0;
      for (const match of matches) {
        const idx = match.index!;
        if (idx > lastIndex) {
          parts.push({ text: remaining.slice(lastIndex, idx), isDiagnosis: false });
        }
        parts.push({ text: match[1], isDiagnosis: true });
        lastIndex = idx + match[0].length;
      }
      if (lastIndex < remaining.length) {
        parts.push({ text: remaining.slice(lastIndex), isDiagnosis: false });
      }
      break;
    }
  }

  if (!foundMatch) {
    return <>{remaining}</>;
  }

  return (
    <>
      {parts.map((part, i) =>
        part.isDiagnosis ? (
          <span key={i} style={{ fontFamily: G.serif, fontStyle: "italic", color: isDark ? "#E5E0D8" : G.navy }}>{part.text}</span>
        ) : (
          <span key={i}>{part.text}</span>
        )
      )}
    </>
  );
}

function StudyDetail({ study, onBack }: { study: CaseStudy; onBack: () => void }) {
  return (
    <div style={{ flex: 1, overflowY: "auto", paddingBottom: 80, background: G.bg }}>
      <div style={{
        padding: "12px 18px",
        borderBottom: `1px solid ${G.border}`,
        background: G.white,
        display: "flex",
        alignItems: "center",
        gap: 12,
        position: "sticky",
        top: 0,
        zIndex: 10,
      }}>
        <button
          data-testid="button-back-study-detail"
          onClick={onBack}
          style={{ background: "none", border: "none", color: G.teal, fontFamily: G.mono, fontSize: 13, cursor: "pointer", display: "flex", alignItems: "center", gap: 4 }}
        >
          <ArrowLeft size={14} /> Back
        </button>
        <div style={{ flex: 1 }} />
        <span style={{
          fontFamily: G.mono,
          fontSize: 9,
          fontWeight: 700,
          letterSpacing: "0.1em",
          color: G.teal,
          background: `${G.teal}12`,
          border: `1px solid ${G.teal}30`,
          borderRadius: 4,
          padding: "3px 8px",
        }}>
          {study.id}
        </span>
      </div>

      <div style={{ padding: "20px 18px" }}>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
          <span style={{
            fontFamily: G.mono, fontSize: 8, fontWeight: 700, letterSpacing: "0.1em",
            color: G.teal, background: `${G.teal}12`, border: `1px solid ${G.teal}25`,
            borderRadius: 4, padding: "2px 8px",
          }}>
            {study.specialty}
          </span>
          {study.tags.map(tag => (
            <span key={tag} style={{
              fontFamily: G.mono, fontSize: 8, letterSpacing: "0.08em",
              color: G.muted, background: `${G.muted}10`, border: `1px solid ${G.border}`,
              borderRadius: 4, padding: "2px 8px",
            }}>
              {tag.toUpperCase()}
            </span>
          ))}
        </div>

        <div style={{ fontFamily: G.serif, fontSize: 22, color: G.text, lineHeight: 1.3, marginBottom: 10 }}>
          {study.title}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 20 }}>
          <span style={{ fontFamily: G.mono, fontSize: 10, color: G.muted }}>{study.flag} {study.loc}</span>
          <span style={{ fontFamily: G.mono, fontSize: 10, color: G.muted }}>·</span>
          <span style={{ fontFamily: G.mono, fontSize: 10, color: G.muted }}>{study.date}</span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20, padding: "10px 14px", background: G.white, border: `1px solid ${G.border}`, borderRadius: 8 }}>
          <div style={{
            width: 34, height: 34, borderRadius: "50%", background: G.navy,
            display: "flex", alignItems: "center", justifyContent: "center",
            fontFamily: G.mono, fontSize: 11, fontWeight: 700, color: G.teal, flexShrink: 0,
          }}>
            {study.author.split(" ").map(w => w[0]).filter(Boolean).slice(0, 2).join("")}
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, color: G.text }}>{study.author}</div>
            <div style={{ fontFamily: G.mono, fontSize: 10, color: G.muted }}>{study.authorSpec}</div>
          </div>
        </div>

        <div style={{
          background: G.navy,
          borderRadius: 12,
          padding: "20px",
          marginBottom: 16,
          border: `1px solid ${G.teal}30`,
          position: "relative",
          overflow: "hidden",
        }}>
          <div style={{
            position: "absolute", top: -20, right: -20,
            width: 80, height: 80, borderRadius: "50%",
            background: `radial-gradient(circle, ${G.teal}20 0%, transparent 70%)`,
          }} />
          <div style={{ fontFamily: G.mono, fontSize: 9, color: G.teal, letterSpacing: "0.14em", fontWeight: 700, marginBottom: 4 }}>
            WHAT CRACKED IT
          </div>
          <div style={{ fontFamily: G.mono, fontSize: 8, color: `${G.teal}80`, letterSpacing: "0.1em", marginBottom: 10 }}>
            DIAGNOSTIC PIVOT
          </div>
          <div style={{ fontSize: 13, color: "#C5CDD8", lineHeight: 1.8 }}>{renderPivotWithDiagnosis(study.pivot, true)}</div>
        </div>

        <LiteratureSourceEvidence provenance={study.sourceProvenance} />
        <div style={{
          background: G.white,
          border: `1px solid ${G.border}`,
          borderRadius: 10,
          padding: "14px",
          marginBottom: 16,
        }}>
          <div style={{ fontFamily: G.mono, fontSize: 8, color: G.muted, letterSpacing: "0.12em", fontWeight: 700, marginBottom: 8 }}>
            PRESENTATION
          </div>
          <div style={{ fontSize: 13, color: G.text, lineHeight: 1.7 }}>
            Recorded location: {study.loc}. Specialty area: {study.specialty}. Recorded author: {study.author}.
          </div>
        </div>

        <div style={{
          background: G.white,
          border: `1px solid ${G.border}`,
          borderRadius: 10,
          padding: "14px",
          marginBottom: 16,
        }}>
          <div style={{ fontFamily: G.mono, fontSize: 8, color: G.muted, letterSpacing: "0.12em", fontWeight: 700, marginBottom: 8 }}>
            DIFFERENTIAL
          </div>
          <div style={{
            borderLeft: `3px solid ${G.teal}`,
            background: `${G.teal}08`,
            borderRadius: 6,
            padding: "10px 14px",
          }}>
            <div style={{ fontFamily: G.mono, fontSize: 9, color: G.teal, fontWeight: 700, letterSpacing: "0.08em" }}>
              FINAL DIAGNOSIS
            </div>
            <div style={{ fontSize: 13, color: G.text, marginTop: 4 }}>
              Confirmed via diagnostic pivot described above
            </div>
          </div>
        </div>

        <div style={{
          background: `${G.gold}10`,
          border: `1px solid ${G.gold}30`,
          borderLeft: `3px solid ${G.gold}`,
          borderRadius: 10,
          padding: "14px",
          marginBottom: 20,
        }}>
          <div style={{ fontFamily: G.mono, fontSize: 8, color: G.gold, letterSpacing: "0.12em", fontWeight: 700, marginBottom: 8 }}>
            CLINICAL PEARL
          </div>
          <div style={{ fontSize: 13, color: G.text, lineHeight: 1.7 }}>
            This case highlights the importance of the diagnostic pivot in identifying {study.specialty.toLowerCase()} presentations that may be atypical or geographically rare.
          </div>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            data-testid="button-cite-case"
            style={{
              flex: 1,
              minWidth: 120,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              background: G.navy,
              color: G.teal,
              border: `1px solid ${G.teal}30`,
              borderRadius: 8,
              padding: "10px 16px",
              fontFamily: G.mono,
              fontSize: 10,
              fontWeight: 700,
              letterSpacing: "0.1em",
              cursor: "pointer",
            }}
          >
            <Quote size={13} />
            CITE THIS CASE
          </button>
          <button
            data-testid="button-share-case"
            style={{
              flex: 1,
              minWidth: 120,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              background: G.white,
              color: G.text,
              border: `1px solid ${G.border}`,
              borderRadius: 8,
              padding: "10px 16px",
              fontFamily: G.mono,
              fontSize: 10,
              fontWeight: 700,
              letterSpacing: "0.1em",
              cursor: "pointer",
            }}
          >
            <Share2 size={13} />
            SHARE
          </button>
        </div>
      </div>
    </div>
  );
}

export default function CaseStudyLibrary() {
  const [, navigate] = useLocation();
  const { data: studies = [] } = useQuery<CaseStudy[]>({ queryKey: ["/api/case-studies"] });
  const [search, setSearch] = useState("");
  const [selectedStudy, setSelectedStudy] = useState<CaseStudy | null>(null);
  const [filter, setFilter] = useState("All");
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const filtered = studies.filter(s => {
    const mf = matchesFilter(s, filter);
    const mq = !search || [s.title, s.author, s.loc, s.specialty, s.pivot].some(x => x.toLowerCase().includes(search.toLowerCase()));
    return mf && mq;
  });

  if (selectedStudy) {
    return <StudyDetail study={selectedStudy} onBack={() => setSelectedStudy(null)} />;
  }

  return (
    <div style={{ flex: 1, overflowY: "auto", paddingBottom: 80, background: G.bg }}>
      <div style={{
        padding: "14px 18px",
        borderBottom: `1px solid ${G.border}`,
        background: G.white,
        position: "sticky",
        top: 0,
        zIndex: 10,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 10 }}>
          <button
            data-testid="button-back-library"
            onClick={() => navigate(-1 as any)}
            style={{ background: "none", border: "none", color: G.teal, fontFamily: G.mono, fontSize: 13, cursor: "pointer", display: "flex", alignItems: "center", gap: 4 }}
          >
            <ArrowLeft size={14} /> Back
          </button>
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: G.mono, fontWeight: 700, fontSize: 13, letterSpacing: "0.1em", color: G.text }}>CASE STUDY LIBRARY</div>
            <div style={{ fontFamily: G.sans, fontSize: 9, color: G.muted }}>{studies.length} published studies</div>
          </div>
        </div>

        <div style={{
          display: "flex",
          gap: 8,
          alignItems: "center",
          background: G.bg,
          border: `1px solid ${G.border}`,
          borderRadius: 9,
          padding: "9px 14px",
          marginBottom: 10,
        }}>
          <Search size={15} color={G.muted} />
          <input
            data-testid="input-search-studies"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search case studies..."
            style={{ border: "none", background: "none", flex: 1, fontSize: 13, fontFamily: G.sans, color: G.text, outline: "none" }}
          />
        </div>

        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {FILTER_PILLS.map(pill => {
            const active = filter === pill;
            return (
              <button
                key={pill}
                data-testid={`filter-specialty-${pill}`}
                onClick={() => setFilter(pill)}
                style={{
                  background: active ? G.navy : G.white,
                  color: active ? "#FFFFFF" : G.muted,
                  border: `1px solid ${active ? G.navy : G.border}`,
                  borderRadius: 6,
                  padding: "5px 12px",
                  fontFamily: G.mono,
                  fontSize: 9,
                  fontWeight: active ? 700 : 500,
                  cursor: "pointer",
                  letterSpacing: "0.07em",
                  transition: "all 0.15s",
                }}
              >
                {pill}
              </button>
            );
          })}
        </div>
      </div>

      <div style={{ padding: "12px 18px" }}>
        {filtered.length === 0 && (
          <div style={{ textAlign: "center", padding: "40px 0", fontFamily: G.sans, fontSize: 12, color: G.muted }}>
            No case studies found
          </div>
        )}
        {filtered.map((s, i) => {
          const isHovered = hoveredId === s.id;
          return (
            <div
              key={s.id}
              data-testid={`study-card-${s.id}`}
              onClick={() => setSelectedStudy(s)}
              onMouseEnter={() => setHoveredId(s.id)}
              onMouseLeave={() => setHoveredId(null)}
              className="animate-fade-up"
              style={{
                background: G.white,
                border: `1px solid ${isHovered ? `${G.teal}40` : G.border}`,
                borderRadius: 10,
                marginBottom: 10,
                cursor: "pointer",
                transition: "all 0.15s ease",
                transform: isHovered ? "translateY(-1px)" : "translateY(0)",
                overflow: "hidden",
                boxShadow: isHovered ? `0 4px 12px ${G.teal}15` : "none",
                animationDelay: `${i * 0.04}s`,
              }}
            >
              <div style={{ padding: "16px 16px 12px 16px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                <span style={{
                  fontFamily: G.mono, fontSize: 9, fontWeight: 700, letterSpacing: "0.1em",
                  color: G.teal, background: `${G.teal}10`, border: `1px solid ${G.teal}25`,
                  borderRadius: 4, padding: "2px 8px",
                }}>
                  {s.id}
                </span>
                <span style={{ fontFamily: G.sans, fontSize: 12, color: "#5A544C" }}><span style={{ fontFamily: G.mono, fontSize: 13, fontWeight: 700, color: G.text }}>{s.flag}</span> {s.loc}</span>
                <span style={{ fontFamily: G.mono, fontSize: 9, color: G.muted }}>· {s.date}</span>
              </div>

              <div style={{
                fontFamily: G.serif,
                fontSize: 18,
                color: G.text,
                lineHeight: 1.35,
                marginBottom: 10,
              }}>
                {s.title}
              </div>

              <div style={{
                borderLeft: `3px solid ${G.teal}`,
                background: `${G.teal}08`,
                borderRadius: "0 6px 6px 0",
                padding: "8px 12px",
                marginBottom: 10,
              }}>
                <div style={{ fontFamily: G.mono, fontSize: 8, color: G.teal, letterSpacing: "0.12em", fontWeight: 700, marginBottom: 4 }}>
                  DIAGNOSTIC PIVOT
                </div>
                <div style={{ fontSize: 12, color: G.text, lineHeight: 1.6, opacity: 0.85 }}>
                  {renderPivotWithDiagnosis(s.pivot)}
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <div style={{ fontFamily: G.sans, fontSize: 10, color: G.muted }}>
                  {s.author}
                </div>
                <button
                  data-testid={`button-read-${s.id}`}
                  onClick={e => { e.stopPropagation(); setSelectedStudy(s); }}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 4,
                    background: G.teal,
                    color: G.white,
                    border: "none",
                    borderRadius: 6,
                    padding: "6px 14px",
                    fontFamily: G.mono,
                    fontSize: 9,
                    fontWeight: 700,
                    letterSpacing: "0.1em",
                    cursor: "pointer",
                  }}
                >
                  <BookOpen size={12} />
                  READ
                </button>
              </div>
              </div>

              <div
                data-testid={`strip-specialty-${s.id}`}
                style={{
                  height: 48,
                  minHeight: 48,
                  flexShrink: 0,
                  background: "linear-gradient(135deg, #0A1628 0%, #1B4F8A 100%)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "0 16px",
                  gap: 8,
                  position: "relative",
                  width: "100%",
                }}
              >
                <div style={{
                  position: "absolute",
                  inset: 0,
                  backgroundImage: "repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(255,255,255,0.03) 2px, rgba(255,255,255,0.03) 4px)",
                  pointerEvents: "none",
                }} />
                <span style={{
                  fontFamily: G.mono,
                  fontSize: 8,
                  fontWeight: 700,
                  letterSpacing: "0.12em",
                  color: G.teal,
                  position: "relative",
                  zIndex: 1,
                }}>
                  {getSpecialtyAbbrev(s.emoji, s.specialty)}
                </span>
                <div style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  position: "relative",
                  zIndex: 1,
                }}>
                  <span style={{
                    width: 6,
                    height: 6,
                    borderRadius: "50%",
                    background: G.teal,
                    display: "inline-block",
                    flexShrink: 0,
                  }} />
                  <span style={{
                    fontFamily: G.mono,
                    fontSize: 8,
                    fontWeight: 700,
                    letterSpacing: "0.1em",
                    color: G.teal,
                  }}>
                    PEER REVIEWED
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}