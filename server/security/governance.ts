import crypto from "crypto";
import {
  and,
  desc,
  eq,
  gt,
  inArray,
  isNull,
  lte,
  or,
  sql,
} from "drizzle-orm";
import {
  breakGlassAccessTable,
  consentDirectivesTable,
  credentialRevocationsTable,
  organizationsTable,
  principalsTable,
  tenantMembershipsTable,
  tenantsTable,
} from "../../shared/schema.ts";
import {
  ATLAS_ROLES,
  PURPOSES_OF_USE,
  type AtlasPermission,
  type AtlasPrincipal,
  type AtlasRequestContext,
  type AtlasRole,
  type PurposeOfUse,
  type ResourceScope,
} from "../../shared/security.ts";
import type { DataEnvironment } from "../../shared/runtime.ts";
import { db } from "../db.ts";
import {
  appendDomainEventInTransaction,
  recordSecurityAuditInTransaction,
  type AtlasTransaction,
} from "./audit.ts";
import {
  decideConsentPolicy,
  type ConsentPolicyDecision,
} from "./consent-policy.ts";

function intersectScope(left: string[], right: string[]): string[] {
  if (left.length === 0) return [...right];
  if (right.length === 0) return [...left];
  const permitted = new Set(right);
  const intersection = left.filter(value => permitted.has(value));
  // Empty means unrestricted elsewhere in policy. A disjoint constrained pair
  // must deny authentication, never collapse into that unrestricted sentinel.
  if (intersection.length === 0) throw new Error("resource_scope_intersection_empty");
  return intersection;
}

function validRoles(value: AtlasRole[]): AtlasRole[] {
  return value.filter(role => ATLAS_ROLES.includes(role));
}

function validPurposes(value: PurposeOfUse[]): PurposeOfUse[] {
  return value.filter(purpose => PURPOSES_OF_USE.includes(purpose));
}

export async function resolveGovernedPrincipal(
  tokenPrincipal: AtlasPrincipal,
  dataEnvironment: DataEnvironment,
  now = new Date(),
): Promise<AtlasPrincipal> {
  const [tenant] = await db
    .select()
    .from(tenantsTable)
    .where(
      and(
        eq(tenantsTable.id, tokenPrincipal.tenantId),
        eq(tenantsTable.organizationId, tokenPrincipal.organizationId),
        eq(tenantsTable.dataEnvironment, dataEnvironment),
      ),
    )
    .limit(1);
  if (!tenant || tenant.status !== "active") {
    throw new Error("tenant_not_active");
  }

  const [organization] = await db
    .select()
    .from(organizationsTable)
    .where(
      and(
        eq(organizationsTable.id, tokenPrincipal.organizationId),
        eq(organizationsTable.dataEnvironment, dataEnvironment),
      ),
    )
    .limit(1);
  if (!organization || organization.status !== "active") {
    throw new Error("organization_not_active");
  }

  const [principal] = await db
    .select()
    .from(principalsTable)
    .where(
      and(
        eq(principalsTable.tenantId, tokenPrincipal.tenantId),
        eq(principalsTable.dataEnvironment, dataEnvironment),
        eq(principalsTable.externalSubject, tokenPrincipal.subject),
      ),
    )
    .limit(1);
  if (!principal || principal.status !== "active") {
    throw new Error("principal_not_active");
  }
  if (
    principal.actorType !== "human" &&
    principal.actorType !== "service"
  ) {
    throw new Error("principal_actor_type_not_authenticatable");
  }
  if (principal.actorType !== tokenPrincipal.actorType) {
    throw new Error("principal_actor_type_mismatch");
  }

  const [membership] = await db
    .select()
    .from(tenantMembershipsTable)
    .where(
      and(
        eq(tenantMembershipsTable.tenantId, tokenPrincipal.tenantId),
        eq(tenantMembershipsTable.dataEnvironment, dataEnvironment),
        eq(tenantMembershipsTable.principalId, principal.id),
        eq(tenantMembershipsTable.active, true),
      ),
    )
    .limit(1);
  if (!membership || (membership.validUntil && membership.validUntil <= now)) {
    throw new Error("tenant_membership_not_active");
  }

  const roles = validRoles(membership.roles).filter(role =>
    tokenPrincipal.roles.includes(role)
  );
  if (roles.length === 0) {
    throw new Error("token_roles_not_granted_by_membership");
  }
  const permittedPurposes = validPurposes(membership.permittedPurposes);
  if (!permittedPurposes.includes(tokenPrincipal.purposeOfUse)) {
    throw new Error("purpose_not_granted_by_membership");
  }

  const revocations = await db
    .select()
    .from(credentialRevocationsTable)
    .where(
      and(
        eq(credentialRevocationsTable.tenantId, tokenPrincipal.tenantId),
        eq(credentialRevocationsTable.dataEnvironment, dataEnvironment),
        // Revocations use the database read clock. An application timestamp
        // captured before these queries can precede a newly committed revoke
        // (including PostgreSQL's sub-millisecond timestamp precision).
        lte(credentialRevocationsTable.revokedAt, sql`statement_timestamp()`),
        or(
          eq(credentialRevocationsTable.tokenId, tokenPrincipal.tokenId),
          eq(credentialRevocationsTable.principalId, principal.id),
        ),
        or(
          isNull(credentialRevocationsTable.expiresAt),
          gt(credentialRevocationsTable.expiresAt, sql`statement_timestamp()`),
        ),
      ),
    )
    .limit(1);
  if (revocations[0]) throw new Error("credential_revoked");

  await db
    .update(principalsTable)
    .set({ lastAuthenticatedAt: now })
    .where(eq(principalsTable.id, principal.id));

  return {
    ...tokenPrincipal,
    actorId: principal.id,
    actorType: principal.actorType,
    roles,
    facilityIds: intersectScope(tokenPrincipal.facilityIds, membership.facilityIds),
    regionIds: intersectScope(tokenPrincipal.regionIds, membership.regionIds),
    patientIds: intersectScope(tokenPrincipal.patientIds, membership.patientIds),
    investigationIds: intersectScope(
      tokenPrincipal.investigationIds,
      membership.investigationIds,
    ),
  };
}

