# Atlas engineering checkpoint, November 9, 2026

Run ID `atlas-engineering-20261109-packaging-stream`. Engineering writer for [PR #7](https://github.com/Mrperkins/Cortexa_Atlas_v1/pull/7) on `agent/atlas-delivery-20261107`.

## Baseline

- Atlas main `9642dbbeb7831a04f685e253a9df99e001485f42`. Copilot main `80c47b6cc8ee047353aa4b8555cbd5ea6c71c991`.
- Starting integration head `a3d270caaab79d7245b8cf3139dbff30165b77ec`, with [all five jobs green on that head](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/42525989564). The [independent audit](2026-11-08-verification-and-ingestion-audit.md) supplied the two regressions. The prior engineering code head was `4e0c9ab41e6ff17888854c91c3a51e3e949dcf92`.
- Reviewed the current master plan, runbook, backlog, directive, ontology, implementation plan, gap ledger, capability contract and previous run evidence. The recursive repository tree contained no applicable AGENTS.md. Only PR #7 was open, with no submitted reviews. The writer lease was acquired in `7420dc89dd26ce1e17ced29dea0641479dd73f23`.
- The disposable test directory used 235 tracked files whose Git blob hashes matched the starting head. Historical binary attachments were omitted. Shell Git lacked credentials. Local Docker and psql were absent. GitHub Actions supplies the disposable database jobs and the repository's pinned CI runtime.

## Changes and compatibility

| ID | Changes | Evidence boundary |
| --- | --- | --- |
| REL-09, audit V-03 | `server/db/migrations.ts` resolves checked SQL beside the packaged CommonJS entry point. `script/build.ts` supplies the CJS import metadata value and still copies the original migrations. Native ESM retains its existing lookup. | No SQL, schema, history or checksum changed. An absent or modified packaged file fails before the migration runner queries the database. The existing lock, transaction and rollback flow remains. |
| TRUST-11, audit V-04, PRES-003 | `client/src/pages/ddx.tsx` commits a DDx result after a boolean completion event and parsed differential list. Premature EOF or errors clear the preview, show a retry message and release the stream. | Quick DDx keeps its existing SSE framing and case-grounding notice. Panel and rare-disease search entry points are preserved. |
| BASE-03, BASE-04 | Added two regression scripts and wired them into the existing `typed-contracts` CI job. Added the scoped inventory below and linked the evidence from the original gap ledger. | Source characterization and synthetic proofs cover the stated paths. Broader authenticated API, replay, browser and release acceptance remains open. |

### BASE-03 follow-up inventory

| Path | Observed on starting head | Next acceptance evidence |
| --- | --- | --- |
| `server/matching.ts` → `client/src/pages/dashboard.tsx` and `notifications.tsx` | Two candidate paths add 15 to similarity before storing `conf`. A dashboard summary treats 90 as urgent. Generated alert ages are randomized. `SYN-A-` rows are deleted and recreated with ordinal IDs. | TRUST-03/04 must exercise indexed and fallback scoring, honest similarity labels, real timestamps, stable identity and safe treatment of legacy rows and prior review. |
| `server/routes.ts` → `server/storage.ts` | Alert reads require signal-read capability and call the legacy reader without request scope. Confirm writes include tenant/environment predicates and return success without checking an affected row. The signal route uses one in-memory cache with a 90-second TTL and an older-cache failure fallback. | TRUST-07 requires tenant/environment/purpose isolation, affected-row handling, stale-cache behavior, and typed review/SSE gates across both successful and denied paths. |
| `server/index.ts` → `server/storage.ts` | Startup generates alerts and refreshes specialists. Specialist refresh repeats every five minutes, rotates/randomizes status, derives response times and adds points to the stored score. Similarity index rebuild replaces the existing table contents in legacy paths. | TRUST-05/06 require synthetic-only simulation, verified operational status, deterministic/replay-safe contributions and preexisting-record tests. Include startup and refresh callers when characterizing cache and index isolation for TRUST-07. |

## Executed checks

| Command or check | Result |
| --- | --- |
| Both November 8 repro commands on the starting snapshot | Failed as expected. The bundled migration reported `ERR_INVALID_ARG_TYPE` before a fake query. Truncated DDx EOF left a partial preview and no visible error. |
| `npm ci --ignore-scripts --no-audit --no-fund` | Passed locally. 475 locked dependencies with Node 24.22.1/npm 11.9.0. |
| `node --experimental-strip-types scripts/verify-ddx-stream-lifecycle.mjs` | Passed nine synthetic cases including byte-split UTF-8, complete result on an open transport, explicit error, early EOF, metadata-only, empty body, non-boolean completion, invalid JSON or missing differential, and read failure. The original November 8 stream repro passed after the fix. |
| `npm run check` | Passed locally. |
| `npm run build` and `node --import tsx script/build.ts` | The npm launcher failed on a restricted tsx IPC socket. The direct invocation of the same build script passed. Existing PostCSS and bundle-size warnings remain. |
| `node --experimental-strip-types scripts/verify-packaged-migrations.mjs` | Passed for both checked SQL files from the built distribution. Covers native control, relocated CommonJS path with an unrelated working directory, missing and tampered package inputs before database access, history/idempotency, successful transaction and rollback. The runner uses a fake query client. |
| `npm run test:{truth,security,governance,uploads,command,capabilities,ddx-embedding-handlers,retrieval-ui,command:contracts,wave2,wave3,wave3:ui}` | All 12 scripts passed locally. Includes command replay, synthetic scope gates, model/retrieval fixtures and UI contract/SSR proofs. |
| `npm run test:safety` | Passed locally. Includes embedding transport and schema fixtures plus the Command, security and capability proofs. |
| Chromium headless startup and local database availability | Browser startup failed when the environment denied its process-singleton socket. No browser workflow ran. Local Docker/psql were absent, so database jobs are verified through CI. |

The original CJS audit reproduction remains historical. It evaluated CJS text without Node's CommonJS directory globals. The regression job loads a real relocated `.cjs` file with Node and checks SQL copied by the production build.

## Published verification

Code commit [`c490a7c8a279`](https://github.com/Mrperkins/Cortexa_Atlas_v1/commit/c490a7c8a279f3b423a37e8c079ed336b6befa49). [Exact-head CI](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/42633803050) completed successfully with Node 22/npm 10.9.4. All five jobs passed: `proofs`, `typed-contracts`, `embedding-postgres`, `wave2-postgis` and `wave3-postgres`. The typed job ran the DDx lifecycle regression, TypeScript, production build and relocated CommonJS migration check. Database jobs exercised disposable pgvector and PostGIS instances. The relocated CJS proof used a fake query client and the exact SQL emitted by the production build. Full packaged startup against a disposable database remains an open release test.

The local seed, DDXPlus adapter and demo-case fixture proofs passed. The seed dry-run prepared 10 synthetic cases in one batch and imported 0.

## Ingestion, review and rollback

- Public records imported, live source requests and live model calls in this run were each **0**. No eligible durable public job or staging control target was available. Source revisions, cursors, lag, rejection counts and freshness are unknown. INGEST-01–04 still gate the first real adapter work in INGEST-05/06. Existing Wave 2 synthetic fixture tests ran without public ingestion.
- PR #7 stays draft. The application head passed exact-head CI. This evidence-only follow-up has its own workflow run. Independent review, release acceptance and production authorization remain open. The GitHub integration could not read main's branch-protection settings (403).
- Rollback is a reviewed code revert or an artifact redeploy to a previously validated version. It requires no data migration or history edit. The pre-fix bundle has a known startup regression, so validate the target artifact before using it.
- Next engineering action is BASE-03 behavior characterization of the two alert-score paths, alert identity/review lifecycle and the feed/notification consumers before TRUST-03/04. Preserve the open tenant and specialist gates. Continue source admission and jobs once their dependencies clear.
