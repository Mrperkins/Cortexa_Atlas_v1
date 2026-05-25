import { G } from "@/lib/constants";

export default function SmartLaunch() {
  return (
    <div style={{
      minHeight: "100svh",
      background: G.navy,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      gap: 20,
      fontFamily: G.mono,
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{
          width: 32,
          height: 32,
          borderRadius: "50%",
          border: `2px solid ${G.teal}`,
          borderTopColor: "transparent",
          animation: "spin 0.8s linear infinite",
        }} />
        <span style={{ color: G.teal, fontSize: 13, letterSpacing: "0.12em", fontWeight: 700 }}>
          CORTEXA ATLAS
        </span>
      </div>
      <p style={{ color: "rgba(255,255,255,0.45)", fontSize: 11, margin: 0, letterSpacing: "0.08em" }}>
        CONNECTING TO EPIC...
      </p>
      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}
