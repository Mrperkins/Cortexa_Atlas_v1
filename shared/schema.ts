import { z } from "zod";
import { pgTable, text, boolean, integer, jsonb, varchar, timestamp, real } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";

export interface CaseTimeline {
  label: string;
  time: string;
  done: boolean;
}

// One step of a point-of-care decision trajectory (Phase 2). Carries only relative
// timing (minutes since encounter start) — never wall-clock — so it is PHI-safe.
export interface TrajectoryStep {
  seq: number;
  tOffsetMin: number;
  tool: string;
  kind: string; // "recommendation" | "calculation" | "alert" | "action" | "override"
  action: string;
  accepted: boolean | null;
  overrideOf?: string;
}

export interface CaseOntology {
  dx_type: "COMMON" | "UNCOMMON" | "RARE" | "ULTRA_RARE" | "UNDIAGNOSED" | "WORKING";
  disease_category: string[];
  icd10_code: string | null;
  icd11_code: string | null;
  orphanet_id: string | null;
  omim_id: string | null;
  snomed_ct_concept: string | null;
  confidence_level: "CONFIRMED" | "PROBABLE" | "POSSIBLE" | "WORKING" | "EXCLUDED";
  confidence_score: number;
  diagnostic_odyssey_duration_days: number | null;
  clinicians_seen_prior: number | null;
  misdiagnoses_prior: string[];
  rare_disease_triggers: string[];
  age_range: string | null;
  biological_sex: string | null;
  illness_duration_category: "ACUTE" | "SUBACUTE" | "CHRONIC" | "RELAPSING_REMITTING" | "PROGRESSIVE" | null;
  trajectory: "IMPROVING" | "STABLE" | "DETERIORATING" | "FLUCTUATING" | "RESOLVED" | "DECEASED" | "UNKNOWN" | null;
  key_symptom_clusters: string[];
  key_labs_flags: string[];
  teaching_case_flag: boolean;
  data_quality_score: number;
  enriched_at: string;
}

export interface Differential {
  num: string;
  name: string;
  status: string;
}

export const casesTable = pgTable("cases", {
  id: varchar("id", { length: 20 }).primaryKey(),
  flag: text("flag").notNull(),
  loc: text("loc").notNull(),
  country: text("country").notNull(),
  symptoms: text("symptoms").notNull(),
  tags: jsonb("tags").$type<string[]>().notNull().default([]),
  resolved: boolean("resolved").notNull().default(false),
  dx: text("dx"),
  cracked: text("cracked"),
  crackedBy: text("cracked_by"),
  crackedBySpec: text("cracked_by_spec"),
  diagnosisTime: text("diagnosis_time"),
  dxDate: text("dx_date"),
  keyMarker: text("key_marker"),
  response: text("response"),
  differential: jsonb("differential").$type<Differential[]>().default([]),
  presentation: text("presentation"),
  pearl: text("pearl"),
  treatment: text("treatment"),
  outcome: text("outcome"),
  followUp: text("follow_up"),
  aiNote: text("ai_note"),
  sourceNetwork: varchar("source_network", { length: 50 }).default("cortexa"),
  platformSuggestedDx: text("platform_suggested_dx"),
  experts: jsonb("experts").$type<string[]>().notNull().default([]),
  timeline: jsonb("timeline").$type<CaseTimeline[]>().notNull().default([]),
  source: text("source"),
  pmid: text("pmid"),
  sourceUrl: text("source_url"),
  sourceAuthors: text("source_authors"),
  sourceJournal: text("source_journal"),
  sourcePubDate: text("source_pub_date"),
  ontology: jsonb("ontology").$type<CaseOntology>(),
  importedAt: timestamp("imported_at", { withTimezone: true }),
  // Phase 2: point-of-care trajectory capture
  trajectorySteps: jsonb("trajectory_steps").$type<TrajectoryStep[]>().default([]),
  trajectoryText: text("trajectory_text"),
  sessionRef: varchar("session_ref", { length: 80 }),
  origin: varchar("origin", { length: 20 }).default("literature"),
  license: varchar("license", { length: 40 }).default("UNKNOWN"),
});

export const alertsTable = pgTable("alerts", {
  id: varchar("id", { length: 20 }).primaryKey(),
  conf: integer("conf"),
  dx: text("dx"),
  loc: text("loc").notNull(),
  flag: text("flag").notNull(),
  ago: text("ago").notNull(),
  caseId: text("case_id").notNull(),
  type: text("type").notNull(),
  docName: text("doc_name"),
  matchedCaseId: text("matched_case_id"),
  confirmed: boolean("confirmed").notNull().default(false),
});

export const caseStudiesTable = pgTable("case_studies", {
  id: varchar("id", { length: 20 }).primaryKey(),
  flag: text("flag").notNull(),
  loc: text("loc").notNull(),
  specialty: text("specialty").notNull(),
  title: text("title").notNull(),
  pivot: text("pivot").notNull(),
  author: text("author").notNull(),
  authorSpec: text("author_spec").notNull(),
  date: text("date").notNull(),
  emoji: text("emoji").notNull(),
  tags: jsonb("tags").$type<string[]>().notNull().default([]),
  source: text("source"),
  pmid: text("pmid"),
  sourceUrl: text("source_url"),
});

