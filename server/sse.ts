import type { Response } from "express";
import pg from "pg";
import { db } from "./db";
import { sql } from "drizzle-orm";
import crypto from "crypto";
import type { DataEnvironment } from "@shared/runtime";
import { getRuntimeInfo } from "./safety/truth";

const CHANNEL = "cortexa_events";
const INSTANCE_ID = crypto.randomUUID();

export const sseClients = new Set<Response>();
const clientScopes = new WeakMap<Response, { tenantId: string; dataEnvironment: DataEnvironment }>();

function fanOut(type: string, data: Record<string, any>): void {
  const tenantId =
    typeof data.tenantId === "string"
      ? data.tenantId
      : process.env.ATLAS_TENANT_ID || "synthetic-tenant";
  const dataEnvironment =
    typeof data.dataEnvironment === "string"
      ? data.dataEnvironment
      : getRuntimeInfo().dataEnvironment;
  const ssePayload = `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`;
  for (const client of sseClients) {
    const scope = clientScopes.get(client);
    if (!scope || scope.tenantId !== tenantId || scope.dataEnvironment !== dataEnvironment) {
      continue;
    }
    try { client.write(ssePayload); } catch { sseClients.delete(client); }
  }
}

export function registerSseClient(
  response: Response,
  scope: { tenantId: string; dataEnvironment: DataEnvironment },
): void {
  clientScopes.set(response, scope);
  sseClients.add(response);
}

export function removeSseClient(response: Response): void {
  sseClients.delete(response);
  clientScopes.delete(response);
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
  payload = {
    ...payload,
    tenantId:
      typeof payload.tenantId === "string"
        ? payload.tenantId
        : process.env.ATLAS_TENANT_ID || "synthetic-tenant",
    dataEnvironment:
      typeof payload.dataEnvironment === "string"
        ? payload.dataEnvironment
        : getRuntimeInfo().dataEnvironment,
  };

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
