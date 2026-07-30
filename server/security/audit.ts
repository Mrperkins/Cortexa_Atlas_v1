import crypto from "crypto";
import { and, eq, sql } from "drizzle-orm";
import {
  domainEventsTable,
  eventOutboxTable,
  securityAuditEventsTable,
  type EventProvenance,
  type VerificationState,
} from "../../shared/schema.ts";
import type { AtlasRequestContext } from "../../shared/security.ts";
import { db } from "../db";

export type AtlasTransaction =
  Parameters<Parameters<typeof db.transaction>[0]>[0];

function stableValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, entry]) => [key, stableValue(entry)]),
    );
  }
  return value;
}

export function stableStringify(value: unknown): string {
  return JSON.stringify(stableValue(value));
}

function integrityKey(): string {
  const configured = process.env.ATLAS_AUDIT_INTEGRITY_KEY;
  if (configured) return configured;
  return "atlas-non-production-audit-integrity-key";
}

export function integrityHash(value: unknown): string {
  return crypto
    .createHmac("sha256", integrityKey())
    .update(stableStringify(value))
    .digest("hex");
}

export interface SecurityAuditInput {
  action: string;
  resourceType: string;
  resourceId?: string | null;
  decision: "allow" | "deny";
  reason: string;
  metadata?: Record<string, unknown>;
}

export async function recordSecurityAudit(
  context: AtlasRequestContext,
  input: SecurityAuditInput,
): Promise<string> {
  return db.transaction(tx => recordSecurityAuditInTransaction(tx, context, input));
}

export async function recordSecurityAuditInTransaction(
  tx: AtlasTransaction,
  context: AtlasRequestContext,
  input: SecurityAuditInput,
): Promise<string> {
  const auditId = crypto.randomUUID();
  const occurredAt = new Date();
  const unsigned = {
    auditId,
    tenantId: context.principal.tenantId,
    organizationId: context.principal.organizationId,
    dataEnvironment: context.dataEnvironment,
    actorId: context.principal.actorId,
    actorType: context.principal.actorType,
    action: input.action,
    resourceType: input.resourceType,
    resourceId: input.resourceId ?? null,
    decision: input.decision,
    reason: input.reason,
    purposeOfUse: context.principal.purposeOfUse,
    requestId: context.requestId,
    correlationId: context.correlationId,
    occurredAt: occurredAt.toISOString(),
    metadata: input.metadata ?? {},
  };

  await tx.insert(securityAuditEventsTable).values({
    ...unsigned,
    occurredAt,
    integrityHash: integrityHash(unsigned),
  });
  return auditId;
}

export interface AppendDomainEventInput {
  streamId: string;
  eventType: string;
  payload: Record<string, unknown>;
  sourceSystem: string;
  occurredAt?: Date;
  importedAt?: Date | null;
  schemaVersion?: number;
  provenance: EventProvenance;
  verification?: VerificationState;
  confidence?: number | null;
  causationId?: string | null;
  supersedesEventId?: string | null;
  location?: Record<string, unknown> | null;
  idempotencyKey?: string | null;
  expectedStreamSequence?: number;
  outboxTopic?: string;
  outboxPayload?: Record<string, unknown>;
}

export interface AppendedDomainEvent {
  eventId: string;
  streamId: string;
  streamSequence: number;
  eventType: string;
  recordedAt: string;
  replayed: boolean;
}

export async function appendDomainEvent(
  context: AtlasRequestContext,
  input: AppendDomainEventInput,
): Promise<AppendedDomainEvent> {
  return db.transaction(tx => appendDomainEventInTransaction(tx, context, input));
}

