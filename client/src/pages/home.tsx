import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { G } from "@/lib/constants";

function Mono({ children, size = 9, color = G.muted, spacing = "0.08em" }: { children: React.ReactNode; size?: number; color?: string; spacing?: string }) {
  return <span style={{ fontFamily: G.mono, fontSize: size, color, letterSpacing: spacing, fontWeight: 700 }}>{children}</span>;
}

interface AggStats {
  totalCases: number;
  countries: number;
  specialties: number;
  journals: number;
  resolved: number;
  open: number;
}

interface IngestionStatus {
  status: string;
  caseCount: number;
}

const TOOLS = [
  {
    title: "Live Feed",
    desc: "Real-time global case submissions, interactive maps, outbreak alerts, and AI match intelligence.",
    route: "/feed",
    color: G.teal,
    testId: "card-tool-feed",
    icon: (c: string) => (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.8" strokeLinecap="round">
        <circle cx="12" cy="6" r="2" /><circle cx="6" cy="18" r="2" /><circle cx="18" cy="18" r="2" />
        <circle cx="18" cy="10" r="2" /><circle cx="6" cy="10" r="2" />
        <line x1="12" y1="8" x2="6" y2="10" /><line x1="12" y1="8" x2="18" y2="10" />
        <line x1="6" y1="12" x2="6" y2="16" /><line x1="18" y1="12" x2="18" y2="16" />
      </svg>
    ),
  },
  {
    title: "DDx Generator",
    desc: "AI-powered differential diagnosis from clinical presentations. Ranked differentials with confidence and key tests.",
    route: "/ddx",
    color: G.blue,
    testId: "card-tool-ddx",
    icon: (c: string) => (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
        <path d="M14 2v6h6" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /><line x1="10" y1="9" x2="8" y2="9" />
      </svg>
    ),
  },
  {
    title: "Case Archive",
    desc: "Search and filter the full indexed case database. Explore diagnoses, clinical pearls, and pivots.",
    route: "/archive",
    color: G.cyan,
    testId: "card-tool-archive",
    icon: (c: string) => (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="18" height="4" rx="1" /><path d="M3 7v11a2 2 0 002 2h14a2 2 0 002-2V7" /><line x1="10" y1="12" x2="14" y2="12" />
      </svg>
    ),
  },
  {
    title: "Outbreak Intelligence",
    desc: "Live global outbreak monitoring with severity tracking, literature feeds, and surveillance sources.",
    route: "/outbreaks",
    color: "#C0392B",
    testId: "card-tool-outbreaks",
    icon: (c: string) => (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" /><path d="M12 2a14.5 14.5 0 000 20 14.5 14.5 0 000-20" /><line x1="2" y1="12" x2="22" y2="12" />
      </svg>
    ),
  },
];

