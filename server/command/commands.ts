import type { AtlasRequestContext } from "../../shared/security.ts";
import type {
  EventProvenance,
  VerificationState,
} from "../../shared/schema.ts";
import {
  appendDomainEvent,
  appendDomainEventInTransaction,
  type AtlasTransaction,
  type AppendedDomainEvent,
  type AppendDomainEventInput,
} from "../security/audit.ts";
import { db } from "../db.ts";

const NON_PRODUCTION_ENVIRONMENTS = new Set([
  "demo",
  "synthetic_validation",
  "development",
]);

export interface CommandWriteStatus {
  enabled: boolean;
  syntheticOnly: true;
  reason: string;
}

export function commandWriteStatus(
  context: AtlasRequestContext,
): CommandWriteStatus {
  if (!NON_PRODUCTION_ENVIRONMENTS.has(context.dataEnvironment)) {
    return {
      enabled: false,
      syntheticOnly: true,
      reason: "canonical_writes_forbidden_in_staging_and_production",
    };
  }
  if (process.env.ATLAS_CANONICAL_WRITE !== "true") {
    return {
      enabled: false,
      syntheticOnly: true,
      reason: "ATLAS_CANONICAL_WRITE_not_enabled",
    };
  }
  if (!context.principal.synthetic || context.principal.actorType !== "synthetic") {
    return {
      enabled: false,
      syntheticOnly: true,
      reason: "canonical_checkpoint_accepts_synthetic_principals_only",
    };
  }
  return {
    enabled: true,
    syntheticOnly: true,
    reason: "synthetic_command_write_enabled",
  };
}

export function assertCommandWriteEnabled(context: AtlasRequestContext): void {
  const status = commandWriteStatus(context);
  if (!status.enabled) throw new Error(status.reason);
}

export interface SyntheticCommandInput {
  aggregateType: string;
  aggregateId: string;
  eventType: string;
  idempotencyKey: string;
  occurredAt?: string;
  sourceRecordId?: string;
  verification?: VerificationState;
  confidence?: number;
  expectedStreamSequence?: number;
  payload: Record<string, unknown>;
  source?: {
    sourceId: string;
    sourceSystem: string;
    extractionMethod: string;
    permittedUses: string[];
    limitations: string[];
  };
}

function syntheticProvenance(
  input: SyntheticCommandInput,
): EventProvenance {
  const source = input.source;
  return {
    sourceId: source?.sourceId ?? "atlas:source:synthetic-command",
    sourceSystem: source?.sourceSystem ?? "atlas.synthetic.command",
    sourceRecordId: input.sourceRecordId,
    extractionMethod:
      source?.extractionMethod ?? "validated_structured_command",
    permittedUses: source?.permittedUses ?? [
      "synthetic_validation",
      "development_testing",
    ],
    limitations: source?.limitations ?? [
      "SYNTHETIC DATA: excluded from federation, governed export, and model evaluation",
      "No assertion in this event represents a real patient or epidemiological event",
    ],
  };
}

export async function appendSyntheticCommand(
  context: AtlasRequestContext,
  input: SyntheticCommandInput,
): Promise<AppendedDomainEvent> {
  assertCommandWriteEnabled(context);
  if (!input.aggregateId.startsWith("SYN-")) {
    throw new Error("synthetic_aggregate_id_required");
  }
  return appendDomainEvent(context, domainEventInput(input));
}

export async function appendSyntheticCommandInTransaction(tx: AtlasTransaction, context: AtlasRequestContext, input: SyntheticCommandInput): Promise<AppendedDomainEvent> {
  assertCommandWriteEnabled(context);
  if (!input.aggregateId.startsWith("SYN-")) throw new Error("synthetic_aggregate_id_required");
  return appendDomainEventInTransaction(tx, context, domainEventInput(input));
}

function domainEventInput(
  input: SyntheticCommandInput,
): AppendDomainEventInput {
  return {
    streamId: `${input.aggregateType}:${input.aggregateId}`,
    eventType: input.eventType,
    schemaVersion: 1,
    sourceSystem: "atlas.synthetic.command",
    occurredAt: input.occurredAt ? new Date(input.occurredAt) : undefined,
    provenance: syntheticProvenance(input),
    verification: input.verification ?? "unverified",
    confidence: input.confidence,
    idempotencyKey: input.idempotencyKey,
    expectedStreamSequence: input.expectedStreamSequence,
    payload: {
      ...input.payload,
      synthetic: true,
    },
    // Clinical payloads never leave the event store through this metadata outbox.
    outboxPayload: {
      aggregateType: input.aggregateType,
      aggregateId: input.aggregateId,
      eventType: input.eventType,
      synthetic: true,
    },
  };
}

export async function appendSyntheticCommandsTransaction(
  context: AtlasRequestContext,
  inputs: SyntheticCommandInput[],
): Promise<AppendedDomainEvent[]> {
  assertCommandWriteEnabled(context);
  if (inputs.length === 0) return [];
  for (const input of inputs) {
    if (!input.aggregateId.startsWith("SYN-")) {
      throw new Error("synthetic_aggregate_id_required");
    }
  }
  return db.transaction(async tx => {
    const events: AppendedDomainEvent[] = [];
    for (const input of inputs) {
      events.push(
        await appendDomainEventInTransaction(
          tx,
          context,
          domainEventInput(input),
        ),
      );
    }
    return events;
  });
}
