import type { Case, Alert, AlertWithCases, CaseSummary, CaseStudy, Clinician, LeaderboardEntry, TrendingVector, UserProfile, ProfileStats, ActivityItem, Achievement, PointBreakdown, TrajectoryStep } from "@shared/schema";
import { casesTable, alertsTable, caseStudiesTable, specialistsTable, trendingVectorsTable, kvTable, similarityIndexTable } from "@shared/schema";
import { db } from "./db";
import { assertLegacyArchiveAccess, assertLegacyDerivedAccess } from "./security/legacy-archive.ts";
import { caseInsertValues, studyInsertValues, importLegacySourceBatch, type SourceImportEntry } from "./source-import-storage.ts";
import { eq, desc, sql, ilike, and, inArray, count as drizzleCount } from "drizzle-orm";
import { buildArchivePatternSignal, getRuntimeInfo } from "./safety/truth";
import { getDeploymentScope } from "./security/deployment-scope";
import type { ArchivePatternSignal, DataEnvironment } from "@shared/runtime";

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
    sourceProvenance: row.sourceProvenance ?? null,
    importedAt: row.importedAt instanceof Date && Number.isFinite(row.importedAt.getTime()) ? row.importedAt.toISOString() : null,
    ontology: (row as any).ontology ?? null,
    exposureRecord: row.exposureRecord ?? null,
  };
}

