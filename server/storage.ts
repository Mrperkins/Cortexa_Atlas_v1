import type { Case, Alert, AlertWithCases, CaseSummary, CaseStudy, Clinician, LeaderboardEntry, TrendingVector, UserProfile, ProfileStats, ActivityItem, Achievement, PointBreakdown } from "@shared/schema";
import { casesTable, alertsTable, caseStudiesTable, specialistsTable, trendingVectorsTable, kvTable, similarityIndexTable } from "@shared/schema";
import { db } from "./db";
import { eq, desc, sql, ilike, and, count as drizzleCount } from "drizzle-orm";

const SEED_CASES: Case[] = [
  {
    id: "SY-9284", flag: "GB", loc: "London, UK", country: "United Kingdom",
    symptoms: "Acute bilateral tremors, Jaundice, Dysarthria", tags: ["NEUROLOGICAL", "HEPATIC"],
    resolved: true, dx: "Wilson Disease",
    cracked: "Serum ceruloplasmin <0.1 g/L ordered at 48h post-admission \u2014 prompted by Kayser-Fleischer rings on slit-lamp",
    crackedBy: "Dr. Elena Rossi", crackedBySpec: "Rare Disease \u00b7 Fellow of Cortexa",
    diagnosisTime: "2.2", dxDate: "Oct 14, 2023",
    keyMarker: "Ceruloplasmin <0.1 g/L", response: "D-Penicillamine + Zinc",
    differential: [
      { num: "01", name: "Primary biliary cirrhosis", status: "ruled-out" },
      { num: "02", name: "Viral hepatitis with CNS involvement", status: "ruled-out" },
      { num: "03", name: "Wilson Disease", status: "final" },
    ],
    presentation: "34-year-old male. Progressive tremor and dysarthria over 6 weeks. Jaundice with hepatomegaly on examination. ALT 3\u00d7 ULN. Ceruloplasmin critically low at 48h. Kayser-Fleischer rings confirmed on slit-lamp examination by ophthalmology.",
    pearl: "Never miss slit-lamp exam in unexplained hepatitis + neuropsychiatric symptoms in patients under 40. KF rings are pathognomonic.",
    treatment: "D-Penicillamine 250mg QDS titrated to 1g/day + Zinc sulfate 200mg TDS for hepatic maintenance. Monitor 24h urinary copper weekly.",
    outcome: "Full recovery", followUp: "6 months", experts: ["ER", "MT", "AF"],
    timeline: [
      { label: "Submitted", time: "Oct 12, 09:15", done: true },
      { label: "AI matching", time: "Oct 12, 14:30", done: true },
      { label: "Specialist routed", time: "Oct 13, 03:00", done: true },
      { label: "Resolved", time: "Oct 14, 11:20", done: true },
    ],
  },
  {
    id: "SY-4412", flag: "SG", loc: "Singapore", country: "Singapore",
    symptoms: "Progressive ataxia, Visual auras, Dysarthria, Cognitive decline",
    tags: ["NEUROLOGICAL", "OCULAR"], resolved: false, dx: null,
    diagnosisTime: null,
    aiNote: "98% match \u2014 Anti-NMDA Receptor Encephalitis \u00b7 CSF pending",
    cracked: null, crackedBy: null,
    presentation: "34-year-old female. 3-week progressive ataxia with visual aura and word-finding difficulty. No fever. MRI brain unremarkable. CSF sent \u2014 results pending. Working hypothesis: autoimmune encephalitis.",
    pearl: null, treatment: null, outcome: null, followUp: null,
    experts: ["SC", "MT"],
    timeline: [
      { label: "Submitted", time: "Oct 24, 09:12", done: true },
      { label: "AI matching active", time: "Ongoing\u2026", done: false },
    ],
  },
  {
    id: "SY-1055", flag: "EG", loc: "Cairo, Egypt", country: "Egypt",
    symptoms: "Cyclical fever, Renal insufficiency, Serositis", tags: ["INFLAMMATORY", "RENAL"],
    resolved: true, dx: "Familial Mediterranean Fever (Type B)",
    cracked: "Ancestral history mapping + MEFV gene panel (exon 10 mutation M694V) \u2014 ordered after recognising Sephardic Jewish ancestry in 3-generation family tree",
    crackedBy: "Prof. Al-Fayed", crackedBySpec: "Genetics \u00b7 Fellow of Cortexa",
    diagnosisTime: "1.4", dxDate: "Nov 4, 2023",
    keyMarker: "MEFV M694V homozygous", response: "Colchicine 0.5mg BD",
    differential: [
      { num: "01", name: "Adult-onset Still's disease", status: "ruled-out" },
      { num: "02", name: "Systemic lupus erythematosus", status: "ruled-out" },
      { num: "03", name: "Familial Mediterranean Fever", status: "final" },
    ],
    presentation: "28-year-old Sephardic Jewish female. Episodic fever every 4\u20136 weeks since adolescence, each lasting 2\u20133 days. Peritonitis-like pain during attacks. Renal biopsy: AA amyloidosis. ANA negative.",
    pearl: "In recurrent serositis without autoimmune markers, always take a detailed ethnic ancestry history. FMF is vastly underdiagnosed outside endemic regions.",
    treatment: "Colchicine 0.5mg BD \u2014 attack-free at 6 months. Anakinra held in reserve for colchicine-resistant phenotype.",
    outcome: "Full recovery", followUp: "12 months", experts: ["AF", "SC"],
    timeline: [
      { label: "Submitted", time: "Nov 2, 08:00", done: true },
      { label: "AI matching", time: "Nov 2, 16:00", done: true },
      { label: "Resolved", time: "Nov 4, 09:20", done: true },
    ],
  },
  {
    id: "SY-7701", flag: "NG", loc: "Lagos, Nigeria", country: "Nigeria",
    symptoms: "Persistent dry cough, Anorexia, Night sweats, Weight loss",
    tags: ["RESPIRATORY", "INFECTIOUS"], resolved: true, dx: "MDR-Tuberculosis",
    cracked: "Mobile whole-genome sequencing deployed in high-density transit hubs \u2014 identified rifampicin resistance gene rpoB within 48h",
    crackedBy: "Dr. Amina Bello", crackedBySpec: "Infectious Disease \u00b7 Consultant",
    diagnosisTime: "2.1", dxDate: "Sep 16, 2023",
    keyMarker: "rpoB mutation \u2014 rifampicin resistant", response: "BDQ + LZD + CFZ + DLM (BPaLC regimen)",
    differential: [
      { num: "01", name: "Drug-sensitive pulmonary TB", status: "ruled-out" },
      { num: "02", name: "Lymphoma with pulmonary involvement", status: "ruled-out" },
      { num: "03", name: "MDR-Tuberculosis", status: "final" },
    ],
    presentation: "42-year-old male. 8-week productive cough, 8kg weight loss, profuse night sweats. AFB smear positive. Empirical TB treatment started \u2014 no response at 4 weeks. WGS identified MDR strain.",
    pearl: "In high-burden settings, empirical first-line TB therapy failure should trigger urgent WGS, not just phenotypic DST. WGS turnaround is now <48h with portable sequencers.",
    treatment: "BPaLC regimen (bedaquiline + pretomanid + linezolid + clofazimine) per WHO 2022 MDR-TB guidelines. 6-month course.",
    outcome: "Significant improvement", followUp: "8 months", experts: ["AB", "SC", "MT"],
    timeline: [
      { label: "Submitted", time: "Sep 14, 10:00", done: true },
      { label: "AI matching", time: "Sep 15, 02:00", done: true },
      { label: "Resolved", time: "Sep 16, 14:30", done: true },
    ],
  },
  {
    id: "SY-8842", flag: "BR", loc: "Minas Gerais, Brazil", country: "Brazil",
    symptoms: "Neurological tremor, Hypokalemia, Fatigue, Muscle weakness",
    tags: ["NEUROLOGICAL", "TOXIC"], resolved: false, dx: null,
    diagnosisTime: null,
    aiNote: "Analysis ongoing \u2014 suspected heavy metal contamination \u2014 cluster of 4 similar cases in same municipality",
    cracked: null, crackedBy: null,
    presentation: "Cluster of 4 adults, same municipality. Progressive tremor, hypokalemia, fatigue over 3 months. All work in mining sector. Blood lead, mercury, arsenic \u2014 all pending. EMG shows peripheral neuropathy pattern.",
    pearl: null, treatment: null, outcome: null, followUp: null,
    experts: ["SC"],
    timeline: [
      { label: "Submitted", time: "Nov 1, 14:00", done: true },
      { label: "Cluster flagged", time: "Nov 1, 18:00", done: true },
      { label: "AI matching (active)", time: "Ongoing\u2026", done: false },
    ],
  },
  {
    id: "SY-9921", flag: "ID", loc: "Banda Aceh, Indonesia", country: "Indonesia",
    symptoms: "Acute febrile illness, Retro-orbital pain, Petechiae",
    tags: ["INFECTIOUS", "TROPICAL"], resolved: true, dx: "Dengue Hemorrhagic Fever",
    cracked: "Cross-referencing rainfall vectors with atypical IgM serology",
    crackedBy: "Dr. Dian Santoso", crackedBySpec: "Tropical Medicine \u00b7 Attending",
    diagnosisTime: "1.8", dxDate: "Oct 3, 2023",
    keyMarker: "NS1 antigen positive + IgM", response: "Supportive care + platelet monitoring",
    differential: [
      { num: "01", name: "Chikungunya", status: "ruled-out" },
      { num: "02", name: "Leptospirosis", status: "ruled-out" },
      { num: "03", name: "Dengue Hemorrhagic Fever", status: "final" },
    ],
    presentation: "26-year-old male. 3-day fever, severe retro-orbital pain, petechial rash. Platelet count 42,000. Hematocrit rising. NS1 antigen positive day 2.",
    pearl: "In endemic regions, rising hematocrit + falling platelets = dengue until proven otherwise. Don't wait for serology.",
    treatment: "Aggressive IV fluid resuscitation with Ringer's lactate. Platelet transfusion when <20,000. Daily CBC monitoring.",
    outcome: "Full recovery", followUp: "2 months", experts: ["DS", "AB"],
    timeline: [
      { label: "Submitted", time: "Oct 1, 07:00", done: true },
      { label: "AI matching", time: "Oct 2, 01:00", done: true },
      { label: "Resolved", time: "Oct 3, 09:00", done: true },
    ],
  },
];

const SEED_ALERTS: Alert[] = [
  { id: "SYN-B291", conf: 98, dx: "Anti-NMDA Receptor Encephalitis", loc: "Berlin, DE", flag: "DE", ago: "2m", caseId: "SY-4412", type: "match", matchedCaseId: "SY-9284" },
  { id: "SYN-X912", conf: 92, dx: "Bickerstaff Brainstem Encephalitis", loc: "Tokyo, JP", flag: "JP", ago: "11m", caseId: "SY-4412", type: "match", matchedCaseId: "SY-9921" },
  { id: "SYN-1847", conf: 87, dx: "Wilson's Disease retroactive match", loc: "London, UK", flag: "GB", ago: "34m", caseId: "SY-9284", type: "cold_sweep", matchedCaseId: "SY-1055" },
  { id: "SYN-9021", conf: null, dx: null, loc: "Singapore", flag: "SG", ago: "1h", caseId: "SY-4412", type: "seen_this", docName: "Dr. Park Junho, Seoul" },
  { id: "SYN-3310", conf: 79, dx: "Toxic heavy metal neuropathy cluster", loc: "S\u00e3o Paulo, BR", flag: "BR", ago: "2h", caseId: "SY-8842", type: "match", matchedCaseId: "SY-7701" },
];

