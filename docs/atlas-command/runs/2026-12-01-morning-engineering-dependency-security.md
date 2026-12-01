# December 1, 2026 morning engineering — dependency security

Status: material security blocker removal verified at exact code head; independent security/review pending. PR #7 remains draft, unmerged, no clinical or production activation.

Starting integration: `69a53859343e06ef27d4080465f65b51d4a0520e`; main: `9642dbbeb7831a04f685e253a9df99e001485f42`; durable CAS lease: `cf83126f3f86b869dc140f50ff7facea4d69a0d4`. Copilot `3742cb862f636a8818e386775de4bd58c581447d` untouched. Source materialization matched 432 remote Git blobs; binary/reference assets excluded. Shell Git authentication actually failed exit128 (username unavailable); authenticated connector used. Current master Library file and governing repository documents, full execution plan and latest night audit read before work.

## Prework objective and acceptance

IDs: BASE-02.dependency_security_remediation, BASE-04, REL-02, REL-03, AUDIT-20261130-DEPENDENCY-01. Dependency-free BASE-02 technical remediation preserves original REL prerequisites.

Patched locked dependencies and compatible schema/ORM/runtime integration remove flagged vulnerable graph without losing legacy DTO/event hash/replay, source/Place/case policy or UI behavior. Enforce dependency advisory gate; test actual parser/identifier/proxy boundaries and preserved contracts. No live-source,clinical or production activation.

Prerequisites:

- Currentmain9642dbb/integration69a5385/sole draftPR7, lease null; all governing documents and master plan read; newest auditbe37ed4.
- Exact-headCI46560641606 all5jobs/every step success;432fresh source blob hashes match remote.
- Concrete audit scan repro:15full/13production graph entries including critical/high; current lock unchanged from prior audit. Technical security repair under original parents, not fullREL acceptance.

Changed surfaces:

- `.github/workflows/ci.yml`
- `package-lock.json`
- `package.json`
- `scripts/verify-place-drafts-postgres.mjs`
- `scripts/verify-place-evidence-postgres.mjs`
- `scripts/verify-source-normalization-receipts-postgres.mjs`
- `scripts/verify-source-world-snapshots-postgres.mjs`
- `server/command/contracts.ts`
- `server/command/wave3-routes.ts`
- `shared/command.ts`
- `shared/continuous-workflow.ts`
- `shared/longitudinal-enterprise.ts`
- `scripts/fixtures/dependency-compatibility-v1.json`
- `scripts/fixtures/postgres-errors.mjs`
- `scripts/verify-dependency-compatibility.mjs`
- `scripts/verify-dependency-security.mjs`

Required tests: Reproduce baseline full/production audit; preserve representative pre-upgrade schema outputs/hashes/DTO and failure semantics. Actual patched identifier delimiter escaping, safe proxy trust/input behavior, bounded validation/middleware failure paths, relevant image/map/UI compatibility where dependencies change. 39existing behavioral/API/SSR/check/safety/normalbuild/package commands plus actual23SQL migration/replay/RLS/session/worker/source/Place cases; exact-head5jobCI and full/production registry audit. Available browser/staging checks or explicit absence; no fabricated public import/source health.

Definition of done: Concrete security finding triaged/remediated with unchanged original86IDs/dependencies/acceptance/12packages, meaningful before/after behavior and exact-head checks. Persist code/tests/backlog/originalgap/run, release CAS lease, keep draft/review/activation gates. Count material blocker removal, not dependency/commit churn as multiple product capabilities.

## Functional delta and migration

Audit AUDIT-20261130-DEPENDENCY-01 reproduced: full locked graph 15 advisories (1 critical,11 high,3 moderate), production graph13 (1 critical,10 high,2 moderate). Both final registry scans exit0 with zero advisories at scan time. This is bounded registry evidence, not an application exploit or independent security acceptance.

Patched compression/multer/sharp/Drizzle/Zod and vulnerable transitives; explicit patched d3-color and postcss-selector-parser overrides. CI now executes dependency compatibility/security suites and complete locked-graph npm audit with moderate threshold.