function alertRowToAlert(row: typeof alertsTable.$inferSelect): Alert {
  return {
    id: row.id,
    conf: row.conf,
    similarityScore: row.generatedActive === true ? row.conf : undefined,
    evidenceRevision: row.generatedActive === true ? row.evidenceRevision : undefined,
    dx: row.dx,
    loc: row.loc,
    flag: row.flag,
    ago: row.ago,
    caseId: row.caseId,
    type: row.type,
    docName: row.docName ?? undefined,
    matchedCaseId: row.matchedCaseId ?? undefined,
    confirmed: row.confirmed && (row.generatedActive !== true || row.evidenceRevision !== null),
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
    sourceProvenance: row.sourceProvenance ?? null,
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
    // Legacy rows have no provenance for availability or response time.
    reputationScore: null,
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
  getCaseSample(limit: number, tenantId: string, dataEnvironment: DataEnvironment): Promise<Pick<Case, 'id' | 'flag' | 'loc' | 'country' | 'tags' | 'dx' | 'resolved' | 'source' | 'crackedBy' | 'experts' | 'pmid' | 'sourceUrl'>[]>;
  getUnenrichedCaseIds(limit?: number): Promise<string[]>;
  clearOntologyAll(): Promise<number>;
  getOntologyStats(): Promise<any>;
  getTagCountsSQL(): Promise<Map<string, number>>;
  getArchivePatternData(): Promise<{ tagClusters: any[] }>;
  addCase(c: Case): Promise<Case>;
  insertCaseIfAbsent(c: Case): Promise<{ inserted: boolean }>;
  importSourceBatch(entries: SourceImportEntry[]): Promise<{ imported: string[]; duplicateCount: number; conflictCount: number }>;
  updateCase(id: string, updates: Partial<Case>): Promise<Case | undefined>;
  getAlerts(): Promise<Alert[]>;
  getAlertsWithCases(): Promise<AlertWithCases[]>;
  getCaseStudies(): Promise<CaseStudy[]>;
  getSourceImportTotals(): Promise<{ totalCases: number; totalStudies: number }>;
  addCaseStudy(cs: CaseStudy): Promise<CaseStudy>;
  getSpecialists(): Promise<Clinician[]>;
  getLeaderboard(type: string): Promise<LeaderboardEntry[]>;
  getVectors(): Promise<TrendingVector[]>;
  getUserProfile(): Promise<UserProfile>;
  computeTrendingVectors(): Promise<void>;
  getKV(key: string): Promise<string | null>;
  setKV(key: string, value: string): Promise<void>;
  getCaseCount(): Promise<number>;
  getSignalPatterns(): Promise<ArchivePatternSignal[]>;
  getAggregateStats(): Promise<{
    totalCases: number; countries: number; specialties: number; journals: number; sources: number;
    resolved: number; open: number; avgDxTime: string; dxMeasured: number; matchCount: number;
    resolutionRate: number; topDiagnoses: Array<{dx: string; count: number}>;
    topCountries: Array<{country: string; flag: string; count: number}>;
    tagDistribution: Array<{tag: string; count: number}>;
    casesByYear: Array<{year: string; count: number}>;
  }>;
  buildSimilarityIndex(): Promise<void>;
  refreshCaseSimilarity(caseId: string): Promise<void>;
  getPlatformAccuracyStats(): Promise<{ hits: number; total: number; rate: number }>;
  getSimilarCases(caseId: string, limit?: number): Promise<Case[]>;
  searchCasesByText(query: string, limit?: number): Promise<Array<{ id: string; flag: string; loc: string; symptoms: string; dx: string | null; cracked: string | null; pearl: string | null; tags: string[]; resolved: boolean }>>;
  hasSearchableVectors(): Promise<boolean>;
  searchCasesByVector(vecStr: string, limit?: number): Promise<Array<{ id: string; flag: string; loc: string; symptoms: string; dx: string | null; cracked: string | null; pearl: string | null; tags: string[]; resolved: boolean }>>;
  seed(): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  async seed(): Promise<void> {
    const runtimeInfo = getRuntimeInfo();
    if (!runtimeInfo.demoDataEnabled) {
      console.log(`[seed] Demo seed disabled for ${runtimeInfo.dataEnvironment} environment`);
      return;
    }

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
        reputationScore: s.reputationScore ?? 0, pivots: s.pivots,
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
    const scope = assertLegacyArchiveAccess();
    const rows = await db.select().from(casesTable).where(and(eq(casesTable.tenantId, scope.tenantId), eq(casesTable.dataEnvironment, scope.dataEnvironment))).orderBy(casesTable.id);
    assertLegacyArchiveAccess();
    return rows.map(caseRowToCase);
  }

  async getCase(id: string): Promise<Case | undefined> {
    const scope = assertLegacyArchiveAccess();
    const rows = await db.select().from(casesTable).where(and(eq(casesTable.id, id), eq(casesTable.tenantId, scope.tenantId), eq(casesTable.dataEnvironment, scope.dataEnvironment)));
    assertLegacyArchiveAccess();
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
    const scope = assertLegacyArchiveAccess();
    const { page, limit, search, status, region } = opts;
    const conditions: any[] = [eq(casesTable.tenantId, scope.tenantId), eq(casesTable.dataEnvironment, scope.dataEnvironment)];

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
    assertLegacyArchiveAccess();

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
    assertLegacyArchiveAccess();

    return {
      items: rows.map(r => this.rowToListItem(r)),
      total,
      page,
      pages,
    };
  }

  async getCasesForMap(): Promise<CaseMapMarker[]> {
    const scope = assertLegacyArchiveAccess();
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
      .where(and(eq(casesTable.tenantId, scope.tenantId), eq(casesTable.dataEnvironment, scope.dataEnvironment)))
      .orderBy(desc(casesTable.id))
      .limit(5000);
    assertLegacyArchiveAccess();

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
    const scope = assertLegacyArchiveAccess();
    const rows = await db
      .select()
      .from(casesTable)
      .where(and(eq(casesTable.resolved, false), eq(casesTable.tenantId, scope.tenantId), eq(casesTable.dataEnvironment, scope.dataEnvironment)))
      .orderBy(desc(casesTable.id))
      .limit(limit);
    assertLegacyArchiveAccess();
    return rows.map(r => this.rowToListItem(r));
  }

  async getRecentCases(limit: number): Promise<Omit<Case, 'ontology'>[]> {
    const scope = assertLegacyArchiveAccess();
    const rows = await db
      .select()
      .from(casesTable)
      .where(and(eq(casesTable.tenantId, scope.tenantId), eq(casesTable.dataEnvironment, scope.dataEnvironment)))
      .orderBy(desc(casesTable.id))
      .limit(limit);
    assertLegacyArchiveAccess();
    return rows.map(r => {
      const { ontology, ...rest } = caseRowToCase(r);
      return rest;
    });
  }

  async getCasesByTag(tag: string, limit: number): Promise<Omit<Case, 'ontology'>[]> {
    const scope = assertLegacyArchiveAccess();
    const upperTag = tag.toUpperCase().trim();
    const rows = await db.execute(
      sql`SELECT * FROM cases WHERE tenant_id = ${scope.tenantId} AND data_environment = ${scope.dataEnvironment} AND EXISTS (SELECT 1 FROM jsonb_array_elements_text(tags) AS t WHERE UPPER(TRIM(t)) = ${upperTag}) ORDER BY id DESC LIMIT ${limit}`
    );
    assertLegacyArchiveAccess();
    return (rows.rows as any[]).map(r => {
      const c = rawSqlRowToCase(r);
      const { ontology, ...rest } = c as any;
      return rest;
    });
  }

  async getCaseSample(limit: number, tenantId: string, dataEnvironment: DataEnvironment): Promise<{ id: string; flag: string; loc: string; country: string; tags: string[]; dx: string | null; resolved: boolean; source: string | null; crackedBy: string | null; experts: string[]; pmid?: string; sourceUrl?: string }[]> {
    const rows = await db.execute(
      sql`SELECT id, flag, loc, country, tags, dx, resolved, source, cracked_by, experts, pmid, source_url FROM cases
        WHERE tenant_id = ${tenantId} AND data_environment = ${dataEnvironment}
        ORDER BY id DESC LIMIT ${limit}`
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
      pmid: r.pmid ?? undefined,
      sourceUrl: r.source_url ?? undefined,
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
    const scope = assertLegacyDerivedAccess();
    const rows = await db.execute(
      sql`SELECT UPPER(TRIM(t::text)) AS tag, COUNT(*) AS cnt FROM cases, jsonb_array_elements_text(tags) AS t WHERE cases.tenant_id = ${scope.tenantId} AND cases.data_environment = ${scope.dataEnvironment} AND TRIM(t::text) != '' GROUP BY UPPER(TRIM(t::text)) ORDER BY cnt DESC LIMIT 100`
    );
    assertLegacyDerivedAccess();
    const map = new Map<string, number>();
    for (const r of rows.rows as any[]) {
      map.set(r.tag, parseInt(r.cnt));
    }
    return map;
  }

  async getArchivePatternData(): Promise<{ tagClusters: any[] }> {
    const scope = assertLegacyDerivedAccess("signal:read");
    const tagRows = await db.execute(
      sql`SELECT UPPER(TRIM(t::text)) AS tag,
          COUNT(DISTINCT cases.id) AS record_count,
          COUNT(DISTINCT cases.id) FILTER (WHERE resolved = false) AS unresolved_record_count,
          ARRAY_REMOVE(ARRAY_AGG(DISTINCT NULLIF(country, 'Unknown')), NULL) AS countries
          FROM cases, jsonb_array_elements_text(tags) AS t
          WHERE cases.tenant_id = ${scope.tenantId} AND cases.data_environment = ${scope.dataEnvironment}
            AND TRIM(t::text) != '' AND LENGTH(TRIM(t::text)) >= 2 AND UPPER(TRIM(t::text)) != 'TEST'
          GROUP BY UPPER(TRIM(t::text))
          HAVING COUNT(DISTINCT cases.id) >= 3
          ORDER BY record_count DESC
          LIMIT 25`
    );

    assertLegacyDerivedAccess("signal:read");
    const tagClusters = (tagRows.rows as any[])
      .map(row => ({
        tag: row.tag,
        total: Number.parseInt(row.record_count, 10),
        unresolved: Number.parseInt(row.unresolved_record_count, 10),
        countries: Array.isArray(row.countries) ? row.countries.filter(Boolean) : [],
      }))
      .filter(cluster => cluster.countries.length >= 2);

    return { tagClusters };
  }

  async addCase(c: Case): Promise<Case> {
    await this.insertCaseIfAbsent(c);
    return c;
  }

  async insertCaseIfAbsent(c: Case): Promise<{ inserted: boolean }> {
    const rows = await db.insert(casesTable).values(caseInsertValues(c)).onConflictDoNothing().returning({ id: casesTable.id });
    return { inserted: rows.length === 1 };
  }

  async importSourceBatch(entries: SourceImportEntry[]) {
    return importLegacySourceBatch(db, entries, getDeploymentScope());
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
    const scope = assertLegacyArchiveAccess();
    const rows = await db.select().from(alertsTable).where(and(eq(alertsTable.tenantId, scope.tenantId), eq(alertsTable.dataEnvironment, scope.dataEnvironment), sql`
      ${alertsTable.id} NOT LIKE 'SYN-A-%' AND ${alertsTable.generatedActive} IS DISTINCT FROM false
    `));
    assertLegacyArchiveAccess();
    return rows.map(alertRowToAlert);
  }

  async getAlertsWithCases(): Promise<AlertWithCases[]> {
    const scope = assertLegacyArchiveAccess();
    const alerts = await this.getAlerts();
    assertLegacyArchiveAccess();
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
    }).from(casesTable).where(and(eq(casesTable.tenantId, scope.tenantId), eq(casesTable.dataEnvironment, scope.dataEnvironment), inArray(casesTable.id, ids)));
    assertLegacyArchiveAccess();

    const caseMap = new Map<string, CaseSummary>();
    for (const r of rows) {
      caseMap.set(r.id, {
        id: r.id,
        flag: r.flag || "XX",
        loc: r.loc || "Unknown",
        symptoms: r.symptoms || "",
        resolved: r.resolved ?? false,
        dx: r.dx,
      });
    }

    return alerts.map(a => ({
      ...a,
      sourceCase: caseMap.get(a.caseId),
      matchedCase: a.matchedCaseId ? caseMap.get(a.matchedCaseId) : undefined,
    }));
  }

  async getCaseStudies(): Promise<CaseStudy[]> {
    const scope = assertLegacyArchiveAccess();
    const rows = await db.select().from(caseStudiesTable).where(and(eq(caseStudiesTable.tenantId, scope.tenantId), eq(caseStudiesTable.dataEnvironment, scope.dataEnvironment))).orderBy(caseStudiesTable.id);
    assertLegacyArchiveAccess();
    return rows.map(studyRowToStudy);
  }

  async getSourceImportTotals(): Promise<{ totalCases: number; totalStudies: number }> {
    const scope = assertLegacyArchiveAccess("administration:manage");
    const [cases] = await db.select({ count: drizzleCount() }).from(casesTable)
      .where(and(eq(casesTable.tenantId, scope.tenantId), eq(casesTable.dataEnvironment, scope.dataEnvironment)));
    assertLegacyArchiveAccess("administration:manage");
    const [studies] = await db.select({ count: drizzleCount() }).from(caseStudiesTable)
      .where(and(eq(caseStudiesTable.tenantId, scope.tenantId), eq(caseStudiesTable.dataEnvironment, scope.dataEnvironment)));
    assertLegacyArchiveAccess("administration:manage");
    return { totalCases: cases?.count ?? 0, totalStudies: studies?.count ?? 0 };
  }

  async addCaseStudy(cs: CaseStudy): Promise<CaseStudy> {
    await db.insert(caseStudiesTable).values(studyInsertValues(cs)).onConflictDoNothing();
    return cs;
  }

  async getSpecialists(): Promise<Clinician[]> {
    const rows = await db.select().from(specialistsTable);
    return rows.map(specialistRowToClinician);
  }

  async getLeaderboard(type: string): Promise<LeaderboardEntry[]> {
    // Legacy response times lack measured event provenance.
    if (type === "responder") return [];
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
    const scope = assertLegacyDerivedAccess();
    const result = await db.execute(sql`
      WITH all_time AS (
        SELECT tag, COUNT(*) AS total_cnt
        FROM cases, jsonb_array_elements_text(tags) AS tag
        WHERE cases.tenant_id = ${scope.tenantId} AND cases.data_environment = ${scope.dataEnvironment}
        GROUP BY tag
      ),
      recent AS (
        SELECT tag, COUNT(*) AS recent_cnt
        FROM cases, jsonb_array_elements_text(tags) AS tag
        WHERE cases.tenant_id = ${scope.tenantId} AND cases.data_environment = ${scope.dataEnvironment}
          AND imported_at >= NOW() - INTERVAL '2 years'
        GROUP BY tag
      ),
      totals AS (
        SELECT
          (SELECT COUNT(*) FROM cases WHERE tenant_id = ${scope.tenantId} AND data_environment = ${scope.dataEnvironment}) AS all_n,
          (SELECT COUNT(*) FROM cases WHERE tenant_id = ${scope.tenantId} AND data_environment = ${scope.dataEnvironment} AND imported_at >= NOW() - INTERVAL '2 years') AS recent_n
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

    assertLegacyDerivedAccess();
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

    return vectors;
  }

  async computeTrendingVectors(): Promise<void> {
    // Compatibility entry point for old refresh jobs. Reads are now derived
    // fresh; never delete or publish unadmitted shared materialized rows.
    assertLegacyDerivedAccess();
    await this.getVectors();
    assertLegacyDerivedAccess();
  }

  async getUserProfile(): Promise<UserProfile> {
    const scope = assertLegacyArchiveAccess();
    const userId = "SC";
    const specialists = await this.getSpecialists();
    assertLegacyArchiveAccess();
    let clinician = { ...specialists.find(s => s.id === userId)! };

    const originalName = clinician.name;
    const overridesJson = await this.getKV("user_profile_overrides");
    assertLegacyArchiveAccess();
    let institution: string | undefined;
    let bio: string | undefined;
    let responseTimeGoal: string | undefined;
    if (overridesJson) {
      try {
        const overrides = JSON.parse(overridesJson);
        if (overrides.displayName !== undefined && overrides.displayName !== "") clinician.name = overrides.displayName;
        if (overrides.specialty !== undefined && overrides.specialty !== "") clinician.specialty = overrides.specialty;
        if (overrides.country !== undefined && overrides.country !== "") clinician.country = overrides.country;
        if (typeof overrides.responseTimeGoal === "string") responseTimeGoal = overrides.responseTimeGoal;
        institution = overrides.institution;
        bio = overrides.bio;
      } catch {}
    }

    const [profileCounts] = await db.select({
      contributed: sql<number>`COUNT(*) FILTER (WHERE experts::jsonb ? ${userId})`,
      cracked: sql<number>`COUNT(*) FILTER (WHERE cracked_by = ${originalName} OR cracked_by = ${clinician.name})`,
      openCases: sql<number>`COUNT(*) FILTER (WHERE experts::jsonb ? ${userId} AND resolved = false)`,
    }).from(casesTable).where(and(eq(casesTable.tenantId, scope.tenantId), eq(casesTable.dataEnvironment, scope.dataEnvironment)));
    assertLegacyArchiveAccess();

    const contributedCount = profileCounts?.contributed ?? 0;
    const crackedCount = profileCounts?.cracked ?? 0;
    const openCasesCount = profileCounts?.openCases ?? 0;

    const contribSample = await db.execute(
      sql`SELECT id, flag, loc, country, symptoms, tags, dx, dx_date, resolved, source, cracked_by, experts, ai_note, timeline FROM cases WHERE tenant_id = ${scope.tenantId} AND data_environment = ${scope.dataEnvironment} AND experts::jsonb ? ${userId} ORDER BY id DESC LIMIT 4`
    );
    assertLegacyArchiveAccess();
    const crackedSample = await db.execute(
      sql`SELECT id, flag, loc, country, symptoms, tags, dx, dx_date, resolved, source, cracked_by, experts, ai_note, timeline FROM cases WHERE tenant_id = ${scope.tenantId} AND data_environment = ${scope.dataEnvironment} AND (cracked_by = ${originalName} OR cracked_by = ${clinician.name}) ORDER BY id DESC LIMIT 2`
    );
    assertLegacyArchiveAccess();

    const stats: ProfileStats = {
      casesContributed: contributedCount,
      casesCracked: crackedCount,
      caseStudiesPublished: 0,
      avgResponseTime: "Unknown",
      totalPoints: null,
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
      { id: "ach1", name: "First Responder", description: "Responded to first case within 5 minutes", unlocked: false, category: "speed" },
      { id: "ach2", name: "10 Consults", description: "Participated in 10 clinical consultations", unlocked: contributedCount >= 10, category: "collaboration" },
      { id: "ach3", name: "Global Contributor", description: "Contributed to cases across 3+ countries", unlocked: contributedCount >= 3, category: "milestone" },
      { id: "ach4", name: "Speed Demon", description: "#1 fastest average response time", unlocked: false, category: "speed" },
      { id: "ach5", name: "Pivot Finder", description: "Confirmed 5 diagnostic pivots", unlocked: (clinician?.pivots || 0) >= 5, category: "diagnostic" },
      { id: "ach6", name: "Case Cracker", description: "Directly resolved a case as lead specialist", unlocked: crackedCount > 0, category: "diagnostic" },
      { id: "ach7", name: "Published Scholar", description: "Authored a published case study", unlocked: false, category: "milestone" },
      { id: "ach8", name: "Mentor", description: "Guided 10 residents through consultations", unlocked: false, category: "collaboration" },
      { id: "ach9", name: "100 Pivots", description: "Contributed to 100 diagnostic pivots", unlocked: (clinician?.pivots || 0) >= 100, category: "diagnostic" },
      { id: "ach10", name: "Fellow Nominee", description: "Nominated for Fellow of Cortexa by 5 Consultants", unlocked: (clinician?.tier || 0) >= 5, category: "milestone" },
    ];

    const pointsBreakdown: PointBreakdown[] = [];

    const diagnosticBoard = await this.getLeaderboard("diagnostic");
    assertLegacyArchiveAccess();
    const responderBoard = await this.getLeaderboard("responder");
    assertLegacyArchiveAccess();
    const regionalBoard = await this.getLeaderboard("regional");
    assertLegacyArchiveAccess();
    const diagnosticRank = diagnosticBoard.find(e => e.initials === userId)?.rank;
    const responderRank = responderBoard.find(e => e.initials === userId)?.rank;
    const regionalRank = regionalBoard.find(e => e.initials === userId)?.rank;

    return {
      clinician,
      stats,
      casesContributed: (contribSample.rows as any[]).map(rawSqlRowToCase),
      casesCracked: (crackedSample.rows as any[]).map(rawSqlRowToCase),
      caseStudiesAuthored: [],
      openCases: (contribSample.rows as any[])
        .filter(c => c.resolved !== true)
        .map(rawSqlRowToCase),
      activity,
      achievements,
      pointsBreakdown,
      memberSince: "August 2023",
      nextTier: null,
      leaderboardRanks: {
        diagnostic: diagnosticRank,
        responder: responderRank,
        regional: regionalRank,
      },
      institution,
      bio,
      responseTimeGoal,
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
    const scope = assertLegacyDerivedAccess("administration:manage");
    const [result] = await db.select({ count: drizzleCount() }).from(casesTable).where(and(eq(casesTable.tenantId, scope.tenantId), eq(casesTable.dataEnvironment, scope.dataEnvironment)));
    assertLegacyDerivedAccess("administration:manage");
    return result?.count ?? 0;
  }

  async getSignalPatterns(): Promise<ArchivePatternSignal[]> {
    const { dataEnvironment } = assertLegacyDerivedAccess("signal:read");
    const { tagClusters } = await this.getArchivePatternData();
    assertLegacyDerivedAccess("signal:read");
    let index = 100;

    const tagPatterns = tagClusters.map(cluster =>
      buildArchivePatternSignal({
        id: `SIG-${String(index++).padStart(3, "0")}`,
        tag: cluster.tag,
        observedCount: cluster.total,
        unresolvedRecordCount: cluster.unresolved,
        countries: cluster.countries,
        dataEnvironment,
      }),
    );

    return tagPatterns.sort(
      (a, b) => b.observedCount - a.observedCount,
    );
  }

  async getAggregateStats(): Promise<{
    totalCases: number; countries: number; specialties: number; journals: number; sources: number;
    resolved: number; open: number; avgDxTime: string; dxMeasured: number; matchCount: number;
    resolutionRate: number; topDiagnoses: Array<{dx: string; count: number}>;
    topCountries: Array<{country: string; flag: string; count: number}>;
    tagDistribution: Array<{tag: string; count: number}>;
    casesByYear: Array<{year: string; count: number}>;
  }> {
    const scope = assertLegacyDerivedAccess();
    // No legacy KV cache is trusted. A snapshot gives all aggregate components
    // one database view; source corrections appear on the next successful read.
    return db.transaction(async tx => {
      const mainResult = await tx.execute(sql`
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
        FROM cases WHERE tenant_id = ${scope.tenantId} AND data_environment = ${scope.dataEnvironment}
      `);
      assertLegacyDerivedAccess();

      const [matchResult] = await tx.select({
        count: sql<number>`COUNT(*) FILTER (WHERE ${alertsTable.type} = 'match')`,
      }).from(alertsTable).where(and(eq(alertsTable.tenantId, scope.tenantId), eq(alertsTable.dataEnvironment, scope.dataEnvironment)));
      assertLegacyDerivedAccess();

      const topDxRows = await tx.execute(sql`
        SELECT dx, COUNT(*) AS cnt
        FROM cases
        WHERE tenant_id = ${scope.tenantId} AND data_environment = ${scope.dataEnvironment} AND dx IS NOT NULL AND dx != '' AND LENGTH(dx) < 100
        GROUP BY dx ORDER BY cnt DESC LIMIT 8
      `);
      assertLegacyDerivedAccess();

      const topCountryRows = await tx.execute(sql`
        SELECT country, flag, COUNT(*) AS cnt
        FROM cases
        WHERE tenant_id = ${scope.tenantId} AND data_environment = ${scope.dataEnvironment} AND country IS NOT NULL AND country NOT IN ('Unknown', '') AND flag IS NOT NULL
        GROUP BY country, flag ORDER BY cnt DESC LIMIT 8
      `);
      assertLegacyDerivedAccess();

      const tagRows = await tx.execute(sql`
        SELECT tag, COUNT(*) AS cnt
        FROM cases, jsonb_array_elements_text(tags) AS tag
        WHERE cases.tenant_id = ${scope.tenantId} AND cases.data_environment = ${scope.dataEnvironment}
        GROUP BY tag ORDER BY cnt DESC LIMIT 12
      `);
      assertLegacyDerivedAccess();

      const yearRows = await tx.execute(sql`
        SELECT EXTRACT(YEAR FROM imported_at)::text AS year, COUNT(*) AS cnt
        FROM cases
        WHERE tenant_id = ${scope.tenantId} AND data_environment = ${scope.dataEnvironment} AND imported_at IS NOT NULL AND EXTRACT(YEAR FROM imported_at) >= 2000
        GROUP BY year ORDER BY year ASC
      `);
      assertLegacyDerivedAccess();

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

      assertLegacyDerivedAccess();
      return result;
    }, { isolationLevel: "repeatable read", accessMode: "read only" });
  }

  private async replaceSimilarityRows(
    rows: Array<Pick<typeof similarityIndexTable.$inferInsert, "caseId" | "similarCaseId" | "tagScore" | "dxScore" | "combinedScore">>,
    tenantId: string,
    dataEnvironment: DataEnvironment,
    caseId?: string,
  ): Promise<void> {
    const scopeKey = JSON.stringify(["similarity-index", tenantId, dataEnvironment]);
    await db.transaction(async tx => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${scopeKey}, 0))`);
      await tx.delete(similarityIndexTable).where(and(
        eq(similarityIndexTable.tenantId, tenantId),
        eq(similarityIndexTable.dataEnvironment, dataEnvironment),
        caseId === undefined ? undefined : eq(similarityIndexTable.caseId, caseId),
      ));
      const batchSize = 500;
      for (let i = 0; i < rows.length; i += batchSize) {
        await tx.insert(similarityIndexTable).values(
          rows.slice(i, i + batchSize).map(row => ({ ...row, tenantId, dataEnvironment })),
        );
      }
    });
  }

  async buildSimilarityIndex(): Promise<void> {
    const start = Date.now();
    const { tenantId, dataEnvironment } = getDeploymentScope();

    const embRows = await db.execute(sql`
      SELECT COUNT(*) AS cnt FROM cases WHERE embedding IS NOT NULL
        AND tenant_id = ${tenantId} AND data_environment = ${dataEnvironment}
    `);
    const embCount = Number((embRows.rows[0] as any)?.cnt || 0);

    if (embCount >= 2) {
      await this._buildSimilarityIndexVector(tenantId, dataEnvironment);
    } else {
      await this._buildSimilarityIndexHeuristic(tenantId, dataEnvironment);
    }
    console.log(`[similarity] Index build completed in ${Date.now() - start}ms`);
  }

  private async _buildSimilarityIndexVector(tenantId: string, dataEnvironment: DataEnvironment): Promise<void> {
    const rows = await db.execute(sql`
      SELECT id, tags, embedding, resolved
      FROM cases
      WHERE embedding IS NOT NULL
        AND tenant_id = ${tenantId} AND data_environment = ${dataEnvironment}
    `);
    const cases = rows.rows as Array<{ id: string; tags: string[]; embedding: string; resolved: boolean }>;
    if (cases.length < 2) return this.replaceSimilarityRows([], tenantId, dataEnvironment);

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
      const nearRows = await db.execute(sql`
          SELECT b.id, b.tags, b.resolved,
                 1 - (a.embedding <=> b.embedding) AS cosine_sim
          FROM cases a
          JOIN cases b ON b.id != a.id AND b.embedding IS NOT NULL
          WHERE a.id = ${c.id}
            AND a.tenant_id = ${tenantId} AND a.data_environment = ${dataEnvironment}
            AND b.tenant_id = a.tenant_id AND b.data_environment = a.data_environment
          ORDER BY a.embedding <=> b.embedding
          LIMIT 15
      `);

      const cTags: string[] = Array.isArray(c.tags) ? c.tags : [];
      for (const nb of nearRows.rows as any[]) {
        const cosSim = Math.max(0, Number(nb.cosine_sim));
        const nbTags: string[] = Array.isArray(nb.tags) ? nb.tags : [];
        const tagScore = tagJaccard(cTags, nbTags);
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
    }

    await this.replaceSimilarityRows(allInserts, tenantId, dataEnvironment);
    console.log(`[similarity][vector] Built ${allInserts.length} pairs from ${cases.length} embedded cases`);
  }

  private async _buildSimilarityIndexHeuristic(tenantId: string, dataEnvironment: DataEnvironment): Promise<void> {
    const rows = await db.execute(sql`
      SELECT id, tags, dx, symptoms
      FROM cases
      WHERE tags IS NOT NULL AND jsonb_array_length(tags) > 0
        AND tenant_id = ${tenantId} AND data_environment = ${dataEnvironment}
    `);
    const cases = rows.rows as Array<{ id: string; tags: string[]; dx: string | null; symptoms: string }>;
    if (cases.length < 2) return this.replaceSimilarityRows([], tenantId, dataEnvironment);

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

    await this.replaceSimilarityRows(allInserts, tenantId, dataEnvironment);
    console.log(`[similarity][heuristic] Built ${allInserts.length} pairs from ${cases.length} cases`);
  }

  async refreshCaseSimilarity(caseId: string): Promise<void> {
    try {
      const { tenantId, dataEnvironment } = getDeploymentScope();
      const caseRow = await db.execute(sql`
        SELECT id, tags, embedding, resolved FROM cases WHERE id = ${caseId}
          AND tenant_id = ${tenantId} AND data_environment = ${dataEnvironment}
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
          AND a.tenant_id = ${tenantId} AND a.data_environment = ${dataEnvironment}
          AND b.tenant_id = a.tenant_id AND b.data_environment = a.data_environment
        ORDER BY a.embedding <=> b.embedding
        LIMIT 20
      `);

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

      await this.replaceSimilarityRows(inserts, tenantId, dataEnvironment, caseId);
      console.log(`[similarity] Refreshed case ${caseId}: ${inserts.length} pairs updated`);
    } catch (err: any) {
      console.error(`[similarity] refreshCaseSimilarity error:`, err.message);
    }
  }

  async getSimilarCases(caseId: string, limit: number = 6): Promise<Case[]> {
    const scope = assertLegacyArchiveAccess();
    const rows = await db.execute(sql`
      SELECT c.id, c.flag, c.loc, c.country, c.symptoms, c.tags, c.resolved,
             c.dx, c.cracked, c.cracked_by, c.cracked_by_spec, c.diagnosis_time,
             c.dx_date, c.key_marker, c.response, c.differential, c.presentation,
             c.pearl, c.treatment, c.outcome, c.follow_up, c.ai_note,
             c.experts, c.timeline, c.source, c.pmid, c.source_url,
             c.source_authors, c.source_journal, c.source_pub_date,
             si.combined_score
      FROM similarity_index si
      JOIN cases c ON c.id = si.similar_case_id AND c.tenant_id = si.tenant_id AND c.data_environment = si.data_environment
      WHERE si.case_id = ${caseId}
        AND si.tenant_id = ${scope.tenantId} AND si.data_environment = ${scope.dataEnvironment}
        AND c.tenant_id = ${scope.tenantId} AND c.data_environment = ${scope.dataEnvironment}
      ORDER BY si.combined_score DESC
      LIMIT ${limit}
    `);
    assertLegacyArchiveAccess();
    return rows.rows.map(rawSqlRowToCase);
  }

  async searchCasesByText(query: string, limit: number = 8): Promise<Array<{ id: string; flag: string; loc: string; symptoms: string; dx: string | null; cracked: string | null; pearl: string | null; tags: string[]; resolved: boolean }>> {
    const scope = assertLegacyArchiveAccess();
    if (!query || query.trim().length < 3) return [];
    // Rank by shared wording. Requiring every word meant a normal case narrative
    // matched nothing. A word counts for more when few archive cases contain it,
    // and one shared word is not enough when the question has several.
    const rows = await db.execute(sql`
      WITH question AS (
        SELECT tsvector_to_array(to_tsvector('english', ${query.trim()})) AS words
      ), archive AS (
        SELECT id, search_vec FROM cases
        WHERE tenant_id = ${scope.tenantId} AND data_environment = ${scope.dataEnvironment}
          AND resolved = true AND search_vec IS NOT NULL
      ), shared AS (
        SELECT archive.id, word FROM archive, question,
          LATERAL unnest(tsvector_to_array(archive.search_vec)) AS word
        WHERE archive.search_vec @@ (
            SELECT string_agg('''' || replace(replace(w, '\\', '\\\\'), '''', '''''') || '''', ' | ')::tsquery FROM question, unnest(words) AS w
          ) AND word = ANY(question.words)
      ), weight AS (
        SELECT word, ln((SELECT count(*) FROM archive)::float8 + 1) - ln(count(*)::float8) AS value
        FROM shared GROUP BY word
      ), ranked AS (
        SELECT shared.id, sum(weight.value) AS rank
        FROM shared JOIN weight USING (word)
        GROUP BY shared.id
        HAVING count(*) >= LEAST(2, (SELECT cardinality(words) FROM question))
      )
      SELECT c.id, c.flag, c.loc, c.symptoms, c.dx, c.cracked, c.pearl, c.tags, c.resolved, ranked.rank
      FROM ranked JOIN cases c ON c.id = ranked.id
        AND c.tenant_id = ${scope.tenantId} AND c.data_environment = ${scope.dataEnvironment}
      ORDER BY ranked.rank DESC, c.id
      LIMIT ${limit}
    `);
    assertLegacyArchiveAccess();
    return (rows.rows as any[]).map(r => ({
      id: r.id, flag: r.flag, loc: r.loc, symptoms: r.symptoms,
      dx: r.dx, cracked: r.cracked, pearl: r.pearl, tags: r.tags || [], resolved: r.resolved,
    }));
  }

  async getPlatformAccuracyStats(): Promise<{ hits: number; total: number; rate: number }> {
    const scope = assertLegacyDerivedAccess();
    const rows = await db.execute(sql`
        SELECT
          COUNT(*) FILTER (WHERE platform_suggested_dx IS NOT NULL AND resolved = true) AS total,
          COUNT(*) FILTER (WHERE platform_suggested_dx IS NOT NULL AND resolved = true AND (ontology->>'platformHit')::boolean = true) AS hits
        FROM cases WHERE tenant_id = ${scope.tenantId} AND data_environment = ${scope.dataEnvironment}
      `);
    assertLegacyDerivedAccess();
    const row = rows.rows[0] as any;
    const total = Number(row?.total || 0);
    const hits = Number(row?.hits || 0);
    return { hits, total, rate: total > 0 ? Math.round((hits / total) * 100) : 0 };
  }

  /** Whether any solved case can be searched by meaning, read from the archive
   * itself. Counting work done since startup reported none after every restart. */
  async hasSearchableVectors(): Promise<boolean> {
    const scope = assertLegacyArchiveAccess();
    const rows = await db.execute(sql`
      SELECT 1 FROM cases
      WHERE tenant_id = ${scope.tenantId} AND data_environment = ${scope.dataEnvironment}
        AND embedding IS NOT NULL AND resolved = true
      LIMIT 1
    `);
    assertLegacyArchiveAccess();
    return rows.rows.length > 0;
  }

  async searchCasesByVector(vecStr: string, limit: number = 8): Promise<Array<{ id: string; flag: string; loc: string; symptoms: string; dx: string | null; cracked: string | null; pearl: string | null; tags: string[]; resolved: boolean; origin: string | null; outcome: string | null; diagnosisTime: string | null; trajectorySteps: TrajectoryStep[] }>> {
    const scope = assertLegacyArchiveAccess();
    const rows = await db.execute(sql`
      SELECT id, flag, loc, symptoms, dx, cracked, pearl, tags, resolved,
             origin, outcome, diagnosis_time, trajectory_steps,
             1 - (embedding <=> ${vecStr}::vector) AS cosine_sim
      FROM cases
      WHERE tenant_id = ${scope.tenantId} AND data_environment = ${scope.dataEnvironment}
        AND embedding IS NOT NULL AND resolved = true
      ORDER BY embedding <=> ${vecStr}::vector
      LIMIT ${limit}
    `);
    assertLegacyArchiveAccess();
    return (rows.rows as any[]).map(r => ({
      id: r.id, flag: r.flag, loc: r.loc, symptoms: r.symptoms,
      dx: r.dx, cracked: r.cracked, pearl: r.pearl, tags: r.tags || [], resolved: r.resolved,
      origin: r.origin ?? null, outcome: r.outcome ?? null, diagnosisTime: r.diagnosis_time ?? null,
      trajectorySteps: (r.trajectory_steps as TrajectoryStep[]) || [],
    }));
  }
}

export const storage: IStorage = new DatabaseStorage();
