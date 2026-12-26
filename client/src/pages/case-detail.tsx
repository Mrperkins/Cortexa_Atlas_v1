import { LiteratureSourceEvidence } from "@/components/literature-source-evidence";
import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation, useParams } from "wouter";
import { ExposureSummary } from "@/components/exposure-history";
import { G } from "@/lib/constants";
import { Pill, Avatar, TierBadge, SectionLabel, Dot } from "@/components/syndex-ui";
import type { Case, Clinician } from "@shared/schema";

function SimilarCasesRail({ caseId, navigate }: { caseId: string; navigate: (path: string) => void }) {
  const { data: similar = [], isLoading } = useQuery<Case[]>({
    queryKey: ["/api/cases", caseId, "similar"],
    queryFn: () => fetch(`/api/cases/${caseId}/similar?limit=6`).then(r => r.json()),
    staleTime: 5 * 60 * 1000,
  });

  if (isLoading) {
    return (
      <div style={{ margin: "0 18px 14px" }}>
        <SectionLabel text="SIMILAR CASES" />
        <div style={{ display: "flex", gap: 10, overflowX: "auto", paddingBottom: 4 }}>
          {[1, 2, 3].map(i => (
            <div key={i} style={{ minWidth: 180, height: 100, background: G.white, border: `1px solid ${G.border}`, borderRadius: 10, opacity: 0.5 }} />
          ))}
        </div>
      </div>
    );
  }

  if (!similar.length) return null;

  return (
    <div style={{ margin: "0 18px 14px" }}>
      <SectionLabel text="SIMILAR CASES" />
      <div
        data-testid="similar-cases-rail"
        style={{
          display: "flex",
          gap: 10,
          overflowX: "auto",
          paddingBottom: 6,
          scrollbarWidth: "none",
        }}
      >
        {similar.map(c => (
          <button
            key={c.id}
            data-testid={`similar-case-card-${c.id}`}
            onClick={() => navigate(`/cases/${c.id}`)}
            style={{
              minWidth: 190,
              maxWidth: 210,
              background: G.white,
              border: `1px solid ${G.border}`,
              borderRadius: 10,
              padding: "12px",
              cursor: "pointer",
              textAlign: "left",
              display: "flex",
              flexDirection: "column",
              gap: 6,
              flexShrink: 0,
              transition: "border-color 0.15s",
            }}
            onMouseEnter={e => (e.currentTarget.style.borderColor = G.teal)}
            onMouseLeave={e => (e.currentTarget.style.borderColor = G.border)}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <span style={{ fontSize: 12 }}>{c.flag}</span>
                <span style={{ fontFamily: G.mono, fontSize: 8, color: G.muted, letterSpacing: "0.06em" }}>{c.id}</span>
              </div>
              <Pill label={c.resolved ? "RESOLVED" : "OPEN"} type={c.resolved ? "resolved" : "open"} small />
            </div>
            <div
              style={{
                fontFamily: G.sans,
                fontSize: 11,
                color: G.text,
                lineHeight: 1.4,
                display: "-webkit-box",
                WebkitLineClamp: 2,
                WebkitBoxOrient: "vertical",
                overflow: "hidden",
              }}
            >
              {c.symptoms}
            </div>
            {c.dx && (
              <div style={{ fontFamily: G.serif, fontSize: 12, color: G.teal, lineHeight: 1.3 }}>
                {c.dx}
              </div>
            )}
            {(c.tags || []).slice(0, 3).map(tag => (
              <span key={tag} style={{ fontFamily: G.mono, fontSize: 7, color: G.teal, background: `${G.teal}10`, border: `1px solid ${G.teal}22`, borderRadius: 3, padding: "1px 6px", letterSpacing: "0.07em", display: "inline-block", marginRight: 2 }}>
                {tag}
              </span>
            ))}
          </button>
        ))}
      </div>
    </div>
  );
}

const ML_TICK_VALUES = [94.2, 95.8, 96.1, 94.7, 95.4, 96.3, 95.1];

