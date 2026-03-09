import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { G } from "@/lib/constants";
import type { Alert, Case } from "@shared/schema";

export default function Notifications() {
  const [, navigate] = useLocation();
  const { data: alerts = [] } = useQuery<Alert[]>({ queryKey: ["/api/alerts"] });
  const { data: cases = [] } = useQuery<Case[]>({ queryKey: ["/api/cases"] });

  const extraNotifs = [
    { id: "N-001", type: "outcome", title: "Outcome Submitted -- SY-9284", sub: "Wilson Disease confirmed + 1000 pts", ago: "3h", emoji: "OK" },
    { id: "N-002", type: "tier", title: "Tier Promotion Available", sub: "You've reached 10+ consults — Consultant tier unlocked", ago: "1d", emoji: "◈" },
    { id: "N-003", type: "study", title: "New Case Study Published", sub: "PFAPA Syndrome in Adult -- Dr. Al-Rashidi, Saudi Arabia", ago: "2d", emoji: "CS" },
  ];

  return (
    <div style={{ flex: 1, overflowY: "auto", paddingBottom: 80, background: G.bg }}>
      <div style={{ padding: "12px 18px", borderBottom: `1px solid ${G.border}`, background: G.white, display: "flex", alignItems: "center", gap: 12 }}>
        <button data-testid="button-back-notifs" onClick={() => navigate("/")} style={{ background: "none", border: "none", color: G.teal, fontFamily: G.mono, fontSize: 13, cursor: "pointer" }}>← Back</button>
        <div>
          <div style={{ fontFamily: G.mono, fontWeight: 700, fontSize: 13, letterSpacing: "0.1em", color: G.text }}>NOTIFICATIONS</div>
          <div style={{ fontFamily: G.mono, fontSize: 9, color: G.muted, letterSpacing: "0.08em" }}>{alerts.length + extraNotifs.length} alerts</div>
        </div>
      </div>

      <div style={{ padding: "14px 18px 0" }}>
        <div style={{ fontFamily: G.mono, fontSize: 8, color: G.muted, letterSpacing: "0.12em", fontWeight: 700, marginBottom: 10 }}>MATCH ALERTS</div>
        {alerts.map((a, i) => (
          <div
            key={a.id}
            data-testid={`notif-alert-${a.id}`}
            onClick={() => {
              const c = cases.find(ca => ca.id === a.caseId);
              if (c) navigate(`/case/${c.id}`);
            }}
            className="animate-fade-up"
            style={{
              padding: "12px 14px",
              background: G.white,
              border: `1px solid ${a.type === "seen_this" ? G.amberBorder : G.border}`,
              borderRadius: 9,
              display: "flex",
              gap: 12,
              alignItems: "center",
              marginBottom: 8,
              cursor: "pointer",
              transition: "background 0.12s",
              animationDelay: `${i * 0.05}s`,
            }}
          >
            <div style={{ flexShrink: 0, textAlign: "center", minWidth: 36 }}>
              {a.type === "seen_this" ? <div style={{ fontFamily: G.mono, fontSize: 12, color: G.amber, fontWeight: 700 }}>EYE</div>
                : a.type === "cold_sweep" ? <div style={{ fontFamily: G.mono, fontSize: 12, color: G.teal, fontWeight: 700 }}>CSW</div>
                : <>
                    <div style={{ fontFamily: G.serif, fontSize: 20, color: (a.conf ?? 0) >= 90 ? G.teal : G.amber, lineHeight: 1 }}>{a.conf}%</div>
                    <div style={{ fontFamily: G.mono, fontSize: 7, color: G.muted }}>CONF</div>
                  </>
              }
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              {a.type === "seen_this" ? (
                <>
                  <div style={{ fontFamily: G.mono, fontSize: 9, color: G.muted, marginBottom: 2 }}>I'VE SEEN THIS — <span style={{ color: G.amber }}>{a.docName}</span> · {a.ago} ago</div>
                  <div style={{ fontSize: 13, color: G.text, fontWeight: 600 }}>Flagged {a.caseId}</div>
                </>
              ) : a.type === "cold_sweep" ? (
                <>
                  <div style={{ fontFamily: G.mono, fontSize: 9, color: G.muted, marginBottom: 2 }}>COLD CASE SWEEP · {a.ago} ago</div>
                  <div style={{ fontSize: 13, color: G.text, fontWeight: 600 }}>Retroactive match for {a.caseId}</div>
                </>
              ) : (
                <>
                  <div style={{ fontFamily: G.mono, fontSize: 9, color: G.muted, marginBottom: 2 }}>MATCH: <span style={{ color: G.teal }}>{a.id}</span> · {a.flag} {a.loc} · {a.ago} ago</div>
                  <div style={{ fontSize: 13, color: G.text, fontWeight: 600 }}>{a.dx}</div>
                </>
              )}
            </div>
            <span style={{ color: G.teal, fontSize: 14 }}>→</span>
          </div>
        ))}

        <div style={{ fontFamily: G.mono, fontSize: 8, color: G.muted, letterSpacing: "0.12em", fontWeight: 700, marginBottom: 10, marginTop: 18 }}>ACTIVITY</div>
        {extraNotifs.map((n, i) => (
          <div
            key={n.id}
            data-testid={`notif-activity-${n.id}`}
            className="animate-fade-up"
            style={{
              padding: "12px 14px",
              background: G.white,
              border: `1px solid ${n.type === "tier" ? `${G.gold}40` : G.border}`,
              borderRadius: 9,
              display: "flex",
              gap: 12,
              alignItems: "center",
              marginBottom: 8,
              animationDelay: `${0.2 + i * 0.05}s`,
            }}
          >
            <div style={{ width: 36, height: 36, borderRadius: 9, background: n.type === "outcome" ? G.greenBg : n.type === "tier" ? `${G.gold}15` : `${G.teal}10`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, flexShrink: 0 }}>
              {n.emoji}
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 13, color: G.text, fontWeight: 600, marginBottom: 2 }}>{n.title}</div>
              <div style={{ fontSize: 11, color: G.muted }}>{n.sub}</div>
            </div>
            <div style={{ fontFamily: G.mono, fontSize: 9, color: G.muted, flexShrink: 0 }}>{n.ago}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
