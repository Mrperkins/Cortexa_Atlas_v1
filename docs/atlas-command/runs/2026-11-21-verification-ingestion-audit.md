# Atlas verification and ingestion audit — November 21, 2026

Run ID: `atlas-verification-20261121-independent`. Role: separate verification/ingestion audit. Tested application SHA: **`e70c3702791c6ab84419d122f212f394eeabcaa7`**. Audit documentation is saved separately; application code, backlog, original ledger and integration branch are untouched by this audit.

## Result

No new regression was reproduced in the checks run. All five exact-head CI jobs passed, and local typecheck, safety, outcome-attribution service/UI-callback/SSR, reputation, rare catalog/DDx/stream, build, packaged-migration and recorded source-fixture checks passed.

The new attribution slice is mechanically supported: its service checks scoped references before outcome commands, retains a server-derived review snapshot, and reads that snapshot through the scoped source event. The tests cover stored source/author lineage, availability times and controlled reveal. This is **not** verification of a real person's identity, credentials, clinical usefulness, evidence entailment, intervention causation or eligibility for reputation/training credit. TRUST-06 and OUT-001 remain open.

No approved durable public-source interface is implemented to exercise. **0 public jobs/probes run; 0 public records imported by this audit.** Public source freshness/lag, rejection/dead-letter counts, schema drift and correction/retraction propagation are unmeasured. These are missing capabilities, not a healthy-empty source result.

## Remote state and governing records