Zod4 explicit record key/value and prefault preserve Zod3 nested-input defaults. Golden corpus contains28 actual pre-upgrade parse outputs and fingerprints from starting SHA; not regenerated in CI. Existing source, Place, case DTOs, zero values, legacy boundary absence and nested defaults remain compatible. No physical DDL, data backfill or immutable event rewrite; shared/schema.ts unchanged.

New actual dependency tests exercise SQL identifier escaping, unsafe mapped proxy-prefix rejection, bounded constrained-array validation, compression/body parser and multipart malformed/oversize/recovery paths, sharp synthetic PNG decoding/malformed rejection, and d3-color plus actual react-simple-maps SVG SSR. No application exploit claimed.

Initial migration checks caught7 nested-default type errors and a pinned vulnerable CSS parser; corrected before final matrix. First SQL run19/23: four legacy assertions expected top-level PG errors, while patched Drizzle wraps actual SQLSTATE55P03 in cause. Bounded, cycle-safe exact55P03 predicate rejects wrong codes/message-only/cycles; actual locks, concurrency, RLS and rollback assertions retained. Fresh complete rerun23/23 passes.

## Actual execution

Node22.23.5/npm10.9.4, TZ America/Chicago. Clean npm ci470 packages passed. Local41/41 commands and fresh disposable23/23 SQL suites passed. Local PostgreSQL17.12/PostGIS3.5.2/pgvector0.8.0; exact-head CI separately uses16/3.4. Three owned synthetic databases only; server stopped after tests. Logs/proof-line hashes and exact database flags are in adjacent JSON.

The actual react-simple-maps SVG assertion was added after the41-command matrix; final targeted dependency-security command was rerun and passed. Exact-head CI ran all final bytes and passed. No browser pass inferred from SSR/HTTP.

### local-results.json

| Actual command | Exit | Seconds | Database |
|---|---:|---:|---|
| `npm run test:dependency-compatibility` | 0 | 1.24 | synthetic process / loopback |
| `npm run test:dependency-security` | 0 | 1.25 | synthetic process / loopback |
| `npm run test:ddx-embedding-handlers` | 0 | 1.33 | synthetic process / loopback |
| `npm run test:retrieval-ui` | 0 | 0.33 | synthetic process / loopback |
| `node --experimental-strip-types scripts/verify-ddx-stream-lifecycle.mjs` | 0 | 0.71 | synthetic process / loopback |
| `node --experimental-strip-types scripts/verify-audited-trust.mjs` | 0 | 1.41 | synthetic process / loopback |
| `node --experimental-strip-types scripts/verify-reputation-time.mjs` | 0 | 0.96 | synthetic process / loopback |
| `node --import tsx scripts/verify-outcome-attribution.mjs` | 0 | 1.51 | synthetic process / loopback |
| `node --import tsx scripts/verify-clinician-actor-links.mjs` | 0 | 1.66 | synthetic process / loopback |
| `node --import tsx scripts/verify-contribution-usefulness.mjs` | 0 | 1.58 | synthetic process / loopback |
| `node --import tsx scripts/verify-reputation-reconciliation.mjs` | 0 | 1.35 | synthetic process / loopback |
| `node --experimental-strip-types scripts/verify-embedding-corpus.mjs` | 0 | 0.77 | synthetic process / loopback |
| `node --import tsx scripts/verify-world-evidence.mjs` | 0 | 1.06 | synthetic process / loopback |
| `node --import tsx scripts/verify-world-drafts.mjs` | 0 | 1.74 | synthetic process / loopback |
| `node --import tsx scripts/verify-world-references.mjs` | 0 | 1.95 | synthetic process / loopback |
| `node --import tsx scripts/verify-source-manifests.mjs` | 0 | 1.88 | synthetic process / loopback |
| `node --import tsx scripts/verify-source-normalization.mjs` | 0 | 1.67 | synthetic process / loopback |
| `node --import tsx scripts/verify-source-normalization-receipts.mjs` | 0 | 1.72 | synthetic process / loopback |
| `node --import tsx scripts/verify-source-worker.mjs` | 0 | 1.94 | synthetic process / loopback |
| `node --import tsx scripts/verify-source-world-snapshots.mjs` | 0 | 1.98 | synthetic process / loopback |
| `node --import tsx scripts/verify-place-drafts.mjs` | 0 | 2.08 | synthetic process / loopback |
| `node --import tsx scripts/verify-place-evidence.mjs` | 0 | 1.92 | synthetic process / loopback |
| `node --import tsx scripts/verify-region-boundaries.mjs` | 0 | 1.58 | synthetic process / loopback |
| `node --import tsx scripts/verify-place-boundaries.mjs` | 0 | 1.91 | synthetic process / loopback |
| `node --import tsx scripts/verify-source-import.mjs` | 0 | 1.03 | synthetic process / loopback |
| `node --import tsx scripts/verify-source-provenance.mjs` | 0 | 1.05 | synthetic process / loopback |
| `node --import tsx scripts/verify-model-policy.mjs` | 0 | 1.12 | synthetic process / loopback |
| `node --import tsx scripts/verify-realtime-policy.mjs` | 0 | 1.09 | synthetic process / loopback |
| `node --import tsx scripts/verify-realtime-http.mjs` | 0 | 2.79 | synthetic process / loopback |
| `node --import tsx scripts/verify-legacy-archive.mjs` | 0 | 2.26 | synthetic process / loopback |
| `node --import tsx scripts/verify-legacy-derived.mjs` | 0 | 1.99 | synthetic process / loopback |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-startup-repro.mjs` | 0 | 0.44 | synthetic process / loopback |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-retrieval-repro.mjs` | 0 | 0.68 | synthetic process / loopback |
| `npm run test:command:contracts` | 0 | 0.28 | synthetic process / loopback |
| `npm run test:wave2` | 0 | 0.29 | synthetic process / loopback |
| `npm run test:wave3` | 0 | 0.27 | synthetic process / loopback |
| `node scripts/verify-capability-contract.mjs` | 0 | 0.12 | synthetic process / loopback |
| `npm run check` | 0 | 2.73 | synthetic process / loopback |
| `npm run test:safety` | 0 | 3.13 | synthetic process / loopback |
| `npm run build` | 0 | 5.73 | synthetic process / loopback |
| `node --experimental-strip-types scripts/verify-packaged-migrations.mjs` | 0 | 0.13 | synthetic process / loopback |

