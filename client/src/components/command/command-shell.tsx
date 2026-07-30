import { useLocation } from "wouter";
import {
  Activity,
  BookOpen,
  Building2,
  CircleUserRound,
  FlaskConical,
  FolderSearch2,
  LayoutDashboard,
  Network,
  Settings,
} from "lucide-react";
import { G } from "@/lib/constants";
import type { ReactNode } from "react";

const NAVIGATION = [
  { id: "command", label: "Command", icon: LayoutDashboard },
  { id: "investigations", label: "Investigations", icon: FolderSearch2 },
  { id: "patients", label: "Patients", icon: CircleUserRound },
  { id: "cases", label: "Cases", icon: FlaskConical },
  { id: "network", label: "Network", icon: Network },
  { id: "signals", label: "Signals", icon: Activity },
  { id: "knowledge", label: "Knowledge", icon: BookOpen },
  { id: "operations", label: "Operations", icon: Building2 },
  { id: "administration", label: "Administration", icon: Settings },
] as const;

export function CommandShell({
  active,
  environment,
  allowedDomains,
  children,
}: {
  active: string;
  environment: string;
  allowedDomains?: readonly string[];
  children: ReactNode;
}) {
  const [, navigate] = useLocation();
  const visibleNavigation = allowedDomains
    ? NAVIGATION.filter(item => allowedDomains.includes(item.id))
    : NAVIGATION;
  return (
    <div className="atlas-command-shell">
      <style>{`
        .atlas-command-shell {
          min-height: 100dvh;
          background: #07111f;
          color: #eaf0f5;
          font-family: ${G.sans};
          display: grid;
          grid-template-columns: 216px minmax(0, 1fr);
        }
        .atlas-command-nav {
          position: sticky;
          top: 0;
          height: 100dvh;
          border-right: 1px solid rgba(255,255,255,.08);
          background: #091728;
          padding: 22px 14px;
          box-sizing: border-box;
          overflow: auto;
        }
        .atlas-command-content { min-width: 0; overflow: auto; }
        .atlas-command-grid {
          display: grid;
          grid-template-columns: minmax(220px,.72fr) minmax(420px,1.7fr) minmax(280px,.92fr);
          gap: 14px;
          padding: 0 18px 18px;
        }
        .atlas-investigation-grid {
          display: grid;
          grid-template-columns: 220px minmax(430px,1.55fr) minmax(280px,.9fr);
          gap: 12px;
          padding: 0 18px 18px;
        }
        .atlas-wave3-patient-grid {
          display: grid;
          grid-template-columns: minmax(250px,.75fr) minmax(380px,1.5fr);
        }
        .atlas-wave3-two {
          display: grid;
          grid-template-columns: repeat(2,minmax(0,1fr));
        }
        .atlas-wave3-three {
          display: grid;
          grid-template-columns: repeat(3,minmax(0,1fr));
        }
        .atlas-wave3-four {
          display: grid;
          grid-template-columns: repeat(4,minmax(0,1fr));
        }
        @media (max-width: 1120px) {
          .atlas-command-shell { grid-template-columns: 74px minmax(0,1fr); }
          .atlas-command-nav-label, .atlas-command-brand-copy { display: none; }
          .atlas-command-grid { grid-template-columns: minmax(210px,.72fr) minmax(390px,1.35fr); }
          .atlas-command-intelligence { grid-column: 1 / -1; }
          .atlas-investigation-grid {
            grid-template-columns: 210px minmax(390px,1fr);
          }
          .atlas-investigation-grid > :last-child { grid-column: 1 / -1; }
          .atlas-wave3-patient-grid { grid-template-columns: minmax(220px,.75fr) minmax(340px,1.25fr); }
          .atlas-wave3-four { grid-template-columns: repeat(2,minmax(0,1fr)); }
        }
        @media (max-width: 760px) {
          .atlas-command-shell { display: block; }
          .atlas-command-nav {
            position: static; height: auto; display: flex; gap: 6px;
            padding: 9px; overflow-x: auto; border-right: 0;
            border-bottom: 1px solid rgba(255,255,255,.08);
          }
          .atlas-command-nav button { min-width: 44px; }
          .atlas-command-brand { display: none !important; }
          .atlas-command-grid { display: flex; flex-direction: column; padding: 0 10px 12px; }
          .atlas-investigation-grid {
            display: flex !important;
            flex-direction: column;
            padding: 0 10px 12px !important;
          }
          .atlas-wave3-patient-grid,
          .atlas-wave3-two,
          .atlas-wave3-three,
          .atlas-wave3-four {
            display: flex;
            flex-direction: column;
          }
        }
      `}</style>
      <aside className="atlas-command-nav" aria-label="Atlas Command navigation">
        <div
          className="atlas-command-brand"
          style={{ display: "flex", gap: 10, alignItems: "center", margin: "2px 6px 26px" }}
        >
          <div
            aria-hidden="true"
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              background: `linear-gradient(145deg, ${G.teal}, ${G.cyan})`,
              display: "grid",
              placeItems: "center",
              color: "white",
              fontWeight: 900,
            }}
          >
            A
          </div>
          <div className="atlas-command-brand-copy">
            <div style={{ fontFamily: G.serif, fontSize: 19 }}>Atlas Command</div>
            <div style={{ fontFamily: G.mono, fontSize: 8, color: "#7d92a7", letterSpacing: ".12em" }}>
              HUMAN INTELLIGENCE NETWORK
            </div>
          </div>
        </div>
        <div style={{ display: "grid", gap: 5 }}>
          {visibleNavigation.map(item => {
            const Icon = item.icon;
            const selected = active === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={selected ? "page" : undefined}
                onClick={() =>
                  navigate(item.id === "command" ? "/command" : `/command/${item.id}`)
                }
                style={{
                  minHeight: 44,
                  padding: "0 11px",
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  border: selected
                    ? `1px solid ${G.teal}80`
                    : "1px solid transparent",
                  borderRadius: 9,
                  background: selected ? `${G.teal}22` : "transparent",
                  color: selected ? "#d9fff8" : "#9cb0c3",
                  cursor: "pointer",
                  textAlign: "left",
                }}
              >
                <Icon size={17} aria-hidden="true" />
                <span className="atlas-command-nav-label" style={{ fontSize: 12, fontWeight: 700 }}>
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
        <div
          className="atlas-command-brand-copy"
          style={{
            margin: "26px 6px 0",
            borderTop: "1px solid rgba(255,255,255,.08)",
            paddingTop: 16,
            color: "#8194a7",
            fontFamily: G.mono,
            fontSize: 8,
            lineHeight: 1.7,
            letterSpacing: ".08em",
          }}
        >
          {environment.replaceAll("_", " ").toUpperCase()}
          <br />
          PRODUCTION ACTIVATION BLOCKED
        </div>
      </aside>
      <main className="atlas-command-content">{children}</main>
    </div>
  );
}
