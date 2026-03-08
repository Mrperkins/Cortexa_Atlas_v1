import { useQuery } from "@tanstack/react-query";
import { useLocation, useParams } from "wouter";
import { G } from "@/lib/constants";
import { Pill, Avatar, TierBadge, SectionLabel } from "@/components/syndex-ui";
import type { Case, Clinician } from "@shared/schema";

export default function CaseDetail() {
  const { id } = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const { data: caseData, isLoading } = useQuery<Case>({ queryKey: ["/api/cases", id] });
  const { data: specialists = [] } = useQuery<Clinician[]>({ queryKey: ["/api/specialists"] });

  if (isLoading || !caseData) {
    return (
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", background: G.bg }}>
        <div style={{ fontFamily: G.mono, fontSize: 12, color: G.muted }}>Loading case...</div>
      </div>
    );
  }

  const caseExperts = specialists.filter(s => caseData.experts.includes(s.id));

  return (
    <div style={{ flex: 1, overflowY: "auto", paddingBottom: 80, background: G.bg }}>
      <div style={{ padding: "12px 18px", borderBottom: `1px solid ${G.border}`, background: G.white, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <button data-testid="button-back" onClick={() => navigate(-1 as any)} style={{ background: "none", border: "none", color: G.teal, fontFamily: G.mono, fontSize: 13, cursor: "pointer" }}>← Back</button>
        <div style={{ fontFamily: G.mono, fontWeight: 700, fontSize: 11, letterSpacing: "0.1em", color: G.text }}>{caseData.id}</div>
        <Pill label={caseData.resolved ? "RESOLVED" : "OPEN"} type={caseData.resolved ? "resolved" : "open"} />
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
        <div style={{ margin: "0 18px 14px", background: G.navy, borderRadius: 12, padding: "16px", border: `1px solid ${G.teal}30` }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <div style={{ fontFamily: G.mono, fontSize: 8, color: G.teal, letterSpacing: "0.14em", fontWeight: 700 }}>⚡ WHAT CRACKED IT</div>
            <div style={{ fontFamily: G.mono, fontSize: 9, color: G.gold }}>{caseData.diagnosisTime} DAYS</div>
          </div>
          <div style={{ fontFamily: G.serif, fontSize: 20, color: "#fff", marginBottom: 8 }}>{caseData.dx}</div>
          <div style={{ fontSize: 12, color: "#C5CDD8", lineHeight: 1.7, marginBottom: 12 }}>{caseData.cracked}</div>
          {caseData.crackedBy && (
            <div style={{ display: "flex", alignItems: "center", gap: 8, paddingTop: 10, borderTop: "1px solid rgba(255,255,255,0.08)" }}>
              <Avatar initials={caseData.crackedBy.split(" ").map(w => w[0]).join("").slice(0, 2)} size={28} />
              <div>
                <div style={{ fontSize: 11, color: "#E5E0D8", fontWeight: 600 }}>{caseData.crackedBy}</div>
                {caseData.crackedBySpec && <div style={{ fontFamily: G.mono, fontSize: 9, color: G.muted }}>{caseData.crackedBySpec}</div>}
              </div>
            </div>
          )}
        </div>
      )}

      {!caseData.resolved && caseData.aiNote && (
        <div style={{ margin: "0 18px 14px", background: `${G.amber}08`, border: `1px solid ${G.amberBorder}`, borderRadius: 10, padding: "12px 14px", display: "flex", gap: 10, alignItems: "flex-start" }}>
          <span style={{ fontSize: 18 }}>◎</span>
          <div>
            <div style={{ fontFamily: G.mono, fontSize: 8, color: G.amber, letterSpacing: "0.1em", fontWeight: 700, marginBottom: 4 }}>AI MATCH STATUS</div>
            <div style={{ fontSize: 12, color: G.text, lineHeight: 1.5 }}>{caseData.aiNote}</div>
          </div>
        </div>
      )}

      {caseData.differential && caseData.differential.length > 0 && (
        <div style={{ margin: "0 18px 14px" }}>
          <SectionLabel text="DIFFERENTIAL DIAGNOSIS" />
          <div style={{ background: G.white, border: `1px solid ${G.border}`, borderRadius: 10, overflow: "hidden" }}>
            {caseData.differential.map((d, i) => (
              <div key={d.num} style={{ padding: "11px 14px", borderBottom: i < (caseData.differential?.length ?? 0) - 1 ? `1px solid ${G.border}` : "none", display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ fontFamily: G.mono, fontSize: 10, color: G.muted, width: 22 }}>{d.num}</span>
                <span style={{ flex: 1, fontSize: 13, color: G.text }}>{d.name}</span>
                <Pill
                  label={d.status === "final" ? "FINAL DX" : "RULED OUT"}
                  type={d.status === "final" ? "teal" : "open"}
                  small
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {caseData.presentation && (
        <div style={{ margin: "0 18px 14px" }}>
          <SectionLabel text="CLINICAL PRESENTATION" />
          <div style={{ background: G.white, border: `1px solid ${G.border}`, borderRadius: 10, padding: "14px", fontSize: 13, color: G.text, lineHeight: 1.7 }}>
            {caseData.presentation}
          </div>
        </div>
      )}

      {caseData.resolved && caseData.pearl && (
        <div style={{ margin: "0 18px 14px" }}>
          <SectionLabel text="CLINICAL PEARL" />
          <div style={{ background: `${G.gold}08`, border: `1px solid ${G.gold}30`, borderRadius: 10, padding: "14px", fontSize: 13, color: G.text, lineHeight: 1.7, fontStyle: "italic" }}>
            💡 {caseData.pearl}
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
        <SectionLabel text="CASE TIMELINE" />
        <div style={{ background: G.white, border: `1px solid ${G.border}`, borderRadius: 10, padding: "14px" }}>
          {caseData.timeline.map((t, i) => (
            <div key={i} style={{ display: "flex", gap: 12, marginBottom: i < caseData.timeline.length - 1 ? 12 : 0 }}>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                <div style={{ width: 10, height: 10, borderRadius: "50%", background: t.done ? G.teal : G.border, border: t.done ? "none" : `2px solid ${G.muted}`, flexShrink: 0 }} />
                {i < caseData.timeline.length - 1 && <div style={{ width: 2, flex: 1, background: t.done ? `${G.teal}40` : G.border, marginTop: 4 }} />}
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
                  <div style={{ fontFamily: G.mono, fontSize: 9, color: G.muted }}>{s.specialty} · {s.countryFlag}</div>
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
          {!caseData.resolved && (
            <button
              data-testid="button-consult-room"
              onClick={() => navigate(`/consult/${caseData.id}`)}
              style={{ width: "100%", background: G.navy, border: "none", color: "#fff", borderRadius: 10, padding: "14px", fontFamily: G.mono, fontSize: 12, fontWeight: 700, cursor: "pointer", letterSpacing: "0.08em", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}
            >
              💬 OPEN CONSULT ROOM
            </button>
          )}
          {!caseData.resolved && (
            <button
              data-testid="button-outcome-loop"
              onClick={() => navigate(`/outcome/${caseData.id}`)}
              style={{ width: "100%", background: G.white, border: `1px solid ${G.teal}`, color: G.teal, borderRadius: 10, padding: "14px", fontFamily: G.mono, fontSize: 12, fontWeight: 700, cursor: "pointer", letterSpacing: "0.08em", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}
            >
              ✓ CLOSE OUTCOME LOOP
            </button>
          )}
          <button
            data-testid="button-image-annotator"
            onClick={() => navigate(`/annotate/${caseData.id}`)}
            style={{ width: "100%", background: G.white, border: `1px solid ${G.border}`, color: G.text, borderRadius: 10, padding: "14px", fontFamily: G.mono, fontSize: 12, fontWeight: 700, cursor: "pointer", letterSpacing: "0.08em", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}
          >
            🔬 IMAGE ANNOTATOR
          </button>
        </div>
      </div>
    </div>
  );
}
