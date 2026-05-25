import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { G } from "@/lib/constants";
import { useSSE } from "@/hooks/use-sse";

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
  progress: number;
}

interface OutbreakCluster {
  disease: string;
  region: string;
  severity: string;
  caseCount: number;
}

const TOOLS = [
  {
    title: "Live Feed",
    desc: "Live global case feed with AI-driven pattern matching, outbreak alerts, and specialist intelligence for complex presentations.",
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
    desc: "Submit a difficult presentation and receive an AI-ranked differential with confidence scores, or convene a virtual specialist panel for deeper analysis.",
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
    desc: "Search across indexed case reports from global literature. Filter by diagnosis, region, and specialty to find precedents for your toughest cases.",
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
    desc: "Real-time surveillance of emerging disease clusters worldwide, with severity scoring, case cross-referencing, and early warning intelligence.",
    route: "/outbreaks",
    color: "#C0392B",
    testId: "card-tool-outbreaks",
    icon: (c: string) => (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" /><path d="M12 2a14.5 14.5 0 000 20 14.5 14.5 0 000-20" /><line x1="2" y1="12" x2="22" y2="12" />
      </svg>
    ),
  },
  {
    title: "Profile",
    desc: "Your clinician identity on the network. Track contributions, tier progression, diagnostic pivots, and reputation across the community.",
    route: "/profile",
    color: G.gold,
    testId: "card-tool-profile",
    icon: (c: string) => (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" /><circle cx="12" cy="7" r="4" />
      </svg>
    ),
  },
];

