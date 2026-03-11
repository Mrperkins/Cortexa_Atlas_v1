export const G = {
  navy: "#0A1628",
  teal: "#0A7C6E",
  gold: "#C9943A",
  bg: "#F4F1EC",
  warm: "#EDE9E1",
  white: "#FFFFFF",
  border: "#E5E0D8",
  text: "#1A1A1A",
  muted: "#9CA3AF",
  green: "#16A34A",
  greenBg: "#DCFCE7",
  amber: "#D97706",
  amberBorder: "#FDE68A",
  critical: "#DC2626",
  blue: "#1B4F8A",
  cyan: "#2196A6",
  panel: "#0F1D30",
  serif: "'Instrument Serif', Georgia, serif",
  mono: "'DM Mono', 'Fira Code', monospace",
  sans: "'Lato', system-ui, sans-serif",
};

export const TIER_INFO = [
  { tier: 6, name: "Founding Fellow", color: G.gold, desc: "First 100 clinicians \u00b7 Permanent", diamonds: "\u25c8\u25c8\u25c8\u25c8\u25c8\u25c8" },
  { tier: 5, name: "Fellow of Cortexa", color: G.gold, desc: "Top 2% globally \u00b7 Peer-nominated by 5 Consultants+", diamonds: "\u25c8\u25c8\u25c8\u25c8\u25c8" },
  { tier: 4, name: "Consultant", color: G.teal, desc: "Top 15% in specialty \u00b7 10+ consults", diamonds: "\u25c8\u25c8\u25c8\u25c8" },
  { tier: 3, name: "Attending", color: G.cyan, desc: "20 contributions \u00b7 3 diagnostic pivots", diamonds: "\u25c8\u25c8\u25c8" },
  { tier: 2, name: "Fellow", color: G.blue, desc: "5 contributions \u00b7 1 case submitted", diamonds: "\u25c8\u25c8" },
  { tier: 1, name: "Resident", color: "#6B7280", desc: "Account created \u00b7 Verified", diamonds: "\u25c8" },
];

export function getTierInfo(tier: number) {
  return TIER_INFO.find(t => t.tier === tier) || TIER_INFO[5];
}