const SEED_CASE_STUDIES: CaseStudy[] = [
  { id: "CS-4921", flag: "NG", loc: "Nigeria", specialty: "VIRAL HAEM.", title: "Atypical Presentation of Lassa Fever in Urban Settings", pivot: "Initial severe malaria ruled out by negative RDT. Follow-up genomic sequencing identified Lassa virus lineages after 11 days of deterioration.", author: "Dr. Elena Rossi", authorSpec: "Rare Disease \u00b7 Fellow of Cortexa", date: "Oct 12, 2023", emoji: "VH", tags: ["infectious", "tropical"] },
  { id: "CS-5104", flag: "BR", loc: "Brazil", specialty: "PAEDIATRICS", title: "Multisystem Inflammatory Syndrome in Pediatric Zika Survivors", pivot: "Neurological symptoms masked underlying cardiac dysfunction. MRI confirmed late-stage inflammatory response not captured on echocardiogram.", author: "Dr. Marcus Silva", authorSpec: "Paediatrics \u00b7 Consultant", date: "Sep 28, 2023", emoji: "PD", tags: ["tropical", "infectious"] },
  { id: "CS-8291", flag: "DE", loc: "Berlin, Germany", specialty: "NEURO-RAD", title: "Atypical Presentation of Neuromyelitis Optica Spectrum Disorder", pivot: "LETM covering 3.5 vertebral segments identified only on manual T2 contrast adjustment \u2014 missed on two prior automated reads.", author: "Dr. H. M\u00fcller", authorSpec: "Neurology \u00b7 Charit\u00e9 Berlin", date: "Jan 15, 2024", emoji: "NR", tags: ["neuro", "rare"] },
  { id: "CS-3389", flag: "VN", loc: "Vietnam", specialty: "ZOONOTIC", title: "Avian Influenza H5N1: Clusters in Rural Communes", pivot: "Zoonotic transmission confirmed via environmental sampling after cluster of severe respiratory distress in poultry handlers.", author: "Dr. Nguyen Thi Lan", authorSpec: "Infectious Disease \u00b7 Consultant", date: "Aug 15, 2023", emoji: "ZN", tags: ["tropical", "infectious"] },
  { id: "CS-4402", flag: "JP", loc: "Osaka, Japan", specialty: "ONCOLOGY", title: "Novel Targeted Therapy for Refractory Follicular Lymphoma", pivot: "CRISPR-based genomic sequencing revealed a protein mutation bypass not captured in standard lymphoma panels, opening a new therapeutic avenue.", author: "Dr. Kenji Nakamura", authorSpec: "Oncology \u00b7 Osaka University", date: "Feb 2, 2024", emoji: "OC", tags: ["oncology", "rare"] },
  { id: "CS-2201", flag: "SA", loc: "Saudi Arabia", specialty: "RARE DISEASE", title: "PFAPA Syndrome in an Adult \u2014 Delayed Diagnosis of 22 Years", pivot: "Tonsillar biopsy during attack showing neutrophilic infiltrate, combined with IL-6 elevation, triggered tonsillectomy which was curative.", author: "Dr. Khaled Al-Rashidi", authorSpec: "Rheumatology \u00b7 Consultant", date: "Mar 1, 2024", emoji: "RD", tags: ["rare", "inflammatory"] },
];

const SEED_SPECIALISTS: Clinician[] = [
  { id: "MT", name: "Dr. Marcus Thorne", initials: "MT", specialty: "Neurology", tier: 5, country: "DE", countryFlag: "DE", status: "active", responseTime: "~12m avg", badge: "FELLOW OF CORTEXA", reputationScore: 12400, pivots: 38 },
  { id: "ER", name: "Dr. Elena Rossi", initials: "ER", specialty: "Rare Disease", tier: 5, country: "IT", countryFlag: "IT", status: "active", responseTime: "~4m avg", badge: "FELLOW OF CORTEXA", reputationScore: 15200, pivots: 47 },
  { id: "SC", name: "Dr. Sarah Chen", initials: "SC", specialty: "Neurology", tier: 4, country: "SG", countryFlag: "SG", status: "notified", responseTime: "~20m avg", badge: "CONSULTANT", reputationScore: 9800, pivots: 28 },
  { id: "PK", name: "Dr. Park Junho", initials: "PK", specialty: "Neurology", tier: 4, country: "KR", countryFlag: "KR", status: "pending", responseTime: "~35m avg", badge: "CONSULTANT", reputationScore: 7600, pivots: 19 },
];

const SEED_VECTORS: TrendingVector[] = [
  { code: "V-81", name: "Dengue Variant B", count: "1,248", delta: "+12%", up: true },
  { code: "CLUSTER_X", name: "Unknown Respiratory", count: "412", delta: "+4%", up: true },
  { code: "L-04", name: "Lyme-like Vector", count: "892", delta: "0%", up: false },
];


function rawSqlRowToCase(row: any): Case {
  return {
    id: row.id, flag: row.flag, loc: row.loc, country: row.country,
    symptoms: row.symptoms, tags: row.tags || [], resolved: row.resolved,
    dx: row.dx, cracked: row.cracked, crackedBy: row.cracked_by,
    crackedBySpec: row.cracked_by_spec, diagnosisTime: row.diagnosis_time,
    dxDate: row.dx_date, keyMarker: row.key_marker, response: row.response,
    differential: row.differential || [], presentation: row.presentation,
    pearl: row.pearl, treatment: row.treatment, outcome: row.outcome,
    followUp: row.follow_up, aiNote: row.ai_note, experts: row.experts || [],
    timeline: row.timeline || [], source: row.source ?? undefined,
    pmid: row.pmid ?? undefined, sourceUrl: row.source_url ?? undefined,
    sourceAuthors: row.source_authors ?? undefined, labFlag: row.lab_flag ?? undefined,
  };
}

function caseRowToCase(row: typeof casesTable.$inferSelect): Case {
  return {
    id: row.id,
    flag: row.flag,
    loc: row.loc,
    country: row.country,
    symptoms: row.symptoms,
    tags: row.tags as string[],
    resolved: row.resolved,
    dx: row.dx,
    cracked: row.cracked,
    crackedBy: row.crackedBy,
    crackedBySpec: row.crackedBySpec,
    diagnosisTime: row.diagnosisTime,
    dxDate: row.dxDate,
    keyMarker: row.keyMarker,
    response: row.response,
    differential: (row.differential as any[]) || [],
    presentation: row.presentation,
    pearl: row.pearl,
    treatment: row.treatment,
    outcome: row.outcome,
    followUp: row.followUp,
    aiNote: row.aiNote,
    experts: row.experts as string[],
    timeline: row.timeline as any[],
    source: row.source ?? undefined,
    pmid: row.pmid ?? undefined,
    sourceUrl: row.sourceUrl ?? undefined,
    sourceAuthors: row.sourceAuthors ?? undefined,
    sourceJournal: row.sourceJournal ?? undefined,
    sourcePubDate: row.sourcePubDate ?? undefined,
    ontology: (row as any).ontology ?? null,
  };
}

function alertRowToAlert(row: typeof alertsTable.$inferSelect): Alert {
  return {
    id: row.id,
    conf: row.conf,
    dx: row.dx,
    loc: row.loc,
    flag: row.flag,
    ago: row.ago,
    caseId: row.caseId,
    type: row.type,
    docName: row.docName ?? undefined,
    matchedCaseId: row.matchedCaseId ?? undefined,
  };
}

function studyRowToStudy(row: typeof caseStudiesTable.$inferSelect): CaseStudy {
  return {
    id: row.id,
    flag: row.flag,
    loc: row.loc,
    specialty: row.specialty,
    title: row.title,
    pivot: row.pivot,
    author: row.author,
    authorSpec: row.authorSpec,
    date: row.date,
    emoji: row.emoji,
    tags: row.tags as string[],
    source: row.source ?? undefined,
    pmid: row.pmid ?? undefined,
    sourceUrl: row.sourceUrl ?? undefined,
  };
}

function specialistRowToClinician(row: typeof specialistsTable.$inferSelect): Clinician {
  return {
    id: row.id,
    name: row.name,
    initials: row.initials,
    specialty: row.specialty,
    country: row.country,
    countryFlag: row.countryFlag,
    tier: row.tier,
    badge: row.badge,
    responseTime: row.responseTime ?? undefined,
    status: row.status ?? undefined,
    reputationScore: row.reputationScore,
    pivots: row.pivots,
  };
}

function vectorRowToVector(row: typeof trendingVectorsTable.$inferSelect): TrendingVector {
  return {
    code: row.code,
    name: row.name,
    count: row.count,
    delta: row.delta,
    up: row.up,
  };
}

export interface CaseListItem {
  id: string;
  flag: string;
  loc: string;
  country: string;
  symptoms: string;
  tags: string[];
  resolved: boolean;
  dx: string | null;
  cracked: string | null;
  crackedBy: string | null;
  crackedBySpec: string | null;
  diagnosisTime: string | null;
  dxDate: string | null;
  outcome: string | null;
  source: string | null;
  keyMarker: string | null;
  aiNote: string | null;
  differential: any[];
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pages: number;
}

export interface CaseMapMarker {
  id: string;
  flag: string;
  loc: string;
  country: string;
  resolved: boolean;
  dx: string | null;
  symptoms: string;
  crackedBy: string | null;
  crackedBySpec: string | null;
}

