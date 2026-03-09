import type { Case, Alert } from "@shared/schema";
import { alertsTable } from "@shared/schema";
import { db } from "./db";
import { like } from "drizzle-orm";
import { storage } from "./storage";
import { broadcastEvent } from "./sse";

const SEED_ALERT_IDS = ["SYN-B291", "SYN-X912", "SYN-1847", "SYN-9021", "SYN-3310"];

let lastGenTime = 0;
const COOLDOWN_MS = 15000;

function tagOverlap(a: string[], b: string[]): number {
  const setA = new Set(a.map(t => t.toUpperCase()));
  const setB = new Set(b.map(t => t.toUpperCase()));
  let shared = 0;
  for (const t of setA) if (setB.has(t)) shared++;
  const union = new Set([...setA, ...setB]).size;
  return union > 0 ? shared / union : 0;
}

function dxSimilarity(a: string | null, b: string | null): number {
  if (!a || !b) return 0;
  const wa = new Set(a.toLowerCase().replace(/[^a-z0-9\s]/g, "").split(/\s+/).filter(w => w.length > 3));
  const wb = new Set(b.toLowerCase().replace(/[^a-z0-9\s]/g, "").split(/\s+/).filter(w => w.length > 3));
  let shared = 0;
  for (const w of wa) if (wb.has(w)) shared++;
  const union = new Set([...wa, ...wb]).size;
  return union > 0 ? shared / union : 0;
}

function coldSweepMatch(resolved: Case, unresolved: Case): number {
  if (!resolved.dx || !unresolved.differential?.length) return 0;
  const dxLower = resolved.dx.toLowerCase();
  for (const d of unresolved.differential) {
    if (d.status === "ruled-out") continue;
    const dName = d.name.toLowerCase();
    const words = dxLower.split(/\s+/).filter(w => w.length > 3);
    const matchCount = words.filter(w => dName.includes(w)).length;
    if (matchCount >= 2 || dName.includes(dxLower) || dxLower.includes(dName)) {
      return 0.7 + Math.min(matchCount * 0.05, 0.25);
    }
  }
  return 0;
}

interface CandidateAlert {
  caseId: string;
  matchedCaseId: string;
  conf: number;
  type: "match" | "cold_sweep";
  dx: string;
  loc: string;
  flag: string;
}

const COUNTRY_TO_FLAG: Record<string, string> = {
  "United Kingdom": "GB", "Singapore": "SG", "Egypt": "EG", "Nigeria": "NG",
  "Brazil": "BR", "Indonesia": "ID", "Germany": "DE", "Japan": "JP",
  "United States": "US", "India": "IN", "Kenya": "KE", "Peru": "PE",
  "Ghana": "GH", "Thailand": "TH", "Pakistan": "PK", "Saudi Arabia": "SA",
  "Vietnam": "VN", "South Korea": "KR", "Italy": "IT", "China": "CN",
  "France": "FR", "Australia": "AU", "South Africa": "ZA", "Mexico": "MX",
  "Argentina": "AR", "Colombia": "CO", "Chile": "CL", "Iran": "IR",
  "Turkey": "TR", "Jordan": "JO", "Philippines": "PH", "Bangladesh": "BD",
  "Morocco": "MA", "Algeria": "DZ", "Denmark": "DK", "Norway": "NO",
  "Spain": "ES", "Netherlands": "NL", "Romania": "RO", "Poland": "PL",
  "Russia": "RU", "Malaysia": "MY", "Uganda": "UG", "Tanzania": "TZ",
  "Ethiopia": "ET", "Taiwan": "TW", "Greece": "GR", "Sweden": "SE",
  "Switzerland": "CH", "Nepal": "NP", "Myanmar": "MM", "Cambodia": "KH",
  "New Zealand": "NZ", "Canada": "CA", "Cuba": "CU", "Ecuador": "EC",
  "Venezuela": "VE", "Tunisia": "TN", "Libya": "LY", "Iraq": "IQ",
  "Lebanon": "LB", "UAE": "AE", "United Arab Emirates": "AE",
  "Sri Lanka": "LK", "Senegal": "SN", "Cameroon": "CM", "Mozambique": "MZ",
  "Bolivia": "BO", "Paraguay": "PY", "Democratic Republic of Congo": "CD",
};

