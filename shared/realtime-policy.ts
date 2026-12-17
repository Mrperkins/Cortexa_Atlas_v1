import { evaluatePolicy, ATLAS_ROLES, type AtlasRequestContext, type AtlasPermission, type PurposeOfUse } from "./security.ts";
import { DATA_ENVIRONMENTS } from "./runtime.ts";

export const REALTIME_SESSION_LIMIT_MS = 60_000;
export const REALTIME_PING_MS = 25_000;
export const STREAM_PURPOSES: PurposeOfUse[] = ["treatment", "healthcare_operations", "public_health", "research", "system_operations"];
const clinical: PurposeOfUse[] = ["treatment", "healthcare_operations"];
const operations: PurposeOfUse[] = ["healthcare_operations", "system_operations"];
const signals: PurposeOfUse[] = ["treatment", "healthcare_operations", "public_health", "research"];
const TOPICS: Record<string, { permission: AtlasPermission; purposes: PurposeOfUse[]; roles?: string[] }> = {
  "case:new": { permission: "case:read", purposes: clinical },
  "case:resolved": { permission: "case:read", purposes: clinical },
  "alert:new": { permission: "signal:read", purposes: signals },
  "alert:confirmed": { permission: "signal:read", purposes: signals },
  "signal:update": { permission: "signal:read", purposes: signals },
  "outbreak:update": { permission: "signal:read", purposes: signals },
  "stats:update": { permission: "case:read", purposes: clinical },
  "ontology_progress": { permission: "administration:manage", purposes: operations },
  "ontology_complete": { permission: "administration:manage", purposes: operations },
  "atlas.domain_event": { permission: "investigation:read", purposes: clinical },
  "atlas.security.break_glass_review_required": { permission: "action:read", purposes: operations, roles: ["administrator", "privacy_reviewer", "command"] },
};

export interface RealtimeDeployment { tenantId: string; organizationId: string; dataEnvironment: string }
export interface InvalidationFrame { type: string; kind: "invalidation"; version: 1; eventId?: string }

export function realtimeContextAllowed(context: AtlasRequestContext, deployment: RealtimeDeployment, now: number): boolean {
  const p = context.principal;
  if (!Number.isFinite(now) || !p?.tenantId || !p.organizationId || !p.actorId || !p.tokenId ||
    !DATA_ENVIRONMENTS.includes(context.dataEnvironment) || p.tenantId !== deployment.tenantId ||
    p.organizationId !== deployment.organizationId || context.dataEnvironment !== deployment.dataEnvironment ||
    !Number.isFinite(Date.parse(p.expiresAt)) || Date.parse(p.expiresAt) <= now ||
    !Number.isFinite(Date.parse(p.issuedAt)) || Date.parse(p.issuedAt) > now ||
    (p.synthetic && ["production", "staging"].includes(context.dataEnvironment))) return false;
  const d = evaluatePolicy(p, { permission: "event:subscribe", allowedPurposes: STREAM_PURPOSES,
    resource: { tenantId: deployment.tenantId, dataEnvironment: context.dataEnvironment }, now: new Date(now) });
  return d.allowed && !d.breakGlassUsed;
}

/** Transport is an invalidation hint, never a source of clinical/object content.
 * Legacy notifications cannot prove patient/facility/investigation entitlement;
 * scoped principals must use the authorized query path rather than these hints.
 */
export function projectRealtimeInvalidation(context: AtlasRequestContext, deployment: RealtimeDeployment,
  type: string, payload: Record<string, unknown>, now: number): InvalidationFrame | null {
  if (!realtimeContextAllowed(context, deployment, now) || !Object.hasOwn(TOPICS, type)) return null;
  if (payload.tenantId !== context.principal.tenantId || payload.dataEnvironment !== context.dataEnvironment ||
    (payload.organizationId !== undefined && payload.organizationId !== context.principal.organizationId)) return null;
  const p = context.principal;
  if ([p.facilityIds, p.regionIds, p.patientIds, p.investigationIds].some(ids => !Array.isArray(ids) || ids.length > 0)) return null;
  const policy = TOPICS[type];
  if (policy.roles && !p.roles.some(role => policy.roles!.includes(role))) return null;
  if (payload.audienceRoles !== undefined) {
    if (!Array.isArray(payload.audienceRoles) || payload.audienceRoles.length === 0 ||
      payload.audienceRoles.some(role => !ATLAS_ROLES.includes(role as any)) ||
      !p.roles.some(role => (payload.audienceRoles as unknown[]).includes(role))) return null;
  }
  const decision = evaluatePolicy(p, { permission: policy.permission, allowedPurposes: policy.purposes,
    resource: { tenantId: deployment.tenantId, dataEnvironment: context.dataEnvironment }, now: new Date(now) });
  if (!decision.allowed || decision.breakGlassUsed) return null;
  // Never spread raw payload, object IDs, counts, provenance, text or access data.
  const frame: InvalidationFrame = { type, kind: "invalidation", version: 1 };
  if (typeof payload.eventId === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(payload.eventId)) frame.eventId = payload.eventId;
  return frame;
}
