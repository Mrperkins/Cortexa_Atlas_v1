import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import type { AlertWithCases } from "@shared/schema";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { G } from "@/lib/constants";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import HomePage from "@/pages/home";
import Dashboard from "@/pages/dashboard";
import CortexaOutbreaks from "@/pages/outbreaks";
import Archive from "@/pages/archive";
import CaseDetail from "@/pages/case-detail";
import CaseSubmission from "@/pages/case-submission";
import ConsultRoom from "@/pages/consult-room";
import Leaderboard from "@/pages/leaderboard";
import Notifications from "@/pages/notifications";
import OutcomeLoop from "@/pages/outcome-loop";
import ImageAnnotator from "@/pages/image-annotator";
import CaseStudyLibrary from "@/pages/case-study-library";
import Profile from "@/pages/profile";
import CaseSourcer from "@/pages/case-sourcer";
import DDxPage from "@/pages/ddx";
import NotFound from "@/pages/not-found";
import SmartLaunch from "@/pages/smart-launch";
import SmartApp from "@/pages/smart-app";

function BottomNav() {
  const [location, navigate] = useLocation();
  const { data: alerts = [] } = useQuery<AlertWithCases[]>({ queryKey: ["/api/alerts"], staleTime: 30000 });
  const unreadCount = alerts.filter(a => !a.confirmed).length;

  const navItems = [
    { id: "/", label: "HOME", special: false },
    { id: "/feed", label: "FEED", special: false },
    { id: "/ddx", label: "SUBMIT", special: true },
    { id: "/archive", label: "ARCHIVE", special: false },
    { id: "/notifications", label: "ALERTS", special: false },
  ];

  const hideNav = location.startsWith("/consult") || location.startsWith("/submit") || location.startsWith("/outcome") || location.startsWith("/sourcer") || location.startsWith("/smart");

  if (hideNav) return null;

  const isActive = (id: string) => {
    if (id === "/") return location === "/";
    return location.startsWith(id);
  };

  return (
    <div
      data-testid="bottom-nav"
      style={{
        background: G.white,
        borderTop: `1px solid ${G.border}`,
        display: "flex",
        zIndex: 100,
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
        flexShrink: 0,
      }}
    >
      {navItems.map(n => {
        const active = isActive(n.id) || (n.id === "/archive" && location.startsWith("/case/"));
        const iconColor = active ? G.teal : G.muted;
        return (
          <button
            key={n.id}
            data-testid={`nav-${n.label.toLowerCase()}`}
            onClick={() => navigate(n.id)}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 3,
              padding: "9px 0",
              flex: 1,
              border: "none",
              background: "none",
              cursor: "pointer",
              color: iconColor,
              transition: "color 0.15s",
              position: "relative",
              fontFamily: G.mono,
            }}
          >
            <span style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
              {n.id === "/" && (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={iconColor} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
                  <polyline points="9 22 9 12 15 12 15 22" />
                </svg>
              )}
              {n.id === "/feed" && (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={iconColor} strokeWidth="1.8" strokeLinecap="round">
                  <circle cx="12" cy="6" r="2" />
                  <circle cx="6" cy="18" r="2" />
                  <circle cx="18" cy="18" r="2" />
                  <circle cx="18" cy="10" r="2" />
                  <circle cx="6" cy="10" r="2" />
                  <line x1="12" y1="8" x2="6" y2="10" />
                  <line x1="12" y1="8" x2="18" y2="10" />
                  <line x1="6" y1="12" x2="6" y2="16" />
                  <line x1="18" y1="12" x2="18" y2="16" />
                </svg>
              )}
              {n.id === "/archive" && (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={iconColor} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="3" width="18" height="4" rx="1" />
                  <path d="M3 7v11a2 2 0 002 2h14a2 2 0 002-2V7" />
                  <line x1="10" y1="12" x2="14" y2="12" />
                </svg>
              )}
              {n.special && (
                <div style={{
                  width: 28,
                  height: 28,
                  borderRadius: "50%",
                  background: G.teal,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={G.white} strokeWidth="2.5" strokeLinecap="round">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                </div>
              )}
              {n.id === "/notifications" && (
                <>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={iconColor} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9" />
                    <path d="M13.73 21a2 2 0 01-3.46 0" />
                  </svg>
                  {unreadCount > 0 && (
                    <span
                      data-testid="badge-unread-count"
                      style={{
                        position: "absolute",
                        top: -4,
                        right: -6,
                        width: 14,
                        height: 14,
                        borderRadius: "50%",
                        background: G.critical,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 8,
                        color: "#fff",
                        fontWeight: 700,
                        lineHeight: 1,
                      }}
                    >
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  )}
                </>
              )}
              {n.id === "/leaderboard" && (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={iconColor} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 9H4.5a2.5 2.5 0 010-5C7 4 7 7 7 7" />
                  <path d="M18 9h1.5a2.5 2.5 0 000-5C17 4 17 7 17 7" />
                  <path d="M4 22h16" />
                  <path d="M10 22V2h4v20" />
                  <path d="M6 22V10h4" />
                  <path d="M14 10h4v12" />
                </svg>
              )}
            </span>
            <span style={{ fontSize: 8, letterSpacing: "0.1em", color: iconColor }}>{n.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function Router() {
  return (
    <div
      style={{
        background: G.bg,
        height: "100svh",
        fontFamily: G.sans,
        maxWidth: 480,
        margin: "0 auto",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}
    >
      <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", minHeight: 0 }}>
        <Switch>
          <Route path="/archive" component={Archive} />
          <Route path="/case/:id" component={CaseDetail} />
          <Route path="/submit" component={CaseSubmission} />
          <Route path="/consult/:id" component={ConsultRoom} />
          <Route path="/leaderboard" component={Leaderboard} />
          <Route path="/notifications" component={Notifications} />
          <Route path="/outcome/:id" component={OutcomeLoop} />
          <Route path="/annotate/:id" component={ImageAnnotator} />
          <Route path="/case-studies" component={CaseStudyLibrary} />
          <Route path="/profile" component={Profile} />
          <Route component={NotFound} />
        </Switch>
      </div>
      <BottomNav />
    </div>
  );
}

function FullWidthWithNav({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100dvh" }}>
      <div style={{ flex: 1, overflow: "auto" }}>{children}</div>
      <BottomNav />
    </div>
  );
}

function App() {
  const [location] = useLocation();
  const isSourcer = location.startsWith("/sourcer");
  const isDdx = location.startsWith("/ddx");
  const isFeed = location.startsWith("/feed");
  const isHome = location === "/" || location === "";
  const isOutbreaks = location.startsWith("/outbreaks");
  const isSmart = location.startsWith("/smart");

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <ErrorBoundary>
          {isSmart ? (
            <Switch>
              <Route path="/smart/launch" component={SmartLaunch} />
              <Route path="/smart/app" component={SmartApp} />
            </Switch>
          ) : isSourcer ? (
            <Switch>
              <Route path="/sourcer" component={CaseSourcer} />
            </Switch>
          ) : isDdx ? (
            <FullWidthWithNav>
              <Switch>
                <Route path="/ddx" component={DDxPage} />
              </Switch>
            </FullWidthWithNav>
          ) : isFeed ? (
            <Dashboard />
          ) : isHome ? (
            <FullWidthWithNav>
              <HomePage />
            </FullWidthWithNav>
          ) : isOutbreaks ? (
            <CortexaOutbreaks />
          ) : (
            <Router />
          )}
        </ErrorBoundary>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
