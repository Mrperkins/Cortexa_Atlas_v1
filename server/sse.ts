import type { Response } from "express";
import pg from "pg";
import { db } from "./db";
import { sql } from "drizzle-orm";
import crypto from "crypto";

const CHANNEL = "cortexa_events";
const INSTANCE_ID = crypto.randomUUID();

export const sseClients = new Set<Response>();

function fanOut(type: string, data: Record<string, any>): void {
  const ssePayload = `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`;
  for (const client of sseClients) {
    try { client.write(ssePayload); } catch { sseClients.delete(client); }
  }
}

// Accepts both broadcastEvent("type", data) and broadcastEvent({ type, data })
export function broadcastEvent(typeOrEvent: string | { type: string; [key: string]: any }, data?: any): void {
  let type: string;
  let payload: Record<string, any>;
  if (typeof typeOrEvent === "object") {
    const { type: t, data: d, ...rest } = typeOrEvent;
    type = t;
    payload = (d && typeof d === "object") ? d : rest;
  } else {
    type = typeOrEvent;
    payload = data || {};
  }

  // Fan out to local SSE clients immediately
  fanOut(type, payload);

  // Notify other instances via PostgreSQL channel (fire-and-forget)
  // _src lets the LISTEN handler skip events we already fanned out locally
  db.execute(sql`SELECT pg_notify(${CHANNEL}, ${JSON.stringify({ type, ...payload, _src: INSTANCE_ID })})`)
    .catch(() => {});
}

let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

export async function initSSEListener(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    await client.query(`LISTEN ${CHANNEL}`);

    client.on("notification", (msg) => {
      if (msg.channel !== CHANNEL || !msg.payload) return;
      try {
        const event = JSON.parse(msg.payload);
        const { type, _src, ...rest } = event;
        // Skip events originating from this instance (already fanned out directly)
        if (_src === INSTANCE_ID) return;
        if (type) fanOut(type, rest);
      } catch {}
    });

    client.on("error", (err) => {
      console.error("[sse] LISTEN client error:", err.message);
      client.end().catch(() => {});
      if (!reconnectTimer) {
        reconnectTimer = setTimeout(() => {
          reconnectTimer = null;
          initSSEListener().catch(e => console.error("[sse] reconnect failed:", e.message));
        }, 5000);
      }
    });

    process.on("exit", () => { client.end().catch(() => {}); });
    console.log(`[sse] Listening on PostgreSQL channel: ${CHANNEL}`);
  } catch (err: any) {
    console.error("[sse] LISTEN init failed:", err.message);
  }
}
