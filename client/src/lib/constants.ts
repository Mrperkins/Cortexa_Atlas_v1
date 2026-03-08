export const G = {
  navy: "#0A1628",
  teal: "#0E7C7B",
  gold: "#C9943A",
  bg: "#F4F1EC",
  warm: "#F9F6F1",
  white: "#FFFFFF",
  border: "#E8E3DA",
  text: "#1A1A1A",
  muted: "#9CA3AF",
  green: "#22C55E",
  greenBg: "#DCFCE7",
  amber: "#F59E0B",
  amberBorder: "#FDE68A",
  critical: "#EF4444",
  blue: "#3B82F6",
  cyan: "#06B6D4",
  panel: "#0F1D30",
  serif: "'Instrument Serif', Georgia, serif",
  mono: "'DM Mono', 'JetBrains Mono', monospace",
  sans: "'Inter', 'DM Sans', sans-serif",
};

export const TIER_INFO = [
  { tier: 6, name: "Founding Fellow", color: G.gold, desc: "First 100 clinicians \u00b7 Permanent", diamonds: "\u25c8\u25c8\u25c8\u25c8\u25c8\u25c8" },
  { tier: 5, name: "Fellow of Syndex", color: G.gold, desc: "Top 2% globally \u00b7 Peer-nominated by 5 Consultants+", diamonds: "\u25c8\u25c8\u25c8\u25c8\u25c8" },
  { tier: 4, name: "Consultant", color: G.teal, desc: "Top 15% in specialty \u00b7 10+ consults", diamonds: "\u25c8\u25c8\u25c8\u25c8" },
  { tier: 3, name: "Attending", color: G.cyan, desc: "20 contributions \u00b7 3 diagnostic pivots", diamonds: "\u25c8\u25c8\u25c8" },
  { tier: 2, name: "Fellow", color: G.blue, desc: "5 contributions \u00b7 1 case submitted", diamonds: "\u25c8\u25c8" },
  { tier: 1, name: "Resident", color: "#6B7280", desc: "Account created \u00b7 Verified", diamonds: "\u25c8" },
];

export function getTierInfo(tier: number) {
  return TIER_INFO.find(t => t.tier === tier) || TIER_INFO[5];
}