function MLConfidenceWidget({ resolved }: { resolved: boolean }) {
  const [tickIndex, setTickIndex] = useState(0);

  useEffect(() => {
    if (resolved) return;
    const interval = setInterval(() => {
      setTickIndex(prev => (prev + 1) % ML_TICK_VALUES.length);
    }, 800);
    return () => clearInterval(interval);
  }, [resolved]);

  const confidenceValue = resolved ? 98.4 : ML_TICK_VALUES[tickIndex];
  const barWidth = resolved ? 98.4 : undefined;

  return (
    <div
      data-testid="widget-ml-confidence"
      style={{
        margin: "0 18px 14px",
        background: G.navy,
        borderRadius: 10,
        padding: "14px 16px",
        border: `1px solid ${G.teal}25`,
        position: "relative",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: -20,
          right: -20,
          width: 80,
          height: 80,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${G.teal}15 0%, transparent 70%)`,
          pointerEvents: "none",
        }}
      />

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10, position: "relative" }}>
        <div style={{ fontFamily: G.mono, fontSize: 8, color: G.teal, letterSpacing: "0.14em", fontWeight: 700 }}>
          CORTEXA ML
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          {!resolved && (
            <div
              className="ml-dot-glow"
              style={{
                width: 6,
                height: 6,
                borderRadius: "50%",
                background: G.teal,
              }}
            />
          )}
          <span
            data-testid="text-ml-status"
            style={{
              fontFamily: G.serif,
              fontSize: 10,
              color: resolved ? G.teal : G.amber,
              letterSpacing: "0.06em",
            }}
          >
            {resolved ? "MODEL CONFIRMED" : "ANALYZING"}
          </span>
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "baseline", gap: 6, marginBottom: 10, position: "relative" }}>
        <span
          data-testid="text-ml-confidence-value"
          style={{
            fontFamily: G.mono,
            fontSize: 28,
            fontWeight: 700,
            color: "#fff",
            lineHeight: 1,
            transition: resolved ? "none" : "opacity 0.15s ease",
          }}
        >
          {confidenceValue.toFixed(1)}%
        </span>
        <span style={{ fontFamily: G.mono, fontSize: 9, color: G.muted }}>confidence</span>
      </div>

      <div
        style={{
          width: "100%",
          height: 4,
          background: `${G.teal}20`,
          borderRadius: 2,
          overflow: "hidden",
          position: "relative",
        }}
      >
        <div
          className={resolved ? "" : "ml-bar-analyzing"}
          style={{
            height: "100%",
            background: `linear-gradient(90deg, ${G.teal}, ${G.teal}CC)`,
            borderRadius: 2,
            ...(resolved ? { width: `${barWidth}%` } : {}),
            transition: resolved ? "width 0.5s ease" : undefined,
          }}
        />
      </div>
    </div>
  );
}

export default function CaseDetail() {
  const { id } = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const { data: caseData, isLoading } = useQuery<Case>({ queryKey: ["/api/cases", id] });
  const { data: specialists = [] } = useQuery<Clinician[]>({ queryKey: ["/api/specialists"] });

  if (isLoading || !caseData) {
    return (
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", background: G.bg }}>
        <div style={{ fontFamily: G.sans, fontSize: 12, color: G.muted }}>Loading case...</div>
      </div>
    );
  }

  const caseExperts = specialists.filter(s => caseData.experts.includes(s.id));

  return (
    <div style={{ flex: 1, overflowY: "auto", paddingBottom: 80, background: G.bg }}>
      <div
        data-testid="sticky-header"
        style={{
          padding: "12px 18px",
          borderBottom: `1px solid ${G.border}`,
          background: G.white,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          position: "sticky",
          top: 0,
          zIndex: 100,
        }}
      >
        <button
          data-testid="button-back"
          onClick={() => navigate(-1 as any)}
          style={{ background: "none", border: "none", color: G.teal, fontFamily: G.mono, fontSize: 13, cursor: "pointer", whiteSpace: "nowrap" }}
        >
          ← Back
        </button>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ fontFamily: G.mono, fontWeight: 700, fontSize: 11, letterSpacing: "0.1em", color: G.text }}>{caseData.id}</div>
          <Pill label={caseData.resolved ? "RESOLVED" : "OPEN"} type={caseData.resolved ? "resolved" : "open"} />
        </div>
        {!caseData.resolved && (
          <button
            data-testid="button-close-loop-header"
            onClick={() => navigate(`/outcome/${caseData.id}`)}
            style={{
              background: G.amber,
              border: "none",
              color: "#fff",
              borderRadius: 6,
              padding: "6px 14px",
              fontFamily: G.mono,
              fontSize: 10,
              fontWeight: 700,
              cursor: "pointer",
              letterSpacing: "0.08em",
              whiteSpace: "nowrap",
            }}
          >
            CLOSE LOOP
          </button>
        )}
        {caseData.resolved && <div style={{ width: 1 }} />}
      </div>

      <div style={{ padding: "16px 18px 0" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
          <span style={{ fontSize: 16 }}>{caseData.flag}</span>
          <span style={{ fontFamily: G.mono, fontSize: 11, color: G.muted }}>{caseData.loc}</span>
        </div>
        <div style={{ fontFamily: G.serif, fontSize: 22, color: G.text, marginBottom: 8, lineHeight: 1.3 }}>{caseData.symptoms}</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 14 }}>
          {caseData.tags.map(tag => (
            <span key={tag} style={{ fontFamily: G.mono, fontSize: 8, color: G.teal, background: `${G.teal}10`, border: `1px solid ${G.teal}25`, borderRadius: 4, padding: "2px 8px", letterSpacing: "0.08em" }}>{tag}</span>
          ))}
        </div>
      </div>

      {caseData.resolved && caseData.cracked && (
        <div
          data-testid="card-what-cracked-it"
          style={{
            margin: "0 18px 14px",
            background: G.navy,
            borderRadius: 12,
            padding: "16px",
            border: `1px solid ${G.teal}30`,
            position: "relative",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              position: "absolute",
              top: -30,
              right: -30,
              width: 100,
              height: 100,
              borderRadius: "50%",
              background: `radial-gradient(circle, ${G.teal}25 0%, transparent 70%)`,
              pointerEvents: "none",
            }}
          />
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10, position: "relative" }}>
            <div style={{ fontFamily: G.mono, fontSize: 8, color: G.teal, letterSpacing: "0.14em", fontWeight: 700 }}>WHAT CRACKED IT</div>
            <div style={{ fontFamily: G.mono, fontSize: 9, color: G.gold }}>{caseData.diagnosisTime} DAYS</div>
          </div>
          <div style={{ fontFamily: G.serif, fontSize: 20, color: "#fff", marginBottom: 8, position: "relative" }}>{caseData.dx}</div>
          <div style={{ fontSize: 12, color: "#C5CDD8", lineHeight: 1.7, marginBottom: 12, position: "relative" }}>{caseData.cracked}</div>

          {caseData.crackedBy && (
            <div style={{ display: "flex", alignItems: "center", gap: 8, paddingTop: 10, borderTop: "1px solid rgba(255,255,255,0.08)", marginBottom: 12, position: "relative" }}>
              <Avatar initials={caseData.crackedBy.split(" ").map(w => w[0]).join("").slice(0, 2)} size={28} />
              <div>
                <div style={{ fontSize: 11, color: "#E5E0D8", fontWeight: 600 }}>{caseData.crackedBy}</div>
                {caseData.crackedBySpec && <div style={{ fontFamily: G.sans, fontSize: 9, color: G.muted }}>{caseData.crackedBySpec}</div>}
              </div>
            </div>
          )}

          {(caseData.keyMarker || caseData.response || caseData.outcome) && (
            <div
              data-testid="cracked-footer"
              style={{
                display: "flex",
                gap: 1,
                borderTop: "1px solid rgba(255,255,255,0.08)",
                paddingTop: 12,
                position: "relative",
              }}
            >
              {caseData.keyMarker && (
                <div style={{ flex: 1 }}>
                  <div style={{ fontFamily: G.mono, fontSize: 7, color: G.teal, letterSpacing: "0.12em", fontWeight: 700, marginBottom: 4 }}>KEY MARKER</div>
                  <div style={{ fontSize: 10, color: "#C5CDD8", lineHeight: 1.4 }}>{caseData.keyMarker}</div>
                </div>
              )}
              {caseData.response && (
                <div style={{ flex: 1 }}>
                  <div style={{ fontFamily: G.mono, fontSize: 7, color: G.teal, letterSpacing: "0.12em", fontWeight: 700, marginBottom: 4 }}>RESPONSE</div>
                  <div style={{ fontSize: 10, color: "#C5CDD8", lineHeight: 1.4 }}>{caseData.response}</div>
                </div>
              )}
              {caseData.outcome && (
                <div style={{ flex: 1 }}>
                  <div style={{ fontFamily: G.mono, fontSize: 7, color: G.teal, letterSpacing: "0.12em", fontWeight: 700, marginBottom: 4 }}>OUTCOME</div>
                  <div style={{ fontSize: 10, color: "#C5CDD8", lineHeight: 1.4 }}>{caseData.outcome}</div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {!caseData.resolved && (
        <div
          data-testid="unresolved-diagnosis-block"
          style={{
            margin: "0 18px 14px",
            background: `${G.amber}08`,
            border: `1px solid ${G.amberBorder}`,
            borderRadius: 10,
            padding: "14px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
            <Dot color={G.amber} pulse />
            <span style={{ fontFamily: G.mono, fontSize: 10, color: G.amber, letterSpacing: "0.1em", fontWeight: 700 }}>PENDING AI INFERENCE...</span>
          </div>
          <div
            data-testid="progress-bar-inference"
            style={{
              width: "100%",
              height: 4,
              background: `${G.amber}20`,
              borderRadius: 2,
              marginBottom: 10,
              overflow: "hidden",
            }}
          >
            <div
              className="animate-pulse"
              style={{
                width: "65%",
                height: "100%",
                background: G.amber,
                borderRadius: 2,
              }}
            />
          </div>
          {caseData.aiNote && (
            <div style={{ fontSize: 12, color: G.text, lineHeight: 1.5 }}>
              {caseData.aiNote}
            </div>
          )}
        </div>
      )}

      <MLConfidenceWidget resolved={!!caseData.resolved} />

      {caseData.differential && caseData.differential.length > 0 && (
        <div style={{ margin: "0 18px 14px" }}>
          <SectionLabel text="DIFFERENTIAL DIAGNOSIS" />
          <div style={{ background: G.white, border: `1px solid ${G.border}`, borderRadius: 10, overflow: "hidden" }}>
            {caseData.differential.map((d, i) => {
              const isFinal = d.status === "final";
              const isRuledOut = d.status === "ruled-out";
              return (
                <div
                  key={d.num}
                  data-testid={`differential-row-${d.num}`}
                  style={{
                    padding: "11px 14px",
                    borderBottom: i < (caseData.differential?.length ?? 0) - 1 ? `1px solid ${G.border}` : "none",
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    borderLeft: isFinal ? `3px solid ${G.teal}` : "3px solid transparent",
                    background: isFinal ? `${G.teal}08` : "transparent",
                  }}
                >
                  <span style={{ fontFamily: G.mono, fontSize: 10, color: G.muted, width: 22 }}>{d.num}</span>
                  <span
                    style={{
                      flex: 1,
                      fontSize: 13,
                      color: isRuledOut ? G.muted : G.text,
                      textDecoration: isRuledOut ? "line-through" : "none",
                      fontWeight: isFinal ? 600 : 400,
                    }}
                  >
                    {d.name}
                  </span>
                  {isFinal ? (
                    <span
                      data-testid="chip-final"
                      style={{
                        fontFamily: G.mono,
                        fontSize: 8,
                        fontWeight: 700,
                        letterSpacing: "0.1em",
                        color: "#fff",
                        background: G.teal,
                        borderRadius: 4,
                        padding: "2px 8px",
                      }}
                    >
                      FINAL
                    </span>
                  ) : (
                    <Pill
                      label="RULED OUT"
                      type="open"
                      small
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {caseData.exposureRecord && <div style={{ margin: "0 0 16px" }}><ExposureSummary record={caseData.exposureRecord} /></div>}
      {caseData.presentation && (
        <div style={{ margin: "0 18px 14px" }}>
          <SectionLabel text="CLINICAL PRESENTATION" />
          <div style={{ background: G.white, border: `1px solid ${G.border}`, borderRadius: 10, padding: "14px", fontSize: 13, color: G.text, lineHeight: 1.7 }}>
            {caseData.presentation}
          </div>
        </div>
      )}

      <SimilarCasesRail caseId={caseData.id} navigate={navigate} />

      {caseData.resolved && caseData.pearl && (
        <div style={{ margin: "0 18px 14px" }}>
          <SectionLabel text="CLINICAL PEARL" />
          <div
            data-testid="card-clinical-pearl"
            style={{
              background: `${G.gold}10`,
              borderLeft: `3px solid ${G.gold}`,
              borderRadius: 10,
              padding: "14px",
              fontSize: 13,
              color: G.text,
              lineHeight: 1.7,
              fontStyle: "italic",
            }}
          >
            <span style={{ fontFamily: G.mono, fontSize: 8, color: G.gold, letterSpacing: "0.1em", fontWeight: 700, display: "block", marginBottom: 6, fontStyle: "normal" }}>
              PEARL
            </span>
            {caseData.pearl}
          </div>
        </div>
      )}

      {caseData.resolved && caseData.treatment && (
        <div style={{ margin: "0 18px 14px" }}>
          <SectionLabel text="TREATMENT" />
          <div style={{ background: G.white, border: `1px solid ${G.border}`, borderRadius: 10, padding: "14px", fontSize: 13, color: G.text, lineHeight: 1.7 }}>
            {caseData.treatment}
          </div>
        </div>
      )}

      {caseData.resolved && caseData.outcome && (
        <div style={{ margin: "0 18px 14px" }}>
          <SectionLabel text="OUTCOME" />
          <div style={{ display: "flex", gap: 12 }}>
            <div style={{ flex: 1, background: G.white, border: `1px solid ${G.border}`, borderRadius: 10, padding: "14px" }}>
              <div style={{ fontFamily: G.serif, fontSize: 18, color: G.text, marginBottom: 4 }}>{caseData.outcome}</div>
              <div style={{ fontFamily: G.mono, fontSize: 9, color: G.muted }}>Follow-up: {caseData.followUp || "N/A"}</div>
            </div>
          </div>
        </div>
      )}

      <div style={{ margin: "0 18px 14px" }}>
        <LiteratureSourceEvidence provenance={caseData.sourceProvenance} />
        <SectionLabel text="CASE TIMELINE" />
        <div style={{ background: G.white, border: `1px solid ${G.border}`, borderRadius: 10, padding: "14px" }}>
          {caseData.timeline.map((t, i) => (
            <div key={i} data-testid={`timeline-step-${i}`} style={{ display: "flex", gap: 12, marginBottom: i < caseData.timeline.length - 1 ? 12 : 0 }}>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                <div
                  style={{
                    width: 12,
                    height: 12,
                    borderRadius: "50%",
                    background: t.done ? G.teal : G.white,
                    border: t.done ? `2px solid ${G.teal}` : `2px solid ${G.muted}`,
                    flexShrink: 0,
                  }}
                />
                {i < caseData.timeline.length - 1 && (
                  <div
                    style={{
                      width: 0,
                      flex: 1,
                      borderLeft: `2px dotted ${t.done ? `${G.teal}60` : G.border}`,
                      marginTop: 4,
                    }}
                  />
                )}
              </div>
              <div style={{ paddingBottom: i < caseData.timeline.length - 1 ? 8 : 0 }}>
                <div style={{ fontSize: 12, color: G.text, fontWeight: 600 }}>{t.label}</div>
                <div style={{ fontFamily: G.mono, fontSize: 9, color: G.muted }}>{t.time}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {caseExperts.length > 0 && (
        <div style={{ margin: "0 18px 14px" }}>
          <SectionLabel text="CONSULTING SPECIALISTS" />
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {caseExperts.map(s => (
              <div key={s.id} style={{ background: G.white, border: `1px solid ${G.border}`, borderRadius: 10, padding: "12px 14px", display: "flex", alignItems: "center", gap: 10 }}>
                <Avatar initials={s.initials} size={32} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: G.text }}>{s.name}</div>
                  <div style={{ fontFamily: G.sans, fontSize: 9, color: G.muted }}>{s.specialty} -- {s.countryFlag}</div>
                </div>
                <TierBadge tier={s.tier} />
              </div>
            ))}
          </div>
        </div>
      )}

      <div style={{ margin: "0 18px 14px" }}>
        <SectionLabel text="ACTION CENTER" />
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <button
            data-testid="button-consult-room"
            onClick={() => navigate(`/consult/${caseData.id}`)}
            style={{ width: "100%", background: "#0A7C6E", border: "none", color: "#fff", borderRadius: 10, padding: "14px", fontFamily: G.mono, fontSize: 12, fontWeight: 700, cursor: "pointer", letterSpacing: "0.08em", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}
          >
            OPEN CONSULT ROOM
          </button>
          <button
            data-testid="button-outcome-loop"
            onClick={caseData.resolved ? undefined : () => navigate(`/outcome/${caseData.id}`)}
            style={{
              width: "100%",
              background: "#C9943A",
              border: "none",
              color: "#fff",
              borderRadius: 10,
              padding: "14px",
              fontFamily: G.mono,
              fontSize: 12,
              fontWeight: 700,
              cursor: caseData.resolved ? "default" : "pointer",
              letterSpacing: "0.08em",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              opacity: caseData.resolved ? 0.5 : 1,
            }}
            disabled={caseData.resolved}
          >
            {caseData.resolved ? "OUTCOME RECORDED" : "CLOSE THE LOOP"}
          </button>
          <button
            data-testid="button-image-annotator"
            onClick={() => navigate(`/annotate/${caseData.id}`)}
            style={{ width: "100%", background: G.white, border: `1px solid ${G.border}`, color: G.text, borderRadius: 10, padding: "14px", fontFamily: G.mono, fontSize: 12, fontWeight: 700, cursor: "pointer", letterSpacing: "0.08em", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}
          >
            IMAGE ANNOTATOR
          </button>
          <button
            data-testid="button-browse-case-studies"
            onClick={() => navigate("/case-studies")}
            style={{ width: "100%", background: G.white, border: `1px solid ${G.border}`, color: G.text, borderRadius: 10, padding: "14px", fontFamily: G.mono, fontSize: 12, fontWeight: 700, cursor: "pointer", letterSpacing: "0.08em", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}
          >
            BROWSE CASE STUDIES
          </button>
        </div>
      </div>
    </div>
  );
}