export const specialistsTable = pgTable("specialists", {
  id: varchar("id", { length: 10 }).primaryKey(),
  name: text("name").notNull(),
  initials: text("initials").notNull(),
  specialty: text("specialty").notNull(),
  country: text("country").notNull(),
  countryFlag: text("country_flag").notNull(),
  tier: integer("tier").notNull(),
  badge: text("badge").notNull(),
  responseTime: text("response_time"),
  status: text("status"),
  reputationScore: integer("reputation_score").notNull().default(0),
  pivots: integer("pivots").notNull().default(0),
});

export const trendingVectorsTable = pgTable("trending_vectors", {
  code: varchar("code", { length: 20 }).primaryKey(),
  name: text("name").notNull(),
  count: text("count").notNull(),
  delta: text("delta").notNull(),
  up: boolean("up").notNull().default(false),
});

export const kvTable = pgTable("kv_store", {
  key: varchar("key", { length: 100 }).primaryKey(),
  value: text("value").notNull(),
});

export const similarityIndexTable = pgTable("similarity_index", {
  caseId: varchar("case_id", { length: 20 }).notNull(),
  similarCaseId: varchar("similar_case_id", { length: 20 }).notNull(),
  tagScore: real("tag_score").notNull().default(0),
  dxScore: real("dx_score").notNull().default(0),
  combinedScore: real("combined_score").notNull().default(0),
  computedAt: timestamp("computed_at", { withTimezone: true }).defaultNow(),
});

export const casePromotionScoresTable = pgTable("case_promotion_scores", {
  caseId: varchar("case_id", { length: 20 }).primaryKey(),
  dxScore: real("dx_score").notNull().default(0),
  tagScore: real("tag_score").notNull().default(0),
  completenessScore: real("completeness_score").notNull().default(0),
  sourceScore: real("source_score").notNull().default(0),
  promotionScore: real("promotion_score").notNull().default(0),
  scoredAt: timestamp("scored_at", { withTimezone: true }).defaultNow(),
});

export const insertCaseSchema = createInsertSchema(casesTable);
export const insertAlertSchema = createInsertSchema(alertsTable);
export const insertCaseStudySchema = createInsertSchema(caseStudiesTable);
export const insertSpecialistSchema = createInsertSchema(specialistsTable);
export const insertTrendingVectorSchema = createInsertSchema(trendingVectorsTable);

export type InsertCase = z.infer<typeof insertCaseSchema>;
export type InsertAlert = z.infer<typeof insertAlertSchema>;
export type InsertCaseStudy = z.infer<typeof insertCaseStudySchema>;
export type InsertSpecialist = z.infer<typeof insertSpecialistSchema>;
export type InsertTrendingVector = z.infer<typeof insertTrendingVectorSchema>;

export interface Clinician {
  id: string;
  name: string;
  initials: string;
  specialty: string;
  country: string;
  countryFlag: string;
  tier: number;
  badge: string;
  responseTime?: string;
  status?: string;
  reputationScore: number;
  pivots: number;
}

export interface Case {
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
  crackedBySpec?: string | null;
  diagnosisTime: string | null;
  dxDate?: string | null;
  keyMarker?: string | null;
  response?: string | null;
  differential?: Differential[];
  presentation?: string | null;
  pearl?: string | null;
  treatment?: string | null;
  outcome?: string | null;
  followUp?: string | null;
  aiNote?: string | null;
  sourceNetwork?: string | null;
  platformSuggestedDx?: string | null;
  experts: string[];
  timeline: CaseTimeline[];
  source?: string;
  pmid?: string;
  sourceUrl?: string;
  sourceAuthors?: string;
  sourceJournal?: string;
  sourcePubDate?: string;
  ontology?: CaseOntology | null;
  trajectorySteps?: TrajectoryStep[];
  trajectoryText?: string | null;
  sessionRef?: string | null;
  origin?: string | null;
  license?: string | null;
}

export interface Alert {
  id: string;
  conf: number | null;
  dx: string | null;
  loc: string;
  flag: string;
  ago: string;
  caseId: string;
  type: string;
  docName?: string;
  matchedCaseId?: string;
  confirmed?: boolean;
}

export interface CaseSummary {
  id: string;
  flag: string;
  loc: string;
  symptoms: string;
  resolved: boolean;
  dx: string | null;
}

export interface AlertWithCases extends Alert {
  sourceCase?: CaseSummary;
  matchedCase?: CaseSummary;
}

export interface CaseStudy {
  id: string;
  flag: string;
  loc: string;
  specialty: string;
  title: string;
  pivot: string;
  author: string;
  authorSpec: string;
  date: string;
  emoji: string;
  tags: string[];
  source?: string;
  pmid?: string;
  sourceUrl?: string;
}

