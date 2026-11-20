# Atlas verification and ingestion audit — November 20, 2026

Run ID: `atlas-verification-20261120-independent`. Role: independent verification and ingestion audit. Tested application SHA: **`8a135861744a92c90f8211aa7891da31ee638ced`**. Audit saved on a separate documentation branch; no application code, writer backlog, original gap ledger, integration branch or production data is changed by this audit.

## Verdict

No new regression was reproduced in the checks executed. All five exact-head CI jobs passed, and the local existing typecheck, safety, timestamp, DDx/API-callback, SSR, stream, build, packaged-migration and source-fixture checks passed. This verifies bounded engineering behavior, not full authenticated application or clinical acceptance.

**V-19-01 disposition:** the Date-shaped timestamp conversion defect is repaired and covered by existing regressions. Today's independent run confirms the new local regression passes; exact-head CI logs confirm the actual SQL function passes through both plain pg Date results and actual Drizzle timestamp text. Pinned Drizzle's raw parser returns strings, so yesterday's Date-shaped reproduction did not establish a live failure on that path. No production impact is asserted. TRUST-06 remains in progress for real identity/reviewed-contribution admission and historical reconciliation.

No rights-approved durable public-source job is available to exercise. Zero public-source jobs/probes were run and zero public records imported by this audit. Source freshness, lag, rejected/dead-letter counts and public correction/retraction propagation remain **unmeasured**, not healthy or zero.

## Remote state, governing records and preservation