### sql-results.json

| Actual command | Exit | Seconds | Database |
|---|---:|---:|---|
| `node --experimental-strip-types scripts/verify-embedding-postgres.mjs` | 0 | 0.19 | atlas_embedding_test |
| `node --import tsx scripts/verify-source-import-postgres.mjs` | 0 | 1.92 | atlas_embedding_test |
| `node --import tsx scripts/verify-source-import-atomic-postgres.mjs` | 0 | 1.86 | atlas_embedding_test |
| `node --import tsx scripts/verify-source-provenance-postgres.mjs` | 0 | 0.74 | atlas_embedding_test |
| `node --import tsx scripts/verify-legacy-archive-postgres.mjs` | 0 | 2.15 | atlas_embedding_test |
| `node --import tsx scripts/verify-legacy-derived-postgres.mjs` | 0 | 1.91 | atlas_embedding_test |
| `npm run test:wave2:postgis` | 0 | 0.31 | atlas_wave2 |
| `node --import tsx scripts/verify-generated-alerts-postgres.mjs` | 0 | 1.78 | atlas_wave2 |
| `node --experimental-strip-types scripts/verify-reputation-postgres.mjs` | 0 | 0.94 | atlas_wave2 |
| `node --experimental-strip-types scripts/verify-outcome-attribution-postgres.mjs` | 0 | 0.89 | atlas_wave2 |
| `node --experimental-strip-types scripts/verify-clinician-actor-links-postgres.mjs` | 0 | 1.18 | atlas_wave2 |
| `node --experimental-strip-types scripts/verify-world-drafts-postgres.mjs` | 0 | 1.3 | atlas_wave2 |
| `node --experimental-strip-types scripts/verify-source-manifests-postgres.mjs` | 0 | 1.38 | atlas_wave2 |
| `node --experimental-strip-types scripts/verify-source-normalization-receipts-postgres.mjs` | 0 | 1.77 | atlas_wave2 |
| `node --experimental-strip-types scripts/verify-source-worker-postgres.mjs` | 0 | 13.11 | atlas_wave2 |
| `node --experimental-strip-types scripts/verify-source-world-snapshots-postgres.mjs` | 0 | 1.73 | atlas_wave2 |
| `node --experimental-strip-types scripts/verify-place-drafts-postgres.mjs` | 0 | 2.68 | atlas_wave2 |
| `node --experimental-strip-types scripts/verify-place-evidence-postgres.mjs` | 0 | 2.92 | atlas_wave2 |
| `node --experimental-strip-types scripts/verify-region-boundaries-postgres.mjs` | 0 | 1.51 | atlas_wave2 |
| `node --experimental-strip-types scripts/verify-place-boundaries-postgres.mjs` | 0 | 1.91 | atlas_wave2 |
| `npm run test:wave3:postgis` | 0 | 0.28 | atlas_wave3 |
| `node --import tsx scripts/verify-model-readiness-postgres.mjs` | 0 | 1.55 | atlas_wave3 |
| `node --import tsx scripts/verify-realtime-postgres.mjs` | 0 | 1.66 | atlas_wave3 |

