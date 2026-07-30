import { sql } from "drizzle-orm";
import { db } from "../db.ts";
import { deliverOutboxEvent } from "../sse.ts";

interface ClaimedOutboxRecord {
  outbox_id: string;
  tenant_id: string;
  data_environment: string;
  event_id: string;
  topic: string;
  payload: Record<string, unknown>;
  attempt_count: number;
}

const CLAIM_LIMIT = 50;
const STALE_CLAIM_MINUTES = 5;

async function claimOutboxBatch(): Promise<ClaimedOutboxRecord[]> {
  return db.transaction(async tx => {
    const result = await tx.execute(sql`
      WITH candidates AS (
        SELECT outbox_id
        FROM event_outbox
        WHERE (
          status IN ('pending', 'failed')
          AND next_attempt_at <= NOW()
        ) OR (
          status = 'processing'
          AND claimed_at <= NOW() - (${STALE_CLAIM_MINUTES} * INTERVAL '1 minute')
        )
        ORDER BY created_at
        FOR UPDATE SKIP LOCKED
        LIMIT ${CLAIM_LIMIT}
      )
      UPDATE event_outbox AS outbox
      SET
        status = 'processing',
        attempt_count = outbox.attempt_count + 1,
        claimed_at = NOW(),
        updated_at = NOW(),
        last_error = NULL
      FROM candidates
      WHERE outbox.outbox_id = candidates.outbox_id
      RETURNING
        outbox.outbox_id,
        outbox.tenant_id,
        outbox.data_environment,
        outbox.event_id,
        outbox.topic,
        outbox.payload,
        outbox.attempt_count
    `);
    return result.rows as unknown as ClaimedOutboxRecord[];
  });
}

function retryDelaySeconds(attemptCount: number): number {
  return Math.min(15 * 60, Math.max(5, 2 ** Math.min(attemptCount, 9)));
}

export async function deliverPendingOutboxEvents(): Promise<number> {
  const rows = await claimOutboxBatch();
  let delivered = 0;
  for (const row of rows) {
    try {
      await deliverOutboxEvent(row.topic, {
        ...row.payload,
        eventId: row.event_id,
        tenantId: row.tenant_id,
        dataEnvironment: row.data_environment,
      });
      await db.transaction(async tx => {
        await tx.execute(sql`
          UPDATE event_outbox
          SET
            status = 'delivered',
            delivered_at = NOW(),
            updated_at = NOW(),
            last_error = NULL
          WHERE outbox_id = ${row.outbox_id}
            AND status = 'processing'
        `);
        const breakGlassUseId =
          row.topic === "atlas.security.break_glass_review_required" &&
          typeof row.payload.breakGlassUseId === "string"
            ? row.payload.breakGlassUseId
            : null;
        if (breakGlassUseId) {
          await tx.execute(sql`
            UPDATE break_glass_access
            SET
              notification_status = 'sent',
              updated_at = NOW()
            WHERE id = ${breakGlassUseId}
              AND notification_status = 'pending'
          `);
        }
      });
      delivered += 1;
    } catch (error) {
      const message =
        error instanceof Error ? error.message.slice(0, 1000) : "outbox_delivery_failed";
      const retrySeconds = retryDelaySeconds(row.attempt_count);
      await db.execute(sql`
        UPDATE event_outbox
        SET
          status = 'failed',
          next_attempt_at = NOW() + (${retrySeconds} * INTERVAL '1 second'),
          updated_at = NOW(),
          last_error = ${message}
        WHERE outbox_id = ${row.outbox_id}
          AND status = 'processing'
      `);
    }
  }
  return delivered;
}

export function startEventOutboxWorker(): () => void {
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try {
      await deliverPendingOutboxEvents();
    } catch (error) {
      console.error("[events] Outbox delivery failed", {
        error: error instanceof Error ? error.message : "outbox_worker_failed",
      });
    } finally {
      running = false;
    }
  };
  void run();
  const timer = setInterval(run, 5_000);
  timer.unref();
  return () => clearInterval(timer);
}
