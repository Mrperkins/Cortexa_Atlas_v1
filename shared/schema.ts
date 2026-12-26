import { z } from "zod";
import type { ManualSourceProvenance } from "./source-provenance.ts";
import {
  pgTable,
  text,
  boolean,
  integer,
  bigint,
  jsonb,
  varchar,
  timestamp,
  real,
  index,
  uniqueIndex,
  primaryKey,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import type { AtlasRole, PurposeOfUse } from "./security";
import type { DataEnvironment } from "./runtime";
import { exposureRecordSchema, type ExposureRecord } from "./exposure-record.ts";
import type {
  ActionStatus,
  CanonicalSignalType,
  DiagnosisAssertionState,
  ExplorerQuery,
  InvestigationState,
  InvestigationType,
  SignalLifecycleState,
} from "./command";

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
  id: varchar("id", { length: 160 }).primaryKey(),
  tenantId: varchar("tenant_id", { length: 80 }).notNull().default("legacy"),
  dataEnvironment: varchar("data_environment", { length: 32 })
    .$type<DataEnvironment>()
    .notNull()
    .default("development"),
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
  sourceProvenance: jsonb("source_provenance").$type<ManualSourceProvenance>(),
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
  exposureRecord: jsonb("exposure_record").$type<ExposureRecord>(),
});

export const alertsTable = pgTable("alerts", {
  id: varchar("id", { length: 20 }).primaryKey(),
  tenantId: varchar("tenant_id", { length: 80 }).notNull().default("legacy"),
  dataEnvironment: varchar("data_environment", { length: 32 })
    .$type<DataEnvironment>()
    .notNull()
    .default("development"),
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
  generatedActive: boolean("generated_active"),
  evidenceRevision: integer("evidence_revision"),
  reviewHistory: jsonb("review_history").notNull().default([]),
});

