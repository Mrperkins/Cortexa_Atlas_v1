# Atlas Command Wave 1 security and upload foundation

Status: **implemented on the Wave 1 draft branch; production activation blocked**

This checkpoint establishes the trusted boundary required before Atlas can persist
identified artifacts, expose healthcare intelligence, or support multiple organizations.
It is additive: existing case, DDx, literature, consult, outcome, signal, trajectory, and
denial-prevention features remain present. No Cortexa Copilot code or dependency boundary
is changed.

## 1. What this checkpoint provides

- server-verified JWT authentication using RS256 and a rotating JWKS;
- explicit synthetic authentication only in demo, synthetic-validation, and development;
- production and staging startup refusal when authentication or security configuration is
  unsafe;
- tenant, organization, environment, actor, role, purpose-of-use, resource-scope,
  correlation, and request context;
- active organization/tenant/principal/membership resolution on every JWT authentication,
  membership-authoritative roles/scopes/purposes, and token/principal revocation;
- RBAC/ABAC and patient-scoped consent decisions with time-limited, justified break-glass
  semantics, role-targeted notification, and independent post-use review;
- actor/tenant/address/route rate-limit budgets;
- tenant-, environment-, and audience-role-scoped SSE delivery;
- first-class Organization, Tenant, Principal, Membership, ConsentDirective, DataSource,
  CredentialRevocation, BreakGlassAccess, domain-event, outbox, projector-checkpoint,
  security-audit, and QuarantineArtifact tables;
- HMAC integrity values and database triggers preventing domain-event or audit mutation;
- atomic per-stream event sequence allocation, semantic idempotency conflict detection,
  and a transactional outbox with retry/stale-claim recovery;
- database-enforced row-level tenant/environment isolation on every current Atlas table,
  forced even for the table owner, plus production refusal for superuser/BYPASSRLS roles;
- additive, idempotent startup migrations and versioned SQL migration artifacts;
- a quarantine-first upload workflow with signature validation, malware scanning,
  derivative generation and integrity hashes, PHI screening, review, staged publication,
  retention deletion, and crash/failure recovery.

## 2. What this checkpoint does not claim

- It does not provide a production login screen or select the owner's identity provider.
- It does not support multiple active tenants in one application process. Database RLS
  now protects legacy queries, vectors, jobs, and persisted caches, but in-memory state and
  complete cross-tenant negative integration coverage still require one configured tenant
  per deployment.
- It does not certify automated text redaction as HIPAA Safe Harbor or Expert
  Determination.
- It does not automatically redact burned-in image text, DICOM headers/pixels, PDFs, or
  Office documents.
- Consent is enforced when a route resolves a patient-scoped resource. Legacy Case rows
  are not yet linked to first-class Patient records, so cohort/export/training consent
  coverage is not complete.
- It does not complete suspicious-access alerting, inbox processing, replayable
  projections, the full test matrix, or production observability.
- It does not authorize production use.

## 3. Authentication configuration

### Development and synthetic environments

When `ATLAS_AUTH_MODE` is omitted outside staging/production, Atlas uses a clearly
synthetic principal. That principal is bound to the non-production environment banner and
must never be treated as a real clinician identity.

Optional settings:

```text
ATLAS_AUTH_MODE=synthetic
ATLAS_TENANT_ID=synthetic-tenant
ATLAS_ORGANIZATION_ID=synthetic-organization
```

### Staging and production

Staging and production require:

```text
ATLAS_AUTH_MODE=jwt
ATLAS_AUTH_ISSUER=https://identity.example
ATLAS_AUTH_AUDIENCE=atlas-command
ATLAS_AUTH_JWKS_URL=https://identity.example/.well-known/jwks.json
ATLAS_ORGANIZATION_ID=<provisioned-organization>
ATLAS_TENANT_ID=<provisioned-tenant>
ATLAS_AUDIT_INTEGRITY_KEY=<at-least-32-random-characters>
ATLAS_QUARANTINE_ROOT=<absolute-private-path>
ATLAS_APPROVED_UPLOAD_ROOT=<different-absolute-private-path>
ATLAS_CLAMAV_HOST=<scanner-host>
ATLAS_CLAMAV_PORT=3310
```

The token must be RS256-signed and include:

- `iss`, `aud`, `sub`, `iat`, `exp`, and `jti`;
- `tenant_id`, `organization_id`, and `data_environment`;
- `actor_type`, `roles`, and `purpose_of_use`;
- optional facility, region, patient, and investigation scopes;
- optional signed break-glass justification and expiry.

Tokens are short-lived. The default maximum lifetime is one hour and can be reduced with
`ATLAS_MAX_TOKEN_LIFETIME_SECONDS`. JWKS caching is bounded to five minutes so normal key
rotation is recognized without a restart.

Production has no password, shared federation-key, or anonymous fallback. A matching active
Organization, Tenant, Principal, and Membership must be provisioned before a JWT can
authenticate. Membership roles are intersected with token roles, membership purposes must
include the requested purpose, and token/principal revocations are checked on every
authentication. Identity-provider provisioning remains an owner action.

## 4. Transitional tenant rule

