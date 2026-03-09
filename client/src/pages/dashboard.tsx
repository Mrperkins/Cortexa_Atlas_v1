import { useState, useEffect, useRef, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { G } from "@/lib/constants";
import { Dot, Pill, SyndexLogo } from "@/components/syndex-ui";
import type { Case, Alert, TrendingVector } from "@shared/schema";
import { Eye, Wind } from "lucide-react";

function useAnimatedCounter(end: string, duration = 1200) {
  const [display, setDisplay] = useState("0");
  const hasAnimated = useRef(false);
  const ref = useRef<HTMLDivElement>(null);

  const animate = useCallback(() => {
    if (hasAnimated.current) return;
    hasAnimated.current = true;

    const numericPart = end.replace(/[^0-9.]/g, "");
    const targetNum = parseFloat(numericPart);
    if (isNaN(targetNum)) {
      setDisplay(end);
      return;
    }

    const hasPercent = end.includes("%");
    const hasComma = end.includes(",");
    const isDecimal = numericPart.includes(".");
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = targetNum * eased;

      let formatted: string;
      if (isDecimal) {
        formatted = current.toFixed(1);
      } else {
        const rounded = Math.round(current);
        formatted = hasComma ? rounded.toLocaleString() : String(rounded);
      }
      if (hasPercent) formatted += "%";

      setDisplay(formatted);
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, [end, duration]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) animate(); },
      { threshold: 0.3 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [animate]);

  return { display, ref };
}

function StatCard({ label, val, unit, delta, index }: { label: string; val: string; unit: string; delta: string; index: number }) {
  const { display, ref } = useAnimatedCounter(val);
  return (
    <div
      ref={ref}
      data-testid={`stat-card-${index}`}
      className="animate-fade-up"
      style={{ background: G.white, border: `1px solid ${G.border}`, borderRadius: 10, padding: "12px 12px 10px", animationDelay: `${index * 0.07}s` }}
    >
      <div style={{ fontFamily: G.mono, fontSize: 7, color: G.muted, letterSpacing: "0.12em", marginBottom: 5 }}>{label}</div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 3, marginBottom: 3 }}>
        <span style={{ fontFamily: G.serif, fontSize: 24, color: G.text, lineHeight: 1 }}>{display}</span>
        {unit && <span style={{ fontFamily: G.mono, fontSize: 8, color: G.muted }}>{unit}</span>}
      </div>
      <div className="animate-delta-pulse" style={{ fontFamily: G.mono, fontSize: 9, color: G.teal }}>{delta}</div>
      <div style={{ fontFamily: G.mono, fontSize: 8, color: "#9CA3AF", marginTop: 4 }}>UPDATED 4M AGO</div>
    </div>
  );
}

const TICKER_ITEMS = [
  { flag: "\u{1F1EE}\u{1F1F3}", city: "Mumbai", event: "New case submitted", ago: "12s ago" },
  { flag: "\u{1F1E7}\u{1F1F7}", city: "Sao Paulo", event: "SY-8842 matched", ago: "34s ago" },
  { flag: "\u{1F1EF}\u{1F1F5}", city: "Tokyo", event: "Dr. Park joined consult", ago: "1m ago" },
  { flag: "\u{1F1F3}\u{1F1EC}", city: "Lagos", event: "SY-7701 outcome loop closed", ago: "2m ago" },
  { flag: "\u{1F1E9}\u{1F1EA}", city: "Berlin", event: "SYN-B291 cold case sweep triggered", ago: "3m ago" },
  { flag: "\u{1F1F8}\u{1F1EC}", city: "Singapore", event: "SY-4412 -- new specialist notified", ago: "4m ago" },
  { flag: "\u{1F1EA}\u{1F1EC}", city: "Cairo", event: "SY-1055 -- clinical pearl added", ago: "5m ago" },
  { flag: "\u{1F1EC}\u{1F1E7}", city: "London", event: "SY-9284 -- cited in 3 new cases", ago: "6m ago" },
  { flag: "\u{1F1E8}\u{1F1F3}", city: "Shanghai", event: "Rare metabolic cluster -- 4 cases", ago: "7m ago" },
  { flag: "\u{1F1F0}\u{1F1EA}", city: "Nairobi", event: "New Founding Fellow joined", ago: "8m ago" },
  { flag: "\u{1F1E6}\u{1F1FA}", city: "Melbourne", event: "Wilson Disease case study published", ago: "9m ago" },
  { flag: "\u{1F1E8}\u{1F1F4}", city: "Bogota", event: "MDR-TB pivot confirmed", ago: "11m ago" },
];

