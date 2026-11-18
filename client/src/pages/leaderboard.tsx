import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { G } from "@/lib/constants";
import { Avatar, TierBadge } from "@/components/syndex-ui";
import { TIER_INFO } from "@/lib/constants";
import type { LeaderboardEntry } from "@shared/schema";

const MEDAL_COLORS: Record<number, { rank: string; avatarBg: string; avatarColor: string; border: string; stat: string }> = {
  1: { rank: G.gold, avatarBg: `${G.gold}30`, avatarColor: G.gold, border: G.gold, stat: G.gold },
  2: { rank: "#94A3B8", avatarBg: G.navy, avatarColor: "#94A3B8", border: G.border, stat: G.text },
  3: { rank: "#CD7F32", avatarBg: G.navy, avatarColor: "#CD7F32", border: G.border, stat: G.text },
};

function getMedalStyle(rank: number) {
  return MEDAL_COLORS[rank] || { rank: G.muted, avatarBg: G.navy, avatarColor: G.teal, border: G.border, stat: G.text };
}

export default function Leaderboard() {
  const [tab, setTab] = useState("diagnostic");
  const tabs = [
    { id: "diagnostic", label: "DIAGNOSTIC" },
    { id: "responder", label: "RESPONDER" },
    { id: "regional", label: "REGIONAL" },
  ];

  const { data = [] } = useQuery<LeaderboardEntry[]>({
    queryKey: ["/api/leaderboard", tab],
  });

  return (
    <div style={{ flex: 1, overflowY: "auto", paddingBottom: 80, background: G.bg }}>
      <div style={{ background: G.white, borderBottom: `1px solid ${G.border}`, padding: "14px 18px" }}>
        <div style={{ fontFamily: G.mono, fontWeight: 700, fontSize: 13, letterSpacing: "0.1em", color: G.text }}>REPUTATION RANKS</div>
        <div style={{ fontFamily: G.sans, fontSize: 9, color: G.muted, marginTop: 2 }}>Raw points never shown publicly -- Tier badge only</div>
      </div>

      <div style={{ display: "flex", gap: 0, borderBottom: `1px solid ${G.border}`, background: G.white }}>
        {tabs.map(t => (
          <button
            key={t.id}
            data-testid={`tab-${t.id}`}
            onClick={() => setTab(t.id)}
            style={{
              flex: 1,
              background: "none",
              border: "none",
              borderBottom: `2px solid ${tab === t.id ? G.teal : "transparent"}`,
              color: tab === t.id ? G.teal : G.muted,
              padding: "10px 0",
              fontFamily: G.mono,
              fontSize: 10,
              fontWeight: 700,
              cursor: "pointer",
              letterSpacing: "0.08em",
              transition: "all 0.15s",
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div style={{ padding: "14px 18px 0" }}>
        {tab === "responder" && (
          <div role="status" style={{ padding: "14px", color: G.muted, fontSize: 13 }}>
            Response-time rankings are unavailable while verified response records are being established.
          </div>
        )}
        {(tab === "responder" ? [] : data).map((d, i) => {
          const medal = getMedalStyle(d.rank);
          const isTop3 = d.rank <= 3;
          return (
            <div
              key={d.name}
              data-testid={`leaderboard-entry-${d.rank}`}
              className="animate-fade-up"
              style={{
                background: G.white,
                border: `${d.rank === 1 ? "2px" : "1px"} solid ${medal.border}`,
                borderRadius: 10,
                padding: "14px",
                marginBottom: 8,
                display: "flex",
                gap: 12,
                alignItems: "center",
                animationDelay: `${i * 0.05}s`,
                ...(d.rank === 1 ? { boxShadow: `0 2px 12px ${G.gold}18` } : {}),
              }}
            >
              <div
                data-testid={`rank-number-${d.rank}`}
                style={{
                  fontFamily: G.serif,
                  fontSize: d.rank === 1 ? 36 : d.rank === 2 ? 28 : d.rank === 3 ? 24 : 20,
                  color: medal.rank,
                  lineHeight: 1,
                  width: 36,
                  textAlign: "center",
                  flexShrink: 0,
                  fontWeight: isTop3 ? 700 : 400,
                }}
              >
                {d.rank}
              </div>
              <Avatar
                initials={d.initials}
                size={38}
                bg={medal.avatarBg}
                color={medal.avatarColor}
              />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: G.text, marginBottom: 2 }}>{d.name}</div>
                <div style={{ fontFamily: G.sans, fontSize: 9, color: G.muted, marginBottom: 4 }}>{d.spec} -- {d.country}</div>
                <TierBadge tier={d.tier} />
              </div>
              <div style={{ textAlign: "right", flexShrink: 0 }}>
                <div
                  data-testid={`stat-value-${d.rank}`}
                  style={{
                    fontFamily: G.serif,
                    fontSize: 24,
                    color: medal.stat,
                    lineHeight: 1,
                  }}
                >
                  {d.pivots || d.metric?.split(" ")[0]}
                </div>
                <div
                  data-testid={`stat-label-${d.rank}`}
                  style={{
                    fontFamily: G.mono,
                    fontSize: 8,
                    color: G.muted,
                    letterSpacing: "0.08em",
                    marginTop: 4,
                  }}
                >
                  {tab === "diagnostic" ? "PIVOTS" : tab === "responder" ? "AVG RESP" : "PIVOTS"}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div style={{ padding: "18px 18px 0" }}>
        <div style={{ fontFamily: G.serif, fontSize: 18, color: G.text, marginBottom: 12 }}>Reputation Tiers</div>
        {TIER_INFO.map(t => (
          <div
            key={t.tier}
            data-testid={`tier-row-${t.tier}`}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              padding: "12px 0",
              borderBottom: `1px solid ${G.border}`,
            }}
          >
            <div
              data-testid={`tier-icon-${t.tier}`}
              style={{
                width: 38,
                height: 38,
                borderRadius: 9,
                background: `${t.color}20`,
                border: `1.5px solid ${t.color}40`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <span style={{ fontFamily: G.mono, fontSize: 14, color: t.color, fontWeight: 700 }}>{t.tier}</span>
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: G.text }}>{t.name}</div>
              <div style={{ fontSize: 11, color: G.muted, marginTop: 2 }}>{t.desc}</div>
            </div>
            <span
              data-testid={`tier-diamonds-${t.tier}`}
              style={{ fontFamily: G.mono, fontSize: 12, color: t.color, letterSpacing: "0.05em" }}
            >
              {t.diamonds}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
