# Atlas evening engineering — November 25, 2026 (America/Chicago)

Run ID: `atlas-engineering-20261125-evening`. Role: single application-code writer.

## Objective recorded before implementation

- Starting Atlas integration: `7ff15350fced35fd65f26f6dac29a53153a108a3`; main: `9642dbbeb7831a04f685e253a9df99e001485f42`. Copilot main: `3742cb862f636a8818e386775de4bd58c581447d`, untouched.
- Reused draft PR #7 and branch `agent/atlas-delivery-20261107`. Fresh baseline CI [45713770295](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45713770295): all five jobs/every step success. Sole open PR, no active writer lease at start. No applicable AGENTS files found in remote tree or workspace ancestors.
- Read current master Library plan, runbook, all governing documents, capability contract, machine backlog, November24 full-scope execution plan, afternoon handoff and newest available audit (`audit/atlas-verification-20261124-night` at `449ed9a48d646c617459568789d1445e8e754430`). No old scratch file is the authority.
- Lease CAS checkpoint `fc35027b72fad78a1cccee556a9637dda24dd680`, started `2026-11-26T02:02:52Z`; two-hour expiry. Objective IDs: `BASE-01.legacy_import_atomic_batch`, `BASE-03`, `BASE-04`, `PRES-006`, `PRES-010`.
- Prerequisite: afternoon declared-license guard and deterministic-ID migration passed exact-head CI; fresh route/storage inspection identified nontransactional case/study publication. This technical baseline split retains every parent dependency and acceptance criterion.
- Expected behavior: each admitted batch saves its new cases and associated teaching studies together or rolls them all back. Existing cases remain skipped. No new API refresh event on a failed transaction. Retry and concurrent imports cannot create extra studies for one case.
- Changed surfaces: source storage service and legacy storage wrapper, actual import route, sourcer notice, API/UI fixture tests, real PostgreSQL fixtures/CI and capability preservation contract.
- Required checks: actual API callbacks/UI/SSR; second-study failure and retry; duplicate replay/concurrent writers; study-ID collision; forced RLS cross-tenant/environment/unknown-context denial; actual case notification rollback; typecheck/safety/build/packaged migration and exact-head CI.
- Rollback: no new schema migration. Retain checked migration0008, widened identifiers and saved data. Revert application commit only if required; never narrow/delete data or backfill historical partial imports automatically.
- Definition of done: bounded behaviors above pass actual suites/exact-head CI and are checkpointed. Source rights, publisher jobs, historical repair, clinical review and deployment gates remain open. Next ready objective remains BASE-01 policy/model/preservation prerequisites toward TRUST-07/08 and persistent world/Place/case work.

## Functional change and reproduced failure

Executed the actual baseline7ff import callback with fake storage (synthetic fixture only): a teaching-study failure returned500 after one case write and zero studies. Retrying returned200 with zero imported and one duplicate, leaving zero studies. This is executed callback evidence, not a claim about production database contents.

`server/source-import-storage.ts` now owns shared case/study insert mappings and one transaction for the admitted manual batch. The real storage wrapper supplies server deployment scope. Scoped existing-case checks run inside the transaction; actual INSERT RETURNING determines conflict counts. A study constraint/collision aborts the whole batch. Only committed results reach route counters/refreshes. Study identifiers now use64 bits from the OS-backed random source within the existing20-character key; even a collision aborts rather than silently dropping a study. Generic legacy addCase/addCaseStudy behavior remains preserved.

The import remains synchronous and the source/license minimum remains a declaration check. There is no new public connector, scheduler, job receipt, source rights authorization or clinical classification. No historical partial imports are repaired. A failure after commit (for example corpus-total lookup or response loss) still reports unavailable; it does not assert rollback. The UI explains atomic admitted batches, skipped existing cases, separate historical review and refresh-before-retry on an unavailable response.

## Actual local verification

