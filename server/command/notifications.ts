import { sql } from "drizzle-orm";
import type { AtlasRequestContext } from "../../shared/security.ts";
import { workflowFingerprint } from "../../shared/continuous-workflow.ts";
import { db } from "../db.ts";

interface SignalSubscriptionView {
  id: string;
  lifecycle_state: string;
  confidence: number | null;
  independent_source_count: number | null;
  subject_scope: Record<string, unknown>;
  source_event_id: string;
}

interface SubscriptionView {
  id: string;
  owner_id: string;
  normalized_query: Record<string, unknown>;
  cadence: string;
  minimum_confidence: number | null;
  minimum_independent_sources: number;
  quiet_hours: {
    start?: string;
    end?: string;
    timezone?: string;
  } | null;
}

function stringIds(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function selectedConceptIds(query: Record<string, unknown>): Set<string> {
  const concepts =
    query.concepts && typeof query.concepts === "object"
      ? (query.concepts as Record<string, unknown>)
      : {};
  const selected = [
    ...stringIds(
      Array.isArray(concepts.diseases)
        ? concepts.diseases.map(value =>
            value && typeof value === "object"
              ? (value as Record<string, unknown>).conceptId
              : null
          )
        : [],
    ),
    ...stringIds(
      Array.isArray(concepts.phenotypes)
        ? concepts.phenotypes.map(value =>
            value && typeof value === "object"
              ? (value as Record<string, unknown>).conceptId
              : null
          )
        : [],
    ),
  ];
  return new Set(selected);
}

function minutesInTimezone(date: Date, timezone: string): number | null {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(date);
    const hour = Number(parts.find(part => part.type === "hour")?.value);
    const minute = Number(parts.find(part => part.type === "minute")?.value);
    return Number.isInteger(hour) && Number.isInteger(minute)
      ? hour * 60 + minute
      : null;
  } catch {
    return null;
  }
}

function quietHoursActive(
  quietHours: SubscriptionView["quiet_hours"],
  now: Date,
): boolean {
  if (
    !quietHours?.start ||
    !quietHours.end ||
    !quietHours.timezone
  ) {
    return false;
  }
  const localMinutes = minutesInTimezone(now, quietHours.timezone);
  const toMinutes = (value: string) => {
    const [hour, minute] = value.split(":").map(Number);
    return hour * 60 + minute;
  };
  if (localMinutes === null) {
    // Invalid or unavailable timezone data fails closed for delivery.
    return true;
  }
  const start = toMinutes(quietHours.start);
  const end = toMinutes(quietHours.end);
  return start <= end
    ? localMinutes >= start && localMinutes < end
    : localMinutes >= start || localMinutes < end;
}

function deliveryPlan(
  subscription: SubscriptionView,
  signal: SignalSubscriptionView,
  now: Date,
): { status: string; nextAttemptAt: string | null } | null {
  if (
    subscription.cadence === "critical_only" &&
    !["verified_event", "active_response"].includes(signal.lifecycle_state)
  ) {
    return null;
  }
  if (subscription.cadence === "assigned_to_me") {
    // Signal subscriptions have no assignment relationship. Investigation/action
    // evaluation owns this cadence and must not be simulated here.
    return null;
  }
  if (quietHoursActive(subscription.quiet_hours, now)) {
    return {
      status: "held_quiet_hours",
      nextAttemptAt: new Date(now.getTime() + 60 * 60_000).toISOString(),
    };
  }
  if (subscription.cadence === "hourly") {
    return {
      status: "scheduled_digest",
      nextAttemptAt: new Date(now.getTime() + 60 * 60_000).toISOString(),
    };
  }
  if (subscription.cadence === "daily") {
    return {
      status: "scheduled_digest",
      nextAttemptAt: new Date(now.getTime() + 24 * 60 * 60_000).toISOString(),
    };
  }
  return { status: "in_app_ready", nextAttemptAt: null };
}

