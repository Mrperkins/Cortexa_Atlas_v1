import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { G } from "@/lib/constants";
import { ChevronRight, Eye, Snowflake, GitMerge, Trophy, BookOpen, CheckCircle } from "lucide-react";
import type { Alert, Case } from "@shared/schema";

function IconBlock({ bg, children }: { bg: string; children: React.ReactNode }) {
  return (
    <div
      style={{
        width: 38,
        height: 38,
        borderRadius: 9,
        background: bg,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      {children}
    </div>
  );
}

function NotifCard({
  testId,
  iconBlock,
  typeLabel,
  typeLabelColor,
  timestamp,
  title,
  subtitle,
  subtitleColor,
  borderColor,
  onClick,
  delay = 0,
}: {
  testId: string;
  iconBlock: React.ReactNode;
  typeLabel: string;
  typeLabelColor: string;
  timestamp: string;
  title: string;
  subtitle: string;
  subtitleColor?: string;
  borderColor?: string;
  onClick?: () => void;
  delay?: number;
}) {
  return (
    <div
      data-testid={testId}
      onClick={onClick}
      className="animate-fade-up"
      style={{
        padding: "12px 14px",
        background: G.white,
        border: `1px solid ${borderColor || G.border}`,
        borderRadius: 9,
        display: "flex",
        gap: 12,
        alignItems: "center",
        marginBottom: 8,
        cursor: onClick ? "pointer" : "default",
        transition: "background 0.12s",
        animationDelay: `${delay}s`,
      }}
    >
      {iconBlock}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 3 }}>
          <div style={{ fontFamily: G.mono, fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", color: typeLabelColor }}>
            {typeLabel}
          </div>
          <div style={{ fontFamily: G.mono, fontSize: 9, color: G.muted, flexShrink: 0 }}>
            {timestamp}
          </div>
        </div>
        <div style={{ fontFamily: G.sans, fontSize: 13, fontWeight: 700, color: G.text, marginBottom: 2, lineHeight: 1.3 }}>
          {title}
        </div>
        <div style={{ fontFamily: G.mono, fontSize: 10, color: subtitleColor || G.muted, lineHeight: 1.3 }}>
          {subtitle}
        </div>
      </div>
      <ChevronRight size={16} color={G.muted} style={{ flexShrink: 0 }} />
    </div>
  );
}

export default function Notifications() {
  const [, navigate] = useLocation();
  const { data: alerts = [] } = useQuery<Alert[]>({ queryKey: ["/api/alerts"] });
  const { data: cases = [] } = useQuery<Case[]>({ queryKey: ["/api/cases"] });

  const activityNotifs = [
    {
      id: "N-001",
      type: "outcome",
      typeLabel: "OUTCOME CONFIRMED",
      typeLabelColor: G.green,
      title: "Outcome Submitted — SY-9284",
      subtitle: "Wilson Disease confirmed · +1,000 pts awarded",
      subtitleColor: G.green,
      ago: "3h ago",
      bg: G.greenBg,
      icon: <CheckCircle size={18} color={G.green} />,
      borderColor: `${G.green}30`,
    },
    {
      id: "N-002",
      type: "tier",
      typeLabel: "TIER PROMOTION",
      typeLabelColor: G.gold,
      title: "Tier Promotion Available",
      subtitle: "10+ consults reached · Consultant tier unlocked",
      subtitleColor: G.gold,
      ago: "1d ago",
      bg: `${G.gold}18`,
      icon: <Trophy size={18} color={G.gold} />,
      borderColor: `${G.gold}40`,
    },
    {
      id: "N-003",
      type: "study",
      typeLabel: "NEW CASE STUDY",
      typeLabelColor: G.teal,
      title: "New Case Study Published",
      subtitle: "PFAPA Syndrome in Adult · Dr. Al-Rashidi, Saudi Arabia",
      subtitleColor: G.teal,
      ago: "2d ago",
      bg: `${G.teal}15`,
      icon: <BookOpen size={18} color={G.teal} />,
      borderColor: G.border,
    },
  ];

  function getAlertIconBlock(a: Alert) {
    if (a.type === "seen_this") {
      return (
        <IconBlock bg={`${G.amber}20`}>
          <Eye size={18} color={G.amber} />
        </IconBlock>
      );
    }
    if (a.type === "cold_sweep") {
      return (
        <IconBlock bg={`${G.cyan}20`}>
          <Snowflake size={18} color={G.cyan} />
        </IconBlock>
      );
    }
    return (
      <IconBlock bg={`${G.teal}15`}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontFamily: G.serif, fontSize: 16, color: (a.conf ?? 0) >= 90 ? G.teal : G.amber, lineHeight: 1, fontWeight: 700 }}>
            {a.conf}%
          </div>
        </div>
      </IconBlock>
    );
  }

  function getAlertTypeLabel(a: Alert) {
    if (a.type === "seen_this") return "I'VE SEEN THIS";
    if (a.type === "cold_sweep") return "COLD CASE SWEEP";
    return "MATCH ALERT";
  }

  function getAlertTypeLabelColor(a: Alert) {
    if (a.type === "seen_this") return G.amber;
    if (a.type === "cold_sweep") return G.cyan;
    return G.teal;
  }

  function getAlertTitle(a: Alert) {
    if (a.type === "seen_this") return `Flagged by ${a.docName || "clinician"} — ${a.caseId}`;
    if (a.type === "cold_sweep") return `Retroactive match for ${a.caseId}`;
    return a.dx || `Match found — ${a.caseId}`;
  }

  function getAlertSubtitle(a: Alert) {
    if (a.type === "seen_this") return `Pattern recognition flag · ${a.caseId}`;
    if (a.type === "cold_sweep") return `Vector similarity detected · ${a.loc}`;
    return `${a.flag} ${a.loc} · ${a.id}`;
  }

  function getAlertBorderColor(a: Alert) {
    if (a.type === "seen_this") return G.amberBorder;
    if (a.type === "cold_sweep") return `${G.cyan}30`;
    return G.border;
  }

  return (
    <div style={{ flex: 1, overflowY: "auto", paddingBottom: 80, background: G.bg }}>
      <div style={{ padding: "12px 18px", borderBottom: `1px solid ${G.border}`, background: G.white, display: "flex", alignItems: "center", gap: 12 }}>
        <button data-testid="button-back-notifs" onClick={() => navigate("/")} style={{ background: "none", border: "none", color: G.teal, fontFamily: G.mono, fontSize: 13, cursor: "pointer" }}>
          ← Back
        </button>
        <div>
          <div style={{ fontFamily: G.mono, fontWeight: 700, fontSize: 13, letterSpacing: "0.1em", color: G.text }}>NOTIFICATIONS</div>
          <div style={{ fontFamily: G.mono, fontSize: 9, color: G.muted, letterSpacing: "0.08em" }}>
            {alerts.length + activityNotifs.length} alerts
          </div>
        </div>
      </div>

      <div style={{ padding: "14px 18px 0" }}>
        <div style={{ fontFamily: G.mono, fontSize: 8, color: G.muted, letterSpacing: "0.12em", fontWeight: 700, marginBottom: 10 }}>
          MATCH ALERTS
        </div>
        {alerts.map((a, i) => (
          <NotifCard
            key={a.id}
            testId={`notif-alert-${a.id}`}
            iconBlock={getAlertIconBlock(a)}
            typeLabel={getAlertTypeLabel(a)}
            typeLabelColor={getAlertTypeLabelColor(a)}
            timestamp={`${a.ago} ago`}
            title={getAlertTitle(a)}
            subtitle={getAlertSubtitle(a)}
            subtitleColor={getAlertTypeLabelColor(a)}
            borderColor={getAlertBorderColor(a)}
            delay={i * 0.05}
            onClick={() => {
              const c = cases.find(ca => ca.id === a.caseId);
              if (c) navigate(`/case/${c.id}`);
            }}
          />
        ))}

        <div style={{ fontFamily: G.mono, fontSize: 8, color: G.muted, letterSpacing: "0.12em", fontWeight: 700, marginBottom: 10, marginTop: 18 }}>
          ACTIVITY
        </div>
        {activityNotifs.map((n, i) => (
          <NotifCard
            key={n.id}
            testId={`notif-activity-${n.id}`}
            iconBlock={<IconBlock bg={n.bg}>{n.icon}</IconBlock>}
            typeLabel={n.typeLabel}
            typeLabelColor={n.typeLabelColor}
            timestamp={n.ago}
            title={n.title}
            subtitle={n.subtitle}
            subtitleColor={n.subtitleColor}
            borderColor={n.borderColor}
            delay={0.2 + i * 0.05}
          />
        ))}
      </div>
    </div>
  );
}
