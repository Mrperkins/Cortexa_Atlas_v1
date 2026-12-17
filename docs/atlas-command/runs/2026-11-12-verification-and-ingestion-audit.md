# Atlas verification and ingestion audit, November 12, 2026

## Tested baseline

[Draft PR #7](https://github.com/Mrperkins/Cortexa_Atlas_v1/pull/7) was the only open PR. Tested head `d2c75fffa7545ae6c54b9bfa2bace8388d06d582` on `agent/atlas-delivery-20261107`. Atlas main was `9642dbbeb7831a04f685e253a9df99e001485f42`. Copilot main was `80c47b6cc8ee047353aa4b8555cbd5ea6c71c991`. No writer lease, submitted review or production authorization was recorded. The latest [engineering checkpoint](2026-11-12-engineering-alert-evidence.md) cites code commit `5b4e02f06a25c590376f2a71060a84c33d8ebeb8`.

Read the current master plan, runbook, backlog, directive, ontology, implementation plan, gap ledger, capability contract and prior audit. The tracked tree and workspace ancestors had no applicable AGENTS.md. Local tests ran against 253 Git-verified text/code blobs with Node 24.22.1. The snapshot omitted visual assets and attachments.

## Checks

| Command or job | Observed result |
| --- | --- |
| [CI on the tested commit](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/43240348346) | All five jobs completed successfully. The Wave 2 PostgreSQL step ran migration 0007 twice, preserved prior review history after evidence changes, checked empty-index fallback and verified rollback of a failed index replacement. pgvector and Wave 2/3 isolation checks passed within their own fixtures. |
| `npm ci --ignore-scripts --no-audit --no-fund`, `npm run check`, `node --import tsx script/build.ts`, `node --experimental-strip-types scripts/verify-packaged-migrations.mjs` | Passed. Installed 475 dependencies. Local build emitted existing PostCSS and size warnings. Packaged SQL tests use a fake query client. |
| `npm run test:safety`, `npm run test:ddx-embedding-handlers`, `npm run test:retrieval-ui`, `node --experimental-strip-types scripts/verify-ddx-stream-lifecycle.mjs`, `node --experimental-strip-types scripts/verify-audited-trust.mjs` | Passed. Includes Command replay, rare catalog availability and DDx grounding, and rejection of stale, missing or invalid generated review revisions. The loopback API fixture uses stubs. |
| Seed, DDXPlus-loader and demo fixture scripts, `node --experimental-strip-types scripts/seed-demo.mjs --dry-run`, and the November 7 startup and retrieval reproductions | Passed. Prepared 10 synthetic cases in one batch, imported zero. |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-12-verification-pair-orientation-repro.mjs` | Exit 1 after positive controls passed. See V-14. No real database writes or publisher calls. |
| Browser and combined packaged application | Chromium exited 134 after its process-singleton socket was denied. Local Docker, Podman and psql were unavailable. No authorized authenticated disposable application endpoint was available. Full browser and packaged application tests remain open. |

## V-14. Pair orientation can change which hypothesis is presented

The [synthetic reproduction](2026-11-12-verification-pair-orientation-repro.mjs) holds the two input cases and their hypotheses constant. Indexed matching presents SYN-A first and selects hypothesis one. An empty index invokes the bounded case fallback. When it returns SYN-B first, the same pair ID and alert kind now present hypothesis two and reverse the source and matched case. The generator produces both candidate writes in the reproduction. PostgreSQL's already-tested evidence comparison treats a changed hypothesis as a new revision, so this path can request re-review even when the underlying case inputs did not change. See `server/matching.ts:109–118,128–140,175–205`.

Map to **BASE-03, TRUST-04, TRUST-07 and PRES-011**. Add paired indexed/fallback fixtures with different case hypotheses. Keep evidence attribution and direction explicit, and distinguish a material evidence change from row ordering or retrieval availability. TRUST-05/06 specialist trust issues also remain open.

## Ingestion and release gates

**Zero public imports, zero live publisher requests and zero live model calls.** The supported Command connector is synthetic-only and the legacy publisher schedules are commented out. No approved durable public job or authenticated staging control endpoint was available. Live leases, checkpoints, freshness, lag, rejection/dead-letter counts, schema drift, rights and coverage, raw snapshots, independent origins and correction/retraction propagation remain unknown. Synthetic Wave 2 replay covered three sources, five facilities and 42 encounters. INGEST-01–04 gate the first weather and public-health adapters in INGEST-05/06.

Rare-catalog and DDx grounding controls passed. PLACE-02/05 and RARE-05/06 remain open, including claim entailment, geographic and temporal fit, correction propagation and retention of plausible nonlocal rare alternatives. No integrated regional evidence card or patient exposure join was available for verification. Independent review and production authorization remain open.
