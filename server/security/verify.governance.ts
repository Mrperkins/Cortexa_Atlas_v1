import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { decideConsentPolicy } from "./consent-policy.ts";
import {
  getDeploymentScope,
  postgresScopeOptions,
} from "./deployment-scope.ts";

assert.deepEqual(
  decideConsentPolicy({
    directive: null,
    subjectRef: "patient:example",
    purposeOfUse: "treatment",
    permission: "case:read",
  }),
  {
    allowed: true,
    reason: "consent_absent_legal_basis_applies",
    directiveId: null,
    subjectRef: "patient:example",
  },
);
assert.equal(
  decideConsentPolicy({
    directive: null,
    subjectRef: "patient:example",
    purposeOfUse: "research",
    permission: "case:read",
  }).reason,
  "explicit_consent_required",
);
assert.equal(
  decideConsentPolicy({
    directive: {
      id: "consent-1",
      subjectRef: "patient:example",
      status: "denied",
      purposes: ["treatment"],
      permittedUses: ["case:read"],
    },
    subjectRef: "patient:example",
    purposeOfUse: "treatment",
    permission: "case:read",
  }).reason,
  "consent_denied",
);
assert.equal(
  decideConsentPolicy({
    directive: {
      id: "consent-2",
      subjectRef: "patient:example",
      status: "active",
      purposes: ["research"],
      permittedUses: ["case:read"],
    },
    subjectRef: "patient:example",
    purposeOfUse: "research",
    permission: "case:read",
  }).allowed,
  true,
);
assert.equal(
  decideConsentPolicy({
    directive: {
      id: "consent-3",
      subjectRef: "patient:example",
      status: "active",
      purposes: ["research"],
      permittedUses: ["signal:read"],
    },
    subjectRef: "patient:example",
    purposeOfUse: "research",
    permission: "case:read",
  }).reason,
  "consent_use_not_permitted",
);

const priorEnvironment = {
  tenant: process.env.ATLAS_TENANT_ID,
  organization: process.env.ATLAS_ORGANIZATION_ID,
  data: process.env.ATLAS_DATA_ENVIRONMENT,
  node: process.env.NODE_ENV,
  pgOptions: process.env.PGOPTIONS,
};
try {
  process.env.ATLAS_TENANT_ID = "tenant-test";
  process.env.ATLAS_ORGANIZATION_ID = "organization-test";
  process.env.ATLAS_DATA_ENVIRONMENT = "synthetic_validation";
  process.env.NODE_ENV = "test";
  delete process.env.PGOPTIONS;
  assert.deepEqual(getDeploymentScope(), {
    tenantId: "tenant-test",
    organizationId: "organization-test",
    dataEnvironment: "synthetic_validation",
    productionLike: false,
  });
  const options = postgresScopeOptions();
  assert.match(options, /atlas\.tenant_id=tenant-test/);
  assert.match(options, /atlas\.organization_id=organization-test/);
  assert.match(options, /atlas\.data_environment=synthetic_validation/);
  process.env.ATLAS_TENANT_ID = "unsafe tenant";
  assert.throws(() => postgresScopeOptions(), /unsupported_characters/);
} finally {
  const restore = (name: string, value: string | undefined) => {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  };
  restore("ATLAS_TENANT_ID", priorEnvironment.tenant);
  restore("ATLAS_ORGANIZATION_ID", priorEnvironment.organization);
  restore("ATLAS_DATA_ENVIRONMENT", priorEnvironment.data);
  restore("NODE_ENV", priorEnvironment.node);
  restore("PGOPTIONS", priorEnvironment.pgOptions);
}

const migration = readFileSync(
  new URL("../../migrations/0002_atlas_command_governance.sql", import.meta.url),
  "utf8",
);
for (const table of [
  "credential_revocations",
  "break_glass_access",
  "event_outbox",
  "event_projector_checkpoints",
]) {
  assert.match(migration, new RegExp(`CREATE TABLE IF NOT EXISTS ${table}`));
}
assert.match(migration, /FORCE ROW LEVEL SECURITY/);
assert.match(migration, /current_setting\('atlas\.tenant_id', true\)/);
assert.match(migration, /current_setting\('atlas\.data_environment', true\)/);
assert.match(migration, /current_setting\('atlas\.organization_id', true\)/);

const startupGovernance = readFileSync(
  new URL("../db/command-governance.ts", import.meta.url),
  "utf8",
);
assert.match(startupGovernance, /production_database_role_must_not_bypass_rls/);
assert.match(startupGovernance, /FORCE ROW LEVEL SECURITY/);

const audit = readFileSync(new URL("./audit.ts", import.meta.url), "utf8");
assert.match(audit, /pg_advisory_xact_lock/);
assert.match(audit, /event_idempotency_conflict/);
assert.match(audit, /eventOutboxTable/);
assert.match(audit, /appendDomainEventInTransaction/);

const outbox = readFileSync(
  new URL("../events/outbox.ts", import.meta.url),
  "utf8",
);
assert.match(outbox, /FOR UPDATE SKIP LOCKED/);
assert.match(outbox, /status = 'delivered'/);
assert.match(outbox, /status = 'failed'/);

const auth = readFileSync(new URL("./auth.ts", import.meta.url), "utf8");
assert.match(auth, /resolveGovernedPrincipal/);
assert.match(auth, /evaluateConsent/);
assert.match(auth, /persistBreakGlassUseInTransaction/);

const routes = readFileSync(new URL("../routes.ts", import.meta.url), "utf8");
assert.match(routes, /\/api\/administration\/credential-revocations/);
assert.match(routes, /\/api\/administration\/consent-directives/);
assert.match(routes, /\/api\/administration\/break-glass/);

console.log("governance-and-outbox proof passed");
