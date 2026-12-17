# Atlas verification and ingestion audit, November 11, 2026

## Tested commit

- [Draft PR #7](https://github.com/Mrperkins/Cortexa_Atlas_v1/pull/7) was the only open PR. Its branch `agent/atlas-delivery-20261107` was at `841400e2256370916708cf7125bbbf97f498b938`. Atlas main was `9642dbbeb7831a04f685e253a9df99e001485f42`. Copilot main was `80c47b6cc8ee047353aa4b8555cbd5ea6c71c991`.
- The [engineering checkpoint](2026-11-11-engineering-generated-alerts.md) points to application commit `0fcaac67b5fefe73fcd14264878a0f5d0dfc8d11`. The writer lease was clear. There were no submitted reviews or recorded production authorization. BASE-03 remains open.
- Read the current master plan, engineering runbook, backlog, directive, ontology, implementation plan, original gap ledger, capability contract and previous verification checkpoint. The current tree and workspace ancestors had no applicable AGENTS.md. The local snapshot used 249 verified Git blobs and omitted 45 visual or attachment blobs. Local runtime was Node 24.22.1 and npm 11.9.0.

## Executed checks

| Check | Actual result |
| --- | --- |
| [CI for the tested commit](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/43042355375) | **Five jobs passed on the stated SHA.** Verified the dedicated generated-alert replay step completed in the disposable Wave 2 PostgreSQL job. It ran migration 0006 twice and checked indexed/fallback scores, bounded display, scope predicates, prior review, reorder, retirement/reactivation, legacy retention and ticker urgency. The fixture used the CI service role in a temporary schema. The other database checks tested their own isolation paths. |
| `npm ci --ignore-scripts --no-audit --no-fund`, `npm run check`, `node --import tsx script/build.ts`, `node --experimental-strip-types scripts/verify-packaged-migrations.mjs` | Passed locally. Installed 475 locked dependencies. The build emitted existing PostCSS and size warnings. The package fixture checks migration 0006 with a fake query client. |
| `npm run test:safety`, `npm run test:ddx-embedding-handlers`, `npm run test:retrieval-ui`, `node --experimental-strip-types scripts/verify-ddx-stream-lifecycle.mjs`, `node --experimental-strip-types scripts/verify-audited-trust.mjs` | Passed locally. Includes deterministic Command and Wave 2/3 replay, synthetic scope controls, DDx degradation and stream completion, rare catalog availability, zero-row review behavior and score handling. Loopback API tests use stubs. |
| Seed, DDXPlus-loader and demo source fixtures, `node --experimental-strip-types scripts/seed-demo.mjs --dry-run`, and the November 7 startup/retrieval reproductions | Passed locally. Ten synthetic cases prepared in one batch and zero imported. Compatible vector preservation and fallback evidence remained intact. |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-11-verification-generated-alert-evidence-repro.mjs` | Two safety expectations failed after positive controls passed. Actual generator executed with a controlled clock and in-memory database/notification stubs. Zero live publisher calls and zero database writes. |
| Browser and packaged application smoke | Chromium exited 134 after the process-singleton socket was denied. Docker, Podman and PostgreSQL binaries were absent. There was no authorized authenticated disposable application endpoint. Full browser, packaged startup and authenticated alert confirmation remain open. |

## Independent findings

| Finding | Observed behavior | Backlog and acceptance |
| --- | --- | --- |
| **V-12. Review follows a materially changed hypothesis.** | After a synthetic pair was reviewed, rerunning unchanged input preserved its ID and review. Updating the indexed diagnosis changed the displayed hypothesis and alert type from `match` to `cold_sweep` under the same ID. The upsert preserved `confirmed=true`, which the notification card displays as **Reviewed**. See `server/matching.ts:102–117,193–202` and `client/src/pages/notifications.tsx:125–128`. | **TRUST-04**, **TRUST-07**, **PRES-011**. Preserve stable pair identity and the historical review. Bind the current review indicator to an evidence revision and require a new review on material changes. Cover corrected diagnoses, kind changes and reordering with unchanged evidence. |
| **V-13. An empty similarity snapshot can retire a supported match.** | With the same two synthetic cases still available to fallback, a successful index query returning zero rows retired the match with **zero** fallback reads. Forcing the query to throw reached fallback once and reactivated the same reviewed ID. Both index builders issue `TRUNCATE TABLE similarity_index` before separate batch inserts. The empty snapshot fixture reproduces the generator's reaction. It does not establish the frequency of an interleaving in a deployment. See `server/matching.ts:90–122,179–191` and `server/storage.ts:1394,1475`. | **BASE-03**, **TRUST-04**, **TRUST-07**. Distinguish a complete, empty generation from an incomplete or unavailable index. Publish a completed index snapshot atomically or hold active membership until source readiness is established. Verify interrupted rebuild, deliberate complete empty, fallback and recovery. |

The [reproduction](2026-11-11-verification-generated-alert-evidence-repro.mjs) records exact outputs and assertions. The scope is synthetic alert evidence and reconciliation, without clinical records or outbound messages.

## Ingestion and release state

| Area | Observed evidence and limit |
| --- | --- |
| Admitted job and runtime access | **Zero public imports, zero publisher requests and zero live model calls.** No approved durable public adapter or authenticated staging job-control endpoint was available. The current connector permits synthetic test ingest and denies staging/production synthetic ingest. Legacy public ingestion schedule starts remain commented out. |
| Live cursor, freshness and source quality | Live lease, cursor, lag, freshness, rejection/dead-letter counts, publisher schema drift and verified geographic coverage remain unknown. Wave 2 fixture results cover three synthetic sources, five facilities and 42 encounters with replay and duplicate/conflict checks. |
| Rights, lineage and revision | Synthetic fixtures cover declared permitted uses and local record identity. Actual license/attribution, raw snapshots, independent publisher origins, correction/retraction propagation and downstream invalidation still require admitted sources and versioned lineage. **INGEST-01–04** gate the first weather/public-health adapters in **INGEST-05/06**. |
| Regional cards and rare-case evidence | Catalog outage, input validation and grounding fixtures passed. **PLACE-02/05**, **RARE-05/06** and their WORLD prerequisites remain open. No integrated evidence card or patient-to-place exposure join could be exercised. Acceptance still requires claim entailment, validity windows and geographic overlap, retained nonlocal rare alternatives, and correction propagation. |

The next engineering priorities are evidence-versioned review and safe handling of incomplete similarity snapshots alongside the already reproduced TRUST-05/06 specialist issues. Independent review, authenticated release tests and production authorization remain open. This checkpoint contains only the audit and synthetic reproduction.
