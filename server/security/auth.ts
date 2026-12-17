import crypto, { type KeyObject } from "crypto";
import type { NextFunction, Request, RequestHandler, Response } from "express";
import {
  evaluatePolicy,
  type AtlasPermission,
  type AtlasPrincipal,
  type AtlasRequestContext,
  type PolicyDecision,
  type PolicyInput,
  type PurposeOfUse,
  type ResourceScope,
} from "../../shared/security.ts";
import { db } from "../db.ts";
import { runLegacyArchiveRequest } from "./legacy-archive.ts";
import { assertPrincipalDeploymentScope } from "./deployment-scope.ts";
import { getRuntimeInfo } from "../safety/truth";
import { recordSecurityAuditInTransaction } from "./audit";
import {
  evaluateConsent,
  persistBreakGlassUseInTransaction,
  resolveGovernedPrincipal,
  type ConsentDecision,
} from "./governance";
import { parseJwt, verifyParsedJwt } from "./token";

declare global {
  namespace Express {
    interface Request {
      atlasContext?: AtlasRequestContext;
    }
  }
}

export type AtlasAuthMode = "jwt" | "synthetic";

interface JwksResponse {
  keys?: Array<Record<string, unknown> & { kid?: string; kty?: string; use?: string; alg?: string }>;
}

interface CachedJwks {
  expiresAt: number;
  keys: Map<string, KeyObject>;
}

const jwksCache = new Map<string, CachedJwks>();
const RATE_WINDOW_MS = 60_000;
const rateBuckets = new Map<string, { count: number; resetsAt: number }>();

export function resolveAuthMode(configured = process.env.ATLAS_AUTH_MODE): AtlasAuthMode {
  if (configured === "jwt" || configured === "synthetic") return configured;
  return getRuntimeInfo().dataEnvironment === "production" ? "jwt" : "synthetic";
}

function requireConfig(name: string, value: string | undefined): string {
  if (!value?.trim()) throw new Error(`${name}_required`);
  return value.trim();
}

function maxTokenLifetimeSeconds(): number {
  const configured = Number(process.env.ATLAS_MAX_TOKEN_LIFETIME_SECONDS || 3600);
  if (!Number.isFinite(configured) || configured < 60 || configured > 86_400) {
    throw new Error("ATLAS_MAX_TOKEN_LIFETIME_SECONDS_must_be_between_60_and_86400");
  }
  return Math.trunc(configured);
}

export function assertSecurityConfiguration(): void {
  const runtime = getRuntimeInfo();
  const mode = resolveAuthMode();
  const productionLike =
    runtime.dataEnvironment === "production" || runtime.dataEnvironment === "staging";

  if (productionLike && mode !== "jwt") {
    throw new Error("production_and_staging_require_jwt_auth");
  }

  if (mode === "jwt") {
    maxTokenLifetimeSeconds();
    requireConfig("ATLAS_AUTH_ISSUER", process.env.ATLAS_AUTH_ISSUER);
    requireConfig("ATLAS_AUTH_AUDIENCE", process.env.ATLAS_AUTH_AUDIENCE);
    const jwksUrl = process.env.ATLAS_AUTH_JWKS_URL?.trim();
    const publicKey = process.env.ATLAS_AUTH_PUBLIC_KEY?.trim();
    if (!jwksUrl && !publicKey) {
      throw new Error("ATLAS_AUTH_JWKS_URL_or_ATLAS_AUTH_PUBLIC_KEY_required");
    }
    if (productionLike) {
      if (!jwksUrl?.startsWith("https://")) {
        throw new Error("production_and_staging_require_https_jwks");
      }
      requireConfig("ATLAS_TENANT_ID", process.env.ATLAS_TENANT_ID);
      requireConfig("ATLAS_ORGANIZATION_ID", process.env.ATLAS_ORGANIZATION_ID);
    }
  }

  if (
    productionLike &&
    (!process.env.ATLAS_AUDIT_INTEGRITY_KEY ||
      process.env.ATLAS_AUDIT_INTEGRITY_KEY.length < 32)
  ) {
    throw new Error("ATLAS_AUDIT_INTEGRITY_KEY_must_be_at_least_32_characters");
  }
}