export interface LeaderboardEntry {
  rank: number;
  initials: string;
  name: string;
  spec: string;
  country: string;
  pivots?: number;
  metric?: string;
  tier: number;
  badge?: string;
  region?: string;
}

export interface TrendingVector {
  code: string;
  name: string;
  count: string;
  delta: string;
  up: boolean;
}

export interface ConsultMessage {
  role: "user" | "assistant";
  content: string;
}

export interface OutcomeSubmission {
  caseId: string;
  diagnosis: string;
  pivot: string;
  treatment: string;
  daysToResolution: string;
}

export const outcomeSubmissionSchema = z.object({
  caseId: z.string().optional(),
  sessionRef: z.string().optional(), // Phase 3: backfill a point-of-care case by its pseudonymous session ref
  diagnosis: z.string().min(1),
  pivot: z.string().min(1),
  treatment: z.string(),
  daysToResolution: z.string(),
}).refine((d) => Boolean(d.caseId || d.sessionRef), {
  message: "Either caseId or sessionRef is required",
});

export const consultMessageSchema = z.object({
  caseId: z.string(),
  messages: z.array(z.object({
    role: z.enum(["user", "assistant"]),
    content: z.string(),
  })),
  systemContext: z.string().optional(),
});

export const caseSubmissionSchema = z.object({
  mode: z.enum(["ongoing", "study"]),
  ageRange: z.string().optional(),
  sex: z.string().optional(),
  ethnicity: z.string().optional(),
  country: z.string().optional(),
  region: z.string().optional(),
  setting: z.string().optional(),
  symptoms: z.array(z.string()),
  specialty: z.string().optional(),
  duration: z.string().optional(),
  narrative: z.string(),
  investigations: z.array(z.string()).optional(),
  urgency: z.string().optional(),
  workingDx: z.string().optional(),
  ruledOut: z.array(z.string()).optional(),
  question: z.string().optional(),
  finalDx: z.string().optional(),
  icd10: z.string().optional(),
  pivotTest: z.string().optional(),
  pivotWhy: z.string().optional(),
  pivotTimeline: z.string().optional(),
  pearls: z.array(z.string()).optional(),
  treatment: z.string().optional(),
  outcome: z.string().optional(),
  followUp: z.string().optional(),
  hindsight: z.string().optional(),
  ddxSuggestion: z.string().optional(),
});

export const differentialRequestSchema = z.object({
  narrative: z.string().min(30),
  demographics: z.string().optional(),
  ageRange: z.string().optional(),
  sex: z.string().optional(),
});

export const ddxRefineSchema = z.object({
  presentation: z.string().min(20),
  newFindings: z.string().min(5),
  priorDifferential: z.array(z.object({
    diagnosis: z.string(),
    confidence: z.number(),
    rationale: z.string().optional(),
  })),
});

export type CaseSubmission = z.infer<typeof caseSubmissionSchema>;
export type DifferentialRequest = z.infer<typeof differentialRequestSchema>;

export interface ProfileStats {
  casesContributed: number;
  casesCracked: number;
  caseStudiesPublished: number;
  avgResponseTime: string;
  totalPoints: number;
  consultSessions: number;
  seenThisFlags: number;
  openCasesActive: number;
}

export interface ActivityItem {
  id: string;
  type: "contributed" | "cracked" | "study_published" | "consult" | "outcome_closed" | "seen_this" | "joined";
  title: string;
  subtitle: string;
  caseId?: string;
  timestamp: string;
  points?: number;
}

export interface Achievement {
  id: string;
  name: string;
  description: string;
  unlocked: boolean;
  category: "diagnostic" | "collaboration" | "speed" | "milestone";
}

export interface PointBreakdown {
  source: string;
  pointsPerAction: number;
  count: number;
  total: number;
}

export interface UserProfile {
  clinician: Clinician;
  stats: ProfileStats;
  casesContributed: Case[];
  casesCracked: Case[];
  caseStudiesAuthored: CaseStudy[];
  openCases: Case[];
  activity: ActivityItem[];
  achievements: Achievement[];
  pointsBreakdown: PointBreakdown[];
  memberSince: string;
  nextTier: { name: string; requirement: string; progress: number } | null;
  leaderboardRanks: { diagnostic?: number; responder?: number; regional?: number };
  institution?: string;
  bio?: string;
}

export const profileUpdateSchema = z.object({
  displayName: z.string().min(1).max(100).optional(),
  specialty: z.string().max(100).optional(),
  country: z.string().max(100).optional(),
  institution: z.string().max(200).optional(),
  bio: z.string().max(1000).optional(),
  responseTimeGoal: z.string().max(50).optional(),
});

export type ProfileUpdate = z.infer<typeof profileUpdateSchema>;

export interface User {
  id: string;
  username: string;
  password: string;
}

export interface InsertUser {
  username: string;
  password: string;
}
