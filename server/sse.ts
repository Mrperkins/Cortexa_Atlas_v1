import type { Response } from "express";

export const sseClients = new Set<Response>();

export function broadcastEvent(type: string, data?: any) {
  const payload = `event: ${type}\ndata: ${JSON.stringify({ type, ...(data || {}) })}\n\n`;
  for (const client of sseClients) {
    try { client.write(payload); } catch { sseClients.delete(client); }
  }
}