## Ingestion and clinical evidence limits

Public source calls/imports0; live model calls0. Supported worker transports remain recorded fixture/fail_once/fail_always; no rights-admitted implemented live transport or approved staging interface available. No ad-hoc importer or unimplemented source called.

Existing worker SQL fixture:8 receipts/8 inbox batches. Boundary-pinned Place fixture:4 drafts (1legacy+3v2),3 boundaries,1 world snapshot,1 receipt/inbox. Other Place fixture:3drafts/4snapshots/3receipt-inbox; separate boundary fixture4captures. Independent invocations are not additive public counts. Correction/retraction, withdrawal, replay, stale/current pins, source eligibility, immutable snapshots, checkpoint rollback, dead-letter and RLS failure paths passed existing tests.

Actual operational freshness/lag/rejections/dead letters/schema drift unknown. Publisher coverage/license, independence, raw snapshot retention, evidence-span entailment and temporal/geographic authority remain unaccepted. Synthetic case metadata is not patient entitlement or rare-case clinical evidence. Patient exposure fit, integrated rare-case journey and clinical outcomes remain open.

## Scope, review and readiness

Original86 items/12 packages and every original status/dependency/acceptance criterion preserved:13verified/7in_progress/66not_started/0accepted;0 full-scope packages complete. Product capability counter remains24 (last rolling review20,next25). This session earns material blocker-removal evidence, no new product capability credit. Five-capability reforecast not due. No demonstrated throughput supports an automation-only completion promise. November2027 remains only the previously conditional subjective scenario;47–85fulltime engineer-weeks is not measured throughput. December3full-scope launch remains infeasible; no scope/pilot/validation reduced.

Independent reviews empty; rulesets returned empty; branch protection403 Resource not accessible by integration, not waived. Approved staging/IdP/browser/accessibility/load/backup/restore unavailable, not passed. Runtime/security owner must supply those gates; source/legal/clinical/partner reviewers and owner must supply rights/intended-use/pilot/production authorization. No clinical activation; trajectory research-only and Copilot independent. Automations remain enabled because full verified authorized completion is not met.

Rollback: No destructive physical migration/event backfill. Revert compatible package+lock+adapter set together for isolated development diagnosis only; disable affected ingress/features rather than authorize deployment of known vulnerable graph. Preserve immutable events and prior data; no release/clinical gate waiver.

## Exact-head acceptance and handoff

Code commit: `1afbfa24e8410a53463b491444ec9d8cbf1c9c87`. [CI run46667601475](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46667601475) completed success: all5jobs and every returned step success, none pending/skipped. Typed-contract logs explicitly confirm28 baseline compatibility fixtures, actual dependency security suite, zero vulnerabilities, full typecheck/build and packaged migration proof. All16 changed source hashes match the locally tested bytes. Database CI confirms PostgreSQL16/PostGIS3.4 and existing source/Place/region/replay/RLS suites. This docs-only handoff releases the owned lease with CAS; no application changes after the tested code commit. Its own exact-head CI remains to be checked after push; PR body records the final result without a recursive evidence commit.

Next dependency-ready action: After security gates pass, continue BASE-01 claim/evidence-span prerequisite and integrated Place-to-case/rare journey under original dependencies; rights/runtime/clinical gates separate.
