import crypto, { type KeyObject } from "crypto";
import {
  ATLAS_ROLES,
  PURPOSES_OF_USE,
  type AtlasPrincipal,
  type AtlasRole,
  type PurposeOfUse,
} from "../../shared/security.ts";
import type { DataEnvironment } from "../../shared/runtime.ts";

export interface JwtHeader {
  alg: string;
  kid?: string;
  typ?: string;
}

export interface AtlasJwtClaims {
  iss: string;
  aud: string | string[];
  sub: string;
  exp: number;
  iat: number;
  nbf?: number;
  jti: string;
  tenant_id: string;
  organization_id: string;
  data_environment: DataEnvironment;
  actor_id?: string;
  actor_type?: "human" | "service";
  roles: string[];
  purpose_of_use: string;
  facility_ids?: string[];
  region_ids?: string[];
  patient_ids?: string[];
  investigation_ids?: string[];
  break_glass?: {
    justification?: string;
    expires_at?: string;
  };
}

export interface ParsedJwt {
  header: JwtHeader;
  claims: AtlasJwtClaims;
  signingInput: string;
  signature: Buffer;
}

export interface VerifyJwtOptions {
  issuer: string;
  audience: string;
  dataEnvironment?: DataEnvironment;
  now?: Date;
  clockSkewSeconds?: number;
  maxLifetimeSeconds?: number;
}

function decodeJson<T>(segment: string, label: string): T {
  try {
    return JSON.parse(Buffer.from(segment, "base64url").toString("utf8")) as T;
  } catch {
    throw new Error(`invalid_${label}`);
  }
}

function cleanStringArray(value: unknown, maxItems = 200): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((entry): entry is string => typeof entry === "string")
    .map(entry => entry.trim())
    .filter(Boolean)
    .slice(0, maxItems);
}

export function parseJwt(token: string): ParsedJwt {
  const parts = token.split(".");
  if (parts.length !== 3 || parts.some(part => !part)) {
    throw new Error("invalid_token_format");
  }

  const header = decodeJson<JwtHeader>(parts[0], "token_header");
  const claims = decodeJson<AtlasJwtClaims>(parts[1], "token_claims");
  if (header.alg !== "RS256") throw new Error("unsupported_token_algorithm");
  if (header.typ && header.typ !== "JWT") throw new Error("invalid_token_type");

  let signature: Buffer;
  try {
    signature = Buffer.from(parts[2], "base64url");
  } catch {
    throw new Error("invalid_token_signature");
  }

  return {
    header,
    claims,
    signingInput: `${parts[0]}.${parts[1]}`,
    signature,
  };
}

function audienceMatches(actual: string | string[], expected: string): boolean {
  return Array.isArray(actual) ? actual.includes(expected) : actual === expected;
}

function requireClaim(value: unknown, name: string): string {
  if (typeof value !== "string" || !value.trim()) throw new Error(`missing_${name}`);
  return value.trim();
}

export function validateJwtClaims(
  claims: AtlasJwtClaims,
  options: VerifyJwtOptions,
): AtlasPrincipal {
  const nowSeconds = Math.floor((options.now ?? new Date()).getTime() / 1000);
  const skew = options.clockSkewSeconds ?? 60;
  const maxLifetime = options.maxLifetimeSeconds ?? 3600;

  if (!Number.isFinite(maxLifetime) || maxLifetime < 60 || maxLifetime > 86_400) {
    throw new Error("invalid_maximum_token_lifetime");
  }
  if (claims.iss !== options.issuer) throw new Error("invalid_token_issuer");
  if (!audienceMatches(claims.aud, options.audience)) {
    throw new Error("invalid_token_audience");
  }
  if (options.dataEnvironment && claims.data_environment !== options.dataEnvironment) {
    throw new Error("cross_environment_token_denied");
  }
  if (!Number.isFinite(claims.exp) || claims.exp <= nowSeconds - skew) {
    throw new Error("token_expired");
  }
  if (!Number.isFinite(claims.iat) || claims.iat > nowSeconds + skew) {
    throw new Error("invalid_token_issued_at");
  }
  if (claims.exp <= claims.iat) throw new Error("invalid_token_time_range");
  if (claims.nbf !== undefined && claims.nbf > nowSeconds + skew) {
    throw new Error("token_not_yet_valid");
  }
  if (claims.exp - claims.iat > maxLifetime) {
    throw new Error("token_lifetime_exceeds_policy");
  }
  if (
    claims.actor_type !== undefined &&
    claims.actor_type !== "human" &&
    claims.actor_type !== "service"
  ) {
    throw new Error("invalid_actor_type");
  }

  const roles = cleanStringArray(claims.roles)
    .filter((role): role is AtlasRole => ATLAS_ROLES.includes(role as AtlasRole));
  if (roles.length === 0) throw new Error("token_has_no_valid_roles");

  const purpose = requireClaim(claims.purpose_of_use, "purpose_of_use");
  if (!PURPOSES_OF_USE.includes(purpose as PurposeOfUse)) {
    throw new Error("invalid_purpose_of_use");
  }

  const breakGlass =
    claims.break_glass?.justification && claims.break_glass?.expires_at
      ? {
          justification: claims.break_glass.justification.trim(),
          expiresAt: claims.break_glass.expires_at,
        }
      : null;

  return {
    actorId: requireClaim(claims.actor_id ?? claims.sub, "actor_id"),
    actorType: claims.actor_type === "service" ? "service" : "human",
    subject: requireClaim(claims.sub, "subject"),
    tenantId: requireClaim(claims.tenant_id, "tenant_id"),
    organizationId: requireClaim(claims.organization_id, "organization_id"),
    roles,
    purposeOfUse: purpose as PurposeOfUse,
    facilityIds: cleanStringArray(claims.facility_ids),
    regionIds: cleanStringArray(claims.region_ids),
    patientIds: cleanStringArray(claims.patient_ids),
    investigationIds: cleanStringArray(claims.investigation_ids),
    tokenId: requireClaim(claims.jti, "token_id"),
    issuedAt: new Date(claims.iat * 1000).toISOString(),
    expiresAt: new Date(claims.exp * 1000).toISOString(),
    breakGlass,
    synthetic: false,
  };
}

export function verifyParsedJwt(
  parsed: ParsedJwt,
  key: crypto.KeyLike | KeyObject,
  options: VerifyJwtOptions,
): AtlasPrincipal {
  const valid = crypto.verify(
    "RSA-SHA256",
    Buffer.from(parsed.signingInput, "utf8"),
    key,
    parsed.signature,
  );
  if (!valid) throw new Error("invalid_token_signature");
  return validateJwtClaims(parsed.claims, options);
}

export function verifyJwt(
  token: string,
  key: crypto.KeyLike | KeyObject,
  options: VerifyJwtOptions,
): AtlasPrincipal {
  return verifyParsedJwt(parseJwt(token), key, options);
}
