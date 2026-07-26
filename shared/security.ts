import type { DataEnvironment } from "./runtime";

export const ATLAS_ROLES = [
  "clinician",
  "specialist",
  "public_health",
  "command",
  "researcher",
  "privacy_reviewer",
  "administrator",
  "service_connector",
  "patient",
] as const;

export type AtlasRole = (typeof ATLAS_ROLES)[number];

export const PURPOSES_OF_USE = [
  "treatment",
  "healthcare_operations",
  "public_health",
  "research",
  "patient_access",
  "system_operations",
] as const;

export type PurposeOfUse = (typeof PURPOSES_OF_USE)[number];

export const ATLAS_PERMISSIONS = [
  "atlas:read",
  "case:read",
  "case:write",
  "signal:read",
  "signal:review",
  "event:subscribe",
  "event:append",
  "upload:create",
  "upload:read",
  "upload:review",
  "upload:publish",
  "audit:read",
  "federation:read",
  "federation:write",
  "administration:manage",
] as const;

export type AtlasPermission = (typeof ATLAS_PERMISSIONS)[number];
export type ActorType = "human" | "service" | "synthetic" | "system";

export interface BreakGlassGrant {
  justification: string;
  expiresAt: string;
}

export interface AtlasPrincipal {
  actorId: string;
  actorType: ActorType;
  subject: string;
  tenantId: string;
  organizationId: string;
  roles: AtlasRole[];
  purposeOfUse: PurposeOfUse;
  facilityIds: string[];
  regionIds: string[];
  patientIds: string[];
  investigationIds: string[];
  tokenId: string;
  issuedAt: string;
  expiresAt: string;
  breakGlass: BreakGlassGrant | null;
  synthetic: boolean;
}

export interface AtlasRequestContext {
  requestId: string;
  correlationId: string;
  dataEnvironment: DataEnvironment;
  principal: AtlasPrincipal;
  authenticatedAt: string;
  authMode: "jwt" | "synthetic" | "system";
}

export interface ResourceScope {
  tenantId?: string;
  dataEnvironment?: DataEnvironment;
  facilityId?: string;
  regionId?: string;
  patientId?: string;
  investigationId?: string;
}

export interface PolicyInput {
  permission: AtlasPermission;
  allowedPurposes?: PurposeOfUse[];
  resource?: ResourceScope;
  now?: Date;
}

export interface PolicyDecision {
  allowed: boolean;
  reason: string;
  permission: AtlasPermission;
  breakGlassUsed: boolean;
}

const COMMON_CLINICAL: AtlasPermission[] = [
  "atlas:read",
  "case:read",
  "case:write",
  "signal:read",
  "event:subscribe",
  "upload:create",
  "upload:read",
];

export const ROLE_PERMISSIONS: Record<AtlasRole, readonly AtlasPermission[]> = {
  clinician: COMMON_CLINICAL,
  specialist: [...COMMON_CLINICAL, "signal:review"],
  public_health: [
    "atlas:read",
    "signal:read",
    "signal:review",
    "event:subscribe",
  ],
  command: [
    ...COMMON_CLINICAL,
    "signal:review",
    "event:append",
    "upload:review",
  ],
  researcher: [
    "atlas:read",
    "signal:read",
    "event:subscribe",
    "upload:create",
    "upload:read",
  ],
  privacy_reviewer: [
    "atlas:read",
    "case:read",
    "event:subscribe",
    "upload:read",
    "upload:review",
    "upload:publish",
    "audit:read",
  ],
  administrator: ATLAS_PERMISSIONS,
  service_connector: [
    "atlas:read",
    "case:read",
    "case:write",
    "signal:read",
    "event:append",
    "federation:read",
    "federation:write",
  ],
  // Patient-specific projections and consent checks do not exist yet; broad case access
  // therefore remains unavailable to the patient role in this foundation checkpoint.
  patient: ["atlas:read"],
};

function hasPermission(principal: AtlasPrincipal, permission: AtlasPermission): boolean {
  return principal.roles.some(role => ROLE_PERMISSIONS[role]?.includes(permission));
}

function scopeAllows(scope: string[], resourceId: string | undefined): boolean {
  if (!resourceId || scope.length === 0) return true;
  return scope.includes(resourceId);
}

function validBreakGlass(principal: AtlasPrincipal, now: Date): boolean {
  const grant = principal.breakGlass;
  if (!grant || grant.justification.trim().length < 20) return false;
  const expiry = Date.parse(grant.expiresAt);
  return Number.isFinite(expiry) && expiry > now.getTime();
}

export function evaluatePolicy(
  principal: AtlasPrincipal,
  input: PolicyInput,
): PolicyDecision {
  const deny = (reason: string): PolicyDecision => ({
    allowed: false,
    reason,
    permission: input.permission,
    breakGlassUsed: false,
  });

  if (!hasPermission(principal, input.permission)) {
    return deny("role_does_not_grant_permission");
  }

  if (
    input.allowedPurposes?.length &&
    !input.allowedPurposes.includes(principal.purposeOfUse)
  ) {
    return deny("purpose_of_use_not_permitted");
  }

  const resource = input.resource;
  if (resource?.tenantId && resource.tenantId !== principal.tenantId) {
    return deny("cross_tenant_access_denied");
  }

  const restricted =
    (resource?.facilityId && !scopeAllows(principal.facilityIds, resource.facilityId)) ||
    (resource?.regionId && !scopeAllows(principal.regionIds, resource.regionId)) ||
    (resource?.patientId && !scopeAllows(principal.patientIds, resource.patientId)) ||
    (
      resource?.investigationId &&
      !scopeAllows(principal.investigationIds, resource.investigationId)
    );

  if (restricted) {
    const now = input.now ?? new Date();
    if (validBreakGlass(principal, now)) {
      return {
        allowed: true,
        reason: "time_limited_break_glass",
        permission: input.permission,
        breakGlassUsed: true,
      };
    }
    return deny("resource_scope_denied");
  }

  return {
    allowed: true,
    reason: "policy_allowed",
    permission: input.permission,
    breakGlassUsed: false,
  };
}
