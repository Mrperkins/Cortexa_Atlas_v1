import { G, getTierInfo } from "@/lib/constants";

export function Dot({ color, pulse = false }: { color: string; pulse?: boolean }) {
  return (
    <span
      data-testid="status-dot"
      className={pulse ? "animate-pulse-dot" : ""}
      style={{ width: 6, height: 6, borderRadius: "50%", background: color, display: "inline-block" }}
    />
  );
}

export function Pill({ label, type, small }: { label: string; type: string; small?: boolean }) {
  const colors: Record<string, { bg: string; text: string; border: string; glow?: string }> = {
    resolved: { bg: `${G.green}15`, text: G.green, border: `${G.green}40` },
    open: { bg: `${G.amber}15`, text: G.amber, border: `${G.amber}40` },
    critical: { bg: `${G.critical}15`, text: G.critical, border: `${G.critical}40` },
    urgent: { bg: `${G.amber}15`, text: G.amber, border: `${G.amber}40` },
    teal: { bg: `${G.teal}15`, text: G.teal, border: `${G.teal}40`, glow: "0 0 8px rgba(10,124,110,0.3)" },
    gold: { bg: `${G.gold}15`, text: G.gold, border: `${G.gold}40` },
  };
  const c = colors[type] || colors.open;
  return (
    <span
      data-testid={`pill-${type}`}
      style={{
        fontFamily: G.mono,
        fontSize: small ? 8 : 10,
        fontWeight: 700,
        letterSpacing: "0.1em",
        color: c.text,
        background: c.bg,
        border: `1px solid ${c.border}`,
        borderRadius: 5,
        padding: small ? "2px 7px" : "3px 10px",
        display: "inline-block",
        boxShadow: c.glow || "none",
      }}
    >
      {label}
    </span>
  );
}

export function Avatar({ initials, size = 36, bg, color }: { initials: string; size?: number; bg?: string; color?: string }) {
  return (
    <div
      data-testid={`avatar-${initials}`}
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        background: bg || G.navy,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: G.mono,
        fontSize: size * 0.32,
        fontWeight: 700,
        color: color || G.teal,
        letterSpacing: "0.05em",
        flexShrink: 0,
      }}
    >
      {initials}
    </div>
  );
}

export function TierBadge({ tier }: { tier: number }) {
  const info = getTierInfo(tier);
  return (
    <span
      data-testid={`tier-badge-${tier}`}
      style={{
        fontFamily: G.mono,
        fontSize: 8,
        fontWeight: 700,
        letterSpacing: "0.1em",
        color: info.color,
        background: `${info.color}15`,
        border: `1px solid ${info.color}30`,
        borderRadius: 4,
        padding: "2px 8px",
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
      }}
    >
      {info.name.toUpperCase()} {info.diamonds}
    </span>
  );
}

export function Spinner({ color, size = 6 }: { color?: string; size?: number }) {
  return (
    <div data-testid="spinner" style={{ display: "flex", gap: 4, alignItems: "center" }}>
      {[0, 1, 2].map(i => (
        <div
          key={i}
          className="animate-bounce-dot"
          style={{
            width: size,
            height: size,
            borderRadius: "50%",
            background: color || G.teal,
            animationDelay: `${i * 0.15}s`,
          }}
        />
      ))}
    </div>
  );
}

export function SectionLabel({ text }: { text: string }) {
  return (
    <div
      style={{
        fontFamily: G.mono,
        fontSize: 9,
        color: G.muted,
        letterSpacing: "0.12em",
        fontWeight: 700,
        marginBottom: 6,
      }}
    >
      {text}
    </div>
  );
}

export function CortexaLogo({ size = 20 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} data-testid="syndex-logo">
      <line x1="12" y1="4" x2="4" y2="10" stroke={G.teal} strokeWidth="1.1" opacity="0.6" />
      <line x1="12" y1="4" x2="20" y2="10" stroke={G.cyan} strokeWidth="1.1" opacity="0.6" />
      <line x1="4" y1="10" x2="7" y2="19" stroke={G.blue} strokeWidth="1.1" opacity="0.6" />
      <line x1="20" y1="10" x2="17" y2="19" stroke={G.cyan} strokeWidth="1.1" opacity="0.6" />
      <line x1="7" y1="19" x2="17" y2="19" stroke={G.blue} strokeWidth="1.1" opacity="0.6" />
      <line x1="4" y1="10" x2="20" y2="10" stroke={G.teal} strokeWidth="0.8" opacity="0.3" />
      <line x1="12" y1="4" x2="7" y2="19" stroke={G.teal} strokeWidth="0.8" opacity="0.3" />
      <line x1="12" y1="4" x2="17" y2="19" stroke={G.teal} strokeWidth="0.8" opacity="0.3" />
      <circle cx="12" cy="4" r="2.5" fill={G.teal} />
      <circle cx="4" cy="10" r="2.2" fill={G.blue} />
      <circle cx="20" cy="10" r="2.2" fill={G.cyan} />
      <circle cx="7" cy="19" r="2.2" fill={G.blue} />
      <circle cx="17" cy="19" r="2.2" fill={G.teal} />
    </svg>
  );
}