export default function HomePage() {
  const [, navigate] = useLocation();
  const { data: stats } = useQuery<AggStats>({ queryKey: ["/api/stats/aggregate"] });
  const { data: ingestion } = useQuery<IngestionStatus>({ queryKey: ["/api/stats/ingestion"] });

  return (
    <div data-testid="home-page" style={{ background: G.bg, minHeight: "100svh", fontFamily: G.sans }}>
      <div style={{ maxWidth: 540, margin: "0 auto", padding: "0 20px" }}>

        <div style={{ paddingTop: 52, paddingBottom: 40, textAlign: "center" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10, marginBottom: 24 }}>
            <svg viewBox="0 0 20 20" width="22" height="22">
              <circle cx="10" cy="4.5" r="2.3" fill={G.teal} />
              <circle cx="3.5" cy="15.5" r="2" fill={G.blue} />
              <circle cx="16.5" cy="15.5" r="2" fill={G.cyan} />
              <circle cx="10" cy="11" r="1.6" fill={G.teal} opacity="0.4" />
              <line x1="10" y1="6.8" x2="3.5" y2="13.5" stroke={G.teal} strokeWidth="0.7" opacity="0.4" />
              <line x1="10" y1="6.8" x2="16.5" y2="13.5" stroke={G.teal} strokeWidth="0.7" opacity="0.4" />
              <line x1="10" y1="6.8" x2="10" y2="9.4" stroke={G.teal} strokeWidth="0.7" opacity="0.5" />
            </svg>
            <span data-testid="text-logo" style={{ fontFamily: G.mono, fontSize: 14, fontWeight: 700, letterSpacing: "0.16em", color: G.navy }}>SYNDEX</span>
          </div>

          <h1 data-testid="text-hero-title" style={{
            fontFamily: G.serif, fontSize: 30, fontStyle: "italic", color: G.navy,
            lineHeight: 1.25, marginBottom: 12, fontWeight: 400,
          }}>
            Global Clinical Intelligence
          </h1>
          <p style={{ fontFamily: G.sans, fontSize: 14, color: G.muted, lineHeight: 1.65, maxWidth: 380, margin: "0 auto 28px" }}>
            A collaborative mesh of clinicians, case data, and AI -- surfacing diagnostic patterns across borders in real time.
          </p>

          <button
            data-testid="button-explore-feed"
            onClick={() => navigate("/feed")}
            style={{
              background: G.teal, border: "none", color: "#fff", borderRadius: 9,
              padding: "12px 28px", fontFamily: G.mono, fontSize: 10, fontWeight: 700,
              letterSpacing: "0.12em", cursor: "pointer",
            }}
          >
            EXPLORE THE NETWORK
          </button>
        </div>

        {stats && (
          <div data-testid="stats-strip" style={{
            background: G.white, border: `1px solid ${G.border}`, borderRadius: 12,
            display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", marginBottom: 32,
          }}>
            {[
              { val: stats.totalCases.toLocaleString(), label: "CASES", color: G.teal },
              { val: String(stats.countries), label: "COUNTRIES", color: G.blue },
              { val: String(stats.specialties), label: "SPECIALTIES", color: G.cyan },
              { val: String(stats.journals), label: "JOURNALS", color: G.gold },
            ].map((s, i) => (
              <div key={i} data-testid={`stat-${s.label.toLowerCase()}`} style={{
                textAlign: "center", padding: "16px 6px",
                borderRight: i < 3 ? `1px solid ${G.border}` : "none",
              }}>
                <div style={{ fontFamily: G.serif, fontSize: 20, fontStyle: "italic", color: s.color, marginBottom: 4 }}>{s.val}</div>
                <Mono size={6.5} color={G.muted} spacing="0.12em">{s.label}</Mono>
              </div>
            ))}
          </div>
        )}

        <div style={{ marginBottom: 32 }}>
          <Mono size={8} color={G.muted} spacing="0.14em">PLATFORM TOOLS</Mono>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 12 }}>
            {TOOLS.map(t => (
              <button
                key={t.route}
                data-testid={t.testId}
                onClick={() => navigate(t.route)}
                style={{
                  background: G.white, border: `1px solid ${G.border}`, borderRadius: 12,
                  padding: "16px 18px", display: "flex", alignItems: "flex-start", gap: 14,
                  cursor: "pointer", textAlign: "left", width: "100%",
                  transition: "border-color 0.15s",
                }}
              >
                <div style={{
                  width: 40, height: 40, borderRadius: 10, flexShrink: 0,
                  background: `${t.color}10`, border: `1px solid ${t.color}20`,
                  display: "flex", alignItems: "center", justifyContent: "center",
                }}>
                  {t.icon(t.color)}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontFamily: G.mono, fontSize: 10, fontWeight: 700, letterSpacing: "0.1em", color: G.navy, marginBottom: 4 }}>
                    {t.title.toUpperCase()}
                  </div>
                  <div style={{ fontFamily: G.sans, fontSize: 12, color: G.muted, lineHeight: 1.55 }}>{t.desc}</div>
                </div>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={G.border} strokeWidth="2" strokeLinecap="round" style={{ marginTop: 4, flexShrink: 0 }}>
                  <path d="M9 18l6-6-6-6" />
                </svg>
              </button>
            ))}
          </div>
        </div>

        <div data-testid="platform-status" style={{
          borderTop: `1px solid ${G.border}`, paddingTop: 20, paddingBottom: 32,
          display: "flex", alignItems: "center", justifyContent: "center", gap: 16, flexWrap: "wrap",
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{
              width: 6, height: 6, borderRadius: "50%",
              background: ingestion?.status === "ingesting" ? G.teal : G.muted,
              display: "inline-block",
            }} />
            <Mono size={8} color={G.muted}>
              {ingestion?.status === "ingesting" ? "INGESTING" : ingestion?.status === "maintenance" ? "MAINTENANCE" : "IDLE"}
            </Mono>
          </div>
          <Mono size={8} color={G.border}>|</Mono>
          <Mono size={8} color={G.muted}>{stats ? `${stats.totalCases.toLocaleString()} CASES` : "..."}</Mono>
          <Mono size={8} color={G.border}>|</Mono>
          <Mono size={8} color={G.muted}>v1.0</Mono>
        </div>
      </div>
    </div>
  );
}