The migration adds `tenant_id` and `data_environment` to every current Atlas table and all
new foundation records. It deliberately labels pre-existing records
`legacy-unclassified`/`development` rather than silently relabeling them as production.

Every application and listener connection receives validated PostgreSQL settings for the
configured tenant, organization, and environment. Forced row-level policies apply those
settings to all legacy and canonical tables. Staging or production also refuses a database
role with superuser or `BYPASSRLS`, and startup fails when legacy rows cannot be safely
classified for the configured deployment.

The migration is available at:

```text
migrations/0001_atlas_command_foundation.sql
migrations/0002_atlas_command_governance.sql
migrations/0003_atlas_command_clinical_core.sql
```

The server applies the same idempotent foundation through
`server/db/command-foundation.ts`, `server/db/command-governance.ts`, and
`server/db/command-clinical-core.ts` for existing deployment compatibility. The third
migration is documented in
[`WAVE_1_CANONICAL_COMMAND_FOUNDATION.md`](./WAVE_1_CANONICAL_COMMAND_FOUNDATION.md).
Operational migration roles must set the three documented `atlas.*` session settings
before querying protected tables after migration.

## 5. Upload lifecycle

1. Multer receives bytes in bounded memory; it does not persist to the former public
   `uploads/` directory.
2. Atlas validates the actual file signature against the declared MIME type.
3. Active PDF content and the EICAR test signature are rejected.
4. Production/staging bytes are streamed to ClamAV before local persistence.
5. Clean bytes enter a private, tenant-hashed quarantine directory with `0700` directories
   and `0600` files.
6. Atlas generates a review derivative when it can do so safely.
7. The uploader or an authorized privacy reviewer can inspect the derivative, never the
   original.
8. A privacy reviewer records a justification and approval/rejection decision.
9. Only an approved derivative can enter publication.
10. Publication records an immutable staged transition, copies the derivative to a
    separate private root, verifies its SHA-256 digest, and only then deletes the
    quarantined original.
11. Unpublished artifacts are deleted after the configured retention period and the
    deletion is evented and audited.
12. A crash or filesystem/database failure leaves an explicit `publishing`, `deleting`,
    `recovering`, or `recovery_required` state; a compare-and-set recovery worker resumes
    idempotently without exposing the original.

Every lifecycle transition commits its canonical event in the same database transaction.
Every event creates an outbox record in that transaction. Every authorization decision
writes an immutable security audit record. API responses expose artifact IDs and state,
not local filesystem paths.

## 6. Format policy

| Format | Quarantine | Automated candidate | Publication requirement |
|---|---:|---:|---|
| UTF-8 text/CSV | Yes | Deterministic PHI-redacted text | Human approval |
| JPEG/PNG/GIF/WebP/BMP/TIFF | Yes | First-frame PNG with metadata stripped | Visual PHI review and approval |
| PDF | Yes | No automatic derivative | Human-supplied safe PDF/image/text derivative and approval |
| Word/DOCX | Yes | No automatic derivative | Human-supplied safe PDF/image/text derivative and approval |
| DICOM | Yes | No automatic derivative | Human-supplied safe image/text derivative and approval |

Automated redaction findings contain categories and counts, not the detected identifier
values. Unknown or unsupported signatures fail closed.

## 7. Upload API

- `POST /api/uploads` — quarantine one or more files.
- `GET /api/uploads/:id` — authorized metadata only.
- `GET /api/uploads/:id/preview` — authorized review derivative only.
- `POST /api/uploads/:id/derivative` — privacy-reviewer replacement derivative.
- `POST /api/uploads/:id/review` — recorded human decision and justification.
- `POST /api/uploads/:id/publish` — publish an approved derivative and delete the original.
- `GET /api/uploads/:id/derivative` — authorized published derivative.

Governance operations:

- `POST /api/administration/credential-revocations` — revoke a token or principal.
- `POST /api/administration/consent-directives` — record a versioned consent decision.
- `GET /api/administration/break-glass` — list post-use review work.
- `POST /api/administration/break-glass/:id/review` — complete independent review.

The former filename-based original download behavior is intentionally removed because it
violated the governing privacy boundary. Existing DDx upload UI remains available but now
shows `REVIEW REQUIRED`; unapproved artifacts are not attached to a shared case.

## 8. Verification

Dependency-free checks:

```text
npm run test:truth
npm run test:security
npm run test:governance
npm run test:uploads
npm run test:command
npm run test:safety
```

The security and governance proofs verify signed-token acceptance,
tamper/expiry/environment rejection, tenant/purpose/scope denials, consent decisions,
break-glass behavior, safe PostgreSQL scope settings, forced-RLS declarations,
idempotency/outbox structure, route regression guards, schema/migration parity, and
immutable-table declarations.

The upload proof verifies filename safety, signature/MIME mismatch rejection, synthetic PHI
redaction, active unsafe-path regression guards, and malware test-signature rejection.

These are foundation proofs. PostgreSQL migration/RLS/fault-injection tests, ClamAV
contract tests, browser tests, cross-tenant negative tests, accessibility, load, disaster
recovery, green evidence from the newly blocking full repository typecheck, and the
remaining assurance matrix remain Wave 1 gates.