function syntheticPrincipal(now = new Date()): AtlasPrincipal {
  const runtime = getRuntimeInfo();
  if (runtime.dataEnvironment === "production" || runtime.dataEnvironment === "staging") {
    throw new Error("synthetic_auth_forbidden");
  }
  const expiresAt = new Date(now.getTime() + 60 * 60 * 1000);
  return {
    actorId: "synthetic-user",
    actorType: "synthetic",
    subject: "synthetic-user",
    tenantId: process.env.ATLAS_TENANT_ID?.trim() || "synthetic-tenant",
    organizationId: process.env.ATLAS_ORGANIZATION_ID?.trim() || "synthetic-organization",
    roles: ["clinician", "privacy_reviewer", "administrator"],
    purposeOfUse: "healthcare_operations",
    facilityIds: [],
    regionIds: [],
    patientIds: [],
    investigationIds: [],
    tokenId: `synthetic-${now.getTime()}`,
    issuedAt: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
    breakGlass: null,
    synthetic: true,
  };
}

function bearerToken(req: Request): string {
  const authorization = req.header("authorization") || "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match?.[1]) throw new Error("bearer_token_required");
  return match[1].trim();
}

function configuredStaticKey(): KeyObject | null {
  const pem = process.env.ATLAS_AUTH_PUBLIC_KEY?.replace(/\\n/g, "\n").trim();
  return pem ? crypto.createPublicKey(pem) : null;
}

async function fetchJwks(url: string): Promise<CachedJwks> {
  const cached = jwksCache.get(url);
  if (cached && cached.expiresAt > Date.now()) return cached;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { accept: "application/json" },
    });
    if (!response.ok) throw new Error("jwks_fetch_failed");
    const body = (await response.json()) as JwksResponse;
    const keys = new Map<string, KeyObject>();
    for (const jwk of body.keys ?? []) {
      if (
        typeof jwk.kid !== "string" ||
        jwk.kty !== "RSA" ||
        (jwk.use && jwk.use !== "sig") ||
        (jwk.alg && jwk.alg !== "RS256")
      ) {
        continue;
      }
      try {
        keys.set(
          jwk.kid,
          crypto.createPublicKey({ key: jwk as crypto.JsonWebKey, format: "jwk" }),
        );
      } catch {
        // Ignore malformed or unsupported keys; absence of the requested kid fails closed.
      }
    }
    if (keys.size === 0) throw new Error("jwks_has_no_usable_signing_keys");
    const result = { keys, expiresAt: Date.now() + 5 * 60 * 1000 };
    jwksCache.set(url, result);
    return result;
  } finally {
    clearTimeout(timeout);
  }
}

async function resolveSigningKey(kid: string | undefined): Promise<KeyObject> {
  const jwksUrl = process.env.ATLAS_AUTH_JWKS_URL?.trim();
  if (jwksUrl) {
    if (!kid) throw new Error("token_kid_required");
    const jwks = await fetchJwks(jwksUrl);
    const key = jwks.keys.get(kid);
    if (!key) {
      jwksCache.delete(jwksUrl);
      const refreshed = await fetchJwks(jwksUrl);
      const rotatedKey = refreshed.keys.get(kid);
      if (!rotatedKey) throw new Error("token_signing_key_not_found");
      return rotatedKey;
    }
    return key;
  }
  const staticKey = configuredStaticKey();
  if (!staticKey) throw new Error("token_signing_key_unavailable");
  return staticKey;
}