export const conversations = pgTable("conversations", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: varchar("tenant_id", { length: 80 }).notNull().default("legacy"),
  dataEnvironment: varchar("data_environment", { length: 32 })
    .$type<DataEnvironment>()
    .notNull()
    .default("development"),
  title: text("title").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const messages = pgTable(
  "messages",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    tenantId: varchar("tenant_id", { length: 80 }).notNull().default("legacy"),
    dataEnvironment: varchar("data_environment", { length: 32 })
      .$type<DataEnvironment>()
      .notNull()
      .default("development"),
    conversationId: integer("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    role: varchar("role", { length: 20 }).notNull(),
    content: text("content").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  table => [
    index("idx_messages_conversation_created").on(
      table.tenantId,
      table.dataEnvironment,
      table.conversationId,
      table.createdAt,
    ),
  ],
);

export const caseStudiesTable = pgTable("case_studies", {
  id: varchar("id", { length: 20 }).primaryKey(),
  tenantId: varchar("tenant_id", { length: 80 }).notNull().default("legacy"),
  dataEnvironment: varchar("data_environment", { length: 32 })
    .$type<DataEnvironment>()
    .notNull()
    .default("development"),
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
  sourceProvenance: jsonb("source_provenance").$type<ManualSourceProvenance>(),
  source: text("source"),
  pmid: text("pmid"),
  sourceUrl: text("source_url"),
});

export const specialistsTable = pgTable("specialists", {
  id: varchar("id", { length: 10 }).primaryKey(),
  tenantId: varchar("tenant_id", { length: 80 }).notNull().default("legacy"),
  dataEnvironment: varchar("data_environment", { length: 32 })
    .$type<DataEnvironment>()
    .notNull()
    .default("development"),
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
  tenantId: varchar("tenant_id", { length: 80 }).notNull().default("legacy"),
  dataEnvironment: varchar("data_environment", { length: 32 })
    .$type<DataEnvironment>()
    .notNull()
    .default("development"),
  name: text("name").notNull(),
  count: text("count").notNull(),
  delta: text("delta").notNull(),
  up: boolean("up").notNull().default(false),
});

export const kvTable = pgTable("kv_store", {
  key: varchar("key", { length: 100 }).primaryKey(),
  tenantId: varchar("tenant_id", { length: 80 }).notNull().default("legacy"),
  dataEnvironment: varchar("data_environment", { length: 32 })
    .$type<DataEnvironment>()
    .notNull()
    .default("development"),
  value: text("value").notNull(),
});

export const similarityIndexTable = pgTable("similarity_index", {
  tenantId: varchar("tenant_id", { length: 80 }).notNull().default("legacy"),
  dataEnvironment: varchar("data_environment", { length: 32 })
    .$type<DataEnvironment>()
    .notNull()
    .default("development"),
  caseId: varchar("case_id", { length: 160 }).notNull(),
  similarCaseId: varchar("similar_case_id", { length: 160 }).notNull(),
  tagScore: real("tag_score").notNull().default(0),
  dxScore: real("dx_score").notNull().default(0),
  combinedScore: real("combined_score").notNull().default(0),
  computedAt: timestamp("computed_at", { withTimezone: true }).defaultNow(),
});

export const casePromotionScoresTable = pgTable("case_promotion_scores", {
  caseId: varchar("case_id", { length: 160 }).primaryKey(),
  tenantId: varchar("tenant_id", { length: 80 }).notNull().default("legacy"),
  dataEnvironment: varchar("data_environment", { length: 32 })
    .$type<DataEnvironment>()
    .notNull()
    .default("development"),
  dxScore: real("dx_score").notNull().default(0),
  tagScore: real("tag_score").notNull().default(0),
  completenessScore: real("completeness_score").notNull().default(0),
  sourceScore: real("source_score").notNull().default(0),
  promotionScore: real("promotion_score").notNull().default(0),
  scoredAt: timestamp("scored_at", { withTimezone: true }).defaultNow(),
});

export type RecordStatus = "active" | "suspended" | "revoked";
export type VerificationState =
  | "unverified"
  | "source_verified"
  | "clinician_verified"
  | "system_verified";
export type DataQualityState =
  | "unknown"
  | "incomplete"
  | "unverified"
  | "verified"
  | "conflicting";

export const organizationsTable = pgTable(
  "organizations",
  {
    id: varchar("id", { length: 80 }).primaryKey(),
    dataEnvironment: varchar("data_environment", { length: 32 })
      .$type<DataEnvironment>()
      .notNull(),
    name: text("name").notNull(),
    status: varchar("status", { length: 20 }).$type<RecordStatus>().notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  table => [
    index("idx_organizations_environment").on(table.dataEnvironment),
  ],
);

export const tenantsTable = pgTable(
  "tenants",
  {
    id: varchar("id", { length: 80 }).primaryKey(),
    organizationId: varchar("organization_id", { length: 80 }).notNull(),
    name: text("name").notNull(),
    dataEnvironment: varchar("data_environment", { length: 32 })
      .$type<DataEnvironment>()
      .notNull(),
    status: varchar("status", { length: 20 }).$type<RecordStatus>().notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  table => [
    index("idx_tenants_organization").on(table.organizationId),
    uniqueIndex("uq_tenants_environment").on(table.id, table.dataEnvironment),
  ],
);

export const principalsTable = pgTable(
  "principals",
  {
    id: varchar("id", { length: 100 }).primaryKey(),
    tenantId: varchar("tenant_id", { length: 80 }).notNull(),
    dataEnvironment: varchar("data_environment", { length: 32 })
      .$type<DataEnvironment>()
      .notNull(),
    externalSubject: varchar("external_subject", { length: 255 }).notNull(),
    actorType: varchar("actor_type", { length: 20 })
      .$type<"human" | "service" | "synthetic" | "system">()
      .notNull(),
    displayName: text("display_name"),
    status: varchar("status", { length: 20 }).$type<RecordStatus>().notNull().default("active"),
    lastAuthenticatedAt: timestamp("last_authenticated_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  table => [
    index("idx_principals_tenant").on(table.tenantId, table.dataEnvironment),
    uniqueIndex("uq_principals_external_subject").on(
      table.tenantId,
      table.dataEnvironment,
      table.externalSubject,
    ),
  ],
);

export const tenantMembershipsTable = pgTable(
  "tenant_memberships",
  {
    id: varchar("id", { length: 100 }).primaryKey(),
    tenantId: varchar("tenant_id", { length: 80 }).notNull(),
    dataEnvironment: varchar("data_environment", { length: 32 })
      .$type<DataEnvironment>()
      .notNull(),
    principalId: varchar("principal_id", { length: 100 }).notNull(),
    roles: jsonb("roles").$type<AtlasRole[]>().notNull().default([]),
    permittedPurposes: jsonb("permitted_purposes")
      .$type<PurposeOfUse[]>()
      .notNull()
      .default([]),
    facilityIds: jsonb("facility_ids").$type<string[]>().notNull().default([]),
    regionIds: jsonb("region_ids").$type<string[]>().notNull().default([]),
    patientIds: jsonb("patient_ids").$type<string[]>().notNull().default([]),
    investigationIds: jsonb("investigation_ids").$type<string[]>().notNull().default([]),
    active: boolean("active").notNull().default(true),
    validUntil: timestamp("valid_until", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  table => [
    uniqueIndex("uq_membership_tenant_principal").on(
      table.tenantId,
      table.dataEnvironment,
      table.principalId,
    ),
    index("idx_memberships_principal").on(table.principalId, table.dataEnvironment),
  ],
);

export const consentDirectivesTable = pgTable(
  "consent_directives",
  {
    id: varchar("id", { length: 100 }).primaryKey(),
    tenantId: varchar("tenant_id", { length: 80 }).notNull(),
    dataEnvironment: varchar("data_environment", { length: 32 })
      .$type<DataEnvironment>()
      .notNull(),
    subjectRef: varchar("subject_ref", { length: 160 }).notNull(),
    status: varchar("status", { length: 20 })
      .$type<"active" | "denied" | "withdrawn" | "expired">()
      .notNull(),
    purposes: jsonb("purposes").$type<PurposeOfUse[]>().notNull().default([]),
    permittedUses: jsonb("permitted_uses").$type<string[]>().notNull().default([]),
    source: text("source").notNull(),
    provenance: jsonb("provenance").$type<Record<string, unknown>>().notNull().default({}),
    validFrom: timestamp("valid_from", { withTimezone: true }).notNull(),
    validUntil: timestamp("valid_until", { withTimezone: true }),
    recordedBy: varchar("recorded_by", { length: 100 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  table => [
    index("idx_consent_subject").on(
      table.tenantId,
      table.dataEnvironment,
      table.subjectRef,
    ),
    index("idx_consent_validity").on(
      table.tenantId,
      table.dataEnvironment,
      table.validFrom,
      table.validUntil,
    ),
  ],
);

export const credentialRevocationsTable = pgTable(
  "credential_revocations",
  {
    id: varchar("id", { length: 100 }).primaryKey(),
    tenantId: varchar("tenant_id", { length: 80 }).notNull(),
    dataEnvironment: varchar("data_environment", { length: 32 })
      .$type<DataEnvironment>()
      .notNull(),
    tokenId: varchar("token_id", { length: 160 }),
    principalId: varchar("principal_id", { length: 100 }),
    reason: text("reason").notNull(),
    revokedBy: varchar("revoked_by", { length: 100 }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
  },
  table => [
    index("idx_credential_revocation_token").on(
      table.tenantId,
      table.dataEnvironment,
      table.tokenId,
    ),
    index("idx_credential_revocation_principal").on(
      table.tenantId,
      table.dataEnvironment,
      table.principalId,
    ),
  ],
);

export type BreakGlassStatus =
  | "active"
  | "expired"
  | "review_pending"
  | "reviewed"
  | "revoked";

export const breakGlassAccessTable = pgTable(
  "break_glass_access",
  {
    id: varchar("id", { length: 100 }).primaryKey(),
    tenantId: varchar("tenant_id", { length: 80 }).notNull(),
    organizationId: varchar("organization_id", { length: 80 }).notNull(),
    dataEnvironment: varchar("data_environment", { length: 32 })
      .$type<DataEnvironment>()
      .notNull(),
    actorId: varchar("actor_id", { length: 100 }).notNull(),
    tokenId: varchar("token_id", { length: 160 }).notNull(),
    permission: varchar("permission", { length: 100 }).notNull(),
    resourceType: varchar("resource_type", { length: 100 }).notNull(),
    resourceId: varchar("resource_id", { length: 160 }),
    justification: text("justification").notNull(),
    requestedAt: timestamp("requested_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    status: varchar("status", { length: 30 })
      .$type<BreakGlassStatus>()
      .notNull()
      .default("active"),
    notificationStatus: varchar("notification_status", { length: 30 })
      .$type<"pending" | "sent" | "failed" | "not_required">()
      .notNull()
      .default("pending"),
    reviewOutcome: text("review_outcome"),
    reviewedBy: varchar("reviewed_by", { length: 100 }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    requestId: varchar("request_id", { length: 100 }).notNull(),
    correlationId: varchar("correlation_id", { length: 100 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  table => [
    uniqueIndex("uq_break_glass_request").on(
      table.tenantId,
      table.dataEnvironment,
      table.tokenId,
      table.requestId,
      table.permission,
    ),
    index("idx_break_glass_review").on(
      table.tenantId,
      table.dataEnvironment,
      table.status,
      table.expiresAt,
    ),
  ],
);

export const dataSourcesTable = pgTable(
  "data_sources",
  {
    id: varchar("id", { length: 100 }).primaryKey(),
    tenantId: varchar("tenant_id", { length: 80 }).notNull(),
    dataEnvironment: varchar("data_environment", { length: 32 })
      .$type<DataEnvironment>()
      .notNull(),
    name: text("name").notNull(),
    sourceType: varchar("source_type", { length: 50 }).notNull(),
    configured: boolean("configured").notNull().default(false),
    authenticated: boolean("authenticated").notNull().default(false),
    lastSuccessfulSync: timestamp("last_successful_sync", { withTimezone: true }),
    lastAttemptedSync: timestamp("last_attempted_sync", { withTimezone: true }),
    recordsImported: bigint("records_imported", { mode: "number" }).notNull().default(0),
    currentLagSeconds: integer("current_lag_seconds"),
    errorState: text("error_state"),
    license: text("license"),
    permittedUses: jsonb("permitted_uses").$type<string[]>().notNull().default([]),
    dataQuality: varchar("data_quality", { length: 30 })
      .$type<DataQualityState>()
      .notNull()
      .default("unknown"),
    geographicCoverage: jsonb("geographic_coverage")
      .$type<Record<string, unknown> | null>()
      .default(null),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  table => [
    index("idx_data_sources_tenant").on(table.tenantId, table.dataEnvironment),
  ],
);

export const eventStreamHeadsTable = pgTable(
  "event_stream_heads",
  {
    tenantId: varchar("tenant_id", { length: 80 }).notNull(),
    dataEnvironment: varchar("data_environment", { length: 32 })
      .$type<DataEnvironment>()
      .notNull(),
    streamId: varchar("stream_id", { length: 160 }).notNull(),
    lastSequence: bigint("last_sequence", { mode: "number" }).notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  table => [
    primaryKey({ columns: [table.tenantId, table.dataEnvironment, table.streamId] }),
  ],
);

export interface EventProvenance {
  sourceId: string;
  sourceSystem: string;
  sourceRecordId?: string;
  extractionMethod?: string;
  modelVersion?: string;
  reviewerId?: string;
  permittedUses: string[];
  limitations: string[];
}

export const domainEventsTable = pgTable(
  "domain_events",
  {
    eventId: varchar("event_id", { length: 100 }).primaryKey(),
    eventPosition: bigint("event_position", { mode: "number" })
      .generatedByDefaultAsIdentity(),
    tenantId: varchar("tenant_id", { length: 80 }).notNull(),
    organizationId: varchar("organization_id", { length: 80 }).notNull(),
    dataEnvironment: varchar("data_environment", { length: 32 })
      .$type<DataEnvironment>()
      .notNull(),
    streamId: varchar("stream_id", { length: 160 }).notNull(),
    streamSequence: bigint("stream_sequence", { mode: "number" }).notNull(),
    eventType: varchar("event_type", { length: 120 }).notNull(),
    schemaVersion: integer("schema_version").notNull().default(1),
    actorId: varchar("actor_id", { length: 100 }).notNull(),
    actorType: varchar("actor_type", { length: 20 }).notNull(),
    trustedRole: varchar("trusted_role", { length: 40 }),
    sourceSystem: varchar("source_system", { length: 120 }).notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull().defaultNow(),
    importedAt: timestamp("imported_at", { withTimezone: true }),
    location: jsonb("location").$type<Record<string, unknown> | null>().default(null),
    provenance: jsonb("provenance").$type<EventProvenance>().notNull(),
    verification: varchar("verification", { length: 30 })
      .$type<VerificationState>()
      .notNull()
      .default("unverified"),
    confidence: real("confidence"),
    correlationId: varchar("correlation_id", { length: 100 }).notNull(),
    causationId: varchar("causation_id", { length: 100 }),
    supersedesEventId: varchar("supersedes_event_id", { length: 100 }),
    idempotencyKey: varchar("idempotency_key", { length: 180 }),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    integrityHash: varchar("integrity_hash", { length: 128 }).notNull(),
  },
  table => [
    uniqueIndex("uq_domain_event_stream_sequence").on(
      table.tenantId,
      table.dataEnvironment,
      table.streamId,
      table.streamSequence,
    ),
    uniqueIndex("uq_domain_events_position").on(table.eventPosition),
    index("idx_domain_events_tenant_recorded").on(
      table.tenantId,
      table.dataEnvironment,
      table.recordedAt,
    ),
    index("idx_domain_events_correlation").on(
      table.tenantId,
      table.dataEnvironment,
      table.correlationId,
    ),
    uniqueIndex("uq_domain_events_idempotency").on(
      table.tenantId,
      table.dataEnvironment,
      table.idempotencyKey,
    ),
  ],
);

export type EventOutboxStatus =
  | "pending"
  | "processing"
  | "delivered"
  | "failed";

export const eventOutboxTable = pgTable(
  "event_outbox",
  {
    outboxId: varchar("outbox_id", { length: 100 }).primaryKey(),
    tenantId: varchar("tenant_id", { length: 80 }).notNull(),
    organizationId: varchar("organization_id", { length: 80 }).notNull(),
    dataEnvironment: varchar("data_environment", { length: 32 })
      .$type<DataEnvironment>()
      .notNull(),
    eventId: varchar("event_id", { length: 100 }).notNull(),
    topic: varchar("topic", { length: 160 }).notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    status: varchar("status", { length: 30 })
      .$type<EventOutboxStatus>()
      .notNull()
      .default("pending"),
    attemptCount: integer("attempt_count").notNull().default(0),
    nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true }).notNull().defaultNow(),
    claimedAt: timestamp("claimed_at", { withTimezone: true }),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    lastError: text("last_error"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  table => [
    uniqueIndex("uq_event_outbox_event_topic").on(
      table.tenantId,
      table.dataEnvironment,
      table.eventId,
      table.topic,
    ),
    index("idx_event_outbox_delivery").on(
      table.tenantId,
      table.dataEnvironment,
      table.status,
      table.nextAttemptAt,
    ),
  ],
);

export const eventProjectorCheckpointsTable = pgTable(
  "event_projector_checkpoints",
  {
    tenantId: varchar("tenant_id", { length: 80 }).notNull(),
    dataEnvironment: varchar("data_environment", { length: 32 })
      .$type<DataEnvironment>()
      .notNull(),
    projectorName: varchar("projector_name", { length: 120 }).notNull(),
    lastEventPosition: bigint("last_event_position", { mode: "number" }),
    lastEventId: varchar("last_event_id", { length: 100 }),
    lastRecordedAt: timestamp("last_recorded_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  table => [
    primaryKey({
      columns: [table.tenantId, table.dataEnvironment, table.projectorName],
    }),
  ],
);

export const securityAuditEventsTable = pgTable(
  "security_audit_events",
  {
    auditId: varchar("audit_id", { length: 100 }).primaryKey(),
    tenantId: varchar("tenant_id", { length: 80 }).notNull(),
    organizationId: varchar("organization_id", { length: 80 }).notNull(),
    dataEnvironment: varchar("data_environment", { length: 32 })
      .$type<DataEnvironment>()
      .notNull(),
    actorId: varchar("actor_id", { length: 100 }).notNull(),
    actorType: varchar("actor_type", { length: 20 }).notNull(),
    action: varchar("action", { length: 160 }).notNull(),
    resourceType: varchar("resource_type", { length: 100 }).notNull(),
    resourceId: varchar("resource_id", { length: 160 }),
    decision: varchar("decision", { length: 20 }).$type<"allow" | "deny">().notNull(),
    reason: text("reason").notNull(),
    purposeOfUse: varchar("purpose_of_use", { length: 50 })
      .$type<PurposeOfUse>()
      .notNull(),
    requestId: varchar("request_id", { length: 100 }).notNull(),
    correlationId: varchar("correlation_id", { length: 100 }).notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull().defaultNow(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    integrityHash: varchar("integrity_hash", { length: 128 }).notNull(),
  },
  table => [
    index("idx_audit_tenant_occurred").on(
      table.tenantId,
      table.dataEnvironment,
      table.occurredAt,
    ),
    index("idx_audit_resource").on(
      table.tenantId,
      table.dataEnvironment,
      table.resourceType,
      table.resourceId,
    ),
  ],
);

export type QuarantineStatus =
  | "quarantined"
  | "awaiting_review"
  | "approved"
  | "publishing"
  | "deleting"
  | "recovering"
  | "rejected"
  | "published"
  | "recovery_required"
  | "deleted"
  | "scan_failed";

export const quarantineArtifactsTable = pgTable(
  "quarantine_artifacts",
  {
    id: varchar("id", { length: 100 }).primaryKey(),
    tenantId: varchar("tenant_id", { length: 80 }).notNull(),
    organizationId: varchar("organization_id", { length: 80 }).notNull(),
    dataEnvironment: varchar("data_environment", { length: 32 })
      .$type<DataEnvironment>()
      .notNull(),
    uploadedBy: varchar("uploaded_by", { length: 100 }).notNull(),
    originalName: text("original_name").notNull(),
    declaredMimeType: varchar("declared_mime_type", { length: 160 }).notNull(),
    detectedMimeType: varchar("detected_mime_type", { length: 160 }).notNull(),
    sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
    sha256: varchar("sha256", { length: 64 }).notNull(),
    status: varchar("status", { length: 30 })
      .$type<QuarantineStatus>()
      .notNull()
      .default("quarantined"),
    scanner: varchar("scanner", { length: 100 }).notNull(),
    malwareScanResult: varchar("malware_scan_result", { length: 30 }).notNull(),
    quarantinePath: text("quarantine_path"),
    derivativePath: text("derivative_path"),
    derivativeMimeType: varchar("derivative_mime_type", { length: 160 }),
    derivativeSha256: varchar("derivative_sha256", { length: 64 }),
    publishedPath: text("published_path"),
    stagedPath: text("staged_path"),
    pendingOperation: varchar("pending_operation", { length: 40 }),
    operationId: varchar("operation_id", { length: 100 }),
    lastError: text("last_error"),
    recoveryRequired: boolean("recovery_required").notNull().default(false),
    extractionMethod: varchar("extraction_method", { length: 100 }),
    deidentificationMethod: varchar("deidentification_method", { length: 100 }),
    phiFindings: jsonb("phi_findings")
      .$type<Array<{ category: string; count: number }>>()
      .notNull()
      .default([]),
    limitations: jsonb("limitations").$type<string[]>().notNull().default([]),
    reviewDecision: varchar("review_decision", { length: 20 }),
    reviewJustification: text("review_justification"),
    reviewedBy: varchar("reviewed_by", { length: 100 }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    retentionExpiresAt: timestamp("retention_expires_at", { withTimezone: true }).notNull(),
    originalDeletedAt: timestamp("original_deleted_at", { withTimezone: true }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  table => [
    index("idx_quarantine_tenant_status").on(
      table.tenantId,
      table.dataEnvironment,
      table.status,
    ),
    index("idx_quarantine_retention").on(
      table.dataEnvironment,
      table.retentionExpiresAt,
      table.status,
    ),
  ],
);

export type ConceptRegistryStatus = "active" | "draft" | "deprecated" | "retired";

export const diseaseConceptsTable = pgTable(
  "disease_concepts",
  {
    tenantId: varchar("tenant_id", { length: 80 }).notNull(),
    dataEnvironment: varchar("data_environment", { length: 32 })
      .$type<DataEnvironment>()
      .notNull(),
    conceptId: varchar("concept_id", { length: 160 }).notNull(),
    preferredName: text("preferred_name").notNull(),
    parentConceptId: varchar("parent_concept_id", { length: 160 }),
    synonyms: jsonb("synonyms").$type<string[]>().notNull().default([]),
    abbreviations: jsonb("abbreviations").$type<string[]>().notNull().default([]),
    organSystems: jsonb("organ_systems").$type<string[]>().notNull().default([]),
    diseaseFamily: text("disease_family"),
    infectiousness: varchar("infectiousness", { length: 30 })
      .$type<"infectious" | "noninfectious" | "mixed_or_unknown">()
      .notNull(),
    course: varchar("course", { length: 30 })
      .$type<"acute" | "chronic" | "episodic" | "progressive" | "mixed_or_unknown">()
      .notNull(),
    conceptStatus: varchar("concept_status", { length: 20 })
      .$type<ConceptRegistryStatus>()
      .notNull()
      .default("draft"),
    terminologyCodes: jsonb("terminology_codes")
      .$type<Array<Record<string, unknown>>>()
      .notNull()
      .default([]),
    registryVersion: varchar("registry_version", { length: 60 }).notNull(),
    reviewedDefinition: text("reviewed_definition"),
    source: text("source").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  table => [
    primaryKey({
      columns: [table.tenantId, table.dataEnvironment, table.conceptId],
    }),
    index("idx_disease_concepts_parent").on(
      table.tenantId,
      table.dataEnvironment,
      table.parentConceptId,
    ),
    index("idx_disease_concepts_name").on(
      table.tenantId,
      table.dataEnvironment,
      table.preferredName,
    ),
  ],
);

export const phenotypeConceptsTable = pgTable(
  "phenotype_concepts",
  {
    tenantId: varchar("tenant_id", { length: 80 }).notNull(),
    dataEnvironment: varchar("data_environment", { length: 32 })
      .$type<DataEnvironment>()
      .notNull(),
    conceptId: varchar("concept_id", { length: 160 }).notNull(),
    preferredName: text("preferred_name").notNull(),
    parentConceptId: varchar("parent_concept_id", { length: 160 }),
    synonyms: jsonb("synonyms").$type<string[]>().notNull().default([]),
    abbreviations: jsonb("abbreviations").$type<string[]>().notNull().default([]),
    organSystems: jsonb("organ_systems").$type<string[]>().notNull().default([]),
    conceptStatus: varchar("concept_status", { length: 20 })
      .$type<ConceptRegistryStatus>()
      .notNull()
      .default("draft"),
    terminologyCodes: jsonb("terminology_codes")
      .$type<Array<Record<string, unknown>>>()
      .notNull()
      .default([]),
    registryVersion: varchar("registry_version", { length: 60 }).notNull(),
    reviewedDefinition: text("reviewed_definition"),
    source: text("source").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  table => [
    primaryKey({
      columns: [table.tenantId, table.dataEnvironment, table.conceptId],
    }),
    index("idx_phenotype_concepts_parent").on(
      table.tenantId,
      table.dataEnvironment,
      table.parentConceptId,
    ),
    index("idx_phenotype_concepts_name").on(
      table.tenantId,
      table.dataEnvironment,
      table.preferredName,
    ),
  ],
);

export const facilitiesTable = pgTable(
  "facilities",
  {
    id: varchar("id", { length: 100 }).notNull(),
    tenantId: varchar("tenant_id", { length: 80 }).notNull(),
    organizationId: varchar("organization_id", { length: 80 }).notNull(),
    dataEnvironment: varchar("data_environment", { length: 32 })
      .$type<DataEnvironment>()
      .notNull(),
    displayName: text("display_name").notNull(),
    facilityType: varchar("facility_type", { length: 60 }).notNull(),
    status: varchar("status", { length: 30 }).notNull().default("active"),
    location: jsonb("location").$type<Record<string, unknown>>().notNull().default({}),
    geographicPrecision: varchar("geographic_precision", { length: 30 })
      .notNull()
      .default("unknown"),
    capabilities: jsonb("capabilities").$type<string[]>().notNull().default([]),
    synthetic: boolean("synthetic").notNull().default(false),
    provenance: jsonb("provenance").$type<EventProvenance>().notNull(),
    verification: varchar("verification", { length: 30 })
      .$type<VerificationState>()
      .notNull()
      .default("unverified"),
    sourceEventId: varchar("source_event_id", { length: 100 }).notNull(),
    projectionVersion: integer("projection_version").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  table => [
    primaryKey({ columns: [table.tenantId, table.dataEnvironment, table.id] }),
    index("idx_facilities_scope").on(table.tenantId, table.dataEnvironment),
  ],
);

export const patientsTable = pgTable(
  "patients",
  {
    id: varchar("id", { length: 100 }).notNull(),
    tenantId: varchar("tenant_id", { length: 80 }).notNull(),
    organizationId: varchar("organization_id", { length: 80 }).notNull(),
    dataEnvironment: varchar("data_environment", { length: 32 })
      .$type<DataEnvironment>()
      .notNull(),
    pseudonym: varchar("pseudonym", { length: 120 }).notNull(),
    demographics: jsonb("demographics")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    identityConfidence: real("identity_confidence"),
    linkageState: varchar("linkage_state", { length: 30 })
      .notNull()
      .default("tenant_local"),
    active: boolean("active").notNull().default(true),
    synthetic: boolean("synthetic").notNull().default(false),
    provenance: jsonb("provenance").$type<EventProvenance>().notNull(),
    verification: varchar("verification", { length: 30 })
      .$type<VerificationState>()
      .notNull()
      .default("unverified"),
    sourceEventId: varchar("source_event_id", { length: 100 }).notNull(),
    projectionVersion: integer("projection_version").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  table => [
    primaryKey({ columns: [table.tenantId, table.dataEnvironment, table.id] }),
    uniqueIndex("uq_patients_pseudonym").on(
      table.tenantId,
      table.dataEnvironment,
      table.pseudonym,
    ),
    index("idx_patients_scope").on(table.tenantId, table.dataEnvironment),
  ],
);

export const encountersTable = pgTable(
  "encounters",
  {
    id: varchar("id", { length: 100 }).notNull(),
    tenantId: varchar("tenant_id", { length: 80 }).notNull(),
    organizationId: varchar("organization_id", { length: 80 }).notNull(),
    dataEnvironment: varchar("data_environment", { length: 32 })
      .$type<DataEnvironment>()
      .notNull(),
    patientId: varchar("patient_id", { length: 100 }).notNull(),
    facilityId: varchar("facility_id", { length: 100 }),
    encounterType: varchar("encounter_type", { length: 60 }).notNull(),
    encounterClass: varchar("encounter_class", { length: 60 }).notNull(),
    status: varchar("status", { length: 30 }).notNull(),
    serviceLine: varchar("service_line", { length: 80 }),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    sourceId: varchar("source_id", { length: 100 }).notNull(),
    synthetic: boolean("synthetic").notNull().default(false),
    provenance: jsonb("provenance").$type<EventProvenance>().notNull(),
    verification: varchar("verification", { length: 30 })
      .$type<VerificationState>()
      .notNull()
      .default("unverified"),
    sourceEventId: varchar("source_event_id", { length: 100 }).notNull(),
    projectionVersion: integer("projection_version").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  table => [
    primaryKey({ columns: [table.tenantId, table.dataEnvironment, table.id] }),
    index("idx_encounters_patient_time").on(
      table.tenantId,
      table.dataEnvironment,
      table.patientId,
      table.startedAt,
    ),
    index("idx_encounters_facility_time").on(
      table.tenantId,
      table.dataEnvironment,
      table.facilityId,
      table.startedAt,
    ),
  ],
);

export const observationsTable = pgTable(
  "observations",
  {
    id: varchar("id", { length: 100 }).notNull(),
    tenantId: varchar("tenant_id", { length: 80 }).notNull(),
    organizationId: varchar("organization_id", { length: 80 }).notNull(),
    dataEnvironment: varchar("data_environment", { length: 32 })
      .$type<DataEnvironment>()
      .notNull(),
    patientId: varchar("patient_id", { length: 100 }).notNull(),
    encounterId: varchar("encounter_id", { length: 100 }),
    phenotypeConceptId: varchar("phenotype_concept_id", { length: 160 }),
    observationCode: varchar("observation_code", { length: 160 }),
    originalText: text("original_text"),
    canonicalValue: jsonb("canonical_value")
      .$type<Record<string, unknown> | null>()
      .default(null),
    unit: varchar("unit", { length: 60 }),
    interpretation: varchar("interpretation", { length: 60 }),
    method: varchar("method", { length: 120 }),
    status: varchar("status", { length: 30 }).notNull(),
    observedAt: timestamp("observed_at", { withTimezone: true }).notNull(),
    dataQuality: varchar("data_quality", { length: 30 })
      .$type<DataQualityState>()
      .notNull()
      .default("unknown"),
    synthetic: boolean("synthetic").notNull().default(false),
    provenance: jsonb("provenance").$type<EventProvenance>().notNull(),
    verification: varchar("verification", { length: 30 })
      .$type<VerificationState>()
      .notNull()
      .default("unverified"),
    sourceEventId: varchar("source_event_id", { length: 100 }).notNull(),
    projectionVersion: integer("projection_version").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  table => [
    primaryKey({ columns: [table.tenantId, table.dataEnvironment, table.id] }),
    index("idx_observations_patient_time").on(
      table.tenantId,
      table.dataEnvironment,
      table.patientId,
      table.observedAt,
    ),
    index("idx_observations_phenotype_time").on(
      table.tenantId,
      table.dataEnvironment,
      table.phenotypeConceptId,
      table.observedAt,
    ),
  ],
);

export const diagnosisAssertionsTable = pgTable(
  "diagnosis_assertions",
  {
    id: varchar("id", { length: 100 }).notNull(),
    tenantId: varchar("tenant_id", { length: 80 }).notNull(),
    organizationId: varchar("organization_id", { length: 80 }).notNull(),
    dataEnvironment: varchar("data_environment", { length: 32 })
      .$type<DataEnvironment>()
      .notNull(),
    patientId: varchar("patient_id", { length: 100 }).notNull(),
    encounterId: varchar("encounter_id", { length: 100 }),
    diseaseConceptId: varchar("disease_concept_id", { length: 160 }).notNull(),
    originalWording: text("original_wording"),
    assertionState: varchar("assertion_state", { length: 40 })
      .$type<DiagnosisAssertionState>()
      .notNull(),
    certainty: real("certainty"),
    assertionMethod: varchar("assertion_method", { length: 80 }).notNull(),
    asserterId: varchar("asserter_id", { length: 100 }).notNull(),
    effectiveAt: timestamp("effective_at", { withTimezone: true }).notNull(),
    abatedAt: timestamp("abated_at", { withTimezone: true }),
    supersedesAssertionId: varchar("supersedes_assertion_id", { length: 100 }),
    synthetic: boolean("synthetic").notNull().default(false),
    provenance: jsonb("provenance").$type<EventProvenance>().notNull(),
    verification: varchar("verification", { length: 30 })
      .$type<VerificationState>()
      .notNull()
      .default("unverified"),
    sourceEventId: varchar("source_event_id", { length: 100 }).notNull(),
    projectionVersion: integer("projection_version").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  table => [
    primaryKey({ columns: [table.tenantId, table.dataEnvironment, table.id] }),
    index("idx_diagnosis_patient_concept").on(
      table.tenantId,
      table.dataEnvironment,
      table.patientId,
      table.diseaseConceptId,
      table.assertionState,
    ),
  ],
);

export const canonicalCasesTable = pgTable(
  "canonical_cases",
  {
    id: varchar("id", { length: 100 }).notNull(),
    tenantId: varchar("tenant_id", { length: 80 }).notNull(),
    organizationId: varchar("organization_id", { length: 80 }).notNull(),
    dataEnvironment: varchar("data_environment", { length: 32 })
      .$type<DataEnvironment>()
      .notNull(),
    patientId: varchar("patient_id", { length: 100 }),
    subjectType: varchar("subject_type", { length: 30 })
      .$type<"patient" | "deidentified_subject">()
      .notNull(),
    title: text("title").notNull(),
    status: varchar("status", { length: 30 }).notNull().default("open"),
    unresolvedQuestion: text("unresolved_question").notNull(),
    capsule: jsonb("capsule").$type<Record<string, unknown>>().notNull().default({}),
    teachingUseApproved: boolean("teaching_use_approved").notNull().default(false),
    synthetic: boolean("synthetic").notNull().default(false),
    provenance: jsonb("provenance").$type<EventProvenance>().notNull(),
    verification: varchar("verification", { length: 30 })
      .$type<VerificationState>()
      .notNull()
      .default("unverified"),
    sourceEventId: varchar("source_event_id", { length: 100 }).notNull(),
    projectionVersion: integer("projection_version").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  table => [
    primaryKey({ columns: [table.tenantId, table.dataEnvironment, table.id] }),
    index("idx_canonical_cases_status").on(
      table.tenantId,
      table.dataEnvironment,
      table.status,
    ),
    index("idx_canonical_cases_patient").on(
      table.tenantId,
      table.dataEnvironment,
      table.patientId,
    ),
  ],
);

export const clinicalSignalsTable = pgTable(
  "clinical_signals",
  {
    id: varchar("id", { length: 100 }).notNull(),
    tenantId: varchar("tenant_id", { length: 80 }).notNull(),
    organizationId: varchar("organization_id", { length: 80 }).notNull(),
    dataEnvironment: varchar("data_environment", { length: 32 })
      .$type<DataEnvironment>()
      .notNull(),
    signalType: varchar("signal_type", { length: 60 })
      .$type<CanonicalSignalType>()
      .notNull(),
    lifecycleState: varchar("lifecycle_state", { length: 40 })
      .$type<SignalLifecycleState>()
      .notNull(),
    title: text("title").notNull(),
    subjectScope: jsonb("subject_scope").$type<Record<string, unknown>>().notNull(),
    observedValue: integer("observed_value"),
    observedAvailability: varchar("observed_availability", { length: 30 }).notNull(),
    expectedValue: real("expected_value"),
    expectedAvailability: varchar("expected_availability", { length: 30 }).notNull(),
    absoluteDifference: real("absolute_difference"),
    relativeIncrease: real("relative_increase"),
    timeWindowStart: timestamp("time_window_start", { withTimezone: true }).notNull(),
    timeWindowEnd: timestamp("time_window_end", { withTimezone: true }).notNull(),
    geography: jsonb("geography").$type<Record<string, unknown>>().notNull(),
    geographicPrecision: varchar("geographic_precision", { length: 30 }).notNull(),
    facilityIds: jsonb("facility_ids").$type<string[]>().notNull().default([]),
    independentSourceCount: integer("independent_source_count"),
    earliestObservationAt: timestamp("earliest_observation_at", { withTimezone: true }),
    latestObservationAt: timestamp("latest_observation_at", { withTimezone: true }),
    method: varchar("method", { length: 120 }).notNull(),
    methodVersion: varchar("method_version", { length: 80 }).notNull(),
    confidence: real("confidence"),
    limitations: jsonb("limitations").$type<string[]>().notNull().default([]),
    confounders: jsonb("confounders").$type<string[]>().notNull().default([]),
    reviewerId: varchar("reviewer_id", { length: 100 }),
    investigationId: varchar("investigation_id", { length: 100 }),
    synthetic: boolean("synthetic").notNull().default(false),
    provenance: jsonb("provenance").$type<EventProvenance>().notNull(),
    verification: varchar("verification", { length: 30 })
      .$type<VerificationState>()
      .notNull()
      .default("unverified"),
    sourceEventId: varchar("source_event_id", { length: 100 }).notNull(),
    projectionVersion: integer("projection_version").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  table => [
    primaryKey({ columns: [table.tenantId, table.dataEnvironment, table.id] }),
    index("idx_clinical_signals_lifecycle").on(
      table.tenantId,
      table.dataEnvironment,
      table.lifecycleState,
      table.timeWindowEnd,
    ),
    index("idx_clinical_signals_type").on(
      table.tenantId,
      table.dataEnvironment,
      table.signalType,
      table.timeWindowEnd,
    ),
  ],
);

export const investigationsTable = pgTable(
  "investigations",
  {
    id: varchar("id", { length: 100 }).notNull(),
    tenantId: varchar("tenant_id", { length: 80 }).notNull(),
    organizationId: varchar("organization_id", { length: 80 }).notNull(),
    dataEnvironment: varchar("data_environment", { length: 32 })
      .$type<DataEnvironment>()
      .notNull(),
    investigationType: varchar("investigation_type", { length: 60 })
      .$type<InvestigationType>()
      .notNull(),
    title: text("title").notNull(),
    state: varchar("state", { length: 40 })
      .$type<InvestigationState>()
      .notNull(),
    ownerId: varchar("owner_id", { length: 100 }),
    priority: varchar("priority", { length: 30 }).notNull(),
    detectionSummary: text("detection_summary").notNull(),
    scope: jsonb("scope").$type<Record<string, unknown>>().notNull().default({}),
    permissions: jsonb("permissions").$type<Record<string, unknown>>().notNull().default({}),
    outcome: jsonb("outcome").$type<Record<string, unknown> | null>().default(null),
    synthetic: boolean("synthetic").notNull().default(false),
    provenance: jsonb("provenance").$type<EventProvenance>().notNull(),
    verification: varchar("verification", { length: 30 })
      .$type<VerificationState>()
      .notNull()
      .default("unverified"),
    sourceEventId: varchar("source_event_id", { length: 100 }).notNull(),
    projectionVersion: integer("projection_version").notNull().default(1),
    openedAt: timestamp("opened_at", { withTimezone: true }).notNull(),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  table => [
    primaryKey({ columns: [table.tenantId, table.dataEnvironment, table.id] }),
    index("idx_investigations_queue").on(
      table.tenantId,
      table.dataEnvironment,
      table.state,
      table.priority,
      table.updatedAt,
    ),
    index("idx_investigations_owner").on(
      table.tenantId,
      table.dataEnvironment,
      table.ownerId,
      table.state,
    ),
  ],
);

export const investigationLinksTable = pgTable(
  "investigation_links",
  {
    id: varchar("id", { length: 100 }).notNull(),
    tenantId: varchar("tenant_id", { length: 80 }).notNull(),
    dataEnvironment: varchar("data_environment", { length: 32 })
      .$type<DataEnvironment>()
      .notNull(),
    investigationId: varchar("investigation_id", { length: 100 }).notNull(),
    targetType: varchar("target_type", { length: 40 }).notNull(),
    targetId: varchar("target_id", { length: 160 }).notNull(),
    relationship: varchar("relationship", { length: 60 }).notNull(),
    sourceEventId: varchar("source_event_id", { length: 100 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  table => [
    primaryKey({ columns: [table.tenantId, table.dataEnvironment, table.id] }),
    uniqueIndex("uq_investigation_link").on(
      table.tenantId,
      table.dataEnvironment,
      table.investigationId,
      table.targetType,
      table.targetId,
      table.relationship,
    ),
    index("idx_investigation_links_target").on(
      table.tenantId,
      table.dataEnvironment,
      table.targetType,
      table.targetId,
    ),
  ],
);

export const investigationHypothesesTable = pgTable(
  "investigation_hypotheses",
  {
    id: varchar("id", { length: 100 }).notNull(),
    tenantId: varchar("tenant_id", { length: 80 }).notNull(),
    dataEnvironment: varchar("data_environment", { length: 32 })
      .$type<DataEnvironment>()
      .notNull(),
    investigationId: varchar("investigation_id", { length: 100 }).notNull(),
    diseaseConceptId: varchar("disease_concept_id", { length: 160 }),
    freeText: text("free_text"),
    status: varchar("status", { length: 40 }).notNull(),
    authorId: varchar("author_id", { length: 100 }).notNull(),
    confidence: real("confidence"),
    evidence: jsonb("evidence")
      .$type<{
        supporting: string[];
        contradicting: string[];
        missing: string[];
      }>()
      .notNull()
      .default({ supporting: [], contradicting: [], missing: [] }),
    consensusState: varchar("consensus_state", { length: 40 }).notNull().default("unreviewed"),
    sourceEventId: varchar("source_event_id", { length: 100 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  table => [
    primaryKey({ columns: [table.tenantId, table.dataEnvironment, table.id] }),
    index("idx_investigation_hypotheses").on(
      table.tenantId,
      table.dataEnvironment,
      table.investigationId,
      table.status,
    ),
  ],
);

export const commandActionsTable = pgTable(
  "command_actions",
  {
    id: varchar("id", { length: 100 }).notNull(),
    tenantId: varchar("tenant_id", { length: 80 }).notNull(),
    organizationId: varchar("organization_id", { length: 80 }).notNull(),
    dataEnvironment: varchar("data_environment", { length: 32 })
      .$type<DataEnvironment>()
      .notNull(),
    investigationId: varchar("investigation_id", { length: 100 }),
    actionType: varchar("action_type", { length: 80 }).notNull(),
    authorizedActorId: varchar("authorized_actor_id", { length: 100 }).notNull(),
    assignedToId: varchar("assigned_to_id", { length: 100 }),
    reason: text("reason").notNull(),
    targetType: varchar("target_type", { length: 40 }).notNull(),
    targetId: varchar("target_id", { length: 160 }).notNull(),
    dueAt: timestamp("due_at", { withTimezone: true }),
    status: varchar("status", { length: 30 }).$type<ActionStatus>().notNull(),
    evidence: jsonb("evidence").$type<string[]>().notNull().default([]),
    completionResult: jsonb("completion_result")
      .$type<Record<string, unknown> | null>()
      .default(null),
    externalEffectState: varchar("external_effect_state", { length: 30 })
      .notNull()
      .default("none"),
    synthetic: boolean("synthetic").notNull().default(false),
    provenance: jsonb("provenance").$type<EventProvenance>().notNull(),
    verification: varchar("verification", { length: 30 })
      .$type<VerificationState>()
      .notNull()
      .default("unverified"),
    sourceEventId: varchar("source_event_id", { length: 100 }).notNull(),
    projectionVersion: integer("projection_version").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  table => [
    primaryKey({ columns: [table.tenantId, table.dataEnvironment, table.id] }),
    index("idx_command_actions_queue").on(
      table.tenantId,
      table.dataEnvironment,
      table.assignedToId,
      table.status,
      table.dueAt,
    ),
    index("idx_command_actions_investigation").on(
      table.tenantId,
      table.dataEnvironment,
      table.investigationId,
    ),
  ],
);

export const savedViewsTable = pgTable(
  "saved_views",
  {
    id: varchar("id", { length: 100 }).notNull(),
    tenantId: varchar("tenant_id", { length: 80 }).notNull(),
    dataEnvironment: varchar("data_environment", { length: 32 })
      .$type<DataEnvironment>()
      .notNull(),
    ownerId: varchar("owner_id", { length: 100 }).notNull(),
    name: varchar("name", { length: 120 }).notNull(),
    description: text("description"),
    queryVersion: varchar("query_version", { length: 30 }).notNull(),
    registryVersion: varchar("registry_version", { length: 60 }).notNull(),
    normalizedQuery: jsonb("normalized_query").$type<ExplorerQuery>().notNull(),
    queryFingerprint: varchar("query_fingerprint", { length: 40 }).notNull(),
    presentation: jsonb("presentation").$type<Record<string, unknown>>().notNull().default({}),
    sharedWithTeam: boolean("shared_with_team").notNull().default(false),
    active: boolean("active").notNull().default(true),
    synthetic: boolean("synthetic").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  table => [
    primaryKey({ columns: [table.tenantId, table.dataEnvironment, table.id] }),
    uniqueIndex("uq_saved_view_owner_name").on(
      table.tenantId,
      table.dataEnvironment,
      table.ownerId,
      table.name,
    ),
    index("idx_saved_views_owner").on(
      table.tenantId,
      table.dataEnvironment,
      table.ownerId,
      table.active,
    ),
  ],
);

export const subscriptionsTable = pgTable(
  "subscriptions",
  {
    id: varchar("id", { length: 100 }).notNull(),
    tenantId: varchar("tenant_id", { length: 80 }).notNull(),
    dataEnvironment: varchar("data_environment", { length: 32 })
      .$type<DataEnvironment>()
      .notNull(),
    ownerId: varchar("owner_id", { length: 100 }).notNull(),
    savedViewId: varchar("saved_view_id", { length: 100 }),
    normalizedQuery: jsonb("normalized_query").$type<ExplorerQuery>().notNull(),
    queryFingerprint: varchar("query_fingerprint", { length: 40 }).notNull(),
    cadence: varchar("cadence", { length: 30 }).notNull(),
    minimumConfidence: real("minimum_confidence"),
    minimumIndependentSources: integer("minimum_independent_sources").notNull().default(1),
    quietHours: jsonb("quiet_hours").$type<Record<string, unknown> | null>().default(null),
    escalation: jsonb("escalation").$type<string[]>().notNull().default([]),
    status: varchar("status", { length: 30 }).notNull().default("active"),
    lastEvaluatedAt: timestamp("last_evaluated_at", { withTimezone: true }),
    synthetic: boolean("synthetic").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  table => [
    primaryKey({ columns: [table.tenantId, table.dataEnvironment, table.id] }),
    index("idx_subscriptions_evaluation").on(
      table.tenantId,
      table.dataEnvironment,
      table.status,
      table.cadence,
      table.lastEvaluatedAt,
    ),
    index("idx_subscriptions_owner").on(
      table.tenantId,
      table.dataEnvironment,
      table.ownerId,
    ),
  ],
);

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
  tenantId?: string;
  dataEnvironment?: DataEnvironment;
  name: string;
  initials: string;
  specialty: string;
  country: string;
  countryFlag: string;
  tier: number;
  badge: string;
  responseTime?: string;
  status?: string;
  reputationScore: number | null;
  pivots: number;
}

export interface Case {
  id: string;
  tenantId?: string;
  dataEnvironment?: DataEnvironment;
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
  source?: string | null;
  pmid?: string;
  sourceUrl?: string;
  sourceAuthors?: string;
  sourceJournal?: string;
  sourcePubDate?: string;
  sourceProvenance?: ManualSourceProvenance | null;
  importedAt?: string | null;
  labFlag?: string;
  ontology?: CaseOntology | null;
  trajectorySteps?: TrajectoryStep[];
  trajectoryText?: string | null;
  sessionRef?: string | null;
  origin?: string | null;
  license?: string | null;
  exposureRecord?: ExposureRecord | null;
}

export interface Alert {
  id: string;
  tenantId?: string;
  dataEnvironment?: DataEnvironment;
  conf: number | null;
  similarityScore?: number | null;
  evidenceRevision?: number | null;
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
  tenantId?: string;
  dataEnvironment?: DataEnvironment;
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
  sourceProvenance?: ManualSourceProvenance | null;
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
  tenantId?: string;
  dataEnvironment?: DataEnvironment;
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
  exposures: exposureRecordSchema.optional(),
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
    confidence: z.number().min(0).max(100).optional(),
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
  totalPoints: number | null;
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
  responseTimeGoal?: string;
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
