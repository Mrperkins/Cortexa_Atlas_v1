# Atlas verification and ingestion audit, November 13, 2026

## Baseline and checks

Draft PR [#7](https://github.com/Mrperkins/Cortexa_Atlas_v1/pull/7) was the only open PR. Tested branch `agent/atlas-delivery-20261107` at `fc1a3b5391ab719703413e09d185f1dad10b2016`. Atlas main was `9642dbbeb7831a04f685e253a9df99e001485f42`. Copilot main was `80c47b6cc8ee047353aa4b8555cbd5ea6c71c991`. There was no submitted review or writer lease. The [engineering checkpoint](2026-11-13-engineering-alert-orientation.md) identifies application commit `f5c5dff2444e565b4301edc25bd9905be0e8af5c`. Reviewed the current Library plan, runbook, backlog, directive, ontology, implementation plan, gap ledger, capability contract and prior audit. The tracked tree and workspace ancestors had no applicable AGENTS.md.

| Check | Result |
| --- | --- |
| [CI on the tested SHA](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/43445344460) | All five jobs and their steps passed. Includes PostgreSQL generated-alert review and orientation regression, pgvector and Wave 2/3 isolation fixtures. |
| `npm ci --ignore-scripts --no-audit --no-fund`, `npm run check`, `node --import tsx script/build.ts`, `node --experimental-strip-types scripts/verify-packaged-migrations.mjs` | Passed locally using 256 Git-verified text/code blobs. Visual assets were omitted. The build emitted existing PostCSS and size warnings. |
| `npm run test:safety`, `npm run test:ddx-embedding-handlers`, `npm run test:retrieval-ui`, stream lifecycle and audited trust scripts with `node --experimental-strip-types` | Passed. Includes Command replay, retrieval grounding, rare catalog outage handling and stubbed HTTP alert review. |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-12-verification-pair-orientation-repro.mjs` | Passed. The indexed and reversed fallback inputs kept the same pair ID, subject and hypothesis. |
| Seed, DDXPlus-loader and demo fixtures plus `node --experimental-strip-types scripts/seed-demo.mjs --dry-run` | Passed. Prepared ten synthetic cases and imported zero. |
| Browser and full packaged application smoke | Chromium exited 134 after its process-singleton socket was denied. Docker, Podman and PostgreSQL tools were absent. No authorized authenticated disposable app endpoint was available. |

## V-15. Review revision misses a material change of subject

The [synthetic reproduction](2026-11-13-verification-reviewed-case-role-repro.mjs) swaps which of two cases is resolved while keeping both hypotheses identical. The same cold-sweep alert switches its unresolved subject from SYN-B to SYN-A and changes its matched location. The captured SQL revision predicate tests only the existing revision, hypothesis text and alert type. Neither case role participates, so the current expression would preserve the earlier review when applied. The new reproduction exits 1 and inspects generated SQL with stubs. It does not execute that SQL against PostgreSQL. See `server/matching.ts:80–97,208–226`.

Map to **BASE-03, TRUST-04, TRUST-07 and PRES-011**. Include a meaningful subject or evidence-attribution change in revision handling, preserve earlier review history, and prove the transition in PostgreSQL. Continue **TRUST-05/06** for specialist availability and replay-safe reputation.

## Ingestion and release

Zero public imports, publisher calls and live model calls. The supported Command connector is synthetic-only and legacy public schedules are commented out. No approved durable public job or authenticated staging control endpoint was available. Leases, checkpoints, freshness, lag, rejections, dead letters, schema drift, rights, coverage, raw snapshots, independent origins and correction propagation remain unknown for live sources. **INGEST-01–04** gate the first weather and public-health adapters in **INGEST-05/06**. Wave 2 replay and duplicate/conflict checks used synthetic sources.

Rare catalog and DDx grounding fixtures passed. **PLACE-02/05** and **RARE-05/06** still gate integrated evidence cards and patient-to-place context. Claim entailment, temporal and geographic fit, retained nonlocal rare alternatives and correction propagation require verification when those workflows exist. Independent review and production authorization remain open. This checkpoint contains audit evidence only.