async function jwtPrincipal(req: Request, now = new Date()): Promise<AtlasPrincipal> {
  const parsed = parseJwt(bearerToken(req));
  const key = await resolveSigningKey(parsed.header.kid);
  const runtime = getRuntimeInfo();
  const principal = verifyParsedJwt(parsed, key, {
    issuer: requireConfig("ATLAS_AUTH_ISSUER", process.env.ATLAS_AUTH_ISSUER),
    audience: requireConfig("ATLAS_AUTH_AUDIENCE", process.env.ATLAS_AUTH_AUDIENCE),
    dataEnvironment: runtime.dataEnvironment,
    maxLifetimeSeconds: maxTokenLifetimeSeconds(),
  });
  assertPrincipalDeploymentScope(principal, runtime.dataEnvironment);
  const governed = await resolveGovernedPrincipal(principal, runtime.dataEnvironment, now);
  assertPrincipalDeploymentScope(governed, runtime.dataEnvironment);
  return governed;
}

function safeRequestId(value: string | undefined): string {
  if (value && /^[A-Za-z0-9._:-]{8,100}$/.test(value)) return value;
  return crypto.randomUUID();
}

export const atlasSecurityContext: RequestHandler = async (req, res, next) => {
  try {
    const now = new Date();
    const mode = resolveAuthMode();
    const principal =
      mode === "synthetic"
        ? syntheticPrincipal(now)
        : await jwtPrincipal(req, now);
    assertPrincipalDeploymentScope(principal, getRuntimeInfo().dataEnvironment);
    req.atlasContext = {
      requestId: safeRequestId(req.header("x-request-id")),
      correlationId: safeRequestId(req.header("x-correlation-id")),
      dataEnvironment: getRuntimeInfo().dataEnvironment,
      principal,
      authenticatedAt: now.toISOString(),
      authMode: mode,
    };
    res.setHeader("X-Request-ID", req.atlasContext.requestId);
    runLegacyArchiveRequest(req.atlasContext, next);
  } catch (error) {
    const requestId = safeRequestId(req.header("x-request-id"));
    res.setHeader("X-Request-ID", requestId);
    console.warn("[security] Authentication denied", {
      requestId,
      path: req.path,
      reason: error instanceof Error ? error.message : "authentication_failed",
    });
    res.status(401).json({
      message: "Authentication required",
      code: "ATLAS_AUTHENTICATION_REQUIRED",
      requestId,
    });
  }
};

function requireContext(req: Request): AtlasRequestContext {
  if (!req.atlasContext) throw new Error("security_context_missing");
  return req.atlasContext;
}

function hashedClientAddress(req: Request): string {
  const value = req.ip || req.socket.remoteAddress || "unknown";
  return crypto.createHash("sha256").update(value).digest("hex").slice(0, 16);
}

export function atlasRateLimit(options?: {
  limitPerMinute?: number;
  keySuffix?: string;
}): RequestHandler {
  return (req, res, next) => {
    const context = requireContext(req);
    const configured = options?.limitPerMinute ??
      Number(process.env.ATLAS_RATE_LIMIT_PER_MINUTE || 300);
    const limit = Number.isFinite(configured) ? Math.max(1, Math.trunc(configured)) : 300;
    const now = Date.now();
    const key = [
      context.principal.tenantId,
      context.principal.actorId,
      hashedClientAddress(req),
      options?.keySuffix ?? "api",
    ].join(":");
    const existing = rateBuckets.get(key);
    const bucket =
      !existing || existing.resetsAt <= now
        ? { count: 0, resetsAt: now + RATE_WINDOW_MS }
        : existing;
    bucket.count += 1;
    rateBuckets.set(key, bucket);
    res.setHeader("RateLimit-Limit", String(limit));
    res.setHeader("RateLimit-Remaining", String(Math.max(0, limit - bucket.count)));
    res.setHeader("RateLimit-Reset", String(Math.ceil(bucket.resetsAt / 1000)));
    if (bucket.count > limit) {
      res.setHeader("Retry-After", String(Math.ceil((bucket.resetsAt - now) / 1000)));
      res.status(429).json({
        message: "Rate limit exceeded",
        code: "ATLAS_RATE_LIMIT_EXCEEDED",
        requestId: context.requestId,
      });
      return;
    }
    if (rateBuckets.size > 10_000) {
      rateBuckets.forEach((candidate, bucketKey) => {
        if (candidate.resetsAt <= now) rateBuckets.delete(bucketKey);
      });
    }
    next();
  };
}

