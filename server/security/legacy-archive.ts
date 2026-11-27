import { AsyncLocalStorage } from "node:async_hooks";
import type { RequestHandler } from "express";
import { evaluatePolicy, type AtlasRequestContext, type AtlasPermission } from "../../shared/security.ts";
import { LEGACY_ARCHIVE_UNAVAILABLE_CODE, LEGACY_ARCHIVE_UNAVAILABLE_MESSAGE } from "../../shared/archive-access.ts";
import { getDeploymentScope, assertPrincipalDeploymentScope } from "./deployment-scope.ts";

const requests = new AsyncLocalStorage<AtlasRequestContext>();
export class LegacyArchiveAccessError extends Error {
  readonly code = LEGACY_ARCHIVE_UNAVAILABLE_CODE;
  readonly status = 403;
  constructor() { super(LEGACY_ARCHIVE_UNAVAILABLE_MESSAGE); }
}
export function runLegacyArchiveRequest<T>(context: AtlasRequestContext, next: () => T): T {
  return requests.run(structuredClone(context), next);
}
/** Legacy rows cannot resolve patient/facility/region/investigation restrictions.
 * Deny instead of treating a label, empty join or broad route permission as proof.
 * Trusted pre-existing non-request development jobs remain explicitly unadmitted.
 */
type LegacyDerivedPermission = "atlas:read" | "signal:read" | "signal:review" | "administration:manage";
export function assertLegacyArchiveAccess(permission: "case:read" | "case:write" | "administration:manage" = "case:read") {
  return assertLegacyAccess(permission);
}
/** This is a conservative legacy derivative boundary, not member-case access.
 * Public-health/research aggregates require separately admitted derivations and
 * privacy policy; an origin or broad aggregate role cannot grant that here. */
export function assertLegacyDerivedAccess(permission: LegacyDerivedPermission = "atlas:read") {
  return assertLegacyAccess(permission);
}
function assertLegacyAccess(permission: AtlasPermission) {
  const deployment = getDeploymentScope();
  const context = requests.getStore();
  if (!context) {
    if (deployment.productionLike) throw new LegacyArchiveAccessError();
    return { tenantId: deployment.tenantId, dataEnvironment: deployment.dataEnvironment };
  }
  const p = context.principal;
  try { assertPrincipalDeploymentScope(p, context.dataEnvironment); } catch { throw new LegacyArchiveAccessError(); }
  if (!Number.isFinite(Date.parse(p.expiresAt)) || Date.parse(p.expiresAt) <= Date.now() ||
    [p.facilityIds, p.regionIds, p.patientIds, p.investigationIds].some(ids => !Array.isArray(ids) || ids.length > 0)) throw new LegacyArchiveAccessError();
  const decision = evaluatePolicy(p, { permission, allowedPurposes: permission === "administration:manage" ? ["healthcare_operations", "system_operations"] : ["treatment", "healthcare_operations"],
    resource: { tenantId: deployment.tenantId, dataEnvironment: deployment.dataEnvironment } });
  if (!decision.allowed || decision.breakGlassUsed) throw new LegacyArchiveAccessError();
  return { tenantId: deployment.tenantId, dataEnvironment: deployment.dataEnvironment };
}
export function requireLegacyArchiveAccess(permission: "case:read" | "case:write" | "administration:manage"): RequestHandler {
  return requireLegacyAccess(permission);
}
export function requireLegacyDerivedAccess(permission: LegacyDerivedPermission): RequestHandler {
  return requireLegacyAccess(permission);
}
function requireLegacyAccess(permission: AtlasPermission): RequestHandler {
  return (req, res, next) => {
    res.setHeader("Cache-Control", "private, no-store");
    try {
      if (!req.atlasContext) throw new LegacyArchiveAccessError();
      runLegacyArchiveRequest(req.atlasContext, () => { assertLegacyAccess(permission); next(); });
    } catch {
      console.warn("[security] Legacy archive denied", { requestId: req.atlasContext?.requestId, permission, code: LEGACY_ARCHIVE_UNAVAILABLE_CODE });
      res.status(403).json({ code: LEGACY_ARCHIVE_UNAVAILABLE_CODE, message: LEGACY_ARCHIVE_UNAVAILABLE_MESSAGE });
    }
  };
}

export function composeLegacyArchivePermission(base: RequestHandler, permission: "case:read" | "case:write"): RequestHandler {
  const guard = requireLegacyArchiveAccess(permission);
  return (req, res, next) => base(req, res, error => error ? next(error) : guard(req, res, next));
}