| Item | Freshly inspected state |
| --- | --- |
| Atlas main | `9642dbbeb7831a04f685e253a9df99e001485f42` |
| Integration branch | `agent/atlas-delivery-20261107` |
| PR/source head | `8a135861744a92c90f8211aa7891da31ee638ced`, unchanged at completion recheck |
| PR | [#7](https://github.com/Mrperkins/Cortexa_Atlas_v1/pull/7), sole open Atlas PR, draft, zero submitted reviews |
| Copilot main | `80c47b6cc8ee047353aa4b8555cbd5ea6c71c991` |
| Last engineering checkpoint | [November 20 reputation-time precision](https://github.com/Mrperkins/Cortexa_Atlas_v1/blob/8a135861744a92c90f8211aa7891da31ee638ced/docs/atlas-command/runs/2026-11-20-engineering-reputation-time-precision.md) |
| Implementation commit | `21fe12559603d0981c7ca60d2b584960ae520c81`; later completion commit changes backlog/ledger/run evidence only |
| Writer lease / next item | Null / TRUST-06 |
| Backlog | 86 items: 13 verified, 5 in progress, 68 not started; zero accepted |
| Production authorization | Not authorized; unchanged |

Read the current master plan `libfile_57e61d1d40d881918007e20e22d1b619` in full (360 lines), current daily runbook, backlog, master directive, ontology, phased implementation plan, original gap ledger, capability contract, latest engineering checkpoint and Copilot predictive-trajectory roadmap. No tracked or ancestor AGENTS.md was found.

The remote ruleset collection is empty. Branch-protection read returned HTTP 403, “Resource not accessible by integration”; that is a permission limitation, not evidence that protection is absent. No review was self-waived and no merge attempted.

The complete integrated scope is preserved: regional briefings plus rare/difficult cases, cross-case collaboration/outcomes, Command/enterprise and gated trajectory research. The audit does not redefine completion around reputation, a map or a public-data pilot.

## Reproducible source and environment

A new local directory was populated from the fresh remote tree. Cached bytes were reused only after their Git blob SHA matched that tree. **269** selected text/code blobs matched, zero mismatches or missing files, before and after tests. Binary/reference assets were omitted; this is not full visual-asset/deployment validation.

- Local runtime: Node **24.22.3**, npm **11.19.1**. `npm ci --ignore-scripts --no-audit --no-fund` passed, 475 packages installed.
- Required Node 22/npm 10.9.4 coverage comes from exact-head CI. Its logs show Node 22.23.4/22.23.5 and successful explicit npm 10.9.4 setup.
- `command -v psql postgres initdb docker` found none. No local PostgreSQL/PostGIS test is claimed; database evidence is from inspected hosted CI.
- No configured authenticated staging runtime was supplied in the inspected checkpoint. A headless Chromium startup probe failed before navigation; browser acceptance remains blocked.
- Build warnings remain: PostCSS missing the from option, large client chunk and server bundle. These are warnings, not a new failed check.

## Actual local commands

All listed commands were executed against the tested source SHA with synthetic/fake inputs. No external model or publisher call occurred.

| Command | Result and limits |
| --- | --- |
| `npm run check && npm run test:safety` | Exit 0. Typecheck plus embedding transport/schema, truth, security, governance/outbox, uploads, Command, Wave 2/3, UI source contracts, command contracts and capability preservation. |
| `node --experimental-strip-types scripts/verify-reputation-time.mjs` | Exit 0. Executes actual extracted clinician-match function with pg Date, PostgreSQL text, ISO and offset strings; preserves occurrence/expiry milliseconds, before/at/after expiry, repeat reads and no-expiry evidence. Fake database results; no SQL or network locally. |
| `node --experimental-strip-types scripts/verify-audited-trust.mjs` | Exit 0. Extracted real route/storage methods via disposable loopback HTTP and stub services: rare catalog outage/empty/recovery/partial/invalid states, scoped alert review, DDx score parsing, specialist/responder regressions. Zero real database writes or external requests. |
| `npm run test:ddx-embedding-handlers` | Exit 0. Generate/trajectory/stream query modes, vector-not-ready text fallback, validation and archive healthy-empty/partial/dual outage via fake services; not a full authenticated server. |
| `npm run test:retrieval-ui` | Exit 0. Actual grounding-notice SSR for healthy/degraded/empty/unavailable status; not browser E2E. |
| `node --experimental-strip-types scripts/verify-ddx-stream-lifecycle.mjs` | Exit 0. Nine synthetic stream fixtures. |
| `node --import tsx script/build.ts && node --experimental-strip-types scripts/verify-packaged-migrations.mjs` | Exit 0. Client/server build and relocated CommonJS SQL loading, missing/tampered files, migration history and rollback fixtures. No production migration. |
| `node --experimental-strip-types server/seed/verify.seed.ts` | Exit 0. License-denial, transform/provenance and batching fixtures. |
| `node --experimental-strip-types server/seed/sources/verify.ddxplusLoader.ts` | Exit 0. Parsing/coercion and adapter normalization fixtures. |
| `node --experimental-strip-types server/seed/sources/verify.demoCases.ts` | Exit 0. Synthetic demo normalization, deterministic IDs and provenance fixtures. |
| `node --experimental-strip-types scripts/seed-demo.mjs --dry-run` | Exit 0. **10 prepared, 0 imported, 1 batch.** |
| `chromium --headless --no-sandbox --disable-dev-shm-usage --user-data-dir=/tmp/atlas-audit-20261120-browser --dump-dom about:blank` | Exit **134**. `process_singleton_posix.cc:297`: `socket() failed: Operation not permitted (1)`; ptrace also denied. Browser startup blocked, not passed. |

## Exact-head hosted CI

[Run 44757729491](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/44757729491) is completed/success on the exact tested application head `8a135861744a92c90f8211aa7891da31ee638ced`. All five jobs and their steps completed successfully. Read each job's decoded logs. No old-head, skipped or pending job is counted as passed.

| Job | Result | Observed evidence |
| --- | --- | --- |
| [proofs](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/44757729491/job/136361784821) | Success | Offline embedding/schema, seed/loader/demo, truth/security/governance/uploads, Command, UI contract and 54-capability checks. |
| [typed-contracts](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/44757729491/job/136361923351) | Success | DDx/stream/trust and timestamp regressions, contracts, typecheck, build and packaged migration fixtures. Timestamp log explicitly covers Date/PostgreSQL text/ISO/offset inputs. |
| [embedding-postgres](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/44757729491/job/136361923323) | Success | Real pgvector startup/type/dimension/index/data preservation and mismatch/nonvector/unbounded rollback. |
| [wave2-postgis](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/44757729491/job/136361923385) | Success | Idempotent PostGIS migration, GiST indexes, forced-RLS cross-tenant denial; generated-alert review/replay/rollback/archive; reputation provenance/scope/withdrawal/expiry and actual Drizzle/plain-pg fractional boundaries. |
| [wave3-postgres](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/44757729491/job/136361923321) | Success | Idempotent migration, 21 forced-RLS tables, cross-tenant denial, synthetic-production and model-activation gates. |

The reputation database test runs the actual extracted `explainClinicianMatches` SQL against minimal disposable schema tables, binds it to both plain pg and real drizzle(client), and removes that schema afterward. Its actual Drizzle timestamp result type is asserted as string. It tests occurrence .124/.125 and expiry .749/.750/.751. This is real query/adapter evidence, not authenticated HTTP, full application-schema acceptance or clinical evaluation.

## Ingestion and evidence audit

| Area | Current evidence / actual action | Missing work |
| --- | --- | --- |
| Approved public job interface | None available in current durable connector path; no ad-hoc importer or unimplemented live feed was called | INGEST-01/02 and WORLD/TRUST prerequisites |
| Source manifests | Current manifest requires `syntheticTestAdapter: true`, synthetic service identity and synthetic/development-testing uses. Connector guard is synthetic-only | Rights/endpoint/coverage admission for real public adapters, INGEST-01 |
| Operational refresh | Legacy startup ingestion schedules remain commented out at server/index.ts:625–629. Manual sourcer routes are not a durable approved worker and were not invoked | Leases/checkpoints/retry/dead letters in INGEST-02; daily audit is not the refresh scheduler |
| Public counters/checkpoints | **0 jobs/probes run, 0 records imported by this audit**; no public checkpoint or lease advanced | No measured reject/dead-letter counts; do not report zero as source-quality evidence |
| Raw versions and source independence | No public-run raw snapshot/hash/parser/version record to inspect; no source reconciliation run | INGEST-03: upstream duplicates, corrections and retractions must propagate |
| Freshness/lag/schema drift | Public state is unknown/unmeasured; no health/sampling-denominator observation | INGEST-04; absent coverage is not healthy-empty or zero |
| Source fixture results | Wave 2 in-memory fixtures: 3 synthetic source batches, 5 facilities, 42 patients/encounters/observations; duplicate source IDs, fingerprint duplicate/conflict and future recorded-time rejection pass | Not persistent public imports or a live source-independence validation |
| Seed dry run | 10 synthetic cases prepared, 0 imported | License gate fixtures are not a source-specific rights approval |
| Weather/public-health feeds | NWS/ECMWF and respiratory/wastewater/FluSight/outbreak adapters are not started | INGEST-05/06; archive issue/lead/revision times and source terms when implemented |
| Environmental/vector/industrial picture | World contracts and cross-domain fixtures remain not started; no completed briefing/card API | WORLD-01–05, PLACE-02 and downstream domain adapters; proximity, habitat and asset permits do not establish patient dose or infection |
| Rare/difficult cases | Synthetic catalog and archive failure-state/transport tests pass; no real publisher probe | RARE-02/03/04/06: terminology versions, rights-eligible evidence spans, retractions and clinical retrieval evaluation |
| Place-to-patient links | No completed integrated journey or regional-context join to sample | PLACE-05 / RARE-05; no verified temporal/geographic fit or location-neutral rare-case ablation |

Source-backed cards cannot be certified solely from object IDs. The deterministic briefing/card API (PLACE-02), source-linked for/against/missing case output (RARE-06), regional/historical case context (RARE-05) and complete Place-to-case journey (PLACE-05) remain not started. This audit therefore records those acceptance tests as unavailable, not passed. Once implemented, sample exact claims against licensed/versioned source spans, collection/publication/as-of times, coverage/units/expiry and geographic support, and ensure upstream derivative reports count once.

The rare catalog fixture's `ORPHAcode/name` response is a synthetic catalog entity, not patient case evidence. Archive availability/SSR tests establish transport and UI failure states, not diagnostic accuracy or evidence entailment. Regional context must retain inherited/imported alternatives; a correction can change ranking without becoming a confirmed outcome or training label.

## Findings, blockers and resume priorities

- **V-19-01 / TRUST-06:** bounded Date-path defect is repaired and qualified. Independent current tests and hosted real-Drizzle/plain-pg results support the safeguard. No new regression reproduced. Real identity mapping, reviewed contribution/outcome admission, independent outcome deduplication and historical reconciliation remain open; the snapshot is not historical reconstruction or authorization for real consultation.
- **BASE-02/04 and REL-01/02:** browser startup EPERM, absent local database tooling and lack of an authenticated disposable runtime prevent full local browser/API acceptance. Hosted database checks pass, but cannot substitute for the missing user journeys.
- **INGEST-01–04:** implement rights-aware manifests, durable workers, raw revision lineage and measured health before live public-source validation. Do not bypass this sequence with legacy/manual routes or arbitrary direct publisher fetches.
- **WORLD-01–05, PLACE-02/05, RARE-03/05/06:** preserve and test the full environmental/regional and rare-case evidence connection. Retractions, source-independence and temporal/geographic fit remain release requirements.
- **Independent reviewers / owner / release leads:** zero submitted reviews and no production authorization. Security/privacy/accessibility, load/recovery/rollback, crew pilot and clinical/source/legal gates remain incomplete. Green CI does not establish production readiness.

No application/backlog edits, real PHI, paid resources, agreements, cohort exports, external notifications, clinical messages or production/clinical activation occurred. Copilot was inspected but unmodified; patient forecasting stays research-only. The audit branch adds documentation only and has no claim of its own application CI. Both Atlas automations remain active because full-scope verified acceptance and recorded production authorization are absent.
