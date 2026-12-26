import { createHash } from "node:crypto";
import { alertsTable } from "@shared/schema";
import { db } from "./db";
import { sql, and, eq, notInArray } from "drizzle-orm";
import { storage } from "./storage";
import { getDeploymentScope } from "./security/deployment-scope";
import { exposureRecordSchema, matchContext, widespreadTerms } from "../shared/exposure-record.ts";

interface MatchableCase {
  id: string;
  flag: string;
  loc: string;
  country: string;
  tags: string[];
  dx: string | null;
  resolved: boolean;
  pmid?: string | null;
  sourceUrl?: string | null;
}

let lastGenTime = 0;
const COOLDOWN_MS = 15000;
let trailingRun: ReturnType<typeof setTimeout> | undefined;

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

interface CandidateAlert {
  caseId: string;
  matchedCaseId: string;
  conf: number;
  type: "match" | "cold_sweep";
  unresolved: boolean;
  sharedContext: boolean;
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

function resolveFlag(c: Pick<MatchableCase, "flag" | "country">): string {
  if (c.flag && c.flag !== "XX" && c.flag !== "ZZ" && c.flag !== "UN") return c.flag;
  return COUNTRY_TO_FLAG[c.country] || "XX";
}

/** Two records of one publication are not independent evidence of a pattern. */
function samePublication(a: Pick<MatchableCase, "pmid" | "sourceUrl">, b: Pick<MatchableCase, "pmid" | "sourceUrl">): boolean {
  return Boolean((a.pmid && a.pmid === b.pmid) || (a.sourceUrl && a.sourceUrl === b.sourceUrl));
}

function pairKey(a: string, b: string): string {
  return JSON.stringify([a, b].sort());
}

function candidateForPair(a: Omit<MatchableCase, "tags">, b: Omit<MatchableCase, "tags">, conf: number, context: string[] = []): CandidateAlert {
  // Keep unresolved cases first for follow-up. Use case ID to break ties so
  // retrieval order cannot change the displayed evidence for a stable pair.
  const aFirst = a.resolved === b.resolved ? a.id < b.id : !a.resolved;
  const [source, matched] = aFirst ? [a, b] : [b, a];
  const type = source.resolved || matched.resolved ? "cold_sweep" : "match";
  const preferred = matched.resolved && !source.resolved ? matched : source;
  const other = preferred === source ? matched : source;
  const sameCountry = a.country === b.country && Boolean(a.country) && a.country !== "Unknown";
  const hypothesis = preferred.dx || other.dx || "Clinical similarity";
  return {
    caseId: source.id,
    matchedCaseId: matched.id,
    conf,
    type,
    unresolved: !source.resolved,
    sharedContext: context.length > 0,
    dx: context.length
      ? `${hypothesis} -- shared context to review (${context.join("; ")})`
      : `${hypothesis} -- ${sameCountry ? "same-country" : "cross-regional"} pattern`,
    loc: matched.loc || matched.country,
    flag: resolveFlag(matched),
  };
}

const CONTEXT_CASE_LIMIT = 1500;
const CONTEXT_ALERT_LIMIT = 15; // Leaves room for matches with solved cases.

/** Compare unsolved cases with each other by symptoms, place, time and exposure.
 * The displayed number is symptom overlap only; the shared context is spelled out. */
async function sharedContextCandidates(tenantId: string, dataEnvironment: string): Promise<CandidateAlert[]> {
  const found = await db.execute(sql`
    SELECT id, dx, flag, loc, country, symptoms, presentation, pmid, source_url, exposure_record
    FROM cases
    WHERE tenant_id = ${tenantId} AND data_environment = ${dataEnvironment}
      AND resolved = false AND exposure_record IS NOT NULL
    ORDER BY id DESC LIMIT ${CONTEXT_CASE_LIMIT}
  `);
  const cases = (found.rows as any[]).flatMap(row => {
    const exposures = exposureRecordSchema.safeParse(row.exposure_record);
    return exposures.success ? [{
      id: row.id, dx: row.dx, flag: row.flag, loc: row.loc, country: row.country, resolved: false,
      symptoms: row.symptoms ?? "", presentation: row.presentation, pmid: row.pmid, sourceUrl: row.source_url, exposures: exposures.data,
    }] : [];
  });
  const ignored = widespreadTerms(cases);
  const matches: Array<{ candidate: CandidateAlert; strength: number }> = [];
  for (let i = 0; i < cases.length; i++) for (let j = i + 1; j < cases.length; j++) {
    if (samePublication(cases[i], cases[j])) continue;
    const match = matchContext(cases[i], cases[j], ignored);
    if (match) matches.push({
      candidate: candidateForPair(cases[i], cases[j], Math.round(match.clinical * 100), match.reasons),
      strength: match.reasons.length + match.clinical,
    });
  }
  return matches.sort((a, b) => b.strength - a.strength || pairKey(a.candidate.caseId, a.candidate.matchedCaseId).localeCompare(pairKey(b.candidate.caseId, b.candidate.matchedCaseId)))
    .slice(0, CONTEXT_ALERT_LIMIT).map(entry => entry.candidate);
}

export async function generateCaseAlerts(): Promise<void> {
  const now = Date.now();
  if (now - lastGenTime < COOLDOWN_MS) {
    // Run once when the cooldown ends, so a case saved in this window is not skipped.
    if (!trailingRun) {
      trailingRun = setTimeout(() => {
        trailingRun = undefined;
        generateCaseAlerts().catch(() => console.error("[matching] deferred run failed"));
      }, COOLDOWN_MS - (now - lastGenTime));
      trailingRun.unref();
    }
    return;
  }
  lastGenTime = now;

  const { tenantId, dataEnvironment } = getDeploymentScope();
  const candidates: CandidateAlert[] = [];

  try {
    const simRows = await db.execute(sql`
      SELECT si.case_id, si.similar_case_id, si.combined_score,
             a.dx AS a_dx, a.country AS a_country, a.loc AS a_loc, a.flag AS a_flag, a.tags AS a_tags, a.resolved AS a_resolved,
             b.dx AS b_dx, b.country AS b_country, b.loc AS b_loc, b.flag AS b_flag, b.tags AS b_tags, b.resolved AS b_resolved
      FROM similarity_index si
      JOIN cases a ON a.id = si.case_id
      JOIN cases b ON b.id = si.similar_case_id
      WHERE si.combined_score >= 0.15
        AND si.tenant_id = ${tenantId} AND si.data_environment = ${dataEnvironment}
        AND a.tenant_id = si.tenant_id AND a.data_environment = si.data_environment
        AND b.tenant_id = si.tenant_id AND b.data_environment = si.data_environment
        AND (a.pmid IS NULL OR a.pmid = '' OR a.pmid IS DISTINCT FROM b.pmid)
        AND (a.source_url IS NULL OR a.source_url = '' OR a.source_url IS DISTINCT FROM b.source_url)
      ORDER BY (a.resolved AND b.resolved), si.combined_score DESC, si.case_id, si.similar_case_id
      LIMIT 2000
    `);

    for (const row of simRows.rows as any[]) {
      const score = Number(row.combined_score);
      if (!Number.isFinite(score) || score < 0 || row.case_id === row.similar_case_id) continue;
      // The existing vector index can weight resolved pairs above 1.
      const conf = Math.min(100, Math.round(score * 100));
      candidates.push(candidateForPair(
        { id: row.case_id, dx: row.a_dx, resolved: row.a_resolved, loc: row.a_loc, country: row.a_country, flag: row.a_flag },
        { id: row.similar_case_id, dx: row.b_dx, resolved: row.b_resolved, loc: row.b_loc, country: row.b_country, flag: row.b_flag },
        conf,
      ));
    }
  } catch {
    console.warn("[matching] Similarity index unavailable; using case sample");
  }
  if (candidates.length === 0) {
    const cases = await storage.getCaseSample(2000, tenantId, dataEnvironment);

    const resolved = cases.filter(c => c.resolved && c.dx);
    const unresolved = cases.filter(c => !c.resolved);

    for (let i = 0; i < cases.length; i++) {
      for (let j = i + 1; j < cases.length; j++) {
        const a = cases[i], b = cases[j];
        if (samePublication(a, b)) continue;
        if (!a.tags?.length || !b.tags?.length) continue;
        const tOverlap = tagOverlap(a.tags, b.tags);
        const dSim = dxSimilarity(a.dx, b.dx);
        const combined = tOverlap * 0.6 + dSim * 0.4;
        if (combined >= 0.15 && (tOverlap >= 0.2 || dSim >= 0.3)) {
          candidates.push(candidateForPair(a, b, Math.round(combined * 100)));
        }
      }
    }

    for (const r of resolved.slice(0, 500)) {
      for (const u of unresolved.slice(0, 200)) {
        if (samePublication(r, u)) continue;
        if (!r.tags?.length || !u.tags?.length) continue;
        const tOverlap = tagOverlap(r.tags, u.tags);
        const dSim = dxSimilarity(r.dx, u.dx);
        const score = tOverlap * 0.5 + dSim * 0.5;
        if (score >= 0.25) {
          candidates.push(candidateForPair(u, r, Math.round(score * 100)));
        }
      }
    }
  }

  // Added after the fallback check, so context never hides an unavailable index.
  candidates.push(...await sharedContextCandidates(tenantId, dataEnvironment));

  // Unsolved cases that share an exposure, or a place and time, are the ones a
  // similarity score alone would bury, so they come first.
  // An open case needs an answer, so it comes before a pair that is already solved.
  candidates.sort((a, b) => Number(b.sharedContext) - Number(a.sharedContext) || Number(b.unresolved) - Number(a.unresolved) || b.conf - a.conf ||
    pairKey(a.caseId, a.matchedCaseId).localeCompare(pairKey(b.caseId, b.matchedCaseId)));

  const seen = new Set<string>();
  const diverse: CandidateAlert[] = [];
  for (const c of candidates) {
    const key = pairKey(c.caseId, c.matchedCaseId);
    if (seen.has(key)) continue;
    seen.add(key);
    diverse.push(c);
    if (diverse.length >= 25) break;
  }

  const scopeKey = JSON.stringify(["generated-alerts", tenantId, dataEnvironment]);
  const rows = diverse.map(({ unresolved: _unresolved, sharedContext: _sharedContext, ...candidate }) => ({
    ...candidate,
    id: `MATCH-${createHash("sha256").update(scopeKey).update(pairKey(candidate.caseId, candidate.matchedCaseId)).digest("base64url").slice(0, 14)}`,
    tenantId,
    dataEnvironment,
    ago: "unknown",
    generatedActive: true,
    evidenceRevision: 1,
  }));

  await db.transaction(async tx => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${scopeKey}, 0))`);
    const retired = await tx.update(alertsTable).set({ generatedActive: false }).where(and(
      eq(alertsTable.tenantId, tenantId),
      eq(alertsTable.dataEnvironment, dataEnvironment),
      eq(alertsTable.generatedActive, true),
      rows.length ? notInArray(alertsTable.id, rows.map(row => row.id)) : undefined,
    ));
    for (const row of rows) {
      // Reviews bind to the ordered case roles and displayed evidence. A
      // ranking change alone preserves the review under the same pair ID.
      const evidenceChanged = sql`(${alertsTable.evidenceRevision} IS NULL
        OR ${alertsTable.caseId} IS DISTINCT FROM ${row.caseId}
        OR ${alertsTable.matchedCaseId} IS DISTINCT FROM ${row.matchedCaseId}
        OR ${alertsTable.dx} IS DISTINCT FROM ${row.dx}
        OR ${alertsTable.loc} IS DISTINCT FROM ${row.loc}
        OR ${alertsTable.flag} IS DISTINCT FROM ${row.flag}
        OR ${alertsTable.type} IS DISTINCT FROM ${row.type})`;
      const updated = await tx.insert(alertsTable).values(row).onConflictDoUpdate({
        target: alertsTable.id,
        set: {
          conf: row.conf, dx: row.dx, loc: row.loc, flag: row.flag, type: row.type,
          caseId: row.caseId, matchedCaseId: row.matchedCaseId, generatedActive: true,
          evidenceRevision: sql`CASE WHEN ${evidenceChanged}
            THEN COALESCE(${alertsTable.evidenceRevision}, 0) + 1
            ELSE ${alertsTable.evidenceRevision} END`,
          confirmed: sql`CASE WHEN ${evidenceChanged} THEN false ELSE ${alertsTable.confirmed} END`,
          reviewHistory: sql`CASE WHEN ${evidenceChanged} AND ${alertsTable.confirmed}
            THEN ${alertsTable.reviewHistory} || jsonb_build_array(jsonb_build_object(
              'revision', ${alertsTable.evidenceRevision},
              'hypothesis', ${alertsTable.dx},
              'alertType', ${alertsTable.type},
              'caseId', ${alertsTable.caseId},
              'matchedCaseId', ${alertsTable.matchedCaseId},
              'loc', ${alertsTable.loc},
              'flag', ${alertsTable.flag}
            )) ELSE ${alertsTable.reviewHistory} END`,
        },
        setWhere: sql`${alertsTable.tenantId} = ${tenantId}
          AND ${alertsTable.dataEnvironment} = ${dataEnvironment}
          AND ${alertsTable.generatedActive} IS NOT NULL
          AND ((${alertsTable.caseId} = ${row.caseId} AND ${alertsTable.matchedCaseId} = ${row.matchedCaseId})
            OR (${alertsTable.caseId} = ${row.matchedCaseId} AND ${alertsTable.matchedCaseId} = ${row.caseId}))`,
      });
      if (updated.rowCount !== 1) throw new Error("Generated alert identity collision");
    }
    if (rows.length || retired.rowCount) {
      const payload = JSON.stringify({ type: "alert:new", tenantId, dataEnvironment });
      await tx.execute(sql`SELECT pg_notify('cortexa_events', ${payload})`);
    }
  });
  console.log(`[matching] Generated ${diverse.length} auto-alerts from similarity index`);
}