export default function HomePage() {
  const [, navigate] = useLocation();
  const { data: stats } = useQuery<AggStats>({ queryKey: ["/api/stats/aggregate"] });
  const { data: accuracy } = useQuery<{ hits: number; total: number; rate: number }>({ queryKey: ["/api/stats/accuracy"], refetchInterval: 60000, staleTime: 30000 });
  const { data: ingestion } = useQuery<IngestionStatus>({ queryKey: ["/api/stats/ingestion"] });
  const { data: outbreaks } = useQuery<OutbreakCluster[]>({ queryKey: ["/api/outbreaks"] });
  const { data: recentSolutions = [] } = useQuery<any[]>({
    queryKey: ["/api/cases/recent-solutions"],
    queryFn: () => fetch("/api/cases/recent-solutions?limit=6").then(r => r.json()),
    staleTime: 30000,
  });
  const { status: sseStatus } = useSSE();

  const activeOutbreaks = outbreaks?.length ?? 0;

  const activityItems = [];
  if (stats) {
    activityItems.push({ label: `${stats.totalCases.toLocaleString()} cases indexed across ${stats.countries} countries`, color: G.teal });
    activityItems.push({ label: `${stats.resolved} cases resolved, ${stats.open} open investigations`, color: G.green });
  }
  if (activeOutbreaks > 0) {
    activityItems.push({ label: `${activeOutbreaks} active outbreak cluster${activeOutbreaks > 1 ? "s" : ""} under surveillance`, color: "#C0392B" });
  }

  return (
    <div data-testid="home-page" style={{ background: G.bg, minHeight: "100svh", fontFamily: G.sans }}>
      <div style={{ maxWidth: 540, margin: "0 auto", padding: "0 20px" }}>

        <div style={{ position: "relative", paddingTop: 52, paddingBottom: 40, textAlign: "center" }}>
          <button
            data-testid="button-profile-link"
            onClick={() => navigate("/profile")}
            style={{
              position: "absolute", top: 20, right: 0,
              width: 36, height: 36, borderRadius: "50%",
              background: G.navy, border: `2px solid ${G.teal}40`,
              display: "flex", alignItems: "center", justifyContent: "center",
              cursor: "pointer",
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={G.teal} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" /><circle cx="12" cy="7" r="4" />
            </svg>
          </button>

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
            <span data-testid="text-logo" style={{ fontFamily: G.mono, fontSize: 14, fontWeight: 700, letterSpacing: "0.16em", color: G.navy }}>CORTEXA</span>
          </div>

          <h1 data-testid="text-hero-title" style={{
            fontFamily: G.serif, fontSize: 30, fontStyle: "italic", color: G.navy,
            lineHeight: 1.25, marginBottom: 12, fontWeight: 400,
          }}>
            Where the hardest cases get solved
          </h1>
          <p style={{ fontFamily: G.sans, fontSize: 14, color: G.muted, lineHeight: 1.65, maxWidth: 380, margin: "0 auto 28px" }}>
            Cortexa is a clinical intelligence sharing platform that connects specialists worldwide to crack the most diagnostically challenging cases -- powered by AI, indexed literature, and collective expertise.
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
            display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", marginBottom: 24,
          }}>
            {[
              { val: stats.totalCases.toLocaleString(), label: "CASES", color: G.teal },
              { val: String(stats.countries), label: "COUNTRIES", color: G.blue },
              { val: String(activeOutbreaks), label: "OUTBREAKS", color: "#C0392B" },
              { val: String(stats.specialties), label: "SPECIALISTS", color: G.gold },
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

        {accuracy && accuracy.total >= 10 && (
          <div data-testid="stat-ai-accuracy" style={{
            background: G.white, border: `1px solid ${G.border}`, borderRadius: 12,
            padding: "12px 18px", marginBottom: 24, display: "flex", alignItems: "center", justifyContent: "space-between",
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{ width: 8, height: 8, borderRadius: "50%", background: G.teal }} />
              <Mono size={8} color={G.muted} spacing="0.12em">AI DIAGNOSTIC ACCURACY</Mono>
            </div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
              <div style={{ fontFamily: G.serif, fontSize: 24, fontStyle: "italic", color: G.teal, lineHeight: 1 }}>
                {Math.round(accuracy.rate * 100)}%
              </div>
              <Mono size={7} color={G.muted}>{accuracy.hits}/{accuracy.total} CASES</Mono>
            </div>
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

        {recentSolutions.length > 0 && (
          <div style={{ marginBottom: 28 }}>
            <div style={{ fontFamily: G.mono, fontSize: 8, fontWeight: 700, letterSpacing: "0.14em", color: G.teal, marginBottom: 10 }}>
              RECENTLY CRACKED — GLOBAL REGISTRY
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {recentSolutions.map((s: any) => (
                <button
                  key={s.id}
                  onClick={() => navigate(`/case/${s.id}`)}
                  style={{
                    width: "100%", textAlign: "left", background: G.white, cursor: "pointer",
                    border: `1px solid ${G.border}`, borderRadius: 10, padding: "12px 14px",
                    display: "flex", alignItems: "flex-start", gap: 12,
                  }}
                >
                  <div style={{
                    width: 32, height: 32, borderRadius: 8, background: `${G.teal}12`,
                    display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
                  }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={G.teal} strokeWidth="2.5" strokeLinecap="round">
                      <path d="M22 11.08V12a10 10 0 11-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" />
                    </svg>
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 3 }}>
                      <span style={{ fontFamily: G.mono, fontSize: 8, color: G.muted }}>{s.flag}</span>
                      <span style={{ fontFamily: G.mono, fontSize: 8, color: G.muted }}>{s.loc}</span>
                      {s.diagnosisTime && (
                        <span style={{ fontFamily: G.mono, fontSize: 7, color: G.teal, letterSpacing: "0.06em", marginLeft: "auto" }}>
                          {s.diagnosisTime}
                        </span>
                      )}
                    </div>
                    <div style={{ fontFamily: G.serif, fontSize: 14, fontStyle: "italic", fontWeight: 700, color: G.navy, lineHeight: 1.3, marginBottom: 3 }}>
                      {s.dx}
                    </div>
                    {s.crackedBy && (
                      <div style={{ fontFamily: G.sans, fontSize: 10, color: G.muted }}>
                        {s.crackedBy}{s.crackedBySpec ? ` · ${s.crackedBySpec}` : ""}
                      </div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {activityItems.length > 0 && (
          <div data-testid="live-pulse" style={{ marginBottom: 32 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
              <span
                data-testid="live-pulse-dot"
                style={{
                  width: 7, height: 7, borderRadius: "50%",
                  background: sseStatus === "connected" ? G.teal : G.muted,
                  display: "inline-block",
                  boxShadow: sseStatus === "connected" ? `0 0 6px ${G.teal}80` : "none",
                  animation: sseStatus === "connected" ? "pulse-glow 2s ease-in-out infinite" : "none",
                }}
              />
              <Mono size={8} color={G.muted} spacing="0.14em">LIVE PULSE</Mono>
            </div>
            <div style={{
              background: G.white, border: `1px solid ${G.border}`, borderRadius: 12,
              overflow: "hidden",
            }}>
              {activityItems.map((item, i) => (
                <div key={i} data-testid={`activity-item-${i}`} style={{
                  padding: "12px 16px",
                  borderBottom: i < activityItems.length - 1 ? `1px solid ${G.border}` : "none",
                  display: "flex", alignItems: "center", gap: 10,
                }}>
                  <div style={{
                    width: 5, height: 5, borderRadius: "50%",
                    background: item.color, flexShrink: 0,
                  }} />
                  <div style={{ fontFamily: G.sans, fontSize: 12, color: G.text, lineHeight: 1.5 }}>
                    {item.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div data-testid="platform-status" style={{
          borderTop: `1px solid ${G.border}`, paddingTop: 20, paddingBottom: 32,
          display: "flex", alignItems: "center", justifyContent: "center", gap: 16, flexWrap: "wrap",
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span
              data-testid="status-live-dot"
              style={{
                width: 6, height: 6, borderRadius: "50%",
                background: sseStatus === "connected" ? G.teal : ingestion?.status === "ingesting" ? G.gold : G.muted,
                display: "inline-block",
                boxShadow: sseStatus === "connected" ? `0 0 4px ${G.teal}60` : "none",
                animation: sseStatus === "connected" ? "pulse-glow 2s ease-in-out infinite" : "none",
              }}
            />
            <Mono size={8} color={G.muted}>
              {sseStatus === "connected" ? "LIVE" : sseStatus === "reconnecting" ? "RECONNECTING" : "OFFLINE"}
            </Mono>
          </div>
          <Mono size={8} color={G.border}>|</Mono>
          <Mono size={8} color={G.muted}>
            {ingestion?.status === "ingesting" ? "INGESTING" : ingestion?.status === "maintenance" ? "MAINTENANCE" : "IDLE"}
          </Mono>
          <Mono size={8} color={G.border}>|</Mono>
          <Mono size={8} color={G.muted}>{stats ? `${stats.totalCases.toLocaleString()} CASES` : "..."}</Mono>
          <Mono size={8} color={G.border}>|</Mono>
          <Mono size={8} color={G.muted}>v1.0</Mono>
        </div>
      </div>

      <style>{`
        @keyframes pulse-glow {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
      `}</style>
    </div>
  );
}