export interface IStorage {
  getCases(): Promise<Case[]>;
  getCase(id: string): Promise<Case | undefined>;
  getCasesPaginated(opts: { page: number; limit: number; search?: string; status?: string; region?: string }): Promise<PaginatedResult<CaseListItem>>;
  getCasesForMap(): Promise<CaseMapMarker[]>;
  getCasesForTicker(limit: number): Promise<CaseListItem[]>;
  getRecentCases(limit: number): Promise<Omit<Case, 'ontology'>[]>;
  getCasesByTag(tag: string, limit: number): Promise<Omit<Case, 'ontology'>[]>;
  getCaseSample(limit: number): Promise<Pick<Case, 'id' | 'flag' | 'loc' | 'country' | 'tags' | 'dx' | 'resolved' | 'source' | 'crackedBy' | 'experts'>[]>;
  getUnenrichedCaseIds(limit?: number): Promise<string[]>;
  clearOntologyAll(): Promise<number>;
  getOntologyStats(): Promise<any>;
  getTagCountsSQL(): Promise<Map<string, number>>;
  getOutbreakClusterData(): Promise<{ tagClusters: any[]; countryClusters: any[] }>;
  getSpecialistContribStats(specialistId: string, specialistName: string): Promise<{ contributed: number; cracked: number }>;
  addCase(c: Case): Promise<Case>;
  updateCase(id: string, updates: Partial<Case>): Promise<Case | undefined>;
  getAlerts(): Promise<Alert[]>;
  getAlertsWithCases(): Promise<AlertWithCases[]>;
  getCaseStudies(): Promise<CaseStudy[]>;
  addCaseStudy(cs: CaseStudy): Promise<CaseStudy>;
  getSpecialists(): Promise<Clinician[]>;
  getLeaderboard(type: string): Promise<LeaderboardEntry[]>;
  getVectors(): Promise<TrendingVector[]>;
  getUserProfile(): Promise<UserProfile>;
  computeTrendingVectors(): Promise<void>;
  refreshSpecialistDynamics(): Promise<void>;
  getKV(key: string): Promise<string | null>;
  setKV(key: string, value: string): Promise<void>;
  getCaseCount(): Promise<number>;
  getOutbreakClusters(): Promise<any[]>;
  getAggregateStats(): Promise<{
    totalCases: number; countries: number; specialties: number; journals: number; sources: number;
    resolved: number; open: number; avgDxTime: string; dxMeasured: number; matchCount: number;
    resolutionRate: number; topDiagnoses: Array<{dx: string; count: number}>;
    topCountries: Array<{country: string; flag: string; count: number}>;
    tagDistribution: Array<{tag: string; count: number}>;
    casesByYear: Array<{year: string; count: number}>;
  }>;
  buildSimilarityIndex(): Promise<void>;
  boostResolvedCaseSimilarity(caseId: string): Promise<void>;
  getPlatformAccuracyStats(): Promise<{ hits: number; total: number; rate: number }>;
  getSimilarCases(caseId: string, limit?: number): Promise<Case[]>;
  searchCasesByText(query: string, limit?: number): Promise<Array<{ id: string; flag: string; loc: string; symptoms: string; dx: string | null; cracked: string | null; pearl: string | null; tags: string[]; resolved: boolean }>>;
  searchCasesByVector(vecStr: string, limit?: number): Promise<Array<{ id: string; flag: string; loc: string; symptoms: string; dx: string | null; cracked: string | null; pearl: string | null; tags: string[]; resolved: boolean }>>;
  seed(): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  async seed(): Promise<void> {
    const existing = await db.select({ id: casesTable.id }).from(casesTable).limit(1);
    if (existing.length > 0) return;

    for (const c of SEED_CASES) {
      await db.insert(casesTable).values({
        id: c.id, flag: c.flag, loc: c.loc, country: c.country, symptoms: c.symptoms,
        tags: c.tags, resolved: c.resolved, dx: c.dx, cracked: c.cracked,
        crackedBy: c.crackedBy, crackedBySpec: c.crackedBySpec,
        diagnosisTime: c.diagnosisTime, dxDate: c.dxDate, keyMarker: c.keyMarker,
        response: c.response, differential: c.differential || [],
        presentation: c.presentation, pearl: c.pearl, treatment: c.treatment,
        outcome: c.outcome, followUp: c.followUp, aiNote: c.aiNote,
        experts: c.experts, timeline: c.timeline,
        source: c.source, pmid: c.pmid, sourceUrl: c.sourceUrl,
        sourceAuthors: c.sourceAuthors, sourceJournal: c.sourceJournal,
        sourcePubDate: c.sourcePubDate,
      }).onConflictDoNothing();
    }

    for (const a of SEED_ALERTS) {
      await db.insert(alertsTable).values({
        id: a.id, conf: a.conf, dx: a.dx, loc: a.loc, flag: a.flag,
        ago: a.ago, caseId: a.caseId, type: a.type, docName: a.docName,
        matchedCaseId: a.matchedCaseId,
      }).onConflictDoNothing();
    }

    for (const cs of SEED_CASE_STUDIES) {
      await db.insert(caseStudiesTable).values({
        id: cs.id, flag: cs.flag, loc: cs.loc, specialty: cs.specialty,
        title: cs.title, pivot: cs.pivot, author: cs.author,
        authorSpec: cs.authorSpec, date: cs.date, emoji: cs.emoji,
        tags: cs.tags, source: cs.source, pmid: cs.pmid, sourceUrl: cs.sourceUrl,
      }).onConflictDoNothing();
    }

    for (const s of SEED_SPECIALISTS) {
      await db.insert(specialistsTable).values({
        id: s.id, name: s.name, initials: s.initials, specialty: s.specialty,
        country: s.country, countryFlag: s.countryFlag, tier: s.tier,
        badge: s.badge, responseTime: s.responseTime, status: s.status,
        reputationScore: s.reputationScore, pivots: s.pivots,
      }).onConflictDoNothing();
    }

    for (const v of SEED_VECTORS) {
      await db.insert(trendingVectorsTable).values({
        code: v.code, name: v.name, count: v.count, delta: v.delta, up: v.up,
      }).onConflictDoNothing();
    }

    console.log("[db] Seeded database with initial data");
  }

  async getCases(): Promise<Case[]> {
    const rows = await db.select().from(casesTable).orderBy(casesTable.id);
    return rows.map(caseRowToCase);
  }

  async getCase(id: string): Promise<Case | undefined> {
    const rows = await db.select().from(casesTable).where(eq(casesTable.id, id));
    return rows.length > 0 ? caseRowToCase(rows[0]) : undefined;
  }

  private rowToListItem(row: typeof casesTable.$inferSelect): CaseListItem {
    return {
      id: row.id,
      flag: row.flag || "XX",
      loc: row.loc || "Unknown",
      country: row.country || "Unknown",
      symptoms: row.symptoms || "",
      tags: (row.tags as string[]) || [],
      resolved: row.resolved ?? false,
      dx: row.dx || null,
      cracked: row.cracked || null,
      crackedBy: row.crackedBy || null,
      crackedBySpec: row.crackedBySpec || null,
      diagnosisTime: row.diagnosisTime || null,
      dxDate: row.dxDate || null,
      outcome: row.outcome || null,
      source: row.source || null,
      keyMarker: row.keyMarker || null,
      aiNote: row.aiNote || null,
      differential: (row.differential as any[]) || [],
    };
  }