export interface ConsentDecision extends Omit<ConsentPolicyDecision, "subjectRef"> {
  subjectRef: string | null;
}

export async function evaluateConsent(
  context: AtlasRequestContext,
  permission: AtlasPermission,
  resource: ResourceScope,
  now = new Date(),
): Promise<ConsentDecision> {
  if (!resource.patientId) {
    return {
      allowed: true,
      reason: "consent_not_patient_scoped",
      directiveId: null,
      subjectRef: null,
    };
  }

  const subjectRefs = [
    `patient:${resource.patientId}`,
    resource.patientId,
  ];
  const directives = await db
    .select()
    .from(consentDirectivesTable)
    .where(
      and(
        eq(consentDirectivesTable.tenantId, context.principal.tenantId),
        eq(consentDirectivesTable.dataEnvironment, context.dataEnvironment),
        inArray(consentDirectivesTable.subjectRef, subjectRefs),
        lte(consentDirectivesTable.validFrom, now),
        or(
          isNull(consentDirectivesTable.validUntil),
          gt(consentDirectivesTable.validUntil, now),
        ),
      ),
    )
    .orderBy(desc(consentDirectivesTable.validFrom), desc(consentDirectivesTable.createdAt))
    .limit(1);
  return decideConsentPolicy({
    directive: directives[0] ?? null,
    subjectRef: subjectRefs[0],
    purposeOfUse: context.principal.purposeOfUse,
    permission,
  });
}

export async function persistBreakGlassUseInTransaction(
  tx: AtlasTransaction,
  context: AtlasRequestContext,
  input: {
    permission: AtlasPermission;
    resourceType: string;
    resourceId?: string | null;
  },
): Promise<string> {
  const grant = context.principal.breakGlass;
  if (!grant) throw new Error("break_glass_grant_missing");
  const expiresAt = new Date(grant.expiresAt);
  if (!Number.isFinite(expiresAt.getTime()) || expiresAt <= new Date()) {
    throw new Error("break_glass_grant_expired");
  }
  const idempotencyKey = [
    "break-glass",
    context.principal.tokenId,
    context.requestId,
    input.permission,
    input.resourceId ?? "unscoped",
  ].join(":");
  const id = `bg-${crypto
    .createHash("sha256")
    .update(`${context.principal.tenantId}:${idempotencyKey}`)
    .digest("hex")
    .slice(0, 48)}`;
  await tx
    .insert(breakGlassAccessTable)
    .values({
      id,
      tenantId: context.principal.tenantId,
      organizationId: context.principal.organizationId,
      dataEnvironment: context.dataEnvironment,
      actorId: context.principal.actorId,
      tokenId: context.principal.tokenId,
      permission: input.permission,
      resourceType: input.resourceType,
      resourceId: input.resourceId ?? null,
      justification: grant.justification,
      expiresAt,
      status: "review_pending",
      notificationStatus: "pending",
      requestId: context.requestId,
      correlationId: context.correlationId,
    })
    .onConflictDoNothing();
  await appendDomainEventInTransaction(tx, context, {
    streamId: `break-glass:${id}`,
    eventType: "security.break_glass_used",
    sourceSystem: "atlas_authorization",
    idempotencyKey,
    outboxTopic: "atlas.security.break_glass_review_required",
    outboxPayload: {
      breakGlassUseId: id,
      permission: input.permission,
      resourceType: input.resourceType,
      resourceId: input.resourceId ?? null,
      expiresAt: expiresAt.toISOString(),
      audienceRoles: ["administrator", "privacy_reviewer", "command"],
    },
    provenance: {
      sourceId: `authorization-request:${context.requestId}`,
      sourceSystem: "atlas_authorization",
      permittedUses: ["security_review"],
      limitations: [
        "Emergency access remains subject to independent post-use review.",
      ],
    },
    verification: "system_verified",
    payload: {
      breakGlassUseId: id,
      permission: input.permission,
      resourceType: input.resourceType,
      resourceId: input.resourceId ?? null,
      justification: grant.justification,
      expiresAt: expiresAt.toISOString(),
      reviewRequired: true,
    },
  });
  return id;
}

