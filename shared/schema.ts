import { z } from "zod";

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

export interface CaseTimeline {
  label: string;
  time: string;
  done: boolean;
}

export interface Differential {
  num: string;
  name: string;
  status: string;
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
  experts: string[];
  timeline: CaseTimeline[];
  source?: string;
  pmid?: string;
  sourceUrl?: string;
  sourceAuthors?: string;
  sourceJournal?: string;
  sourcePubDate?: string;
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
  caseId: z.string(),
  diagnosis: z.string().min(1),
  pivot: z.string().min(1),
  treatment: z.string(),
  daysToResolution: z.string(),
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
});

export const differentialRequestSchema = z.object({
  narrative: z.string().min(30),
  demographics: z.string().optional(),
  ageRange: z.string().optional(),
  sex: z.string().optional(),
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
}

export interface User {
  id: string;
  username: string;
  password: string;
}

export interface InsertUser {
  username: string;
  password: string;
}
