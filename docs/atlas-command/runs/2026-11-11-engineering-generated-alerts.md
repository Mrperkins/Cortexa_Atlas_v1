# Atlas engineering checkpoint, November 11, 2026

## Baseline and selection

- [Draft PR #7](https://github.com/Mrperkins/Cortexa_Atlas_v1/pull/7) was the only open PR. The integration head was `32ac0e2bb0f275f5ac5eb0aebd86743b860828a2`. Atlas main was `9642dbbeb7831a04f685e253a9df99e001485f42`. Copilot main was `80c47b6cc8ee047353aa4b8555cbd5ea6c71c991`.
- The [starting CI](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/42903377507) had five passing jobs on that integration head. Read the current master plan, runbook, backlog, governing directive, ontology, implementation plan, gap ledger, capability contract and prior engineering and verification checkpoints. The current tree and workspace ancestors contained no applicable AGENTS.md. There were no submitted reviews. Writer lease commit `6a274d6dc15655ba645dc629e684f79f031161eb`.
- The [November 10 independent audit](2026-11-10-verification-and-ingestion-audit.md) established the indexed/fallback score and reviewed-alert replay failures. This BASE-03 slice addresses those material defects under TRUST-03 and TRUST-04. The wider characterization and TRUST-07 authorization gates remain open.

## Changes

| Scope | Changes and files |
| --- | --- |
| TRUST-03, V-08 | `server/matching.ts` uses the calculated score in indexed and fallback paths and rejects nonfinite or negative indexed scores. Existing vector weights can push the composite index score above 1. These pairs remain eligible and their displayed score caps at 100. `server/storage.ts` and `shared/schema.ts` expose `similarityScore` while retaining `conf`. Dashboard and notifications show similarity as a score out of 100. The dashboard ticker assigns no urgency based on similarity. |
| TRUST-04, V-09 | The generator derives stable IDs from the tenant, environment and unordered case pair. It reconciles the active set in a scoped transaction, preserves confirmation on conflict and retains inactive reviewed rows for reactivation. Generated event time displays as unknown. `server/routes.ts` and storage exclude retired rows and positional SYN-A records from active review/display. Non-generated alert times are retained. |
| Additive migration and compatibility | `migrations/0006_generated_alert_state.sql`, `server/db/generated-alerts.ts` and `server/db.ts` add a checked nullable active-state column. Old rows and review flags stay in storage. An old positional ID can have represented multiple pairs, so its historical review is not copied to a replacement alert. |
| Regression coverage | `scripts/verify-generated-alerts-postgres.mjs` runs the production generator and storage code in an isolated schema in the disposable Wave 2 PostgreSQL job. Covers migration replay, score truth, scope predicates, reviewed-alert replay, retirement/reactivation, legacy archive retention and dashboard ticker behavior. |

## Executed verification and access

- The local checkout used 245 text/code blobs verified against the starting Git tree. Git shell credentials were unavailable. The authenticated GitHub connector was used for the branch update.
- `npm ci --ignore-scripts --no-audit --no-fund`, `npm run check`, `node --import tsx script/build.ts`, `node --experimental-strip-types scripts/verify-packaged-migrations.mjs` and `npm run test:safety` passed locally. The build emitted existing PostCSS and bundle-size warnings. The packaged test includes migration 0006.
- The audited trust regression and the startup preservation reproduction passed with `node --experimental-strip-types`. The seed demo dry-run prepared 10 synthetic cases in one batch and imported zero.
- Chromium exited 134 when denied its process-singleton socket. Local Docker and PostgreSQL tools were unavailable. The new live PostgreSQL fixture is wired to the disposable CI service and its result is tracked on the application commit.

## Published verification

Application commit [`0fcaac67b5fe`](https://github.com/Mrperkins/Cortexa_Atlas_v1/commit/0fcaac67b5fefe73fcd14264878a0f5d0dfc8d11) passed all five [CI jobs](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/43042075081). The generated-alert regression passed against PostgreSQL 16 in the disposable Wave 2 service. It ran migration 0006 twice, retained the archived positional row, preserved the new pair's review through reorder/retirement/reactivation, checked scoped inputs, and verified the ticker's similarity label and urgency behavior. The dedicated fixture uses the service database role in a temporary schema. Existing CI tests cover their own row isolation paths. Authenticated confirmation and full browser testing remain open.

## Source and release boundaries

- Zero public imports, zero public publisher calls and zero live model calls. No approved durable source job or authenticated staging job-control endpoint was available. The synthetic seed/replay fixtures do not establish live cursor, freshness, rejection or correction evidence. INGEST-01–04 remain prerequisites for weather and public-health adapters.
- Rollback uses a reviewed artifact while retaining the additive nullable column and its checked migration history. Reverting to the prior generator would again recycle positional IDs and fabricate recency. The rollback target requires regression validation before any activation. No deployed migration ran.
- PR #7 remains draft for independent review, full packaged startup, authenticated browser and clinical release validation. Next engineering work is TRUST-05/06 specialist availability, response-time evidence and replay-safe reputation, with BASE-03 continuing to track outstanding characterization.