  async getCasesPaginated(opts: { page: number; limit: number; search?: string; status?: string; region?: string }): Promise<PaginatedResult<CaseListItem>> {
    const { page, limit, search, status, region } = opts;
    const conditions: any[] = [];

    if (status === "resolved") conditions.push(eq(casesTable.resolved, true));
    if (status === "open") conditions.push(eq(casesTable.resolved, false));
    if (search) {
      conditions.push(sql`(
        ${casesTable.id} ILIKE ${'%' + search + '%'} OR
        ${casesTable.symptoms} ILIKE ${'%' + search + '%'} OR
        ${casesTable.dx} ILIKE ${'%' + search + '%'} OR
        ${casesTable.country} ILIKE ${'%' + search + '%'} OR
        ${casesTable.loc} ILIKE ${'%' + search + '%'}
      )`);
    }
    if (region && region !== "all") {
      conditions.push(sql`${casesTable.country} ILIKE ${'%' + region + '%'}`);
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [countResult] = await db
      .select({ count: drizzleCount() })
      .from(casesTable)
      .where(whereClause);

    const total = countResult?.count ?? 0;
    const pages = Math.ceil(total / limit) || 1;
    const offset = (page - 1) * limit;

    const rows = await db
      .select()
      .from(casesTable)
      .where(whereClause)
      .orderBy(desc(casesTable.id))
      .limit(limit)
      .offset(offset);

    return {
      items: rows.map(r => this.rowToListItem(r)),
      total,
      page,
      pages,
    };
  }

  async getCasesForMap(): Promise<CaseMapMarker[]> {
    const rows = await db
      .select({
        id: casesTable.id,
        flag: casesTable.flag,
        loc: casesTable.loc,
        country: casesTable.country,
        resolved: casesTable.resolved,
        dx: casesTable.dx,
        symptoms: casesTable.symptoms,
        crackedBy: casesTable.crackedBy,
        crackedBySpec: casesTable.crackedBySpec,
      })
      .from(casesTable)
      .orderBy(desc(casesTable.id))
      .limit(5000);

    return rows.map(r => ({
      id: r.id,
      flag: r.flag || "XX",
      loc: r.loc || "Unknown",
      country: r.country || "Unknown",
      resolved: r.resolved ?? false,
      dx: r.dx || null,
      symptoms: r.symptoms || "",
      crackedBy: r.crackedBy || null,
      crackedBySpec: r.crackedBySpec || null,
    }));
  }

  async getCasesForTicker(limit: number): Promise<CaseListItem[]> {
    const rows = await db
      .select()
      .from(casesTable)
      .where(eq(casesTable.resolved, false))
      .orderBy(desc(casesTable.id))
      .limit(limit);
    return rows.map(r => this.rowToListItem(r));
  }

  async getRecentCases(limit: number): Promise<Omit<Case, 'ontology'>[]> {
    const rows = await db
      .select()
      .from(casesTable)
      .orderBy(desc(casesTable.id))
      .limit(limit);
    return rows.map(r => {
      const { ontology, ...rest } = r;
      return rest;
    });
  }

  async getCasesByTag(tag: string, limit: number): Promise<Omit<Case, 'ontology'>[]> {
    const upperTag = tag.toUpperCase().trim();
    const rows = await db.execute(
      sql`SELECT * FROM cases WHERE EXISTS (SELECT 1 FROM jsonb_array_elements_text(tags) AS t WHERE UPPER(TRIM(t)) = ${upperTag}) ORDER BY id DESC LIMIT ${limit}`
    );
    return (rows.rows as any[]).map(r => {
      const c = rawSqlRowToCase(r);
      const { ontology, ...rest } = c as any;
      return rest;
    });
  }

  async getCaseSample(limit: number): Promise<{ id: string; flag: string; loc: string; country: string; tags: string[]; dx: string | null; resolved: boolean; source: string | null; crackedBy: string | null; experts: string[] }[]> {
    const rows = await db.execute(
      sql`SELECT id, flag, loc, country, tags, dx, resolved, source, cracked_by, experts FROM cases ORDER BY id DESC LIMIT ${limit}`
    );
    return (rows.rows as any[]).map(r => ({
      id: r.id,
      flag: r.flag || "XX",
      loc: r.loc || "Unknown",
      country: r.country || "Unknown",
      tags: r.tags || [],
      dx: r.dx,
      resolved: r.resolved ?? false,
      source: r.source,
      crackedBy: r.cracked_by,
      experts: r.experts || [],
    }));
  }

  async getUnenrichedCaseIds(limit: number = 500): Promise<string[]> {
    const rows = await db.execute(
      sql`SELECT id FROM cases WHERE ontology IS NULL ORDER BY id LIMIT ${limit}`
    );
    return (rows.rows as any[]).map(r => r.id);
  }

  async clearOntologyAll(): Promise<number> {
    const result = await db.execute(
      sql`UPDATE cases SET ontology = NULL WHERE ontology IS NOT NULL`
    );
    return (result as any).rowCount || 0;
  }

  async getOntologyStats(): Promise<any> {
    const [counts] = await db.select({
      total: drizzleCount(),
      enriched: sql<number>`COUNT(*) FILTER (WHERE ontology IS NOT NULL)`,
    }).from(casesTable);

    const enrichedRows = await db.execute(
      sql`SELECT ontology FROM cases WHERE ontology IS NOT NULL`
    );

    const stats = {
      total: counts?.total ?? 0,
      enriched: counts?.enriched ?? 0,
      unenriched: (counts?.total ?? 0) - (counts?.enriched ?? 0),
      dx_type_breakdown: {} as Record<string, number>,
      disease_category_breakdown: {} as Record<string, number>,
      rare_count: 0,
      ultra_rare_count: 0,
      teaching_cases: 0,
      avg_quality_score: 0,
      avg_confidence_score: 0,
    };

    let totalQuality = 0;
    let totalConf = 0;
    for (const row of enrichedRows.rows as any[]) {
      const o = typeof row.ontology === 'string' ? JSON.parse(row.ontology) : row.ontology;
      if (!o) continue;
      stats.dx_type_breakdown[o.dx_type] = (stats.dx_type_breakdown[o.dx_type] || 0) + 1;
      for (const cat of (o.disease_category || [])) {
        stats.disease_category_breakdown[cat] = (stats.disease_category_breakdown[cat] || 0) + 1;
      }
      if (o.dx_type === "RARE") stats.rare_count++;
      if (o.dx_type === "ULTRA_RARE") stats.ultra_rare_count++;
      if (o.teaching_case_flag) stats.teaching_cases++;
      totalQuality += o.data_quality_score || 0;
      totalConf += o.confidence_score || 0;
    }

    if (stats.enriched > 0) {
      stats.avg_quality_score = Math.round((totalQuality / stats.enriched) * 100) / 100;
      stats.avg_confidence_score = Math.round((totalConf / stats.enriched) * 100) / 100;
    }

    return stats;
  }

  async getTagCountsSQL(): Promise<Map<string, number>> {
    const rows = await db.execute(
      sql`SELECT UPPER(TRIM(t::text)) AS tag, COUNT(*) AS cnt FROM cases, jsonb_array_elements_text(tags) AS t WHERE TRIM(t::text) != '' GROUP BY UPPER(TRIM(t::text)) ORDER BY cnt DESC LIMIT 100`
    );
    const map = new Map<string, number>();
    for (const r of rows.rows as any[]) {
      map.set(r.tag, parseInt(r.cnt));
    }
    return map;
  }

  async getOutbreakClusterData(): Promise<{ tagClusters: any[]; countryClusters: any[] }> {
    const tagRows = await db.execute(
      sql`SELECT UPPER(TRIM(t::text)) AS tag, country, resolved, dx, source,
          COUNT(*) AS cnt,
          COUNT(*) FILTER (WHERE resolved = false) AS unresolved_cnt
          FROM cases, jsonb_array_elements_text(tags) AS t
          WHERE TRIM(t::text) != '' AND LENGTH(TRIM(t::text)) >= 2 AND UPPER(TRIM(t::text)) != 'TEST'
          GROUP BY UPPER(TRIM(t::text)), country, resolved, dx, source`
    );

    const tagMap = new Map<string, { countries: Set<string>; total: number; unresolved: number; dxSamples: Set<string>; lastSource: string }>();
    for (const r of tagRows.rows as any[]) {
      const tag = r.tag;
      if (!tagMap.has(tag)) tagMap.set(tag, { countries: new Set(), total: 0, unresolved: 0, dxSamples: new Set(), lastSource: '' });
      const entry = tagMap.get(tag)!;
      const cnt = parseInt(r.cnt);
      entry.total += cnt;
      entry.unresolved += parseInt(r.unresolved_cnt);
      if (r.country && r.country !== 'Unknown') entry.countries.add(r.country);
      if (r.dx) entry.dxSamples.add(r.dx);
      if (r.source) entry.lastSource = r.source;
    }

    const tagClusters = [...tagMap.entries()]
      .filter(([, v]) => v.total >= 3 && v.countries.size >= 2)
      .sort((a, b) => b[1].total - a[1].total)
      .slice(0, 25)
      .map(([tag, v]) => ({
        tag,
        total: v.total,
        unresolved: v.unresolved,
        countries: [...v.countries],
        dxSamples: [...v.dxSamples].slice(0, 3),
        lastSource: v.lastSource,
      }));

    const countryRows = await db.execute(
      sql`SELECT country, UPPER(TRIM(t::text)) AS tag, COUNT(*) AS cnt,
          COUNT(*) FILTER (WHERE resolved = false) AS unresolved_cnt
          FROM cases, jsonb_array_elements_text(tags) AS t
          WHERE country IS NOT NULL AND country != 'Unknown' AND TRIM(t::text) != ''
          GROUP BY country, UPPER(TRIM(t::text))
          ORDER BY cnt DESC`
    );

    const countryMap = new Map<string, { total: number; unresolved: number; topTag: string; topTagCount: number }>();
    for (const r of countryRows.rows as any[]) {
      const country = r.country;
      const cnt = parseInt(r.cnt);
      const unresolved = parseInt(r.unresolved_cnt);
      if (!countryMap.has(country)) countryMap.set(country, { total: 0, unresolved: 0, topTag: '', topTagCount: 0 });
      const entry = countryMap.get(country)!;
      entry.total += cnt;
      entry.unresolved += unresolved;
      if (cnt > entry.topTagCount) {
        entry.topTag = r.tag;
        entry.topTagCount = cnt;
      }
    }

    const countryClusters = [...countryMap.entries()]
      .filter(([, v]) => v.total >= 10)
      .sort((a, b) => b[1].total - a[1].total)
      .slice(0, 15)
      .map(([country, v]) => ({
        country,
        total: v.total,
        unresolved: v.unresolved,
        topTag: v.topTag,
      }));

    return { tagClusters, countryClusters };
  }

  async getSpecialistContribStats(specialistId: string, specialistName: string): Promise<{ contributed: number; cracked: number }> {
    const [result] = await db.select({
      contributed: sql<number>`COUNT(*) FILTER (WHERE experts::jsonb ? ${specialistId})`,
      cracked: sql<number>`COUNT(*) FILTER (WHERE cracked_by = ${specialistName})`,
    }).from(casesTable);
    return { contributed: result?.contributed ?? 0, cracked: result?.cracked ?? 0 };
  }

  async addCase(c: Case): Promise<Case> {
    await db.insert(casesTable).values({
      id: c.id, flag: c.flag, loc: c.loc, country: c.country, symptoms: c.symptoms,
      tags: c.tags, resolved: c.resolved, dx: c.dx, cracked: c.cracked,
      crackedBy: c.crackedBy, crackedBySpec: c.crackedBySpec,
      diagnosisTime: c.diagnosisTime, dxDate: c.dxDate, keyMarker: c.keyMarker,
      response: c.response, differential: c.differential || [],
      presentation: c.presentation, pearl: c.pearl, treatment: c.treatment,
      outcome: c.outcome, followUp: c.followUp, aiNote: c.aiNote,
      experts: c.experts, timeline: c.timeline,
      source: c.source, pmid: c.pmid, sourceUrl: c.sourceUrl,
      sourceAuthors: c.sourceAuthors, sourceJournal: c.sourceJournal,
      sourcePubDate: c.sourcePubDate,
    }).onConflictDoNothing();
    return c;
  }

  async updateCase(id: string, updates: Partial<Case>): Promise<Case | undefined> {
    const updateVals: Record<string, any> = {};
    if (updates.flag !== undefined) updateVals.flag = updates.flag;
    if (updates.loc !== undefined) updateVals.loc = updates.loc;
    if (updates.country !== undefined) updateVals.country = updates.country;
    if (updates.symptoms !== undefined) updateVals.symptoms = updates.symptoms;
    if (updates.tags !== undefined) updateVals.tags = updates.tags;
    if (updates.resolved !== undefined) updateVals.resolved = updates.resolved;
    if (updates.dx !== undefined) updateVals.dx = updates.dx;
    if (updates.cracked !== undefined) updateVals.cracked = updates.cracked;
    if (updates.crackedBy !== undefined) updateVals.crackedBy = updates.crackedBy;
    if (updates.crackedBySpec !== undefined) updateVals.crackedBySpec = updates.crackedBySpec;
    if (updates.diagnosisTime !== undefined) updateVals.diagnosisTime = updates.diagnosisTime;
    if (updates.dxDate !== undefined) updateVals.dxDate = updates.dxDate;
    if (updates.keyMarker !== undefined) updateVals.keyMarker = updates.keyMarker;
    if (updates.response !== undefined) updateVals.response = updates.response;
    if (updates.differential !== undefined) updateVals.differential = updates.differential;
    if (updates.presentation !== undefined) updateVals.presentation = updates.presentation;
    if (updates.pearl !== undefined) updateVals.pearl = updates.pearl;
    if (updates.treatment !== undefined) updateVals.treatment = updates.treatment;
    if (updates.outcome !== undefined) updateVals.outcome = updates.outcome;
    if (updates.followUp !== undefined) updateVals.followUp = updates.followUp;
    if (updates.aiNote !== undefined) updateVals.aiNote = updates.aiNote;
    if (updates.experts !== undefined) updateVals.experts = updates.experts;
    if (updates.timeline !== undefined) updateVals.timeline = updates.timeline;
    if ((updates as any).ontology !== undefined) updateVals.ontology = (updates as any).ontology;

    if (Object.keys(updateVals).length > 0) {
      await db.update(casesTable).set(updateVals).where(eq(casesTable.id, id));
    }
    return this.getCase(id);
  }

  async getAlerts(): Promise<Alert[]> {
    const rows = await db.select().from(alertsTable);
    return rows.map(alertRowToAlert);
  }

  async getAlertsWithCases(): Promise<AlertWithCases[]> {
    const alerts = await this.getAlerts();
    const caseIds = new Set<string>();
    for (const a of alerts) {
      caseIds.add(a.caseId);
      if (a.matchedCaseId) caseIds.add(a.matchedCaseId);
    }
    const ids = [...caseIds];
    if (ids.length === 0) return alerts;

    const rows = await db.select({
      id: casesTable.id,
      flag: casesTable.flag,
      loc: casesTable.loc,
      symptoms: casesTable.symptoms,
      resolved: casesTable.resolved,
      dx: casesTable.dx,
      tags: casesTable.tags,
      crackedBy: casesTable.crackedBy,
      crackedBySpec: casesTable.crackedBySpec,
      cracked: casesTable.cracked,
      treatment: casesTable.treatment,
      outcome: casesTable.outcome,
      pearl: casesTable.pearl,
      keyMarker: casesTable.keyMarker,
      diagnosisTime: casesTable.diagnosisTime,
      source: casesTable.source,
      pmid: casesTable.pmid,
      sourceUrl: casesTable.sourceUrl,
      sourceJournal: casesTable.sourceJournal,
    }).from(casesTable).where(sql`${casesTable.id} = ANY(${ids})`);

    const caseMap = new Map<string, CaseSummary>();
    for (const r of rows) {
      caseMap.set(r.id, {
        id: r.id,
        flag: r.flag || "XX",
        loc: r.loc || "Unknown",
        symptoms: r.symptoms || "",
        resolved: r.resolved ?? false,
        dx: r.dx,
        tags: r.tags ?? [],
        crackedBy: r.crackedBy,
        crackedBySpec: r.crackedBySpec,
        cracked: r.cracked,
        treatment: r.treatment,
        outcome: r.outcome,
        pearl: r.pearl,
        keyMarker: r.keyMarker,
        diagnosisTime: r.diagnosisTime,
        source: r.source,
        pmid: r.pmid,
        sourceUrl: r.sourceUrl,
        sourceJournal: r.sourceJournal,
      });
    }

    return alerts.map(a => ({
      ...a,
      sourceCase: caseMap.get(a.caseId),
      matchedCase: a.matchedCaseId ? caseMap.get(a.matchedCaseId) : undefined,
    }));
  }

  async getCaseStudies(): Promise<CaseStudy[]> {
    const rows = await db.select().from(caseStudiesTable).orderBy(caseStudiesTable.id);
    return rows.map(studyRowToStudy);
  }

  async addCaseStudy(cs: CaseStudy): Promise<CaseStudy> {
    await db.insert(caseStudiesTable).values({
      id: cs.id, flag: cs.flag, loc: cs.loc, specialty: cs.specialty,
      title: cs.title, pivot: cs.pivot, author: cs.author,
      authorSpec: cs.authorSpec, date: cs.date, emoji: cs.emoji,
      tags: cs.tags, source: cs.source, pmid: cs.pmid, sourceUrl: cs.sourceUrl,
    }).onConflictDoNothing();
    return cs;
  }

  async getSpecialists(): Promise<Clinician[]> {
    const rows = await db.select().from(specialistsTable);
    return rows.map(specialistRowToClinician);
  }

  async getLeaderboard(type: string): Promise<LeaderboardEntry[]> {
    const REGION_MAP: Record<string, string> = {
      CN: "Asia-Pacific", JP: "Asia-Pacific", KR: "Asia-Pacific", IN: "Asia-Pacific",
      SG: "Asia-Pacific", ID: "Asia-Pacific", TH: "Asia-Pacific", VN: "Asia-Pacific",
      AU: "Asia-Pacific", NZ: "Asia-Pacific",
      DE: "Europe", IT: "Europe", GB: "Europe", FR: "Europe", ES: "Europe",
      PT: "Europe", NL: "Europe", SE: "Europe", PL: "Europe", GR: "Europe",
      TR: "Europe", CH: "Europe", AT: "Europe", BE: "Europe", RO: "Europe",
      RU: "Europe", UA: "Europe", CZ: "Europe",
      NG: "Africa", KE: "Africa", ZA: "Africa", GH: "Africa", EG: "Africa",
      ET: "Africa", TZ: "Africa", UG: "Africa", SN: "Africa",
      US: "Americas", BR: "Americas", MX: "Americas", CA: "Americas",
      AR: "Americas", CO: "Americas", CL: "Americas", PE: "Americas",
      SA: "Middle East", IR: "Middle East", IL: "Middle East", AE: "Middle East",
      PK: "Middle East", LB: "Middle East", JO: "Middle East", IQ: "Middle East",
    };

    const specs = await db.select().from(specialistsTable);
    const specByName = new Map(specs.map(s => [s.name?.toLowerCase(), s]));

    function makeInitials(name: string): string {
      return name.replace(/^Dr\.\s*/i, "").split(/\s+/)
        .map(w => w[0]?.toUpperCase() || "").join("").slice(0, 3);
    }

    function tierFromRank(rank: number): number {
      if (rank === 1) return 7;
      if (rank <= 3) return 6;
      if (rank <= 7) return 5;
      if (rank <= 15) return 4;
      return 3;
    }

    if (type === "diagnostic") {
      const rows = await db.execute(sql`
        SELECT cracked_by, cracked_by_spec, flag,
               COUNT(*) AS cases_cracked,
               COUNT(*) FILTER (WHERE resolved = true) AS resolved_count
        FROM cases
        WHERE cracked_by IS NOT NULL AND cracked_by != '' AND cracked_by != 'Unknown'
        GROUP BY cracked_by, cracked_by_spec, flag
        ORDER BY cases_cracked DESC, resolved_count DESC
        LIMIT 25
      `);
      return (rows.rows as any[]).map((r, i) => {
        const rank = i + 1;
        const spec = specByName.get(r.cracked_by?.toLowerCase());
        return {
          rank,
          initials: spec?.initials || makeInitials(r.cracked_by || ""),
          name: r.cracked_by || "Unknown",
          spec: r.cracked_by_spec || "Specialist",
          country: r.flag || "XX",
          pivots: Number(r.cases_cracked),
          tier: spec?.tier ?? tierFromRank(rank),
          badge: spec?.badge ?? undefined,
        };
      });
    }

    if (type === "responder") {
      const rows = await db.execute(sql`
        WITH expert_contribs AS (
          SELECT e.val AS expert_id, COUNT(*) AS cases_contributed
          FROM cases, jsonb_array_elements_text(experts) AS e(val)
          GROUP BY expert_id
        )
        SELECT s.name, s.initials, s.specialty, s.country_flag, s.tier, s.badge,
               s.response_time, ec.cases_contributed
        FROM specialists s
        LEFT JOIN expert_contribs ec ON ec.expert_id = s.id
        WHERE s.response_time IS NOT NULL
        ORDER BY
          CASE WHEN s.response_time ~ '~?([0-9]+)m' 
               THEN (regexp_match(s.response_time, '([0-9]+)'))[1]::int 
               ELSE 999 END ASC,
          ec.cases_contributed DESC NULLS LAST
        LIMIT 25
      `);
      return (rows.rows as any[]).map((r, i) => ({
        rank: i + 1,
        initials: r.initials || makeInitials(r.name || ""),
        name: r.name || "Unknown",
        spec: r.specialty || "Specialist",
        country: r.country_flag || "XX",
        metric: r.response_time || "--",
        tier: r.tier ?? tierFromRank(i + 1),
        badge: r.badge ?? undefined,
      }));
    }

    if (type === "regional") {
      const rows = await db.execute(sql`
        SELECT country, flag,
               COUNT(*) AS cases_cracked,
               COUNT(DISTINCT cracked_by) AS unique_crackers
        FROM cases
        WHERE country IS NOT NULL AND country NOT IN ('Unknown', '') AND flag IS NOT NULL
        GROUP BY country, flag
        ORDER BY cases_cracked DESC
        LIMIT 25
      `);
      return (rows.rows as any[]).map((r, i) => ({
        rank: i + 1,
        initials: (r.flag || "XX").slice(0, 2),
        name: r.country || "Unknown",
        spec: `${r.unique_crackers} specialist${Number(r.unique_crackers) !== 1 ? "s" : ""}`,
        country: r.flag || "XX",
        metric: `${r.cases_cracked} cracked`,
        region: REGION_MAP[r.flag] || "Global",
        tier: tierFromRank(i + 1),
      }));
    }

    return [];
  }

  async getVectors(): Promise<TrendingVector[]> {
    const rows = await db.select().from(trendingVectorsTable);
    return rows.map(vectorRowToVector);
  }

  async computeTrendingVectors(): Promise<void> {
    const result = await db.execute(sql`
      WITH all_time AS (
        SELECT tag, COUNT(*) AS total_cnt
        FROM cases, jsonb_array_elements_text(tags) AS tag
        GROUP BY tag
      ),
      recent AS (
        SELECT tag, COUNT(*) AS recent_cnt
        FROM cases, jsonb_array_elements_text(tags) AS tag
        WHERE imported_at >= NOW() - INTERVAL '2 years'
        GROUP BY tag
      ),
      totals AS (
        SELECT
          (SELECT COUNT(*) FROM cases) AS all_n,
          (SELECT COUNT(*) FROM cases WHERE imported_at >= NOW() - INTERVAL '2 years') AS recent_n
      )
      SELECT
        a.tag,
        a.total_cnt,
        COALESCE(r.recent_cnt, 0) AS recent_cnt,
        totals.all_n,
        totals.recent_n,
        CASE
          WHEN totals.recent_n > 0 AND totals.all_n > 0 THEN
            ROUND(
              (COALESCE(r.recent_cnt, 0)::float / NULLIF(totals.recent_n, 0) -
               a.total_cnt::float / NULLIF(totals.all_n, 0)) /
              NULLIF(a.total_cnt::float / NULLIF(totals.all_n, 0), 0) * 100
            )::int
          ELSE 0
        END AS delta_pct
      FROM all_time a
      LEFT JOIN recent r ON r.tag = a.tag
      CROSS JOIN totals
      WHERE a.total_cnt >= 5
      ORDER BY
        CASE WHEN totals.recent_n >= 50 THEN
          ROUND(
            (COALESCE(r.recent_cnt, 0)::float / NULLIF(totals.recent_n, 0) -
             a.total_cnt::float / NULLIF(totals.all_n, 0)) /
            NULLIF(a.total_cnt::float / NULLIF(totals.all_n, 0), 0) * 100
          )::int
        ELSE 0 END DESC,
        a.total_cnt DESC
      LIMIT 8
    `);

    const rows = result.rows as Array<{tag: string; total_cnt: string; recent_cnt: string; delta_pct: number}>;

    const vectors: TrendingVector[] = rows.map((r, i) => {
      const delta = Number(r.delta_pct) || 0;
      const totalCnt = Number(r.total_cnt);
      const tagLabel = r.tag
        .split(/[_\s]+/)
        .map((w: string) => {
          if (w.length <= 3) return w.toUpperCase();
          return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
        })
        .join(" ");
      return {
        code: `V-${String(i + 1).padStart(2, "0")}`,
        name: tagLabel,
        count: totalCnt.toLocaleString(),
        delta: delta >= 0 ? `+${delta}%` : `${delta}%`,
        up: delta >= 0,
      };
    });

    if (vectors.length === 0) return;

    await db.delete(trendingVectorsTable);
    for (const v of vectors) {
      await db.insert(trendingVectorsTable).values({
        code: v.code, name: v.name, count: v.count, delta: v.delta, up: v.up,
      });
    }
    const caseCount = await this.getCaseCount();
    console.log(`[vectors] Computed ${vectors.length} trending vectors from ${caseCount} cases (real deltas)`);
  }

  private lastActiveIndex = 0;
  async refreshSpecialistDynamics(): Promise<void> {
    const specs = await db.select().from(specialistsTable);
    if (!specs.length) return;

    const statuses: Array<"active" | "notified" | "pending"> = ["active", "notified", "pending"];

    for (let i = 0; i < specs.length; i++) {
      const s = specs[i];
      const { contributed, cracked } = await this.getSpecialistContribStats(s.id, s.name);
      const pivots = cracked + Math.floor(contributed * 0.5);
      const respAvg = contributed > 0
        ? `~${Math.max(3, Math.floor(20 - contributed * 0.3))}m avg`
        : s.responseTime;

      const isActive = i === this.lastActiveIndex || i === (this.lastActiveIndex + 1) % specs.length;
      const status = isActive ? "active" : statuses[Math.floor(Math.random() * 2) + 1];

      const newScore = Math.max(s.reputationScore || 0, (s.reputationScore || 0) + cracked.length * 200 + contributed.length * 50);

      await db.update(specialistsTable)
        .set({
          status,
          pivots: Math.max(s.pivots || 0, pivots),
          responseTime: respAvg,
          reputationScore: newScore,
        })
        .where(eq(specialistsTable.id, s.id));
    }
    this.lastActiveIndex = (this.lastActiveIndex + 1) % specs.length;
    console.log(`[specialists] Refreshed dynamics for ${specs.length} specialists`);
  }

  async getUserProfile(): Promise<UserProfile> {
    const userId = "SC";
    const specialists = await this.getSpecialists();
    let clinician = { ...specialists.find(s => s.id === userId)! };

    const originalName = clinician.name;
    const overridesJson = await this.getKV("user_profile_overrides");
    let institution: string | undefined;
    let bio: string | undefined;
    if (overridesJson) {
      try {
        const overrides = JSON.parse(overridesJson);
        if (overrides.displayName !== undefined && overrides.displayName !== "") clinician.name = overrides.displayName;
        if (overrides.specialty !== undefined && overrides.specialty !== "") clinician.specialty = overrides.specialty;
        if (overrides.country !== undefined && overrides.country !== "") clinician.country = overrides.country;
        if (overrides.responseTimeGoal !== undefined && overrides.responseTimeGoal !== "") clinician.responseTime = overrides.responseTimeGoal;
        institution = overrides.institution;
        bio = overrides.bio;
      } catch {}
    }

    const [profileCounts] = await db.select({
      contributed: sql<number>`COUNT(*) FILTER (WHERE experts::jsonb ? ${userId})`,
      cracked: sql<number>`COUNT(*) FILTER (WHERE cracked_by = ${originalName} OR cracked_by = ${clinician.name})`,
      openCases: sql<number>`COUNT(*) FILTER (WHERE experts::jsonb ? ${userId} AND resolved = false)`,
    }).from(casesTable);

    const contributedCount = profileCounts?.contributed ?? 0;
    const crackedCount = profileCounts?.cracked ?? 0;
    const openCasesCount = profileCounts?.openCases ?? 0;

    const contribSample = await db.execute(
      sql`SELECT id, flag, loc, country, symptoms, tags, dx, dx_date, resolved, source, cracked_by, experts, ai_note, timeline FROM cases WHERE experts::jsonb ? ${userId} ORDER BY id DESC LIMIT 4`
    );
    const crackedSample = await db.execute(
      sql`SELECT id, flag, loc, country, symptoms, tags, dx, dx_date, resolved, source, cracked_by, experts, ai_note, timeline FROM cases WHERE cracked_by = ${originalName} OR cracked_by = ${clinician.name} ORDER BY id DESC LIMIT 2`
    );

    const stats: ProfileStats = {
      casesContributed: contributedCount,
      casesCracked: crackedCount,
      caseStudiesPublished: 0,
      avgResponseTime: clinician?.responseTime || "~20m avg",
      totalPoints: clinician?.reputationScore || 0,
      consultSessions: contributedCount,
      seenThisFlags: openCasesCount,
      openCasesActive: openCasesCount,
    };

    const activity: ActivityItem[] = [];
    (contribSample.rows as any[]).forEach((c, i) => {
      activity.push({
        id: `a-contrib-${i}`,
        type: "contributed",
        title: `Specialist routed to ${c.id}`,
        subtitle: `${(c.symptoms || '').split(",")[0]} -- ${c.country}`,
        caseId: c.id,
        timestamp: c.dx_date || "Recently",
        points: 200,
      });
    });
    (crackedSample.rows as any[]).forEach((c, i) => {
      activity.push({
        id: `a-cracked-${i}`,
        type: "consult",
        title: `Resolved ${c.id}`,
        subtitle: `${c.dx || "Diagnosis confirmed"} -- ${c.country}`,
        caseId: c.id,
        timestamp: c.dx_date || "Recently",
        points: 800,
      });
    });
    activity.push({
      id: "a-joined",
      type: "joined",
      title: "Joined Cortexa Health",
      subtitle: `Account verified -- ${clinician?.specialty || "Specialist"}, ${clinician?.country || "Global"}`,
      timestamp: "Aug 1, 2023",
    });

    const achievements: Achievement[] = [
      { id: "ach1", name: "First Responder", description: "Responded to first case within 5 minutes", unlocked: contributedCount > 0, category: "speed" },
      { id: "ach2", name: "10 Consults", description: "Participated in 10 clinical consultations", unlocked: contributedCount >= 10, category: "collaboration" },
      { id: "ach3", name: "Global Contributor", description: "Contributed to cases across 3+ countries", unlocked: contributedCount >= 3, category: "milestone" },
      { id: "ach4", name: "Speed Demon", description: "#1 fastest average response time", unlocked: clinician?.responseTime !== undefined, category: "speed" },
      { id: "ach5", name: "Pivot Finder", description: "Confirmed 5 diagnostic pivots", unlocked: (clinician?.pivots || 0) >= 5, category: "diagnostic" },
      { id: "ach6", name: "Case Cracker", description: "Directly resolved a case as lead specialist", unlocked: crackedCount > 0, category: "diagnostic" },
      { id: "ach7", name: "Published Scholar", description: "Authored a published case study", unlocked: false, category: "milestone" },
      { id: "ach8", name: "Mentor", description: "Guided 10 residents through consultations", unlocked: false, category: "collaboration" },
      { id: "ach9", name: "100 Pivots", description: "Contributed to 100 diagnostic pivots", unlocked: (clinician?.pivots || 0) >= 100, category: "diagnostic" },
      { id: "ach10", name: "Fellow Nominee", description: "Nominated for Fellow of Cortexa by 5 Consultants", unlocked: (clinician?.tier || 0) >= 5, category: "milestone" },
    ];

    const pivotCount = clinician?.pivots || 0;
    const pointsBreakdown: PointBreakdown[] = [
      { source: "Case contributions", pointsPerAction: 200, count: contributedCount, total: contributedCount * 200 },
      { source: "Consult responses (<4h)", pointsPerAction: 400, count: contributedCount, total: contributedCount * 400 },
      { source: "Confirmed pivots", pointsPerAction: 800, count: pivotCount, total: pivotCount * 800 },
      { source: "Cases cracked", pointsPerAction: 1000, count: crackedCount, total: crackedCount * 1000 },
      { source: "Case submissions", pointsPerAction: 500, count: 0, total: 0 },
    ];

    const diagnosticBoard = await this.getLeaderboard("diagnostic");
    const responderBoard = await this.getLeaderboard("responder");
    const regionalBoard = await this.getLeaderboard("regional");
    const diagnosticRank = diagnosticBoard.find(e => e.initials === userId)?.rank;
    const responderRank = responderBoard.find(e => e.initials === userId)?.rank;
    const regionalRank = regionalBoard.find(e => e.initials === userId)?.rank;

    return {
      clinician,
      stats,
      casesContributed: (contribSample.rows as any[]).map(rawSqlRowToCase),
      casesCracked: (crackedSample.rows as any[]).map(rawSqlRowToCase),
      caseStudiesAuthored: [],
      openCases: openCasesCount,
      activity,
      achievements,
      pointsBreakdown,
      memberSince: "August 2023",
      nextTier: {
        name: (clinician?.tier || 0) >= 5 ? "Founding Fellow" : (clinician?.tier || 0) >= 4 ? "Fellow of Cortexa" : "Consultant",
        requirement: (clinician?.tier || 0) >= 5 ? "First 100 clinicians, permanent" : (clinician?.tier || 0) >= 4 ? "Top 2% globally + peer-nominated by 5 Consultants" : "Top 15% in specialty, 10+ consults",
        progress: Math.min(100, Math.round(((clinician?.pivots || 0) / 50) * 100)),
      },
      leaderboardRanks: {
        diagnostic: diagnosticRank,
        responder: responderRank,
        regional: regionalRank,
      },
      institution,
      bio,
    };
  }

  async getKV(key: string): Promise<string | null> {
    const rows = await db.select().from(kvTable).where(eq(kvTable.key, key)).limit(1);
    return rows.length > 0 ? rows[0].value : null;
  }

  async setKV(key: string, value: string): Promise<void> {
    await db.insert(kvTable).values({ key, value }).onConflictDoUpdate({ target: kvTable.key, set: { value } });
  }

  async getCaseCount(): Promise<number> {
    const [result] = await db.select({ count: drizzleCount() }).from(casesTable);
    return result?.count ?? 0;
  }

  async getOutbreakClusters(): Promise<any[]> {
    const { tagClusters, countryClusters } = await this.getOutbreakClusterData();

    const COUNTRY_COORDS: Record<string, { lat: number; lng: number; region: string }> = {
      "Thailand": { lat: 13.75, lng: 100.52, region: "SE Asia" },
      "Nigeria": { lat: 9.08, lng: 8.67, region: "W. Africa" },
      "DRC": { lat: -4.32, lng: 15.32, region: "C. Africa" },
      "Germany": { lat: 51.16, lng: 10.45, region: "Europe" },
      "United States": { lat: 39.50, lng: -98.35, region: "N. America" },
      "Brazil": { lat: -14.24, lng: -51.93, region: "S. America" },
      "Sudan": { lat: 12.86, lng: 30.22, region: "E. Africa" },
      "Ethiopia": { lat: 9.14, lng: 40.49, region: "E. Africa" },
      "South Africa": { lat: -30.56, lng: 22.94, region: "S. Africa" },
      "Czech Republic": { lat: 49.82, lng: 15.47, region: "Europe" },
      "South Sudan": { lat: 6.88, lng: 31.30, region: "E. Africa" },
      "India": { lat: 20.59, lng: 78.96, region: "S. Asia" },
      "Indonesia": { lat: -0.79, lng: 113.92, region: "SE Asia" },
      "Bangladesh": { lat: 23.68, lng: 90.35, region: "S. Asia" },
      "China": { lat: 35.86, lng: 104.20, region: "E. Asia" },
      "Japan": { lat: 36.20, lng: 138.25, region: "E. Asia" },
      "South Korea": { lat: 35.91, lng: 127.77, region: "E. Asia" },
      "United Kingdom": { lat: 55.38, lng: -3.44, region: "Europe" },
      "France": { lat: 46.23, lng: 2.21, region: "Europe" },
      "Italy": { lat: 41.87, lng: 12.57, region: "Europe" },
      "Spain": { lat: 40.46, lng: -3.75, region: "Europe" },
      "Australia": { lat: -25.27, lng: 133.78, region: "Oceania" },
      "Mexico": { lat: 23.63, lng: -102.55, region: "N. America" },
      "Canada": { lat: 56.13, lng: -106.35, region: "N. America" },
      "Egypt": { lat: 26.82, lng: 30.80, region: "Middle East" },
      "Turkey": { lat: 38.96, lng: 35.24, region: "Middle East" },
      "Iran": { lat: 32.43, lng: 53.69, region: "Middle East" },
      "Pakistan": { lat: 30.38, lng: 69.35, region: "S. Asia" },
      "Saudi Arabia": { lat: 23.89, lng: 45.08, region: "Middle East" },
      "Kenya": { lat: -0.02, lng: 37.91, region: "E. Africa" },
      "Ghana": { lat: 7.95, lng: -1.02, region: "W. Africa" },
      "Colombia": { lat: 4.57, lng: -74.30, region: "S. America" },
      "Argentina": { lat: -38.42, lng: -63.62, region: "S. America" },
      "Peru": { lat: -9.19, lng: -75.02, region: "S. America" },
      "Philippines": { lat: 12.88, lng: 121.77, region: "SE Asia" },
      "Vietnam": { lat: 14.06, lng: 108.28, region: "SE Asia" },
      "Malaysia": { lat: 4.21, lng: 101.98, region: "SE Asia" },
      "Singapore": { lat: 1.35, lng: 103.82, region: "SE Asia" },
      "Israel": { lat: 31.05, lng: 34.85, region: "Middle East" },
      "Russia": { lat: 61.52, lng: 105.32, region: "Europe" },
      "Poland": { lat: 51.92, lng: 19.15, region: "Europe" },
      "Sweden": { lat: 60.13, lng: 18.64, region: "Europe" },
      "Norway": { lat: 60.47, lng: 8.47, region: "Europe" },
      "Switzerland": { lat: 46.82, lng: 8.23, region: "Europe" },
      "Netherlands": { lat: 52.13, lng: 5.29, region: "Europe" },
      "Belgium": { lat: 50.50, lng: 4.47, region: "Europe" },
      "Portugal": { lat: 39.40, lng: -8.22, region: "Europe" },
      "Greece": { lat: 39.07, lng: 21.82, region: "Europe" },
      "Chile": { lat: -35.68, lng: -71.54, region: "S. America" },
      "Morocco": { lat: 31.79, lng: -7.09, region: "W. Africa" },
      "Uganda": { lat: 1.37, lng: 32.29, region: "E. Africa" },
      "Tanzania": { lat: -6.37, lng: 34.89, region: "E. Africa" },
      "Cameroon": { lat: 7.37, lng: 12.35, region: "W. Africa" },
      "Nepal": { lat: 28.39, lng: 84.12, region: "S. Asia" },
      "Sri Lanka": { lat: 7.87, lng: 80.77, region: "S. Asia" },
      "Myanmar": { lat: 21.91, lng: 95.96, region: "SE Asia" },
      "Cambodia": { lat: 12.57, lng: 104.99, region: "SE Asia" },
      "Iraq": { lat: 33.22, lng: 43.68, region: "Middle East" },
    };

    function deterministicJitter(seed: string): number {
      let h = 0;
      for (let i = 0; i < seed.length; i++) {
        h = ((h << 5) - h + seed.charCodeAt(i)) | 0;
      }
      return ((h & 0xffff) / 0xffff - 0.5) * 2;
    }

    const TAG_TO_DCLASS: Record<string, string> = {
      "VIRAL": "viral", "ARBOVIRUS": "viral", "DENGUE": "viral", "ZIKA": "viral",
      "COVID": "viral", "INFLUENZA": "viral", "HIV": "viral", "HEPATITIS": "viral",
      "MEASLES": "viral", "RABIES": "viral", "MPOX": "viral", "EBOLA": "viral",
      "BACTERIAL": "bacterial", "TB": "bacterial", "TUBERCULOSIS": "bacterial",
      "CHOLERA": "bacterial", "TYPHOID": "bacterial", "SALMONELLA": "bacterial",
      "LISTERIA": "bacterial", "MENINGOCOCCAL": "bacterial",
      "PARASITIC": "parasitic", "MALARIA": "parasitic", "LEISHMANIASIS": "parasitic",
      "HELMINTH": "parasitic", "SCHISTOSOMIASIS": "parasitic",
      "PRION": "prion", "CJD": "prion",
      "RARE": "rare", "GENETIC": "rare", "ORPHAN": "rare",
    };

    const outbreaks: any[] = [];
    let idx = 100;

    for (const cluster of tagClusters) {
      const topCountry = cluster.countries[0] || "Unknown";

      const coords = COUNTRY_COORDS[topCountry] || { lat: 0, lng: 0, region: "Unknown" };
      const caseCount = cluster.total;
      const unresolvedCount = cluster.unresolved;

      let severity: string;
      if (caseCount >= 40 || unresolvedCount >= 10) severity = "critical";
      else if (caseCount >= 20 || unresolvedCount >= 5) severity = "high";
      else if (caseCount >= 8) severity = "moderate";
      else severity = "watch";

      const dclass = TAG_TO_DCLASS[cluster.tag] || "unknown";
      const novel = unresolvedCount > 0 && unresolvedCount / caseCount > 0.3;

      const displayTag = cluster.tag.charAt(0) + cluster.tag.slice(1).toLowerCase();
      const countryCount = cluster.countries.length;
      const title = `${displayTag} -- ${countryCount} ${countryCount > 1 ? "countries" : "country"}, ${caseCount} indexed cases`;

      const source = cluster.lastSource === "WHO" ? "WHO DON" : cluster.lastSource || "Cortexa";

      const summary = `${caseCount} cases across ${countryCount} ${countryCount > 1 ? "countries" : "country"}. ${unresolvedCount} unresolved. Top diagnoses: ${cluster.dxSamples.join("; ") || "Under investigation"}.`;

      outbreaks.push({
        id: `OB-${String(idx++).padStart(3, "0")}`,
        source,
        title,
        disease: displayTag,
        country: topCountry,
        region: coords.region,
        lat: coords.lat + deterministicJitter(cluster.tag + "lat"),
        lng: coords.lng + deterministicJitter(cluster.tag + "lng"),
        severity,
        dclass,
        date: new Date().toISOString().slice(0, 10),
        cases: caseCount,
        deaths: Math.floor(caseCount * 0.02),
        novel,
        summary,
      });
    }

    for (const cluster of countryClusters) {
      const country = cluster.country;
      if (!COUNTRY_COORDS[country]) continue;
      const alreadyRepresented = outbreaks.some(o => o.country === country);
      if (alreadyRepresented) continue;

      const coords = COUNTRY_COORDS[country]!;
      const caseCount = cluster.total;
      const unresolvedCount = cluster.unresolved;
      const topTag = cluster.topTag || "CLINICAL";

      let severity: string;
      if (caseCount >= 40) severity = "critical";
      else if (caseCount >= 20) severity = "high";
      else if (caseCount >= 10) severity = "moderate";
      else severity = "watch";

      const dclass = TAG_TO_DCLASS[topTag] || "unknown";
      const displayTag = topTag.charAt(0) + topTag.slice(1).toLowerCase();

      outbreaks.push({
        id: `OB-${String(idx++).padStart(3, "0")}`,
        source: "Cortexa",
        title: `${country} -- ${displayTag} cluster, ${caseCount} cases`,
        disease: displayTag,
        country,
        region: coords.region,
        lat: coords.lat + deterministicJitter(country + "lat"),
        lng: coords.lng + deterministicJitter(country + "lng"),
        severity,
        dclass,
        date: new Date().toISOString().slice(0, 10),
        cases: caseCount,
        deaths: Math.floor(unresolvedCount * 0.15),
        novel: unresolvedCount > 2,
        summary: `${caseCount} indexed cases in ${country}. ${unresolvedCount} unresolved. Primary cluster: ${displayTag}.`,
      });
    }

    const sevOrder: Record<string, number> = { critical: 0, high: 1, moderate: 2, watch: 3 };
    outbreaks.sort((a, b) => (sevOrder[a.severity] ?? 4) - (sevOrder[b.severity] ?? 4) || b.cases - a.cases);

    return outbreaks;
  }

  async getAggregateStats(): Promise<{
    totalCases: number; countries: number; specialties: number; journals: number; sources: number;
    resolved: number; open: number; avgDxTime: string; dxMeasured: number; matchCount: number;
    resolutionRate: number; topDiagnoses: Array<{dx: string; count: number}>;
    topCountries: Array<{country: string; flag: string; count: number}>;
    tagDistribution: Array<{tag: string; count: number}>;
    casesByYear: Array<{year: string; count: number}>;
  }> {
    const CACHE_KEY = "aggregate_stats_v3";
    const CACHE_TTL_MS = 5 * 60 * 1000;

    const cached = await this.getKV(CACHE_KEY);
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        if (parsed._cachedAt && Date.now() - parsed._cachedAt < CACHE_TTL_MS) {
          const { _cachedAt, ...data } = parsed;
          return data;
        }
      } catch {}
    }

