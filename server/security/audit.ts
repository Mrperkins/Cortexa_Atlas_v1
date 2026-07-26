import crypto from "crypto";
import { sql } from "drizzle-orm";
import {
  domainEventsTable,
  securityAuditEventsTable,
  type EventProvenance,
  type VerificationState,
} from "../../shared/schema.ts";
import type { AtlasRequestContext } from "../../shared/security.ts";
import { db } from "../db";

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

  await db.insert(securityAuditEventsTable).values({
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
}

export interface AppendedDomainEvent {
  eventId: string;
  streamId: string;
  streamSequence: number;
  eventType: string;
  recordedAt: string;
}

export async function appendDomainEvent(
  context: AtlasRequestContext,
  input: AppendDomainEventInput,
): Promise<AppendedDomainEvent> {
  const eventId = crypto.randomUUID();
  const recordedAt = new Date();
  const occurredAt = input.occurredAt ?? recordedAt;

  return db.transaction(async tx => {
    const sequenceResult = await tx.execute(sql`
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
    `);
    const sequence = Number((sequenceResult.rows[0] as { last_sequence?: number })?.last_sequence);
    if (!Number.isSafeInteger(sequence) || sequence < 1) {
      throw new Error("event_sequence_allocation_failed");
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
      payload: input.payload,
    };

    await tx.insert(domainEventsTable).values({
      ...unsigned,
      occurredAt,
      recordedAt,
      importedAt: input.importedAt ?? null,
      integrityHash: integrityHash(unsigned),
    });

    return {
      eventId,
      streamId: input.streamId,
      streamSequence: sequence,
      eventType: input.eventType,
      recordedAt: recordedAt.toISOString(),
    };
  });
}