| Item | Fresh observation |
| --- | --- |
| Atlas main | `9642dbbeb7831a04f685e253a9df99e001485f42` |
| Integration branch | `agent/atlas-delivery-20261107` |
| Tested/rechecked head | `e70c3702791c6ab84419d122f212f394eeabcaa7`, unchanged at completion recheck |
| PR | [#7](https://github.com/Mrperkins/Cortexa_Atlas_v1/pull/7), sole open Atlas PR; draft; zero submitted reviews |
| Copilot main | `80c47b6cc8ee047353aa4b8555cbd5ea6c71c991` |
| Latest engineering run | [November 21 outcome contribution attribution](https://github.com/Mrperkins/Cortexa_Atlas_v1/blob/e70c3702791c6ab84419d122f212f394eeabcaa7/docs/atlas-command/runs/2026-11-21-engineering-outcome-contribution-attribution.md) |
| Application implementation commit | `9bda2e3cc12fc1590036ba51398a693d501db2fb`; later completion commit changes evidence/backlog/ledger only |
| Writer lease / next item | Null / TRUST-06 |
| Backlog | 86 items: 13 verified, 5 in progress, 68 not started; zero accepted |
| Production activation | Not authorized; unchanged |

Read the current master delivery plan `libfile_57e61d1d40d881918007e20e22d1b619` in full (360 lines), daily runbook, backlog, master directive, ontology, implementation plan, original gap ledger, capability contract, latest engineering checkpoint and current Copilot trajectory roadmap. No tracked or ancestor AGENTS.md was found.

Rulesets returned an empty collection. Reading main branch protection returned HTTP 403, “Resource not accessible by integration”; this is an access limitation, not proof that protection is absent. No merge or self-approval occurred. The full regional/rare-case/Command/enterprise/trajectory roadmap is preserved; no pilot or reputation slice is treated as full completion.

## Source identity and environment

A new working directory was populated using the fresh remote tree. Reused bytes were accepted only if their Git blob SHAs matched that tree. All **275** selected text/code blobs matched before and after tests, zero mismatches. Binary/reference assets were omitted; full visual-asset/deployment acceptance is not claimed.

Locked install `npm ci --ignore-scripts --no-audit --no-fund` passed (475 packages). Local Node 24.22.3/npm 11.19.1 differs from required Node 22/npm 10.9.4. Exact-head CI provides required-version evidence; its logs show Node 22.23.5 and successful workflow npm 10.9.4 setup.

`command -v psql postgres initdb docker` found none. No local database test was run. Real database evidence below comes from inspected hosted CI. No authenticated disposable application/staging runtime is supplied in the inspected checkpoint. Chromium failed before browser navigation; browser acceptance is blocked.

## Commands actually executed locally

| Command | Actual result / scope |
| --- | --- |
| `npm run check && npm run test:safety` | Exit 0. Full typecheck; embedding/schema, truth, security, governance/outbox, uploads, Command/Wave 2/3, source UI/contracts and capability preservation. |
| `node --import tsx scripts/verify-outcome-attribution.mjs` | Exit 0. Actual resolver with fake rows; actual outcome service rejects invalid references before writes and overwrites forged internal attribution; repeat/empty resolution; actual UI callback excludes hidden/stale IDs; actual 409 mapper; SSR unknown/empty/source/hidden-opinion states. Fake services, not full authenticated HTTP. |
| `node --experimental-strip-types scripts/verify-reputation-time.mjs` | Exit 0. pg Date/PostgreSQL text/ISO/offset representations, occurrence/expiry milliseconds, boundaries, repeat reads and no expiry. Fake result rows; no database/network. |
| `node --experimental-strip-types scripts/verify-audited-trust.mjs` | Exit 0. Actual extracted callbacks/storage methods, disposable loopback HTTP with stub services; rare catalog outage/empty/recovery/partial/invalid responses, scoped alert review, DDx parsing and profile/responder regressions. Zero external requests or real DB writes locally. |
| `npm run test:ddx-embedding-handlers && npm run test:retrieval-ui && node --experimental-strip-types scripts/verify-ddx-stream-lifecycle.mjs` | Exit 0. DDx generate/trajectory/stream, text fallback and archive empty/partial/outage behavior; grounding-notice SSR; nine stream fixtures. Not browser E2E or clinical retrieval evaluation. |
| `node --import tsx script/build.ts && node --experimental-strip-types scripts/verify-packaged-migrations.mjs` | Exit 0. Client/server build and relocated CommonJS, missing/tampered SQL, history and rollback fixtures. Existing PostCSS from-option and bundle-size warnings remain. No production migration. |
| `node --experimental-strip-types server/seed/verify.seed.ts && node --experimental-strip-types server/seed/sources/verify.ddxplusLoader.ts && node --experimental-strip-types server/seed/sources/verify.demoCases.ts && node --experimental-strip-types scripts/seed-demo.mjs --dry-run` | Exit 0. License/transform/provenance/batching, loader/demo fixtures; **10 prepared, 0 imported, 1 batch**. |
| `chromium --headless --no-sandbox --disable-dev-shm-usage --user-data-dir=/tmp/atlas-audit-20261121-browser --dump-dom about:blank` | Exit **134**. `process_singleton_posix.cc:297`: `socket() failed: Operation not permitted (1)`; ptrace also denied. Browser startup blocked, not passed. |

## Exact-head CI and database evidence

[Run 44914885872](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/44914885872) is completed/success on **`e70c3702791c6ab84419d122f212f394eeabcaa7`**. Inspected every job's steps and decoded logs. No old-head, skipped or pending check is counted here.

| Job | Result | Evidence |
| --- | --- | --- |
| [proofs](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/44914885872/job/136878253363) | Success | Offline embedding/schema, seed/loader/demo, truth/security/governance/uploads, Command/UI source contracts and 54-capability preservation. |
| [typed-contracts](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/44914885872/job/136878301243) | Success | New actual service/UI-callback/SSR attribution test, timestamp and earlier DDx/trust regressions, contracts, typecheck, build and packaged SQL fixtures. |
| [embedding-postgres](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/44914885872/job/136878301254) | Success | Real pgvector typmod/startup/index/data preservation, absent column and mismatch/nonvector/unbounded rollback. |
| [wave2-postgis](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/44914885872/job/136878301265) | Success | PostGIS migration/GiST/forced-RLS cross-tenant checks; generated-alert revision/replay/rollback; reputation Drizzle/plain-pg boundaries; new attribution Drizzle lineage/scope/duplicate/time/reveal/readback fixture. |
| [wave3-postgres](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/44914885872/job/136878301291) | Success | Idempotent migration, 21 forced-RLS tables, cross-tenant denial and synthetic-production/model-activation gates. |

The new attribution PostgreSQL script creates and drops a minimal disposable schema under explicit loopback atlas_wave2 and `ATLAS_OUTCOME_TEST_DATABASE=true`. It executes the real resolver via Drizzle and the actual extracted workspace outcome query. It tests missing/duplicate IDs, tenant/environment/investigation scope, author/source mismatch, unadmitted source, future recorded/occurrence times, own-author vs concealed opinions, backdated projection-only reveal, recorded reveal timing, source-event readback and wrong-event metadata. Other workspace tables are stubbed in that query fixture. It is not full application-schema/projector/HTTP authentication acceptance. The separate existing RLS/migration jobs remain useful, but do not close that gap.

Repeat resolution/readback is verified; it is not proof that every outcome submission, correction or notification replay is end-to-end idempotent. V-19-01's bounded Date-path safeguard remains passing, with the retained qualification that pinned Drizzle raw timestamps are text.

## Ingestion and evidence-state audit

| Area | Current state and actual action | Backlog / next required proof |
| --- | --- | --- |
| Public jobs/probes | **0 executed; 0 public records imported**; no public lease/checkpoint advanced | No approved durable public interface to run; INGEST-01/02 |
| Real admission | Current manifests require syntheticTestAdapter, synthetic identity and synthetic/development uses; connector guard is synthetic-only | Rights/endpoint/coverage admission in INGEST-01 |
| Operational refresh | Legacy scheduled ingestion remains commented out at server/index.ts:625–629; manual sourcer routes were not invoked | Durable leases/checkpoints/retries/dead letters, INGEST-02 |
| Raw snapshots, versions, independence | No public-run raw hash/parser/version record or upstream reconciliation to inspect | INGEST-03; derivative reports must not become independent signals |
| Health, lag, drift and rejects | Public freshness/coverage/schema drift and reject/dead-letter counts **unmeasured**, not zero or healthy | INGEST-04; unknown/missing/empty/stale must stay distinct |
| Recorded connector fixtures | Wave 2 constructs 3 synthetic source batches, 5 facilities and 42 patients/encounters/observations; duplicate/fingerprint/conflict/future-recorded-time checks pass | In-memory fixture counts, not persistent public imports or independently validated source sampling |
| Seed fixtures | 10 prepared, 0 imported; license-denial and normalization fixtures pass | Test license labels do not approve a real publisher's terms |
| Weather/public health | NWS/ECMWF and respiratory/wastewater/FluSight/outbreak adapters remain not started | INGEST-05/06; no direct unimplemented live source was called |
| Environmental/industrial/vector layers | World contracts/fixtures and briefing/card API remain not started | WORLD-01–05 / PLACE-02 and domain adapters; proximity/habitat/permits are not exposure/infection/dose |
| Rare-case evidence | Synthetic catalog/archive/stream failure-state tests pass; no real publisher or literature import | RARE-02/03/04/06: terminology, rights-eligible evidence spans, retractions and first-presentation retrieval evaluation |
| Place-to-patient link | No completed regional-context join or integrated journey available to sample | RARE-05 / PLACE-05; no geographic/time-fit acceptance or location-neutral ablation claimed |

Attribution lineage establishes which stored contribution/actor/event a reviewer selected. It does not establish that the contribution entails a disease claim or that an environmental signal fits a patient's geography, exposure period or clinical presentation. Probable/inconclusive/false-signal outcomes remain distinct from confirmed successes, and source IDs alone cannot grant training or clinical credit.

PLACE-02 deterministic cards, RARE-03 licensed claim spans/retractions, RARE-05 historical/regional context, RARE-06 source-linked for/against/missing evidence and PLACE-05 complete journeys remain not started. Their acceptance tests are unavailable, not passed. When implemented, sample exact claims against licensed/versioned spans, collection/publication/ingestion/as-of times, units/expiry, coverage and spatial support; test correction/retraction propagation and upstream independence. Preserve inherited/imported rare alternatives despite regional prevalence. The synthetic Orphanet catalog entity in tests is not patient evidence.

## Blockers and next engineering priorities

1. **TRUST-06 / OUT-001 / PRES-009/012:** no new regression reproduced. Continue verified identity/credential mapping, certainty/usefulness and correction/retraction-aware expertise admission, plus historical score reconciliation. The new review snapshot is an immutable attribution record, not those clinical authorization gates.
2. **BASE-02/04 / REL-01/02:** local browser EPERM, absent PostgreSQL tooling and no supplied authenticated disposable runtime prevent full local API/browser acceptance. Hosted database success is recorded with its actual scope.
3. **WORLD / INGEST-01–04:** build rights-aware admission and durable operational workers with source snapshots and measured health before live permitted feed exercises. The daily audit cannot supply publisher cadence or replace app workers.
4. **RARE-03/05/06 / PLACE-02/05:** verify entitlement, entailment, temporal/geographic fit, corrections/retractions and complete clinician journeys; keep unavailable/stale evidence truthful.
5. **Independent reviewers / release owners:** zero submitted reviews, no recorded full production authorization; security/privacy/accessibility, load/recovery/rollback, crew pilot and clinical/source/legal gates remain open. A green build is not production readiness.

No application/backlog/ledger change, real PHI, paid resource, agreement, cohort export, external notification, clinical message or production activation occurred. Copilot was inspected but unmodified; trajectories stay research-only. This audit adds documentation only on a separate branch and makes no application-CI claim for its documentation commit. Both automations remain active because full accepted scope and production authorization are absent.