    const mainResult = await db.execute(sql`
      SELECT
        COUNT(*) AS total,
        COUNT(*) FILTER (WHERE resolved = true) AS resolved,
        COUNT(DISTINCT country) FILTER (WHERE country IS NOT NULL AND country NOT IN ('Unknown', '')) AS countries,
        COUNT(DISTINCT SPLIT_PART(SPLIT_PART(cracked_by_spec, ' -- ', 1), ' · ', 1))
          FILTER (WHERE cracked_by_spec IS NOT NULL) AS specialties,
        COUNT(DISTINCT source_journal) FILTER (WHERE source_journal IS NOT NULL) AS journals,
        COUNT(DISTINCT source) FILTER (WHERE source IS NOT NULL) AS sources,
        COALESCE(ROUND(AVG(CASE WHEN diagnosis_time ~ '^[0-9.]+$' THEN diagnosis_time::numeric END), 1)::text, '--') AS avg_dx_time,
        COUNT(*) FILTER (WHERE resolved = true AND diagnosis_time ~ '^[0-9.]+$') AS dx_measured
      FROM cases
    `);

    const [matchResult] = await db.select({
      count: sql<number>`COUNT(*) FILTER (WHERE ${alertsTable.type} = 'match')`,
    }).from(alertsTable);

    const topDxRows = await db.execute(sql`
      SELECT dx, COUNT(*) AS cnt
      FROM cases
      WHERE dx IS NOT NULL AND dx != '' AND LENGTH(dx) < 100
      GROUP BY dx ORDER BY cnt DESC LIMIT 8
    `);

