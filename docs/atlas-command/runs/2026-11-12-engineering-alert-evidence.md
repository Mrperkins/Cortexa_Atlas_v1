# Atlas engineering checkpoint, November 12, 2026

## Baseline

- [Draft PR #7](https://github.com/Mrperkins/Cortexa_Atlas_v1/pull/7) was the sole open PR. Starting integration head `010309bc5060d73fa513dbe2b541e889e6b6f697` had [five passing CI jobs](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/43106246510). Atlas main was `9642dbbeb7831a04f685e253a9df99e001485f42` and Copilot main was `80c47b6cc8ee047353aa4b8555cbd5ea6c71c991`.
- Read the current Library master plan, runbook, backlog, directive, ontology, implementation plan, gap ledger, capability contract and previous checkpoints. No applicable AGENTS.md was present in the current tracked tree or workspace ancestors. No submitted reviews were recorded. Writer lease commit `b9a031213732794b0f28a4d509cde65b530ab69e`.
- This BASE-03 slice addresses the material V-12 and V-13 regressions from the [independent audit](2026-11-11-verification-and-ingestion-audit.md), covering TRUST-04 and the revision portion of TRUST-07. Specialist availability and reputation work remains queued under TRUST-05/06.

## Changes

| Scope | Implementation and evidence |
| --- | --- |
| V-12, TRUST-04/07 and PRES-011 | `server/matching.ts` preserves the pair ID and updates the revision when the displayed hypothesis or alert type changes. It archives the prior reviewed revision, hypothesis and kind before resetting current review. Rank and score changes preserve review. `server/routes.ts`, `server/storage.ts` and `client/src/pages/notifications.tsx` enforce and display the evidence revision. A stale or absent revision cannot confirm a generated alert. Legacy non-generated review callers retain the existing request shape. |
| Migration 0007 | `migrations/0007_generated_alert_review_revision.sql`, `server/db/generated-alerts.ts` and `shared/schema.ts` add a nullable revision and review history. No legacy row is rewritten by migration. An unversioned generated row awaits refresh and its stored review is archived with an unknown revision during reconciliation. |
| V-13, BASE-03 and TRUST-04/07 | `server/storage.ts` replaces the index in one scoped transaction for vector rebuild, heuristic rebuild and per-case refresh. It preserves the previous index on a failed replacement. `server/matching.ts` tries the scoped case fallback on an empty or unavailable index before reconciling active alerts. A successful empty fallback can retire a match. A failed fallback exits before reconciliation. |
| Regression checks | `scripts/verify-generated-alerts-postgres.mjs` extends the disposable database test for history, revision replay, compatibility, empty index fallback and failed replacement rollback. `scripts/verify-audited-trust.mjs` covers stale, absent, invalid and current confirmation revisions using the real route handler with stubs. `scripts/verify-packaged-migrations.mjs` covers packaged migration 0007. |

## Executed checks and access

- Local snapshot used 251 Git-hash-verified text/code blobs. Shell GitHub credentials were unavailable. Branch mutations used the authenticated GitHub connector.
- `npm ci --ignore-scripts --no-audit --no-fund`, `npm run check`, `node --import tsx script/build.ts`, `npm run test:safety`, and the packaged migration and audited trust scripts passed locally. Build emitted existing PostCSS and size warnings. The seed demo dry-run prepared ten synthetic cases and imported zero.
- Chromium exited 134 when denied its process-singleton socket. Local Docker and PostgreSQL binaries were unavailable. The PostgreSQL fixture runs on the disposable CI service.

## Published verification

Application commit [`5b4e02f06a25`](https://github.com/Mrperkins/Cortexa_Atlas_v1/commit/5b4e02f06a25c590376f2a71060a84c33d8ebeb8) passed all five [CI jobs](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/43240026285). The PostgreSQL 16 fixture executed migration 0007 twice, confirmed new revisions and retained history on corrected hypotheses, checked an unversioned legacy review, used fallback on an empty index and verified the old index survived a failed replacement. The route fixture rejected stale and absent revisions. The database fixture used a disposable schema and the CI service role. Authenticated confirmation, browser and full packaged startup remain release checks.

## Rollback, source evidence and next work

- A reviewed rollback artifact can retain the additive columns and migration history. Generated clients must send the current revision. Older clients receive the existing no-alert response for generated review attempts until they refresh to a compatible UI. Reverting the server without restoring the revision guard would reintroduce review inheritance, so rollback needs an explicit review and regression check.
- Public records imported, publisher requests and live model calls were all zero. No approved durable source job or authenticated staging control endpoint was available. Live freshness, checkpoints, rejection and revision propagation remain unknown. INGEST-01–04 gate the weather and public-health source adapters. Existing synthetic Command and rare catalog fixtures passed.
- PR #7 remains draft pending independent review and authenticated browser and packaged application startup. Production authorization is open. Next is TRUST-05/06 specialist availability, response-time evidence and replay-safe reputation. The wider TRUST-07 identity, purpose, history and authenticated isolation gates remain open.
