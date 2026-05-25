import type { Case, Alert } from "@shared/schema";
import { alertsTable } from "@shared/schema";
import { db } from "./db";
import { sql, like } from "drizzle-orm";
import { storage } from "./storage";
import { broadcastEvent } from "./sse";

const SEED_ALERT_IDS = ["SYN-B291", "SYN-X912", "SYN-1847", "SYN-9021", "SYN-3310"];

interface MatchableCase {
  id: string;
  flag: string;
  loc: string;
  country: string;
  tags: string[];
  dx: string | null;
  resolved: boolean;
}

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

const MED_ABBR = new Set(["TB","IGM","WBC","ALT","TSH","CNS","ANA","HIV","SLE","CLL","CRP","ESR","ECG","EEG","MRI","CT","LP","CSF","DIC","AML","CML","ALL","SJS","TEN","HUS","TTP","DKA","SIAD","IBD","IBS","MS","ALS","SMA"]);

function dxSimilarity(a: string | null, b: string | null): number {
  if (!a || !b) return 0;
  const wa = new Set(a.toLowerCase().replace(/[^a-z0-9\s]/g, "").split(/\s+/).filter(w => w.length > 3 || MED_ABBR.has(w.toUpperCase())));
  const wb = new Set(b.toLowerCase().replace(/[^a-z0-9\s]/g, "").split(/\s+/).filter(w => w.length > 3 || MED_ABBR.has(w.toUpperCase())));
  let shared = 0;
  for (const w of wa) if (wb.has(w)) shared++;
  const union = new Set([...wa, ...wb]).size;
  return union > 0 ? shared / union : 0;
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

function resolveFlag(c: MatchableCase): string {
  if (c.flag && c.flag !== "XX" && c.flag !== "ZZ" && c.flag !== "UN") return c.flag;
  return COUNTRY_TO_FLAG[c.country] || "XX";
}

function timeAgo(createdAt?: Date): string {
  if (!createdAt) return "0m";
  const diffMs = Date.now() - createdAt.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 60) return `${diffMins}m`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h`;
  return `${Math.floor(diffHours / 24)}d`;
}

export async function generateCaseAlerts(): Promise<void> {
  const now = Date.now();
  if (now - lastGenTime < COOLDOWN_MS) return;
  lastGenTime = now;

  const candidates: CandidateAlert[] = [];

  try {
    const simRows = await db.execute(sql`
      SELECT si.case_id, si.similar_case_id, si.combined_score,
             a.dx AS a_dx, a.country AS a_country, a.loc AS a_loc, a.flag AS a_flag, a.tags AS a_tags, a.resolved AS a_resolved,
             b.dx AS b_dx, b.country AS b_country, b.loc AS b_loc, b.flag AS b_flag, b.tags AS b_tags, b.resolved AS b_resolved
      FROM similarity_index si
      JOIN cases a ON a.id = si.case_id
      JOIN cases b ON b.id = si.similar_case_id
      WHERE si.combined_score >= 0.45
        AND (a.country != b.country OR a.country = 'Unknown')
      ORDER BY si.combined_score DESC
      LIMIT 2000
    `);

    for (const row of simRows.rows as any[]) {
      const conf = Math.min(99, Math.round(Number(row.combined_score) * 100));
      const dx = row.a_dx || row.b_dx || "Clinical similarity";
      const type: "match" | "cold_sweep" = (row.a_resolved || row.b_resolved) ? "cold_sweep" : "match";
      candidates.push({
        caseId: row.case_id,
        matchedCaseId: row.similar_case_id,
        conf,
        type,
        dx: `${dx} -- cross-regional pattern`,
        loc: row.b_loc || row.b_country,
        flag: row.b_flag || "XX",
      });
    }
  } catch {
    const cases = await storage.getCaseSample(500);
    if (cases.length < 2) return;

    const resolved = cases.filter(c => c.resolved && c.dx);
    const unresolved = cases.filter(c => !c.resolved);

    for (let i = 0; i < cases.length; i++) {
      for (let j = i + 1; j < cases.length; j++) {
        const a = cases[i], b = cases[j];
        if (a.country === b.country && a.country !== "Unknown") continue;
        if (!a.tags?.length || !b.tags?.length) continue;
        const tOverlap = tagOverlap(a.tags, b.tags);
        const dSim = dxSimilarity(a.dx, b.dx);
        const combined = tOverlap * 0.6 + dSim * 0.4;
        if (combined >= 0.45 && (tOverlap >= 0.35 || dSim >= 0.45)) {
          const conf = Math.min(99, Math.round(combined * 100));
          const dx = a.dx || b.dx || a.tags[0] || "Clinical similarity";
          candidates.push({ caseId: a.id, matchedCaseId: b.id, conf, type: "match", dx: `${dx} -- cross-regional pattern`, loc: b.loc || b.country, flag: resolveFlag(b) });
        }
      }
    }

    for (const r of resolved.slice(0, 500)) {
      for (const u of unresolved.slice(0, 200)) {
        if (r.country === u.country && r.country !== "Unknown") continue;
        if (!r.tags?.length || !u.tags?.length) continue;
        const tOverlap = tagOverlap(r.tags, u.tags);
        const dSim = dxSimilarity(r.dx, u.dx);
        const score = tOverlap * 0.5 + dSim * 0.5;
        if (score >= 0.40) {
          const conf = Math.min(99, Math.round(score * 100));
          candidates.push({ caseId: u.id, matchedCaseId: r.id, conf, type: "cold_sweep", dx: `${r.dx} -- retroactive match`, loc: r.loc || r.country, flag: resolveFlag(r) });
        }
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
  console.log(`[matching] Generated ${diverse.length} auto-alerts from similarity index`);
}
