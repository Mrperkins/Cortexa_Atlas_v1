import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { G } from "@/lib/constants";
import Dashboard from "@/pages/dashboard";
import Archive from "@/pages/archive";
import CaseDetail from "@/pages/case-detail";
import CaseSubmission from "@/pages/case-submission";
import ConsultRoom from "@/pages/consult-room";
import Leaderboard from "@/pages/leaderboard";
import Notifications from "@/pages/notifications";
import OutcomeLoop from "@/pages/outcome-loop";
import ImageAnnotator from "@/pages/image-annotator";
import CaseStudyLibrary from "@/pages/case-study-library";
import NotFound from "@/pages/not-found";

function BottomNav() {
  const [location, navigate] = useLocation();

  const navItems = [
    { id: "/", icon: "▦", label: "NETWORK" },
    { id: "/archive", icon: "◫", label: "ARCHIVE" },
    { id: "/submit", icon: "+", label: "SUBMIT", special: true },
    { id: "/notifications", icon: "!", label: "ALERTS" },
    { id: "/leaderboard", icon: "◈", label: "RANKS" },
  ];

  const hideNav = location.startsWith("/consult");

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
              color: active ? G.teal : G.muted,
              transition: "color 0.15s",
              position: "relative",
              fontFamily: G.mono,
            }}
          >
            <span style={{ fontSize: n.special ? 22 : 17, position: "relative" }}>
              {n.icon}
              {n.id === "/notifications" && (
                <span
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
                  2
                </span>
              )}
            </span>
            <span style={{ fontSize: 8, letterSpacing: "0.1em", color: active ? G.teal : G.muted }}>{n.label}</span>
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
        fontFamily: G.mono,
        maxWidth: 480,
        margin: "0 auto",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}
    >
      <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", minHeight: 0 }}>
        <Switch>
          <Route path="/" component={Dashboard} />
          <Route path="/archive" component={Archive} />
          <Route path="/case/:id" component={CaseDetail} />
          <Route path="/submit" component={CaseSubmission} />
          <Route path="/consult/:id" component={ConsultRoom} />
          <Route path="/leaderboard" component={Leaderboard} />
          <Route path="/notifications" component={Notifications} />
          <Route path="/outcome/:id" component={OutcomeLoop} />
          <Route path="/annotate/:id" component={ImageAnnotator} />
          <Route path="/case-studies" component={CaseStudyLibrary} />
          <Route component={NotFound} />
        </Switch>
      </div>
      <BottomNav />
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