    const topCountryRows = await db.execute(sql`
      SELECT country, flag, COUNT(*) AS cnt
      FROM cases
      WHERE country IS NOT NULL AND country NOT IN ('Unknown', '') AND flag IS NOT NULL
      GROUP BY country, flag ORDER BY cnt DESC LIMIT 8
    `);

    const tagRows = await db.execute(sql`
      SELECT tag, COUNT(*) AS cnt
      FROM cases, jsonb_array_elements_text(tags) AS tag
      GROUP BY tag ORDER BY cnt DESC LIMIT 12
    `);

    const yearRows = await db.execute(sql`
      SELECT EXTRACT(YEAR FROM imported_at)::text AS year, COUNT(*) AS cnt
      FROM cases
      WHERE imported_at IS NOT NULL AND EXTRACT(YEAR FROM imported_at) >= 2000
      GROUP BY year ORDER BY year ASC
    `);

    const r = mainResult.rows[0] as any;
    const total = Number(r?.total ?? 0);
    const resolved = Number(r?.resolved ?? 0);

    const result = {
      totalCases: total,
      countries: Number(r?.countries ?? 0),
      specialties: Number(r?.specialties ?? 0),
      journals: Number(r?.journals ?? 0),
      sources: Number(r?.sources ?? 0),
      resolved,
      open: total - resolved,
      avgDxTime: r?.avg_dx_time || "--",
      dxMeasured: Number(r?.dx_measured ?? 0),
      matchCount: Number(matchResult?.count ?? 0),
      resolutionRate: total > 0 ? Math.round((resolved / total) * 100) : 0,
      topDiagnoses: (topDxRows.rows as any[]).map(row => ({ dx: row.dx, count: Number(row.cnt) })),
      topCountries: (topCountryRows.rows as any[]).map(row => ({ country: row.country, flag: row.flag, count: Number(row.cnt) })),
      tagDistribution: (tagRows.rows as any[]).map(row => ({ tag: row.tag, count: Number(row.cnt) })),
      casesByYear: (yearRows.rows as any[]).map(row => ({ year: row.year, count: Number(row.cnt) })),
    };