- Fresh `npm ci --ignore-scripts --no-audit --no-fund`: exit0,475 packages; Node24.22.3/npm11.19.1. CI remains Node22/npm10.9.4.
- `node --import tsx scripts/verify-source-import.mjs`: exit0. Actual registered import/extraction callbacks and sourcer callback/notice SSR, fake storage/HTTP/model only. Added second-study failure, zero publication on failure, retry/replay, random ID shape and post-commit unavailable-result fixtures.
- `npm run check`: exit0. `npm run test:safety`: exit0 (56 capabilities across43 source files).
- `npm run build`: exit1 due local tsx Unix-socket IPC `EPERM`. `node --import tsx script/build.ts`: exit0; normal bundle-size warning retained. `node --experimental-strip-types scripts/verify-packaged-migrations.mjs`: exit0.
- New PostgreSQL script syntax check: exit0. Real DB suite local invocation explicitly refused execution because disposable DATABASE_URL/ATLAS_SOURCE_IMPORT_TEST_DATABASE are absent. No psql/Docker available. Database results await CI, not inferred from syntax or fakes.
- Full browser execution unavailable: Chromium wrapper exists but `/usr/lib/chromium/chromium` is missing. No authenticated staging URL configured. SSR and actual callback fixtures are not a full browser acceptance claim.
- Shell GitHub clone: exit128, no checkout credentials; authenticated connector provides current reads/CAS writes/CI. No credentials printed.

## Source/runtime/release state

Public publisher requests/jobs/records imported:0. Live model calls:0. New database fixtures are fictional disposable records, not publisher ingestion. Source versions/checkpoints/lag/rejections/dead letters for live feeds remain unavailable because no admitted operational public-source interface/runtime is exercised. Unknown coverage is not zero. No source can be called healthy from these tests.

No PHI, paid resources, external messages, cohort exports, agreements, production migration execution, merge, deployment or clinical activation. Keep Copilot independent and trajectories research-only. Full source rights/coverage, corrections/retractions, persistent world/Place-to-case evidence and rare-case entailment remain open.

## Checkpoint status

Implementation `b4ccb59ac5c15e9624ffa7b701c7952fc7709fc8` passed all five jobs and every step on [CI45740499980](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45740499980). Observed success at2026-11-26T02:10:46Z,474seconds from recorded lease start; this excludes earlier inspection/recovery and independent review. Decoded typed/embedding-postgres logs were read. Actual PostgreSQL proved the production storage wrapper and shared mappings, second-study constraint rollback, safe retry and duplicate replay, study collision rollback, within-batch duplicates, two physical concurrent connections producing one pair, actual startup case notification SQL commit/rollback, forced RLS under NOSUPERUSER/NOBYPASSRLS and cross-tenant/environment/unknown-context denial/recovery. Atomic fixture ended with5 fictional cases/5 studies before cleanup; preserved-ID fixture retained all10 original demo IDs. These are disposable tests, not publisher ingestion counts.

Additional local checks: world-evidence preflight, actual startup repro, DDx stream lifecycle9fixtures, corpus fake-transport and reputation-time suites all exit0. Existing regression suites and normal build passed in exact-head CI. No full authenticated browser/staging, clinical or live-source gate is inferred.

The daily objective is achieved for this bounded capability; broader parents remain incomplete. Five-capability reassessment: [record](2026-11-25-five-capability-reassessment.md). None of the86 items is accepted; statuses remain13verified,7in_progress,66not_started. This is the fifth bounded capability, not a fifth accepted item or package. The current evidence cannot support a committed November2027 or automation-only launch date. December3 full-scope launch remains infeasible under demonstrated capacity/gates.

Review/activation: draft PR#7 stays open; fresh submitted reviews=[]; branch-protection read403 is an access limitation, never a waiver. No merge or activation. Lease released in the evidence/backlog checkpoint with CAS against current head. Original criteria/dependency arrays are unchanged.

Next ready scope: BASE-01.policy_model_baseline. Trace remaining source provenance/model/policy/preservation boundaries against actual code (including unverified source fallback/date fields and old corpus), then implement/test the next guarded prerequisite toward TRUST-07/08, rights/versioned world persistence, durable adapters and the integrated Place/rare-case journey. Full canonical outbox/restart scheduling, publisher cadence/source rights, corrections and historical partial-import reconciliation remain open.

Blocker owners: engineering for remaining source/version/policy/world/ingestion/Place/case code and fixtures; owner/runtime administrator for authorized staging identity/service/DB/browser access; source/data stewards for actual rights/coverage/access evidence; independent/security/clinical reviewers and pilot partners for their acceptance; owner for eventual production authorization. Continue independent code work while external gates wait. No new authorization requested or inferred.