function LiveTicker() {
  return (
    <div
      data-testid="live-ticker"
      style={{
        background: G.navy,
        borderLeft: `2px solid ${G.teal}`,
        height: 36,
        overflow: "hidden",
        position: "relative",
        margin: "0 18px",
        borderRadius: 6,
      }}
    >
      <style>{`
        @keyframes ticker {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
      `}</style>
      <div style={{
        display: "flex",
        alignItems: "center",
        height: "100%",
        animation: "ticker 60s linear infinite",
        whiteSpace: "nowrap",
        width: "max-content",
      }}>
        {[...TICKER_ITEMS, ...TICKER_ITEMS].map((item, i) => (
          <div key={i} style={{ display: "inline-flex", alignItems: "center", gap: 6, paddingRight: 48 }}>
            <span style={{ fontFamily: G.mono, fontSize: 10, color: "#fff" }}>{item.flag} {item.city}</span>
            <span style={{ color: "#4B5563", fontSize: 10 }}>·</span>
            <span style={{ fontFamily: G.sans, fontSize: 11, color: "#9CA3AF" }}>{item.event}</span>
            <span style={{ fontFamily: G.mono, fontSize: 9, color: "#4B5563" }}>{item.ago}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function AlertIconBlock({ type, conf }: { type: string; conf: number | null }) {
  if (type === "seen_this") {
    return (
      <div style={{ width: 38, height: 38, borderRadius: 9, background: `${G.amber}20`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <Eye size={18} color={G.amber} />
      </div>
    );
  }
  if (type === "cold_sweep") {
    return (
      <div style={{ width: 38, height: 38, borderRadius: 9, background: `${G.teal}20`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <Wind size={18} color={G.teal} />
      </div>
    );
  }
  return (
    <div style={{ flexShrink: 0, textAlign: "center", minWidth: 38 }}>
      <div style={{ fontFamily: G.serif, fontSize: 22, color: (conf ?? 0) >= 90 ? G.teal : G.amber, lineHeight: 1 }}>{conf}%</div>
      <div style={{ fontFamily: G.mono, fontSize: 7, color: G.muted, letterSpacing: "0.08em" }}>CONF</div>
    </div>
  );
}

export default function Dashboard() {
  const [, navigate] = useLocation();
  const { data: cases = [] } = useQuery<Case[]>({ queryKey: ["/api/cases"] });
  const { data: alerts = [] } = useQuery<Alert[]>({ queryKey: ["/api/alerts"] });
  const { data: vectors = [] } = useQuery<TrendingVector[]>({ queryKey: ["/api/vectors"] });

  const unread = alerts.filter(a => a.type === "seen_this" || a.type === "cold_sweep").length;
  const activeCases = cases.filter(c => !c.resolved);

  return (
    <div style={{ flex: 1, overflowY: "auto", paddingBottom: 80 }}>
      <div style={{ padding: "18px 18px 0", display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 2 }}>
            <SyndexLogo />
            <span style={{ fontFamily: G.mono, fontWeight: 700, fontSize: 15, letterSpacing: "0.1em", color: G.text }}>SYNDEX</span>
          </div>
          <div style={{ fontFamily: G.sans, fontSize: 9, color: G.muted, letterSpacing: "0.05em" }}>GLOBAL INTELLIGENCE MESH</div>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <button
            data-testid="button-notifications"
            onClick={() => navigate("/notifications")}
            style={{ position: "relative", background: G.white, border: `1px solid ${G.border}`, borderRadius: 8, width: 36, height: 36, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15 }}
          >
            !
            {unread > 0 && (
              <div style={{ position: "absolute", top: -4, right: -4, width: 16, height: 16, borderRadius: "50%", background: G.critical, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 9, color: "#fff", fontWeight: 700 }}>{unread}</div>
            )}
          </button>
          <button
            data-testid="button-profile"
            onClick={() => navigate("/profile")}
            style={{ background: G.navy, color: G.teal, border: `1px solid ${G.teal}40`, borderRadius: 6, padding: "5px 10px", fontFamily: G.mono, fontSize: 9, fontWeight: 700, letterSpacing: "0.08em", cursor: "pointer" }}
          >
            SC ◈◈◈◈
          </button>
        </div>
      </div>

      <div style={{ padding: "16px 18px 0", display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
        {[
          { label: "AVG. DX TIME", val: "4.2", unit: "DAYS", delta: "↓ −0.8 days" },
          { label: "CASES MATCHED", val: "14,202", unit: "", delta: "↑ +12% this week" },
          { label: "RESOLUTION", val: "71%", unit: "", delta: "↑ +3% vs last mo." },
        ].map((s, i) => (
          <StatCard key={i} label={s.label} val={s.val} unit={s.unit} delta={s.delta} index={i} />
        ))}
      </div>

      <div style={{ padding: "10px 0 0" }}>
        <LiveTicker />
      </div>

      <div style={{ padding: "12px 18px 0" }}>
        <button
          data-testid="button-submit-case"
          onClick={() => navigate("/submit")}
          style={{ width: "100%", background: G.teal, border: "none", color: "#fff", borderRadius: 10, padding: "14px", display: "flex", alignItems: "center", justifyContent: "center", gap: 10, cursor: "pointer", fontFamily: G.mono, fontSize: 13, fontWeight: 700, letterSpacing: "0.08em", transition: "all 0.15s" }}
        >
          <span style={{ fontSize: 18, lineHeight: 1 }}>+</span> SUBMIT NEW CASE
        </button>
      </div>

      <div data-testid="community-pulse" style={{ margin: "12px 18px 0", background: G.navy, borderRadius: 10, borderLeft: `2px solid ${G.teal}`, padding: "14px 16px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <div style={{ fontFamily: G.mono, fontSize: 9, fontWeight: 700, letterSpacing: "0.12em", color: "#6B7280" }}>COMMUNITY PULSE</div>
          <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
            <Dot color={G.teal} pulse />
            <span style={{ fontFamily: G.mono, fontSize: 8, color: G.teal, letterSpacing: "0.1em" }}>LIVE NETWORK</span>
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
          {[
            { label: "SPECIALISTS ONLINE", val: "847" },
            { label: "PEARLS SHARED TODAY", val: "34" },
            { label: "CONTRIBUTIONS 24H", val: "1,209" },
          ].map((s, i) => (
            <div key={i} data-testid={`pulse-stat-${i}`} style={{ textAlign: "center" }}>
              <div style={{ fontFamily: G.serif, fontSize: 20, color: "#fff", lineHeight: 1, marginBottom: 6 }}>{s.val}</div>
              <div style={{ display: "flex", justifyContent: "center", gap: 3, marginBottom: 4 }}>
                {[2, 4, 3, 5].map((h, j) => (
                  <span key={j} style={{ width: 3, height: h, borderRadius: 1, background: `${G.teal}50`, display: "inline-block" }} />
                ))}
              </div>
              <div style={{ fontFamily: G.mono, fontSize: 7, color: "#6B7280", letterSpacing: "0.1em" }}>{s.label}</div>
            </div>
          ))}
        </div>
      </div>

      <div data-testid="global-network" style={{ margin: "10px 18px 0", background: G.navy, borderRadius: 10, padding: "14px 16px", position: "relative", height: 120, overflow: "hidden" }}>
        <div style={{ fontFamily: G.mono, fontSize: 9, fontWeight: 700, letterSpacing: "0.12em", color: "#6B7280", marginBottom: 8 }}>GLOBAL NETWORK</div>
        <svg viewBox="0 0 320 70" width="100%" height="70" style={{ position: "absolute", left: 0, top: 28 }}>
          <line x1="45" y1="25" x2="195" y2="15" stroke={G.teal} strokeWidth="0.5" opacity="0.15" />
          <line x1="195" y1="15" x2="270" y2="20" stroke={G.teal} strokeWidth="0.5" opacity="0.15" />
          <line x1="45" y1="25" x2="80" y2="55" stroke={G.teal} strokeWidth="0.5" opacity="0.15" />
          <line x1="160" y1="50" x2="195" y2="15" stroke={G.teal} strokeWidth="0.5" opacity="0.15" />
          <line x1="230" y1="35" x2="270" y2="20" stroke={G.teal} strokeWidth="0.5" opacity="0.15" />
          <line x1="160" y1="50" x2="230" y2="35" stroke={G.teal} strokeWidth="0.5" opacity="0.15" />
        </svg>
        {[
          { city: "London", x: 38, y: 48 },
          { city: "Lagos", x: 45, y: 72 },
          { city: "Mumbai", x: 155, y: 72 },
          { city: "Singapore", x: 225, y: 58 },
          { city: "Tokyo", x: 265, y: 43 },
          { city: "Sao Paulo", x: 75, y: 78 },
        ].map((n) => (
          <div key={n.city} style={{ position: "absolute", left: `${(n.x / 320) * 100}%`, top: n.y, display: "flex", alignItems: "center", gap: 4 }}>
            <span className="animate-pulse-dot" style={{ width: 5, height: 5, borderRadius: "50%", background: G.teal, display: "inline-block" }} />
            <span style={{ fontFamily: G.mono, fontSize: 7, color: "#6B7280", letterSpacing: "0.06em", whiteSpace: "nowrap" }}>{n.city}</span>
          </div>
        ))}
        <div style={{ position: "absolute", bottom: 10, left: 16, fontFamily: G.mono, fontSize: 9, color: "#4B5563", letterSpacing: "0.08em" }}>142 NODES · 28 COUNTRIES</div>
      </div>

      <div style={{ padding: "10px 18px 0", display: "flex", gap: 8 }}>
        <button
          data-testid="button-case-studies"
          onClick={() => navigate("/case-studies")}
          style={{ flex: 1, background: G.white, border: `1px solid ${G.border}`, color: G.text, borderRadius: 10, padding: "11px 14px", display: "flex", alignItems: "center", gap: 10, cursor: "pointer", fontFamily: G.mono, fontSize: 11, fontWeight: 700, letterSpacing: "0.07em", transition: "all 0.15s" }}
        >
          <span style={{ fontSize: 16 }}>◫</span>
          <div style={{ textAlign: "left" }}>
            <div>Case Studies</div>
            <div style={{ fontSize: 9, color: G.muted, fontWeight: 400, marginTop: 1 }}>Browse diagnostic pivots</div>
          </div>
          <span style={{ marginLeft: "auto", color: G.muted }}>›</span>
        </button>
        <button
          data-testid="button-case-sourcer"
          onClick={() => navigate("/sourcer")}
          style={{ background: G.navy, border: `1px solid ${G.teal}40`, color: G.teal, borderRadius: 10, padding: "11px 14px", display: "flex", alignItems: "center", gap: 8, cursor: "pointer", fontFamily: G.mono, fontSize: 11, fontWeight: 700, letterSpacing: "0.07em", transition: "all 0.15s", minWidth: 120 }}
        >
          <svg viewBox="0 0 22 22" width="16" height="16">
            <circle cx="11" cy="5" r="2" fill={G.teal} />
            <circle cx="4" cy="17" r="2" fill={G.blue} />
            <circle cx="18" cy="17" r="2" fill={G.cyan} />
            <line x1="11" y1="7" x2="4" y2="15" stroke={G.teal} strokeWidth="1" />
            <line x1="11" y1="7" x2="18" y2="15" stroke={G.teal} strokeWidth="1" />
          </svg>
          <div style={{ textAlign: "left" }}>
            <div>Sourcer</div>
            <div style={{ fontSize: 9, color: G.muted, fontWeight: 400, marginTop: 1 }}>PubMed import</div>
          </div>
        </button>
      </div>

      <div style={{ padding: "18px 18px 0" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <div style={{ fontFamily: G.serif, fontSize: 20, color: G.text }}>Global Match Alerts</div>
          <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
            <Dot color={G.teal} pulse />
            <span style={{ fontFamily: G.mono, fontSize: 8, color: G.teal, letterSpacing: "0.1em" }}>LIVE</span>
          </div>
        </div>
        {alerts.map((a, i) => (
          <div
            key={a.id}
            data-testid={`alert-card-${a.id}`}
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
              animationDelay: `${0.1 + i * 0.06}s`,
            }}
          >
            <AlertIconBlock type={a.type} conf={a.conf} />
            <div style={{ flex: 1, minWidth: 0 }}>
              {a.type === "seen_this" ? (
                <>
                  <div style={{ fontFamily: G.mono, fontSize: 9, color: G.muted, marginBottom: 2 }}>
                    I'VE SEEN THIS — <span style={{ color: G.amber }}>{a.docName}</span> · {a.ago} ago
                  </div>
                  <div style={{ fontSize: 13, color: G.text, fontWeight: 600 }}>Flagged {a.caseId} — requesting connection</div>
                </>
              ) : a.type === "cold_sweep" ? (
                <>
                  <div style={{ fontFamily: G.mono, fontSize: 9, color: G.muted, marginBottom: 2 }}>
                    COLD CASE SWEEP · {a.ago} ago · <span style={{ color: G.teal }}>{a.id}</span>
                  </div>
                  <div style={{ fontSize: 13, color: G.text, fontWeight: 600 }}>Retroactive match found for {a.caseId}</div>
                </>
              ) : (
                <>
                  <div style={{ fontFamily: G.mono, fontSize: 9, color: G.muted, marginBottom: 2 }}>
                    MATCH: <span style={{ color: G.teal }}>{a.id}</span> · {a.flag} {a.loc} · {a.ago} ago
                  </div>
                  <div style={{ fontSize: 13, color: G.text, fontWeight: 600 }}>{a.dx}</div>
                  <div style={{ fontFamily: G.mono, fontSize: 9, color: G.muted, marginTop: 2 }}>for {a.caseId}</div>
                </>
              )}
            </div>
            <span style={{ color: G.teal, flexShrink: 0, fontSize: 16 }}>→</span>
          </div>
        ))}
      </div>

      <div style={{ padding: "18px 18px 0" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <div style={{ fontFamily: G.serif, fontSize: 20, color: G.text }}>Active Cases</div>
          <span
            data-testid="link-view-all-cases"
            onClick={() => navigate("/archive")}
            style={{ fontFamily: G.mono, fontSize: 9, color: G.teal, cursor: "pointer", fontWeight: 700, letterSpacing: "0.07em" }}
          >
            VIEW ALL →
          </span>
        </div>
        <div style={{ background: G.navy, borderRadius: 10, overflow: "hidden", borderTop: "1px solid rgba(10,124,110,0.25)" }}>
          <div style={{ display: "grid", gridTemplateColumns: "72px 1fr 80px", padding: "9px 14px", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
            {["ID", "SYMPTOMS", "STATUS"].map(h => (
              <div key={h} style={{ fontFamily: G.mono, fontSize: 7, color: "#6B7280", letterSpacing: "0.12em", fontWeight: 700 }}>{h}</div>
            ))}
          </div>
          {activeCases.map((c, i) => (
            <div
              key={c.id}
              data-testid={`active-case-row-${c.id}`}
              onClick={() => navigate(`/case/${c.id}`)}
              className="animate-fade-up"
              style={{
                display: "grid",
                gridTemplateColumns: "72px 1fr 80px",
                padding: "11px 14px",
                borderBottom: i < activeCases.length - 1 ? "1px solid rgba(255,255,255,0.05)" : "none",
                alignItems: "center",
                cursor: "pointer",
                transition: "background 0.12s",
                animationDelay: `${0.2 + i * 0.06}s`,
              }}
            >
              <div>
                <div style={{ fontFamily: G.mono, fontSize: 11, color: G.teal, letterSpacing: "0.04em" }}>{c.id}</div>
                <div style={{ fontFamily: G.mono, fontSize: 9, color: "#6B7280", marginTop: 1 }}>{c.flag}</div>
              </div>
              <div style={{ fontSize: 12, color: "#B0BCCA", lineHeight: 1.4, paddingRight: 8, fontFamily: G.sans }}>
                {c.symptoms.split(",")[0]}
              </div>
              <span style={{
                fontFamily: G.mono, fontSize: 8, fontWeight: 700, letterSpacing: "0.1em",
                color: G.teal, background: `${G.teal}15`, border: `1px solid ${G.teal}40`,
                borderRadius: 5, padding: "2px 7px", display: "inline-block",
                boxShadow: "0 0 8px rgba(10,124,110,0.3)",
              }}>OPEN</span>
            </div>
          ))}
        </div>
      </div>

      <div style={{ padding: "18px 18px 0" }}>
        <div style={{ fontFamily: G.serif, fontSize: 20, color: G.text, marginBottom: 12 }}>Trending Clinical Clusters</div>
        <div style={{ borderTop: "1px solid rgba(10,124,110,0.25)" }}>
          {vectors.map((v, i) => {
            const maxCount = 1248;
            const numCount = parseInt(v.count.replace(/,/g, ""));
            const barWidth = Math.round((numCount / maxCount) * 100);
            return (
              <div
                key={v.code}
                data-testid={`vector-card-${v.code}`}
                className="animate-fade-up"
                style={{
                  background: G.panel,
                  borderRadius: 8,
                  padding: "14px 16px",
                  marginBottom: 8,
                  marginTop: i === 0 ? 8 : 0,
                  animationDelay: `${0.3 + i * 0.07}s`,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 9, color: G.teal, letterSpacing: "0.1em", marginBottom: 4, fontFamily: G.mono }}>
                      VECTOR {v.code}
                    </div>
                    <div style={{ fontSize: 14, color: "#fff", fontWeight: 700, fontFamily: G.sans, marginBottom: 6 }}>{v.name}</div>
                    <div style={{ height: 2, background: "#2A3444", borderRadius: 1, overflow: "hidden" }}>
                      <div style={{ height: "100%", width: `${barWidth}%`, background: G.teal, borderRadius: 1 }} />
                    </div>
                  </div>
                  <div style={{ textAlign: "right", marginLeft: 16 }}>
                    <div style={{ fontFamily: G.serif, fontSize: 28, color: "#fff", lineHeight: 1 }}>{v.count}</div>
                    <div style={{ fontSize: 9, color: v.up ? G.teal : "#6B7280", letterSpacing: "0.08em", fontFamily: G.mono }}>{v.delta}</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div style={{ padding: "18px 18px 20px" }}>
        <div style={{ fontFamily: G.serif, fontSize: 20, color: G.text, marginBottom: 12 }}>Recent Activity</div>
        <div data-testid="activity-feed" style={{ background: G.warm, borderRadius: 10, overflow: "hidden" }}>
          {[
            { initials: "ER", name: "Dr. Elena Rossi", action: "added clinical pearl to SY-9284", time: "4m ago", color: G.teal },
            { initials: "PJ", name: "Dr. Park Junho", action: "joined consult for SY-4412", time: "12m ago", color: G.blue },
            { initials: "AB", name: "Dr. Amina Bello", action: "upvoted differential on SY-7701", time: "28m ago", color: G.cyan },
            { initials: "AF", name: "Prof. Al-Fayed", action: "published case study CS-004", time: "1h ago", color: G.gold },
            { initials: "SC", name: "Dr. Sofia Chen", action: "flagged cluster match in SY-8842", time: "2h ago", color: G.teal },
            { initials: "DS", name: "Dr. Dian Santoso", action: "contributed insight to SY-9921", time: "3h ago", color: G.blue },
          ].map((item, i, arr) => (
            <div
              key={i}
              data-testid={`activity-item-${i}`}
              className="animate-fade-up"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "11px 14px",
                borderLeft: `2px solid ${G.teal}20`,
                borderBottom: i < arr.length - 1 ? `1px solid ${G.border}` : "none",
                animationDelay: `${0.4 + i * 0.06}s`,
              }}
            >
              <div style={{
                width: 28, height: 28, borderRadius: "50%", background: G.navy,
                display: "flex", alignItems: "center", justifyContent: "center",
                fontFamily: G.mono, fontSize: 9, fontWeight: 700, color: item.color,
                flexShrink: 0,
              }}>{item.initials}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "baseline", gap: 4, flexWrap: "wrap" }}>
                  <span style={{ fontFamily: G.mono, fontSize: 10, fontWeight: 700, color: G.text }}>{item.name}</span>
                  <span style={{ fontFamily: G.sans, fontSize: 11, color: G.muted }}>{item.action}</span>
                </div>
              </div>
              <span style={{ fontFamily: G.mono, fontSize: 8, color: "#9CA3AF", flexShrink: 0 }}>{item.time}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
