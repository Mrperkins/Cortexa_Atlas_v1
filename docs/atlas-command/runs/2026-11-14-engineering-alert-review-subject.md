# Atlas engineering checkpoint, November 14, 2026

Run `atlas-engineering-20261114-alert-review-subject`. Writer role. Active draft [PR #7](https://github.com/Mrperkins/Cortexa_Atlas_v1/pull/7). Atlas main `9642dbbeb7831a04f685e253a9df99e001485f42`, Copilot main `80c47b6cc8ee047353aa4b8555cbd5ea6c71c991`, starting branch head `825422593f18e3e588fd14f5cf0559e6790a1b40`, writer lease commit `eeee977b51607d6395985878c2aef4b16b3443ea`. PR #7 was the sole open Atlas PR and showed no submitted reviews. The managed connection returned HTTP 403 for branch-protection details. Independent review remains open. Starting [exact-head CI](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/43512507644) completed all five jobs successfully. Read the current master plan, runbook, backlog, directive, ontology, phased plan, gap ledger, preservation contract, Copilot trajectory roadmap and previous independent audit. No applicable AGENTS.md in the Atlas tree or workspace ancestors.

[Implementation commit](https://github.com/Mrperkins/Cortexa_Atlas_v1/commit/7abbc937c085272f49879c5907124790c6e16ec0) passed [exact-head CI](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/43607509258). All five jobs succeeded. The follow-up changes only the dated evidence and backlog and releases the writer lease.

## Code and evidence

- **BASE-03, TRUST-04/07, PRES-011, V-15.** `server/matching.ts` now versions generated alerts on ordered case roles and displayed location/flag in addition to the existing hypothesis and kind. The same pair ID stays stable, and ranking-only refreshes preserve the current review. An updated revision clears confirmation and saves prior reviewed evidence. The existing confirm API checks the expected revision, so requests for stale evidence cannot confirm its successor.
- `scripts/verify-generated-alerts-postgres.mjs` adds synthetic regressions for role-only changes, a corrected matched location, and idempotent history on replay. Indexed/fallback parity, review persistence on score-only changes, and loopback database safeguards remain covered.
- No schema migration needed. The existing version column and JSON history accommodate the new fields. Earlier history stays readable. Revert the code and fixture together if needed. Reverting does not reinstate earlier reviews. Atlas cannot reconstruct evidence for historical reviews already carried forward under the old predicate.
- The original gap ledger and delivery backlog keep their broader acceptance scope. No Copilot changes.

## Actual checks

| Check | Result |
| --- | --- |
| Connector reads and 258 Git-verified text and code blobs, `npm ci --ignore-scripts --no-audit --no-fund`, `npm run check` | Passed locally with Node 24.22.1/npm 11.9.0. Git shell remote access failed for lack of credentials. Binary assets were omitted from the local checkout. |
| `npm run build` | Local tsx launcher failed with EPERM creating an IPC pipe. The equivalent in-process `node --import tsx script/build.ts` succeeded with existing PostCSS and bundle-size warnings. `node --experimental-strip-types scripts/verify-packaged-migrations.mjs` passed with relocated SQL, replay and rollback fixtures. |
| `npm run test:safety`, `npm run test:command:contracts`, `npm run test:wave2`, `npm run test:wave3`, `node scripts/verify-capability-contract.mjs` | Passed, including synthetic replay, command checks and the 54-capability contract. |
| `npm run test:ddx-embedding-handlers`, `npm run test:retrieval-ui`, `node --experimental-strip-types scripts/verify-ddx-stream-lifecycle.mjs`, `node --experimental-strip-types scripts/verify-audited-trust.mjs` | Passed with fake providers, server-rendered UI, a stubbed confirmation handler and rare-catalog failure fixtures. |
| November 13 role-swap and November 12 orientation reproductions using `node --experimental-strip-types` | Both passed against the changed generator with stubbed DB writes. The role-swap reproduction failed with the expected assertion against the starting version. Syntax check of the expanded PostgreSQL fixture passed. |
| Disposable PostgreSQL/PostGIS/pgvector | Local Docker, Podman, postgres and psql absent. The [exact-head Wave 2 job](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/43607509258) passed PostGIS migration and tenant isolation and the expanded real PostgreSQL alert fixture. The pgvector and Wave 3 PostgreSQL jobs also passed. |
| Browser | Headless Chromium exited 134 before any app page was loaded because its process-singleton socket was denied. No authenticated disposable staging or browser E2E result. |
| Seed fixtures | Seed, DDXPlus loader and synthetic demo normalization passed. `node --experimental-strip-types scripts/seed-demo.mjs --dry-run` prepared 10 synthetic records, imported 0. |

## Ingestion and release

Zero live source calls, public imports and live model calls. No admitted durable public adapters or authenticated disposable ingestion endpoint were available. Public source versions, checkpoints, rejections, lag, raw snapshots and observed freshness are unmeasured. **INGEST-01–04** precede the first public adapter work under **INGEST-05/06**. No production activity, PHI or activation.

Continue BASE-03 characterization for TRUST-05/06 using the existing specialist availability and reputation audit. Full review authorization, tenant/environment/purpose coverage and browser assurance remain open under BASE-04/TRUST-07, as do integrated place-to-case evidence and ingestion gates.
