import { Component, type ReactNode } from "react";
import { G } from "@/lib/constants";

interface Props { children: ReactNode; }
interface State { error: Error | null; }

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch() {}

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        minHeight: "100dvh",
        background: G.bg,
        padding: 32,
        gap: 20,
        textAlign: "center",
      }}>
        <div style={{
          width: 56,
          height: 56,
          borderRadius: "50%",
          border: `2px solid ${G.critical}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: G.mono,
          fontSize: 22,
          color: G.critical,
          fontWeight: 700,
        }}>!</div>
        <div style={{ fontFamily: G.serif, fontSize: 22, color: G.text }}>Something went wrong</div>
        <div style={{ fontSize: 12, color: G.muted, fontFamily: G.mono, maxWidth: 280, lineHeight: 1.6 }}>
          {this.state.error.message || "An unexpected error occurred."}
        </div>
        <button
          onClick={() => window.location.reload()}
          style={{
            background: G.teal,
            border: "none",
            color: "#fff",
            borderRadius: 8,
            padding: "12px 28px",
            fontSize: 12,
            fontWeight: 700,
            cursor: "pointer",
            letterSpacing: "0.1em",
            fontFamily: G.mono,
          }}
        >
          RELOAD APP
        </button>
      </div>
    );
  }
}