function resolveFlag(c: Case): string {
  if (c.flag && c.flag !== "XX" && c.flag !== "ZZ" && c.flag !== "UN") return c.flag;
  return COUNTRY_TO_FLAG[c.country] || "XX";
}

function timeAgo(): string {
  const mins = [2, 5, 8, 12, 18, 25, 34, 42, 55];
  const m = mins[Math.floor(Math.random() * mins.length)];
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h`;
}

export async function generateCaseAlerts(): Promise<void> {
  const now = Date.now();
  if (now - lastGenTime < COOLDOWN_MS) return;
  lastGenTime = now;

  const cases = await storage.getCases();
  if (cases.length < 2) return;

  const resolved = cases.filter(c => c.resolved && c.dx);
  const unresolved = cases.filter(c => !c.resolved);
  const candidates: CandidateAlert[] = [];

  for (let i = 0; i < cases.length; i++) {
    for (let j = i + 1; j < cases.length; j++) {
      const a = cases[i], b = cases[j];
      if (a.country === b.country && a.country !== "Unknown") continue;
      if (!a.tags?.length || !b.tags?.length) continue;

      const tOverlap = tagOverlap(a.tags, b.tags);
      const dSim = dxSimilarity(a.dx, b.dx);
      const combined = tOverlap * 0.6 + dSim * 0.4;

      if (combined >= 0.15 && (tOverlap >= 0.2 || dSim >= 0.3)) {
        const conf = Math.min(99, Math.round(combined * 100 + 15));
        const dx = a.dx || b.dx || a.tags[0] || "Clinical similarity";
        candidates.push({
          caseId: a.id,
          matchedCaseId: b.id,
          conf,
          type: "match",
          dx: `${dx} -- cross-regional pattern`,
          loc: b.loc || b.country,
          flag: resolveFlag(b),
        });
      }
    }
  }

  for (const r of resolved) {
    for (const u of unresolved) {
      if (r.country === u.country && r.country !== "Unknown") continue;
      const score = coldSweepMatch(r, u);
      if (score > 0) {
        const conf = Math.min(99, Math.round(score * 100));
        candidates.push({
          caseId: u.id,
          matchedCaseId: r.id,
          conf,
          type: "cold_sweep",
          dx: `${r.dx} -- retroactive match`,
          loc: r.loc || r.country,
          flag: resolveFlag(r),
        });
      }
    }
  }

  candidates.sort((a, b) => b.conf - a.conf);

  const seen = new Set<string>();
  const diverse: CandidateAlert[] = [];
  for (const c of candidates) {
    const key = [c.caseId, c.matchedCaseId].sort().join("-");
    if (seen.has(key)) continue;
    seen.add(key);
    diverse.push(c);
    if (diverse.length >= 25) break;
  }

  await db.delete(alertsTable).where(like(alertsTable.id, "SYN-A-%"));

  for (let i = 0; i < diverse.length; i++) {
    const c = diverse[i];
    const id = `SYN-A-${String(i + 1).padStart(3, "0")}`;
    await db.insert(alertsTable).values({
      id,
      conf: c.conf,
      dx: c.dx,
      loc: c.loc,
      flag: c.flag,
      ago: timeAgo(),
      caseId: c.caseId,
      type: c.type,
      matchedCaseId: c.matchedCaseId,
    }).onConflictDoNothing();
  }

  if (diverse.length > 0) {
    broadcastEvent("alert:new", { count: diverse.length });
  }
  console.log(`[matching] Generated ${diverse.length} auto-alerts from ${cases.length} cases`);
}
