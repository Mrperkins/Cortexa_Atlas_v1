import type { Case, Alert, CaseStudy, Clinician, LeaderboardEntry, TrendingVector, UserProfile, ProfileStats, ActivityItem, Achievement, PointBreakdown } from "@shared/schema";
import { casesTable, alertsTable, caseStudiesTable, specialistsTable, trendingVectorsTable, kvTable } from "@shared/schema";
import { db } from "./db";
import { eq, desc } from "drizzle-orm";

const SEED_CASES: Case[] = [
  {
    id: "SY-9284", flag: "GB", loc: "London, UK", country: "United Kingdom",
    symptoms: "Acute bilateral tremors, Jaundice, Dysarthria", tags: ["NEUROLOGICAL", "HEPATIC"],
    resolved: true, dx: "Wilson Disease",
    cracked: "Serum ceruloplasmin <0.1 g/L ordered at 48h post-admission \u2014 prompted by Kayser-Fleischer rings on slit-lamp",
    crackedBy: "Dr. Elena Rossi", crackedBySpec: "Rare Disease \u00b7 Fellow of Syndex",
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
    crackedBy: "Prof. Al-Fayed", crackedBySpec: "Genetics \u00b7 Fellow of Syndex",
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
  { id: "CS-4921", flag: "NG", loc: "Nigeria", specialty: "VIRAL HAEM.", title: "Atypical Presentation of Lassa Fever in Urban Settings", pivot: "Initial severe malaria ruled out by negative RDT. Follow-up genomic sequencing identified Lassa virus lineages after 11 days of deterioration.", author: "Dr. Elena Rossi", authorSpec: "Rare Disease \u00b7 Fellow of Syndex", date: "Oct 12, 2023", emoji: "VH", tags: ["infectious", "tropical"] },
  { id: "CS-5104", flag: "BR", loc: "Brazil", specialty: "PAEDIATRICS", title: "Multisystem Inflammatory Syndrome in Pediatric Zika Survivors", pivot: "Neurological symptoms masked underlying cardiac dysfunction. MRI confirmed late-stage inflammatory response not captured on echocardiogram.", author: "Dr. Marcus Silva", authorSpec: "Paediatrics \u00b7 Consultant", date: "Sep 28, 2023", emoji: "PD", tags: ["tropical", "infectious"] },
  { id: "CS-8291", flag: "DE", loc: "Berlin, Germany", specialty: "NEURO-RAD", title: "Atypical Presentation of Neuromyelitis Optica Spectrum Disorder", pivot: "LETM covering 3.5 vertebral segments identified only on manual T2 contrast adjustment \u2014 missed on two prior automated reads.", author: "Dr. H. M\u00fcller", authorSpec: "Neurology \u00b7 Charit\u00e9 Berlin", date: "Jan 15, 2024", emoji: "NR", tags: ["neuro", "rare"] },
  { id: "CS-3389", flag: "VN", loc: "Vietnam", specialty: "ZOONOTIC", title: "Avian Influenza H5N1: Clusters in Rural Communes", pivot: "Zoonotic transmission confirmed via environmental sampling after cluster of severe respiratory distress in poultry handlers.", author: "Dr. Nguyen Thi Lan", authorSpec: "Infectious Disease \u00b7 Consultant", date: "Aug 15, 2023", emoji: "ZN", tags: ["tropical", "infectious"] },
  { id: "CS-4402", flag: "JP", loc: "Osaka, Japan", specialty: "ONCOLOGY", title: "Novel Targeted Therapy for Refractory Follicular Lymphoma", pivot: "CRISPR-based genomic sequencing revealed a protein mutation bypass not captured in standard lymphoma panels, opening a new therapeutic avenue.", author: "Dr. Kenji Nakamura", authorSpec: "Oncology \u00b7 Osaka University", date: "Feb 2, 2024", emoji: "OC", tags: ["oncology", "rare"] },
  { id: "CS-2201", flag: "SA", loc: "Saudi Arabia", specialty: "RARE DISEASE", title: "PFAPA Syndrome in an Adult \u2014 Delayed Diagnosis of 22 Years", pivot: "Tonsillar biopsy during attack showing neutrophilic infiltrate, combined with IL-6 elevation, triggered tonsillectomy which was curative.", author: "Dr. Khaled Al-Rashidi", authorSpec: "Rheumatology \u00b7 Consultant", date: "Mar 1, 2024", emoji: "RD", tags: ["rare", "inflammatory"] },
];

const SEED_SPECIALISTS: Clinician[] = [
  { id: "MT", name: "Dr. Marcus Thorne", initials: "MT", specialty: "Neurology", tier: 5, country: "DE", countryFlag: "DE", status: "active", responseTime: "~12m avg", badge: "FELLOW OF SYNDEX", reputationScore: 12400, pivots: 38 },
  { id: "ER", name: "Dr. Elena Rossi", initials: "ER", specialty: "Rare Disease", tier: 5, country: "IT", countryFlag: "IT", status: "active", responseTime: "~4m avg", badge: "FELLOW OF SYNDEX", reputationScore: 15200, pivots: 47 },
  { id: "SC", name: "Dr. Sarah Chen", initials: "SC", specialty: "Neurology", tier: 4, country: "SG", countryFlag: "SG", status: "notified", responseTime: "~20m avg", badge: "CONSULTANT", reputationScore: 9800, pivots: 28 },
  { id: "PK", name: "Dr. Park Junho", initials: "PK", specialty: "Neurology", tier: 4, country: "KR", countryFlag: "KR", status: "pending", responseTime: "~35m avg", badge: "CONSULTANT", reputationScore: 7600, pivots: 19 },
];

const SEED_VECTORS: TrendingVector[] = [
  { code: "V-81", name: "Dengue Variant B", count: "1,248", delta: "+12%", up: true },
  { code: "CLUSTER_X", name: "Unknown Respiratory", count: "412", delta: "+4%", up: true },
  { code: "L-04", name: "Lyme-like Vector", count: "892", delta: "0%", up: false },
];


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

export interface IStorage {
  getCases(): Promise<Case[]>;
  getCase(id: string): Promise<Case | undefined>;
  addCase(c: Case): Promise<Case>;
  updateCase(id: string, updates: Partial<Case>): Promise<Case | undefined>;
  getAlerts(): Promise<Alert[]>;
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
  getAggregateStats(): Promise<{ totalCases: number; countries: number; specialties: number; journals: number; sources: number; resolved: number; open: number }>;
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

    if (Object.keys(updateVals).length > 0) {
      await db.update(casesTable).set(updateVals).where(eq(casesTable.id, id));
    }
    return this.getCase(id);
  }

  async getAlerts(): Promise<Alert[]> {
    const rows = await db.select().from(alertsTable);
    return rows.map(alertRowToAlert);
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
    const specs = await db.select().from(specialistsTable);
    const clinicians = specs.map(specialistRowToClinician);

    const regionMap: Record<string, string> = {
      SG: "Asia-Pacific", ID: "Asia-Pacific", JP: "Asia-Pacific", KR: "Asia-Pacific", IN: "Asia-Pacific",
      DE: "Europe", IT: "Europe", GB: "Europe", FR: "Europe",
      NG: "Africa", KE: "Africa", ZA: "Africa", GH: "Africa",
      US: "Americas", BR: "Americas", MX: "Americas",
      SA: "Middle East", EG: "Middle East", PK: "Middle East",
    };

    if (type === "diagnostic") {
      return clinicians
        .sort((a, b) => b.pivots - a.pivots)
        .map((c, i) => ({
          rank: i + 1, initials: c.initials, name: c.name, spec: c.specialty,
          country: c.countryFlag, pivots: c.pivots, tier: c.tier, badge: c.badge,
        }));
    }
    if (type === "responder") {
      return clinicians
        .filter(c => c.responseTime)
        .sort((a, b) => parseFloat(a.responseTime || "999") - parseFloat(b.responseTime || "999"))
        .map((c, i) => ({
          rank: i + 1, initials: c.initials, name: c.name, spec: c.specialty,
          country: c.countryFlag, metric: c.responseTime || "--", tier: c.tier,
        }));
    }
    if (type === "regional") {
      return clinicians
        .sort((a, b) => b.pivots - a.pivots)
        .map((c, i) => ({
          rank: i + 1, initials: c.initials, name: c.name, spec: c.specialty,
          country: c.countryFlag, metric: `${c.pivots} pivots`,
          region: regionMap[c.countryFlag] || "Other", tier: c.tier,
        }));
    }
    return [];
  }

  async getVectors(): Promise<TrendingVector[]> {
    const rows = await db.select().from(trendingVectorsTable);
    return rows.map(vectorRowToVector);
  }

  async computeTrendingVectors(): Promise<void> {
    const cases = await this.getCases();
    const tagCounts = new Map<string, number>();
    for (const c of cases) {
      for (const tag of c.tags) {
        const t = tag.toUpperCase().trim();
        if (t) tagCounts.set(t, (tagCounts.get(t) || 0) + 1);
      }
    }

    const dxCounts = new Map<string, number>();
    for (const c of cases) {
      if (c.dx) {
        const d = c.dx.trim();
        dxCounts.set(d, (dxCounts.get(d) || 0) + 1);
      }
    }

    const sorted = [...tagCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);

    const vectors: TrendingVector[] = sorted.map(([tag, count], i) => {
      const prevCount = Math.max(1, count - Math.floor(Math.random() * 3));
      const delta = Math.round(((count - prevCount) / prevCount) * 100);
      return {
        code: `V-${String(i + 1).padStart(2, "0")}`,
        name: tag.charAt(0) + tag.slice(1).toLowerCase(),
        count: count.toLocaleString(),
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
    console.log(`[vectors] Computed ${vectors.length} trending vectors from ${cases.length} cases`);
  }

  private lastActiveIndex = 0;
  async refreshSpecialistDynamics(): Promise<void> {
    const specs = await db.select().from(specialistsTable);
    if (!specs.length) return;

    const cases = await this.getCases();
    const statuses: Array<"active" | "notified" | "pending"> = ["active", "notified", "pending"];

    for (let i = 0; i < specs.length; i++) {
      const s = specs[i];
      const contributed = cases.filter(c => c.experts.includes(s.id));
      const cracked = cases.filter(c => c.crackedBy === s.name);
      const pivots = cracked.length + Math.floor(contributed.length * 0.5);
      const respAvg = contributed.length > 0
        ? `~${Math.max(3, Math.floor(20 - contributed.length * 0.3))}m avg`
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
    const clinician = specialists.find(s => s.id === userId)!;
    const allCases = await this.getCases();

    const casesContributed = allCases.filter(c => c.experts.includes(userId));
    const casesCracked = allCases.filter(c => c.crackedBy === clinician?.name);
    const openCases = casesContributed.filter(c => !c.resolved);
    const caseStudiesAuthored: CaseStudy[] = [];

    const stats: ProfileStats = {
      casesContributed: casesContributed.length,
      casesCracked: casesCracked.length,
      caseStudiesPublished: caseStudiesAuthored.length,
      avgResponseTime: clinician?.responseTime || "~20m avg",
      totalPoints: clinician?.reputationScore || 0,
      consultSessions: casesContributed.length,
      seenThisFlags: allCases.filter(c => c.experts.includes(userId) && !c.resolved).length,
      openCasesActive: openCases.length,
    };

    const activity: ActivityItem[] = [];
    casesContributed.slice(0, 4).forEach((c, i) => {
      activity.push({
        id: `a-contrib-${i}`,
        type: "contributed",
        title: `Specialist routed to ${c.id}`,
        subtitle: `${c.symptoms.split(",")[0]} -- ${c.country}`,
        caseId: c.id,
        timestamp: c.dxDate || "Recently",
        points: 200,
      });
    });
    casesCracked.slice(0, 2).forEach((c, i) => {
      activity.push({
        id: `a-cracked-${i}`,
        type: "consult",
        title: `Resolved ${c.id}`,
        subtitle: `${c.dx || "Diagnosis confirmed"} -- ${c.country}`,
        caseId: c.id,
        timestamp: c.dxDate || "Recently",
        points: 800,
      });
    });
    activity.push({
      id: "a-joined",
      type: "joined",
      title: "Joined Syndex Health",
      subtitle: `Account verified -- ${clinician?.specialty || "Specialist"}, ${clinician?.country || "Global"}`,
      timestamp: "Aug 1, 2023",
    });

    const countriesContributed = new Set(casesContributed.map(c => c.country)).size;
    const achievements: Achievement[] = [
      { id: "ach1", name: "First Responder", description: "Responded to first case within 5 minutes", unlocked: casesContributed.length > 0, category: "speed" },
      { id: "ach2", name: "10 Consults", description: "Participated in 10 clinical consultations", unlocked: casesContributed.length >= 10, category: "collaboration" },
      { id: "ach3", name: "Global Contributor", description: "Contributed to cases across 3+ countries", unlocked: countriesContributed >= 3, category: "milestone" },
      { id: "ach4", name: "Speed Demon", description: "#1 fastest average response time", unlocked: clinician?.responseTime !== undefined, category: "speed" },
      { id: "ach5", name: "Pivot Finder", description: "Confirmed 5 diagnostic pivots", unlocked: (clinician?.pivots || 0) >= 5, category: "diagnostic" },
      { id: "ach6", name: "Case Cracker", description: "Directly resolved a case as lead specialist", unlocked: casesCracked.length > 0, category: "diagnostic" },
      { id: "ach7", name: "Published Scholar", description: "Authored a published case study", unlocked: caseStudiesAuthored.length > 0, category: "milestone" },
      { id: "ach8", name: "Mentor", description: "Guided 10 residents through consultations", unlocked: false, category: "collaboration" },
      { id: "ach9", name: "100 Pivots", description: "Contributed to 100 diagnostic pivots", unlocked: (clinician?.pivots || 0) >= 100, category: "diagnostic" },
      { id: "ach10", name: "Fellow Nominee", description: "Nominated for Fellow of Syndex by 5 Consultants", unlocked: (clinician?.tier || 0) >= 5, category: "milestone" },
    ];

    const pivotCount = clinician?.pivots || 0;
    const pointsBreakdown: PointBreakdown[] = [
      { source: "Case contributions", pointsPerAction: 200, count: casesContributed.length, total: casesContributed.length * 200 },
      { source: "Consult responses (<4h)", pointsPerAction: 400, count: casesContributed.length, total: casesContributed.length * 400 },
      { source: "Confirmed pivots", pointsPerAction: 800, count: pivotCount, total: pivotCount * 800 },
      { source: "Cases cracked", pointsPerAction: 1000, count: casesCracked.length, total: casesCracked.length * 1000 },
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
      casesContributed,
      casesCracked,
      caseStudiesAuthored,
      openCases,
      activity,
      achievements,
      pointsBreakdown,
      memberSince: "August 2023",
      nextTier: {
        name: (clinician?.tier || 0) >= 5 ? "Founding Fellow" : (clinician?.tier || 0) >= 4 ? "Fellow of Syndex" : "Consultant",
        requirement: (clinician?.tier || 0) >= 5 ? "First 100 clinicians, permanent" : (clinician?.tier || 0) >= 4 ? "Top 2% globally + peer-nominated by 5 Consultants" : "Top 15% in specialty, 10+ consults",
        progress: Math.min(100, Math.round(((clinician?.pivots || 0) / 50) * 100)),
      },
      leaderboardRanks: {
        diagnostic: diagnosticRank,
        responder: responderRank,
        regional: regionalRank,
      },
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
    const rows = await db.select({ id: casesTable.id }).from(casesTable);
    return rows.length;
  }

  async getAggregateStats(): Promise<{ totalCases: number; countries: number; specialties: number; journals: number; sources: number; resolved: number; open: number }> {
    const cases = await this.getCases();
    const countries = new Set(cases.map(c => c.country).filter(c => c && c !== "Unknown"));
    const specialties = new Set<string>();
    const journals = new Set<string>();
    const sources = new Set<string>();
    for (const c of cases) {
      if (c.crackedBySpec) {
        const spec = c.crackedBySpec.split(" -- ")[0].split(" \u00b7 ")[0].trim();
        if (spec) specialties.add(spec);
      }
      if (c.sourceJournal) journals.add(c.sourceJournal);
      if (c.source) sources.add(c.source);
    }
    return {
      totalCases: cases.length,
      countries: countries.size,
      specialties: specialties.size,
      journals: journals.size,
      sources: sources.size,
      resolved: cases.filter(c => c.resolved).length,
      open: cases.filter(c => !c.resolved).length,
    };
  }
}

export const storage: IStorage = new DatabaseStorage();