export async function evaluateSyntheticSignalSubscriptions(
  context: AtlasRequestContext,
  signalId: string,
): Promise<number> {
  const [signalResult, subscriptionResult] = await Promise.all([
    db.execute(sql`
      SELECT
        id,
        lifecycle_state,
        confidence,
        independent_source_count,
        subject_scope,
        source_event_id
      FROM clinical_signals
      WHERE tenant_id = ${context.principal.tenantId}
        AND data_environment = ${context.dataEnvironment}
        AND id = ${signalId}
        AND synthetic = true
      LIMIT 1
    `),
    db.execute(sql`
      SELECT
        id,
        owner_id,
        normalized_query,
        cadence,
        minimum_confidence,
        minimum_independent_sources,
        quiet_hours
      FROM subscriptions
      WHERE tenant_id = ${context.principal.tenantId}
        AND data_environment = ${context.dataEnvironment}
        AND status = 'active'
        AND synthetic = true
    `),
  ]);
  const signal = signalResult.rows[0] as unknown as
    | SignalSubscriptionView
    | undefined;
  if (!signal) return 0;
  const now = new Date();
  const signalConcepts = new Set([
    ...stringIds(signal.subject_scope.diseaseConceptIds),
    ...stringIds(signal.subject_scope.phenotypeConceptIds),
  ]);
  let queued = 0;
  for (
    const subscription of subscriptionResult.rows as unknown as SubscriptionView[]
  ) {
    const selected = selectedConceptIds(subscription.normalized_query);
    const conceptMatches =
      selected.size === 0 ||
      [...selected].some(id => signalConcepts.has(id));
    const sourceMatches =
      Number(signal.independent_source_count ?? 0) >=
      subscription.minimum_independent_sources;
    const confidenceMatches =
      subscription.minimum_confidence === null ||
      (
        signal.confidence !== null &&
        signal.confidence >= subscription.minimum_confidence
      );
    if (!conceptMatches || !sourceMatches || !confidenceMatches) continue;
    const plan = deliveryPlan(subscription, signal, now);
    if (!plan) continue;
    const deduplicationKey = workflowFingerprint({
      subscriptionId: subscription.id,
      signalId,
      lifecycleState: signal.lifecycle_state,
    });
    const id = `SYN-NOTIFY-${deduplicationKey}`;
    const reason =
      `Subscription ${subscription.id} matched signal ${signalId}: ` +
      `${signal.independent_source_count ?? 0} independent source(s), ` +
      `lifecycle ${signal.lifecycle_state}, normalized concept criteria, and ` +
      `${subscription.cadence} cadence.`;
    const inserted = await db.execute(sql`
      INSERT INTO notification_deliveries (
        id,
        tenant_id,
        data_environment,
        subscription_id,
        recipient_id,
        trigger_event_id,
        deduplication_key,
        reason,
        cadence,
        status,
        delivery_adapter,
        next_attempt_at,
        synthetic
      ) VALUES (
        ${id},
        ${context.principal.tenantId},
        ${context.dataEnvironment},
        ${subscription.id},
        ${subscription.owner_id},
        ${signal.source_event_id},
        ${deduplicationKey},
        ${reason},
        ${subscription.cadence},
        ${plan.status},
        'in_app_synthetic',
        ${plan.nextAttemptAt},
        true
      )
      ON CONFLICT (
        tenant_id,
        data_environment,
        recipient_id,
        deduplication_key
      ) DO NOTHING
      RETURNING id
    `);
    if (inserted.rows[0]) queued += 1;
  }
  return queued;
}

export async function listSyntheticNotifications(
  context: AtlasRequestContext,
): Promise<Record<string, unknown>[]> {
  const result = await db.execute(sql`
    SELECT
      id,
      subscription_id AS "subscriptionId",
      trigger_event_id AS "triggerEventId",
      reason,
      cadence,
      status,
      delivery_adapter AS "deliveryAdapter",
      attempt_count AS "attemptCount",
      next_attempt_at AS "nextAttemptAt",
      delivered_at AS "deliveredAt",
      error_state AS "errorState",
      synthetic,
      created_at AS "createdAt"
    FROM notification_deliveries
    WHERE tenant_id = ${context.principal.tenantId}
      AND data_environment = ${context.dataEnvironment}
      AND recipient_id = ${context.principal.actorId}
    ORDER BY created_at DESC
    LIMIT 200
  `);
  return result.rows as Record<string, unknown>[];
}