    await this.setKV(CACHE_KEY, JSON.stringify({ ...result, _cachedAt: Date.now() }));
    return result;
  }

  async buildSimilarityIndex(): Promise<void> {
    const start = Date.now();

    const embRows = await db.execute(sql`
      SELECT COUNT(*) AS cnt FROM cases WHERE embedding IS NOT NULL
    `);
    const embCount = Number((embRows.rows[0] as any)?.cnt || 0);

    if (embCount >= 50) {
      await this._buildSimilarityIndexVector();
    } else {
      await this._buildSimilarityIndexHeuristic();
    }
    console.log(`[similarity] Index build completed in ${Date.now() - start}ms`);
  }

  private async _buildSimilarityIndexVector(): Promise<void> {
    const rows = await db.execute(sql`
      SELECT id, tags, embedding, resolved
      FROM cases
      WHERE embedding IS NOT NULL AND tags IS NOT NULL AND jsonb_array_length(tags) > 0
    `);
    const cases = rows.rows as Array<{ id: string; tags: string[]; embedding: string; resolved: boolean }>;
    if (cases.length < 2) return;

    function tagJaccard(a: string[], b: string[]): number {
      const sa = new Set(a.map(t => t.toUpperCase()));
      const sb = new Set(b.map(t => t.toUpperCase()));
      let shared = 0;
      for (const t of sa) if (sb.has(t)) shared++;
      const union = new Set([...sa, ...sb]).size;
      return union > 0 ? shared / union : 0;
    }

    const allInserts: Array<{ caseId: string; similarCaseId: string; tagScore: number; dxScore: number; combinedScore: number }> = [];

    for (const c of cases) {
      try {
        const nearRows = await db.execute(sql`
          SELECT b.id, b.tags, b.resolved,
                 1 - (a.embedding <=> b.embedding) AS cosine_sim
          FROM cases a
          JOIN cases b ON b.id != a.id AND b.embedding IS NOT NULL
          WHERE a.id = ${c.id}
          ORDER BY a.embedding <=> b.embedding
          LIMIT 15
        `);

        const cTags: string[] = Array.isArray(c.tags) ? c.tags : [];
        for (const nb of nearRows.rows as any[]) {
          const cosSim = Math.max(0, Number(nb.cosine_sim));
          const nbTags: string[] = Array.isArray(nb.tags) ? nb.tags : [];
          const tagScore = tagJaccard(cTags, nbTags);
          // Boost pairs where at least one case is resolved (confirmed diagnosis)
          const boost = (c.resolved || nb.resolved) ? 1.15 : 1.0;
          const combined = (cosSim * 0.8 + tagScore * 0.2) * boost;
          if (combined > 0.05) {
            allInserts.push({
              caseId: c.id,
              similarCaseId: nb.id,
              tagScore,
              dxScore: cosSim,
              combinedScore: combined,
            });
          }
        }
      } catch {}
    }

    await db.execute(sql`TRUNCATE TABLE similarity_index`);
    const BATCH_SIZE = 500;
    for (let i = 0; i < allInserts.length; i += BATCH_SIZE) {
      const batch = allInserts.slice(i, i + BATCH_SIZE);
      await db.insert(similarityIndexTable).values(batch);
    }
    console.log(`[similarity][vector] Built ${allInserts.length} pairs from ${cases.length} embedded cases`);
  }

  private async _buildSimilarityIndexHeuristic(): Promise<void> {
    const rows = await db.execute(sql`
      SELECT id, tags, dx, symptoms
      FROM cases
      WHERE tags IS NOT NULL AND jsonb_array_length(tags) > 0
    `);
    const cases = rows.rows as Array<{ id: string; tags: string[]; dx: string | null; symptoms: string }>;
    if (cases.length < 2) return;

    const tagIndex = new Map<string, Set<string>>();
    for (const c of cases) {
      const tags: string[] = Array.isArray(c.tags) ? c.tags : [];
      for (const tag of tags) {
        const upper = tag.toUpperCase();
        if (!tagIndex.has(upper)) tagIndex.set(upper, new Set());
        tagIndex.get(upper)!.add(c.id);
      }
    }
    const caseMap = new Map(cases.map(c => [c.id, c]));

    function tagJaccard(a: string[], b: string[]): number {
      const sa = new Set(a.map(t => t.toUpperCase()));
      const sb = new Set(b.map(t => t.toUpperCase()));
      let shared = 0;
      for (const t of sa) if (sb.has(t)) shared++;
      const union = new Set([...sa, ...sb]).size;
      return union > 0 ? shared / union : 0;
    }

    function wordSim(a: string | null, b: string | null, minLen = 3): number {
      if (!a || !b) return 0;
      const wa = new Set(a.toLowerCase().replace(/[^a-z0-9\s]/g, "").split(/\s+/).filter(w => w.length > minLen));
      const wb = new Set(b.toLowerCase().replace(/[^a-z0-9\s]/g, "").split(/\s+/).filter(w => w.length > minLen));
      let shared = 0;
      for (const w of wa) if (wb.has(w)) shared++;
      const union = new Set([...wa, ...wb]).size;
      return union > 0 ? shared / union : 0;
    }

    const allInserts: Array<{ caseId: string; similarCaseId: string; tagScore: number; dxScore: number; combinedScore: number }> = [];

    for (const c of cases) {
      const tags: string[] = Array.isArray(c.tags) ? c.tags : [];
      if (!tags.length) continue;

      const candidateIds = new Set<string>();
      for (const tag of tags) {
        const cids = tagIndex.get(tag.toUpperCase());
        if (cids) for (const cid of cids) candidateIds.add(cid);
      }
      candidateIds.delete(c.id);

      const scored: Array<{ id: string; tagScore: number; dxScore: number; combined: number }> = [];
      for (const cid of candidateIds) {
        const other = caseMap.get(cid);
        if (!other) continue;
        const otherTags: string[] = Array.isArray(other.tags) ? other.tags : [];
        const tagScore = tagJaccard(tags, otherTags);
        const dxScore = wordSim(c.dx, other.dx, 3);
        const symScore = wordSim(c.symptoms, other.symptoms, 4);
        const combined = tagScore * 0.5 + dxScore * 0.3 + symScore * 0.2;
        if (combined > 0.05) {
          scored.push({ id: cid, tagScore, dxScore, combined });
        }
      }

      scored.sort((a, b) => b.combined - a.combined);
      for (const s of scored.slice(0, 10)) {
        allInserts.push({ caseId: c.id, similarCaseId: s.id, tagScore: s.tagScore, dxScore: s.dxScore, combinedScore: s.combined });
      }
    }

    await db.execute(sql`TRUNCATE TABLE similarity_index`);
    const BATCH_SIZE = 500;
    for (let i = 0; i < allInserts.length; i += BATCH_SIZE) {
      await db.insert(similarityIndexTable).values(allInserts.slice(i, i + BATCH_SIZE));
    }
    console.log(`[similarity][heuristic] Built ${allInserts.length} pairs from ${cases.length} cases`);
  }

  async boostResolvedCaseSimilarity(caseId: string): Promise<void> {
    try {
      const caseRow = await db.execute(sql`
        SELECT id, tags, embedding, resolved FROM cases WHERE id = ${caseId}
      `);
      const c = caseRow.rows[0] as any;
      if (!c?.embedding) return;

      function tagJaccard(a: string[], b: string[]): number {
        const sa = new Set(a.map(t => t.toUpperCase()));
        const sb = new Set(b.map(t => t.toUpperCase()));
        let shared = 0;
        for (const t of sa) if (sb.has(t)) shared++;
        const union = new Set([...sa, ...sb]).size;
        return union > 0 ? shared / union : 0;
      }

      const nearRows = await db.execute(sql`
        SELECT b.id, b.tags, b.resolved,
               1 - (a.embedding <=> b.embedding) AS cosine_sim
        FROM cases a
        JOIN cases b ON b.id != a.id AND b.embedding IS NOT NULL
        WHERE a.id = ${caseId}
        ORDER BY a.embedding <=> b.embedding
        LIMIT 20
      `);

      await db.execute(sql`DELETE FROM similarity_index WHERE case_id = ${caseId}`);

      const cTags: string[] = Array.isArray(c.tags) ? c.tags : [];
      const inserts = [];
      for (const nb of nearRows.rows as any[]) {
        const cosSim = Math.max(0, Number(nb.cosine_sim));
        const nbTags: string[] = Array.isArray(nb.tags) ? nb.tags : [];
        const tagScore = tagJaccard(cTags, nbTags);
        const boost = (c.resolved || nb.resolved) ? 1.15 : 1.0;
        const combined = (cosSim * 0.8 + tagScore * 0.2) * boost;
        if (combined > 0.05) {
          inserts.push({ caseId, similarCaseId: nb.id, tagScore, dxScore: cosSim, combinedScore: combined });
        }
      }

      if (inserts.length > 0) {
        await db.insert(similarityIndexTable).values(inserts);
      }
      console.log(`[similarity] Boosted resolved case ${caseId}: ${inserts.length} pairs updated`);
    } catch (err: any) {
      console.error(`[similarity] boostResolvedCaseSimilarity error:`, err.message);
    }
  }

  async getSimilarCases(caseId: string, limit: number = 6): Promise<Case[]> {
    const rows = await db.execute(sql`
      SELECT c.id, c.flag, c.loc, c.country, c.symptoms, c.tags, c.resolved,
             c.dx, c.cracked, c.cracked_by, c.cracked_by_spec, c.diagnosis_time,
             c.dx_date, c.key_marker, c.response, c.differential, c.presentation,
             c.pearl, c.treatment, c.outcome, c.follow_up, c.ai_note,
             c.experts, c.timeline, c.source, c.pmid, c.source_url,
             c.source_authors, c.source_journal, c.source_pub_date,
             si.combined_score
      FROM similarity_index si
      JOIN cases c ON c.id = si.similar_case_id
      WHERE si.case_id = ${caseId}
      ORDER BY si.combined_score DESC
      LIMIT ${limit}
    `);
    return rows.rows.map(rawSqlRowToCase);
  }

  async searchCasesByText(query: string, limit: number = 8): Promise<Array<{ id: string; flag: string; loc: string; symptoms: string; dx: string | null; cracked: string | null; pearl: string | null; tags: string[]; resolved: boolean }>> {
    if (!query || query.trim().length < 3) return [];
    try {
      const rows = await db.execute(sql`
        SELECT id, flag, loc, symptoms, dx, cracked, pearl, tags, resolved,
               ts_rank(search_vec, plainto_tsquery('english', ${query.trim()})) AS rank
        FROM cases
        WHERE search_vec @@ plainto_tsquery('english', ${query.trim()})
          AND resolved = true
        ORDER BY rank DESC
        LIMIT ${limit}
      `);
      return (rows.rows as any[]).map(r => ({
        id: r.id, flag: r.flag, loc: r.loc, symptoms: r.symptoms,
        dx: r.dx, cracked: r.cracked, pearl: r.pearl, tags: r.tags || [], resolved: r.resolved,
      }));
    } catch {
      return [];
    }
  }

  async getPlatformAccuracyStats(): Promise<{ hits: number; total: number; rate: number }> {
    try {
      const rows = await db.execute(sql`
        SELECT
          COUNT(*) FILTER (WHERE platform_suggested_dx IS NOT NULL AND resolved = true) AS total,
          COUNT(*) FILTER (WHERE (ontology->>'platformHit')::boolean = true) AS hits
        FROM cases
      `);
      const row = rows.rows[0] as any;
      const total = Number(row?.total || 0);
      const hits = Number(row?.hits || 0);
      return { hits, total, rate: total > 0 ? Math.round((hits / total) * 100) : 0 };
    } catch {
      return { hits: 0, total: 0, rate: 0 };
    }
  }

  async searchCasesByVector(vecStr: string, limit: number = 8): Promise<Array<{ id: string; flag: string; loc: string; symptoms: string; dx: string | null; cracked: string | null; pearl: string | null; tags: string[]; resolved: boolean }>> {
    try {
      const rows = await db.execute(sql`
        SELECT id, flag, loc, symptoms, dx, cracked, pearl, tags, resolved,
               1 - (embedding <=> ${vecStr}::vector) AS cosine_sim
        FROM cases
        WHERE embedding IS NOT NULL AND resolved = true
        ORDER BY embedding <=> ${vecStr}::vector
        LIMIT ${limit}
      `);
      return (rows.rows as any[]).map(r => ({
        id: r.id, flag: r.flag, loc: r.loc, symptoms: r.symptoms,
        dx: r.dx, cracked: r.cracked, pearl: r.pearl, tags: r.tags || [], resolved: r.resolved,
      }));
    } catch {
      return [];
    }
  }
}

export const storage: IStorage = new DatabaseStorage();