function governanceId(prefix: string, context: AtlasRequestContext): string {
  return `${prefix}-${crypto
    .createHash("sha256")
    .update(
      [
        context.principal.tenantId,
        context.dataEnvironment,
        context.requestId,
        prefix,
      ].join(":"),
    )
    .digest("hex")
    .slice(0, 48)}`;
}

function governanceProvenance(
  context: AtlasRequestContext,
  sourceSystem = "atlas_governance",
) {
  return {
    sourceId: `request:${context.requestId}`,
    sourceSystem,
    reviewerId: context.principal.actorId,
    permittedUses: ["governance", context.principal.purposeOfUse],
    limitations: [],
  };
}

export async function revokeCredential(
  context: AtlasRequestContext,
  input: {
    tokenId?: string | null;
    principalId?: string | null;
    reason: string;
    expiresAt?: Date | null;
  },
): Promise<{ id: string; replayed: boolean }> {
  if (!input.tokenId && !input.principalId) {
    throw new Error("credential_revocation_target_required");
  }
  if (input.reason.trim().length < 20) {
    throw new Error("credential_revocation_reason_too_short");
  }
  const id = governanceId("revocation", context);
  return db.transaction(async tx => {
    const inserted = await tx
      .insert(credentialRevocationsTable)
      .values({
        id,
        tenantId: context.principal.tenantId,
        dataEnvironment: context.dataEnvironment,
        tokenId: input.tokenId?.trim() || null,
        principalId: input.principalId?.trim() || null,
        reason: input.reason.trim(),
        revokedBy: context.principal.actorId,
        expiresAt: input.expiresAt ?? null,
      })
      .onConflictDoNothing()
      .returning({ id: credentialRevocationsTable.id });
    const event = await appendDomainEventInTransaction(tx, context, {
      streamId: `credential-revocation:${id}`,
      eventType: "security.credential_revoked",
      sourceSystem: "atlas_governance",
      idempotencyKey: `credential-revocation:${context.requestId}`,
      provenance: governanceProvenance(context),
      verification: "system_verified",
      payload: {
        revocationId: id,
        tokenId: input.tokenId?.trim() || null,
        principalId: input.principalId?.trim() || null,
        reason: input.reason.trim(),
        expiresAt: input.expiresAt?.toISOString() ?? null,
      },
    });
    await recordSecurityAuditInTransaction(tx, context, {
      action: "administration:credential_revoke",
      resourceType: "credential_revocation",
      resourceId: id,
      decision: "allow",
      reason: input.reason.trim(),
    });
    return { id, replayed: inserted.length === 0 || event.replayed };
  });
}

