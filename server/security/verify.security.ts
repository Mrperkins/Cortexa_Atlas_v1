import assert from "node:assert/strict";
import crypto from "node:crypto";
import { readFileSync } from "node:fs";
import { evaluatePolicy, type AtlasPrincipal } from "../../shared/security.ts";
import { verifyJwt } from "./token.ts";

function encode(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function signToken(
  privateKey: crypto.KeyObject,
  overrides: Record<string, unknown> = {},
): string {
  const now = Math.floor(Date.now() / 1000);
  const header = encode({ alg: "RS256", typ: "JWT", kid: "test-key" });
  const payload = encode({
    iss: "https://identity.example.test",
    aud: "atlas-command",
    sub: "clinician-1",
    exp: now + 600,
    iat: now,
    jti: crypto.randomUUID(),
    tenant_id: "tenant-a",
    organization_id: "org-a",
    data_environment: "development",
    actor_type: "human",
    roles: ["clinician"],
    purpose_of_use: "treatment",
    ...overrides,
  });
  const input = `${header}.${payload}`;
  const signature = crypto.sign("RSA-SHA256", Buffer.from(input), privateKey);
  return `${input}.${signature.toString("base64url")}`;
}

const { privateKey, publicKey } = crypto.generateKeyPairSync("rsa", {
  modulusLength: 2048,
});
const options = {
  issuer: "https://identity.example.test",
  audience: "atlas-command",
  dataEnvironment: "development" as const,
  maxLifetimeSeconds: 3600,
};

const principal = verifyJwt(signToken(privateKey), publicKey, options);
assert.equal(principal.actorId, "clinician-1");
assert.equal(principal.tenantId, "tenant-a");
assert.deepEqual(principal.roles, ["clinician"]);

const signed = signToken(privateKey);
const signedParts = signed.split(".");
const tamperedClaims = JSON.parse(
  Buffer.from(signedParts[1], "base64url").toString("utf8"),
);
tamperedClaims.sub = "attacker";
const tampered = `${signedParts[0]}.${encode(tamperedClaims)}.${signedParts[2]}`;
assert.throws(() => verifyJwt(tampered, publicKey, options));
assert.throws(() =>
  verifyJwt(signToken(privateKey, { exp: 1, iat: 1 }), publicKey, options),
);
const nowSeconds = Math.floor(Date.now() / 1000);
assert.throws(() =>
  verifyJwt(
    signToken(privateKey, { exp: nowSeconds + 60, iat: nowSeconds + 60 }),
    publicKey,
    options,
  ),
);
assert.throws(() =>
  verifyJwt(
    signToken(privateKey, { actor_type: "unknown_actor" }),
    publicKey,
    options,
  ),
);
assert.throws(() =>
  verifyJwt(
    signToken(privateKey, { data_environment: "production" }),
    publicKey,
    options,
  ),
);

const basePrincipal: AtlasPrincipal = {
  actorId: "clinician-1",
  actorType: "human",
  subject: "clinician-1",
  tenantId: "tenant-a",
  organizationId: "org-a",
  roles: ["clinician"],
  purposeOfUse: "treatment",
  facilityIds: ["facility-a"],
  regionIds: [],
  patientIds: ["patient-a"],
  investigationIds: [],
  tokenId: "token-a",
  issuedAt: new Date().toISOString(),
  expiresAt: new Date(Date.now() + 60_000).toISOString(),
  breakGlass: null,
  synthetic: false,
};

assert.equal(
  evaluatePolicy(basePrincipal, {
    permission: "case:read",
    resource: { tenantId: "tenant-a", patientId: "patient-a" },
  }).allowed,
  true,
);
assert.equal(
  evaluatePolicy(basePrincipal, {
    permission: "case:read",
    resource: { tenantId: "tenant-b" },
  }).reason,
  "cross_tenant_access_denied",
);
assert.equal(
  evaluatePolicy(basePrincipal, {
    permission: "case:read",
    allowedPurposes: ["research"],
  }).reason,
  "purpose_of_use_not_permitted",
);
assert.equal(
  evaluatePolicy(basePrincipal, {
    permission: "case:read",
    resource: { patientId: "patient-b" },
  }).reason,
  "resource_scope_denied",
);

for (const restrictedRole of ["patient", "public_health", "researcher"] as const) {
  assert.equal(
    evaluatePolicy(
      {
        ...basePrincipal,
        roles: [restrictedRole],
        purposeOfUse:
          restrictedRole === "patient"
            ? "patient_access"
            : restrictedRole === "public_health"
              ? "public_health"
              : "research",
      },
      { permission: "case:read" },
    ).reason,
    "role_does_not_grant_permission",
  );
}

assert.equal(
  evaluatePolicy(
    {
      ...basePrincipal,
      roles: ["patient"],
      purposeOfUse: "patient_access",
      patientIds: [],
    },
    {
      permission: "patient:read",
      resource: { patientId: "patient-a" },
    },
  ).reason,
  "patient_self_scope_required",
);

const breakGlassPrincipal: AtlasPrincipal = {
  ...basePrincipal,
  breakGlass: {
    justification: "Immediate patient safety review is required",
    expiresAt: new Date(Date.now() + 60_000).toISOString(),
  },
};
const breakGlassDecision = evaluatePolicy(breakGlassPrincipal, {
  permission: "case:read",
  resource: { patientId: "patient-b" },
});
assert.equal(breakGlassDecision.allowed, true);
assert.equal(breakGlassDecision.breakGlassUsed, true);

const routesSource = readFileSync(new URL("../routes.ts", import.meta.url), "utf8");
assert.match(routesSource, /atlasSecurityContext/);
assert.match(routesSource, /requireAtlasPermission/);
assert.doesNotMatch(routesSource, /ATLAS_REQUIRE_AUTH/);
assert.doesNotMatch(routesSource, /x-cortexa-network-key/i);
assert.doesNotMatch(routesSource, /multer\.diskStorage/);

const schemaSource = readFileSync(
  new URL("../../shared/schema.ts", import.meta.url),
  "utf8",
);
for (const table of [
  "organizations",
  "tenants",
  "principals",
  "tenant_memberships",
  "consent_directives",
  "data_sources",
  "event_stream_heads",
  "domain_events",
  "security_audit_events",
  "quarantine_artifacts",
]) {
  assert.match(schemaSource, new RegExp(`"${table}"`));
}

const migrationSource = readFileSync(
  new URL("../../migrations/0001_atlas_command_foundation.sql", import.meta.url),
  "utf8",
);
for (const table of [
  "organizations",
  "tenants",
  "principals",
  "tenant_memberships",
  "consent_directives",
  "data_sources",
  "event_stream_heads",
  "domain_events",
  "security_audit_events",
  "quarantine_artifacts",
]) {
  assert.match(migrationSource, new RegExp(`CREATE TABLE IF NOT EXISTS ${table}`));
  const tableDefinition = migrationSource.match(
    new RegExp(`CREATE TABLE IF NOT EXISTS ${table} \\(([\\s\\S]*?)\\n\\);`),
  )?.[1];
  assert.ok(tableDefinition, `${table} definition should be present`);
  assert.match(
    tableDefinition,
    /\bdata_environment\b/,
    `${table} should carry explicit data_environment`,
  );
}
assert.match(migrationSource, /trg_domain_events_immutable/);
assert.match(migrationSource, /trg_security_audit_events_immutable/);
assert.match(migrationSource, /legacy-unclassified/);

const startupMigrationSource = readFileSync(
  new URL("../db/command-foundation.ts", import.meta.url),
  "utf8",
);
assert.match(startupMigrationSource, /runtime\.dataEnvironment/);
assert.doesNotMatch(
  startupMigrationSource,
  /data_environment <> 'production'/,
);

console.log("security-foundation proof passed");