export async function appendDomainEventInTransaction(
  tx: AtlasTransaction,
  context: AtlasRequestContext,
  input: AppendDomainEventInput,
): Promise<AppendedDomainEvent> {
  const idempotencyKey = input.idempotencyKey?.trim() || null;
  if (idempotencyKey && idempotencyKey.length > 180) {
    throw new Error("event_idempotency_key_too_long");
  }
  if (
    input.expectedStreamSequence !== undefined &&
    (
      !Number.isSafeInteger(input.expectedStreamSequence) ||
      input.expectedStreamSequence < 0
    )
  ) {
    throw new Error("expected_stream_sequence_invalid");
  }

  // Identity values alone do not guarantee commit order: a later transaction could
  // otherwise commit position N+1 while N remains invisible, allowing a projector to
  // advance past N. Serialize position allocation/commit for this foundation projector.
  // Replace this bounded write lock only with a proven WAL/LSN or inbox ordering design.
  await tx.execute(sql`
    SELECT pg_advisory_xact_lock(
      hashtextextended('atlas-domain-event-global-position-v1', 0)
    )
  `);

  if (idempotencyKey) {
    const lockScope = [
      context.principal.tenantId,
      context.dataEnvironment,
      idempotencyKey,
    ].join(":");
    await tx.execute(sql`
      SELECT pg_advisory_xact_lock(hashtextextended(${lockScope}, 0))
    `);
    const existing = await tx
      .select({
        eventId: domainEventsTable.eventId,
        streamId: domainEventsTable.streamId,
        streamSequence: domainEventsTable.streamSequence,
        eventType: domainEventsTable.eventType,
        sourceSystem: domainEventsTable.sourceSystem,
        payload: domainEventsTable.payload,
        recordedAt: domainEventsTable.recordedAt,
      })
      .from(domainEventsTable)
      .where(
        and(
          eq(domainEventsTable.tenantId, context.principal.tenantId),
          eq(domainEventsTable.dataEnvironment, context.dataEnvironment),
          eq(domainEventsTable.idempotencyKey, idempotencyKey),
        ),
      )
      .limit(1);
    if (existing[0]) {
      if (
        existing[0].streamId !== input.streamId ||
        existing[0].eventType !== input.eventType ||
        existing[0].sourceSystem !== input.sourceSystem ||
        stableStringify(existing[0].payload) !== stableStringify(input.payload)
      ) {
        throw new Error("event_idempotency_conflict");
      }
      return {
        eventId: existing[0].eventId,
        streamId: existing[0].streamId,
        streamSequence: existing[0].streamSequence,
        eventType: existing[0].eventType,
        recordedAt: existing[0].recordedAt.toISOString(),
        replayed: true,
      };
    }
  }

  const eventId = crypto.randomUUID();
  const recordedAt = new Date();
  const occurredAt = input.occurredAt ?? recordedAt;
  const sequenceResult =
    input.expectedStreamSequence === undefined
      ? await tx.execute(sql`
          INSERT INTO event_stream_heads (
            tenant_id,
            data_environment,
            stream_id,
            last_sequence,
            updated_at
          )
          VALUES (
            ${context.principal.tenantId},
            ${context.dataEnvironment},
            ${input.streamId},
            1,
            NOW()
          )
          ON CONFLICT (tenant_id, data_environment, stream_id)
          DO UPDATE SET
            last_sequence = event_stream_heads.last_sequence + 1,
            updated_at = NOW()
          RETURNING last_sequence
        `)
      : await tx.execute(sql`
          INSERT INTO event_stream_heads (
            tenant_id,
            data_environment,
            stream_id,
            last_sequence,
            updated_at
          )
          VALUES (
            ${context.principal.tenantId},
            ${context.dataEnvironment},
            ${input.streamId},
            1,
            NOW()
          )
          ON CONFLICT (tenant_id, data_environment, stream_id)
          DO UPDATE SET
            last_sequence = event_stream_heads.last_sequence + 1,
            updated_at = NOW()
          WHERE event_stream_heads.last_sequence = ${input.expectedStreamSequence}
          RETURNING last_sequence
        `);
  const sequence = Number((sequenceResult.rows[0] as { last_sequence?: number })?.last_sequence);
  if (!Number.isSafeInteger(sequence) || sequence < 1) {
    throw new Error(
      input.expectedStreamSequence === undefined
        ? "event_sequence_allocation_failed"
        : "event_stream_sequence_conflict",
    );
  }
  if (
    input.expectedStreamSequence !== undefined &&
    sequence !== input.expectedStreamSequence + 1
  ) {
    throw new Error("event_stream_sequence_conflict");
  }

  const unsigned = {
    eventId,
    tenantId: context.principal.tenantId,
    organizationId: context.principal.organizationId,
    dataEnvironment: context.dataEnvironment,
    streamId: input.streamId,
    streamSequence: sequence,
    eventType: input.eventType,
    schemaVersion: input.schemaVersion ?? 1,
    actorId: context.principal.actorId,
    actorType: context.principal.actorType,
    trustedRole: context.principal.roles[0] ?? null,
    sourceSystem: input.sourceSystem,
    occurredAt: occurredAt.toISOString(),
    recordedAt: recordedAt.toISOString(),
    importedAt: input.importedAt?.toISOString() ?? null,
    location: input.location ?? null,
    provenance: input.provenance,
    verification: input.verification ?? "unverified",
    confidence: input.confidence ?? null,
    correlationId: context.correlationId,
    causationId: input.causationId ?? null,
    supersedesEventId: input.supersedesEventId ?? null,
    idempotencyKey,
    payload: input.payload,
  };

  await tx.insert(domainEventsTable).values({
    ...unsigned,
    occurredAt,
    recordedAt,
    importedAt: input.importedAt ?? null,
    integrityHash: integrityHash(unsigned),
  });

  const outboxTopic = input.outboxTopic ?? "atlas.domain_event";
  await tx.insert(eventOutboxTable).values({
    outboxId: crypto.randomUUID(),
    tenantId: context.principal.tenantId,
    organizationId: context.principal.organizationId,
    dataEnvironment: context.dataEnvironment,
    eventId,
    topic: outboxTopic,
    payload: input.outboxPayload ?? {
      eventId,
      streamId: input.streamId,
      streamSequence: sequence,
      eventType: input.eventType,
      recordedAt: recordedAt.toISOString(),
    },
    status: "pending",
    nextAttemptAt: recordedAt,
  });

  return {
    eventId,
    streamId: input.streamId,
    streamSequence: sequence,
    eventType: input.eventType,
    recordedAt: recordedAt.toISOString(),
    replayed: false,
  };
}
