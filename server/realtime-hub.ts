import type { AtlasRequestContext } from "../shared/security.ts";
import { REALTIME_PING_MS, REALTIME_SESSION_LIMIT_MS, realtimeContextAllowed, projectRealtimeInvalidation, type RealtimeDeployment } from "../shared/realtime-policy.ts";

export interface RealtimeResponse { write(chunk: string): boolean | void; end(): unknown; writableEnded?: boolean; destroyed?: boolean }
interface Registration { context: AtlasRequestContext; deadline: number; timer: ReturnType<typeof setTimeout> | null }

export class RealtimeHub {
  readonly clients = new Set<RealtimeResponse>();
  private scopes = new WeakMap<RealtimeResponse, Registration>();
  constructor(private deployment: () => RealtimeDeployment, private now = () => Date.now(),
    private schedule: typeof setTimeout = setTimeout, private cancel: typeof clearTimeout = clearTimeout) {}

  register(response: RealtimeResponse, context: AtlasRequestContext): { refreshAt: string } {
    this.remove(response);
    const snapshot = structuredClone(context), now = this.now();
    if (!realtimeContextAllowed(snapshot, this.deployment(), now)) throw Error("realtime_context_denied");
    const deadline = Math.min(Date.parse(snapshot.principal.expiresAt), now + REALTIME_SESSION_LIMIT_MS);
    const registration: Registration = { context: snapshot, deadline, timer: null };
    this.scopes.set(response, registration); this.clients.add(response);
    this.scheduleTick(response, registration);
    return { refreshAt: new Date(deadline).toISOString() };
  }

  remove(response: RealtimeResponse): void {
    const scope = this.scopes.get(response);
    if (scope?.timer) this.cancel(scope.timer);
    this.scopes.delete(response); this.clients.delete(response);
  }

  private write(response: RealtimeResponse, text: string): boolean {
    try {
      if (response.destroyed || response.writableEnded || response.write(text) === false) { this.close(response); return false; }
      return true;
    } catch { this.close(response); return false; }
  }

  private close(response: RealtimeResponse): void {
    this.remove(response);
    try { response.end(); } catch { /* closed transport */ }
  }

  private active(response: RealtimeResponse, registration: Registration): boolean {
    let allowed = false;
    try { allowed = realtimeContextAllowed(registration.context, this.deployment(), this.now()); } catch { /* configuration unavailable */ }
    if (!allowed || this.now() >= registration.deadline) {
      const type = Date.parse(registration.context.principal.expiresAt) <= this.now() ? "session:expired" : "session:refresh";
      this.write(response, `event: ${type}\ndata: ${JSON.stringify({ type, version: 1 })}\n\n`);
      this.close(response); return false;
    }
    return true;
  }

  private scheduleTick(response: RealtimeResponse, registration: Registration): void {
    registration.timer = this.schedule(() => {
      if (this.scopes.get(response) !== registration || !this.active(response, registration)) return;
      if (this.write(response, ": ping\n\n")) this.scheduleTick(response, registration);
    }, Math.min(REALTIME_PING_MS, Math.max(1, registration.deadline - this.now())));
    registration.timer.unref?.();
  }

  publish(type: string, payload: Record<string, unknown>): void {
    for (const response of this.clients) {
      const scope = this.scopes.get(response);
      if (!scope || !this.active(response, scope)) continue;
      let frame;
      try { frame = projectRealtimeInvalidation(scope.context, this.deployment(), type, payload, this.now()); } catch { frame = null; }
      if (frame) this.write(response, `event: ${frame.type}\ndata: ${JSON.stringify(frame)}\n\n`);
    }
  }
}