export interface PermissionMiddlewareOptions {
  allowedPurposes?: PurposeOfUse[];
  resource?: (req: Request) => ResourceScope;
  resourceType?: string;
  resourceId?: (req: Request) => string | null | undefined;
  auditMetadata?: (req: Request) => Record<string, unknown>;
}

async function persistDecision(
  context: AtlasRequestContext,
  permission: AtlasPermission,
  decision: PolicyDecision,
  consent: ConsentDecision,
  req: Request,
  options: PermissionMiddlewareOptions,
): Promise<void> {
  const resourceType = options.resourceType ?? "api_route";
  const resourceId = options.resourceId?.(req) ?? req.path;
  await db.transaction(async tx => {
    let breakGlassUseId: string | null = null;
    if (decision.allowed && decision.breakGlassUsed) {
      breakGlassUseId = await persistBreakGlassUseInTransaction(tx, context, {
        permission,
        resourceType,
        resourceId,
      });
    }
    await recordSecurityAuditInTransaction(tx, context, {
      action: permission,
      resourceType,
      resourceId,
      decision: decision.allowed ? "allow" : "deny",
      reason: decision.reason,
      metadata: {
        method: req.method,
        breakGlassUsed: decision.breakGlassUsed,
        breakGlassUseId,
        consentDecision: consent.reason,
        consentDirectiveId: consent.directiveId,
        consentSubjectRef: consent.subjectRef,
        ...(options.auditMetadata?.(req) ?? {}),
      },
    });
  });
}

export function requireAtlasPermission(
  permission: AtlasPermission,
  options: PermissionMiddlewareOptions = {},
): RequestHandler {
  return async (req: Request, res: Response, next: NextFunction) => {
    const context = requireContext(req);
    const policyInput: PolicyInput = {
      permission,
      allowedPurposes: options.allowedPurposes,
      resource: {
        tenantId: context.principal.tenantId,
        dataEnvironment: context.dataEnvironment,
        ...(options.resource?.(req) ?? {}),
      },
    };
    let decision = evaluatePolicy(context.principal, policyInput);
    let consent: ConsentDecision = {
      allowed: true,
      reason: "consent_not_evaluated_policy_denied",
      directiveId: null,
      subjectRef: policyInput.resource?.patientId
        ? `patient:${policyInput.resource.patientId}`
        : null,
    };
    if (decision.allowed) {
      try {
        consent = await evaluateConsent(
          context,
          permission,
          policyInput.resource ?? {},
        );
        if (!consent.allowed) {
          decision = {
            allowed: false,
            reason: consent.reason,
            permission,
            breakGlassUsed: false,
          };
        }
      } catch (error) {
        console.error("[security] Consent evaluation failed", {
          requestId: context.requestId,
          permission,
          error:
            error instanceof Error
              ? error.message
              : "consent_evaluation_failed",
        });
        res.status(503).json({
          message: "Consent policy unavailable",
          code: "ATLAS_CONSENT_UNAVAILABLE",
          requestId: context.requestId,
        });
        return;
      }
    }
    try {
      await persistDecision(context, permission, decision, consent, req, options);
    } catch (error) {
      console.error("[security] Mandatory audit write failed", {
        requestId: context.requestId,
        permission,
        error: error instanceof Error ? error.message : "audit_write_failed",
      });
      res.status(503).json({
        message: "Security audit unavailable",
        code: "ATLAS_AUDIT_UNAVAILABLE",
        requestId: context.requestId,
      });
      return;
    }
    if (!decision.allowed) {
      res.status(403).json({
        message: "Access denied",
        code: "ATLAS_POLICY_DENIED",
        reason: decision.reason,
        requestId: context.requestId,
      });
      return;
    }
    next();
  };
}

export function getAtlasContext(req: Request): AtlasRequestContext {
  return requireContext(req);
}