export async function recordConsentDirective(
  context: AtlasRequestContext,
  input: {
    subjectRef: string;
    status: "active" | "denied" | "withdrawn" | "expired";
    purposes: PurposeOfUse[];
    permittedUses: string[];
    source: string;
    provenance?: Record<string, unknown>;
    validFrom: Date;
    validUntil?: Date | null;
  },
): Promise<{ id: string; replayed: boolean }> {
  if (!input.subjectRef.trim()) throw new Error("consent_subject_required");
  if (!input.source.trim()) throw new Error("consent_source_required");
  if (
    input.status === "active" &&
    validPurposes(input.purposes).length === 0
  ) {
    throw new Error("active_consent_requires_purpose");
  }
  if (
    input.validUntil &&
    input.validUntil.getTime() <= input.validFrom.getTime()
  ) {
    throw new Error("consent_validity_range_invalid");
  }
  const id = governanceId("consent", context);
  return db.transaction(async tx => {
    const inserted = await tx
      .insert(consentDirectivesTable)
      .values({
        id,
        tenantId: context.principal.tenantId,
        dataEnvironment: context.dataEnvironment,
        subjectRef: input.subjectRef.trim(),
        status: input.status,
        purposes: validPurposes(input.purposes),
        permittedUses: input.permittedUses.map(value => value.trim()).filter(Boolean),
        source: input.source.trim(),
        provenance: input.provenance ?? {},
        validFrom: input.validFrom,
        validUntil: input.validUntil ?? null,
        recordedBy: context.principal.actorId,
      })
      .onConflictDoNothing()
      .returning({ id: consentDirectivesTable.id });
    const event = await appendDomainEventInTransaction(tx, context, {
      streamId: `consent:${input.subjectRef.trim()}`,
      eventType: "consent.changed",
      sourceSystem: "atlas_governance",
      idempotencyKey: `consent-directive:${context.requestId}`,
      provenance: governanceProvenance(context),
      verification: "source_verified",
      payload: {
        directiveId: id,
        subjectRef: input.subjectRef.trim(),
        status: input.status,
        purposes: validPurposes(input.purposes),
        permittedUses: input.permittedUses,
        validFrom: input.validFrom.toISOString(),
        validUntil: input.validUntil?.toISOString() ?? null,
      },
    });
    await recordSecurityAuditInTransaction(tx, context, {
      action: "administration:consent_record",
      resourceType: "consent_directive",
      resourceId: id,
      decision: "allow",
      reason: "authorized_consent_directive_recorded",
      metadata: {
        subjectRef: input.subjectRef.trim(),
        status: input.status,
      },
    });
    return { id, replayed: inserted.length === 0 || event.replayed };
  });
}

export async function listBreakGlassUses(
  context: AtlasRequestContext,
  status: "review_pending" | "reviewed" | "revoked" | null,
  limit = 50,
) {
  const conditions = [
    eq(breakGlassAccessTable.tenantId, context.principal.tenantId),
    eq(breakGlassAccessTable.dataEnvironment, context.dataEnvironment),
  ];
  if (status) conditions.push(eq(breakGlassAccessTable.status, status));
  return db
    .select()
    .from(breakGlassAccessTable)
    .where(and(...conditions))
    .orderBy(desc(breakGlassAccessTable.requestedAt))
    .limit(Math.min(100, Math.max(1, limit)));
}

export async function reviewBreakGlassUse(
  context: AtlasRequestContext,
  id: string,
  outcome: string,
): Promise<boolean> {
  if (outcome.trim().length < 20) {
    throw new Error("break_glass_review_outcome_too_short");
  }
  return db.transaction(async tx => {
    const [existing] = await tx
      .select()
      .from(breakGlassAccessTable)
      .where(
        and(
          eq(breakGlassAccessTable.id, id),
          eq(breakGlassAccessTable.tenantId, context.principal.tenantId),
          eq(breakGlassAccessTable.dataEnvironment, context.dataEnvironment),
        ),
      )
      .limit(1);
    if (!existing || existing.status !== "review_pending") return false;
    if (existing.actorId === context.principal.actorId) {
      throw new Error("break_glass_self_review_forbidden");
    }
    const now = new Date();
    const updated = await tx
      .update(breakGlassAccessTable)
      .set({
        status: "reviewed",
        reviewOutcome: outcome.trim(),
        reviewedBy: context.principal.actorId,
        reviewedAt: now,
        updatedAt: now,
      })
      .where(
        and(
          eq(breakGlassAccessTable.id, id),
          eq(breakGlassAccessTable.status, "review_pending"),
        ),
      )
      .returning({ id: breakGlassAccessTable.id });
    if (!updated[0]) return false;
    await appendDomainEventInTransaction(tx, context, {
      streamId: `break-glass:${id}`,
      eventType: "security.break_glass_reviewed",
      sourceSystem: "atlas_governance",
      idempotencyKey: `break-glass-review:${context.requestId}`,
      provenance: governanceProvenance(context),
      verification: "clinician_verified",
      payload: {
        breakGlassUseId: id,
        reviewOutcome: outcome.trim(),
        reviewedBy: context.principal.actorId,
        reviewedAt: now.toISOString(),
      },
    });
    await recordSecurityAuditInTransaction(tx, context, {
      action: "administration:break_glass_review",
      resourceType: "break_glass_access",
      resourceId: id,
      decision: "allow",
      reason: "independent_post_use_review_completed",
    });
    return true;
  });
}
