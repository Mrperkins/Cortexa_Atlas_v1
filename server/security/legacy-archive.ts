import { AsyncLocalStorage } from "node:async_hooks";
import type { RequestHandler } from "express";
import { evaluatePolicy, type AtlasRequestContext } from "../../shared/security.ts";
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
export function assertLegacyArchiveAccess(permission: "case:read" | "case:write" | "administration:manage" = "case:read") {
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
  return (req, res, next) => {
    res.setHeader("Cache-Control", "private, no-store");
    try {
      if (!req.atlasContext) throw new LegacyArchiveAccessError();
      runLegacyArchiveRequest(req.atlasContext, () => { assertLegacyArchiveAccess(permission); next(); });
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
