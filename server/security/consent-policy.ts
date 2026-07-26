import type {
  AtlasPermission,
  PurposeOfUse,
} from "../../shared/security.ts";

export interface ConsentPolicyDirective {
  id: string;
  subjectRef: string;
  status: "active" | "denied" | "withdrawn" | "expired";
  purposes: PurposeOfUse[];
  permittedUses: string[];
}

export interface ConsentPolicyDecision {
  allowed: boolean;
  reason: string;
  directiveId: string | null;
  subjectRef: string;
}

const PURPOSES_REQUIRING_EXPLICIT_CONSENT = new Set<PurposeOfUse>([
  "research",
  "patient_access",
]);

export function decideConsentPolicy(input: {
  directive: ConsentPolicyDirective | null;
  subjectRef: string;
  purposeOfUse: PurposeOfUse;
  permission: AtlasPermission;
}): ConsentPolicyDecision {
  const explicitRequired =
    PURPOSES_REQUIRING_EXPLICIT_CONSENT.has(input.purposeOfUse) ||
    input.permission === "federation:read" ||
    input.permission === "federation:write";
  const directive = input.directive;

  if (!directive) {
    return {
      allowed: !explicitRequired,
      reason: explicitRequired
        ? "explicit_consent_required"
        : "consent_absent_legal_basis_applies",
      directiveId: null,
      subjectRef: input.subjectRef,
    };
  }
  if (directive.status !== "active") {
    return {
      allowed: false,
      reason: `consent_${directive.status}`,
      directiveId: directive.id,
      subjectRef: directive.subjectRef,
    };
  }
  if (!directive.purposes.includes(input.purposeOfUse)) {
    return {
      allowed: false,
      reason: "consent_purpose_not_permitted",
      directiveId: directive.id,
      subjectRef: directive.subjectRef,
    };
  }
  if (
    directive.permittedUses.length > 0 &&
    !directive.permittedUses.includes("*") &&
    !directive.permittedUses.includes(input.permission)
  ) {
    return {
      allowed: false,
      reason: "consent_use_not_permitted",
      directiveId: directive.id,
      subjectRef: directive.subjectRef,
    };
  }
  return {
    allowed: true,
    reason: "active_consent_permits_use",
    directiveId: directive.id,
    subjectRef: directive.subjectRef,
  };
}
