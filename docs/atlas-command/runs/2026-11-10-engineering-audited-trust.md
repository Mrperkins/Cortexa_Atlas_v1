# Atlas engineering checkpoint, November 10, 2026

Run `atlas-engineering-20261110-audited-trust` on [draft PR #7](https://github.com/Mrperkins/Cortexa_Atlas_v1/pull/7), branch `agent/atlas-delivery-20261107`.

## Starting evidence

- Atlas main `9642dbbeb7831a04f685e253a9df99e001485f42` and Copilot main `80c47b6cc8ee047353aa4b8555cbd5ea6c71c991`. PR #7 was the only open PR, draft and without submitted reviews.
- Starting integration head `5c29a4dcc3bc7060141d9757016b0b602ad855be`. [Starting exact-head CI](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/42701861249) passed all five jobs. The [independent audit](2026-11-09-verification-and-ingestion-audit.md) found the three behavior gaps addressed here. The preceding engineering checkpoint was `c84d5f562b2cb2449c9130e9d9b5de6a352990c9`.
- Read the current Library plan, engineering runbook, backlog, governing directive, ontology, implementation plan, gap ledger and capability contract. The tracked tree and workspace ancestors contained no applicable AGENTS.md. The writer lease was acquired in `eb27da9ef67f432369fe4163e453e22d41304ac2`.
- A disposable directory was populated with 240 text and code blobs matched against the starting remote tree. Historical binary assets were omitted. Shell Git credentials, Docker and local PostgreSQL binaries were unavailable. GitHub connector writes and exact-head CI provided the supported path.

## Changes and evidence boundaries

| ID | Behavior | Files and compatibility |
| --- | --- | --- |
| TRUST-12 / V-05 | A failed term lookup returns 503 with a retry state. Partial or malformed results leave no cache entry. A fully covered empty response remains `200 []` and cacheable. Recovery bypasses old false negatives. | `server/routes.ts`, `client/src/pages/ddx.tsx`. Success still returns the legacy array. The first-three-term provider cap stays in place and the UI explains it. The catalog search remains distinct from a validated phenotype mapping. |
| TRUST-13 / V-06 | The tenant/environment-scoped UPDATE must transition one row before success or confirmation event dispatch. A missing, out-of-scope or already-confirmed row receives the same 404. | `server/routes.ts`, `client/src/pages/notifications.tsx`. Successful first review retains `{ok:true}`. Repeat requests generate no duplicate event. The card refreshes after either outcome and shows failure. |
| TRUST-14 / V-07 | Quick DDx and refinement parse entry shape and optional text/list fields before rendering. An unscored entry has no score bar. Numeric zero and valid scores remain distinct from unknown. The view identifies model scores as uncalibrated and displays them out of 100. | `client/src/lib/ddx-result.ts`, `client/src/pages/ddx.tsx`, `shared/schema.ts`. Refinement accepts an omitted prior score and retains zero. Case grounding and completion checks remain active. Specialist panel scoring and evidence-policy work remain separate. |
| BASE-03 / REL-02 | Added a loopback HTTP, real callback and SSR regression based on the independent reproduction. Updated the existing stream lifecycle harness and CI. | `scripts/verify-audited-trust.mjs`, `scripts/verify-ddx-stream-lifecycle.mjs`, `.github/workflows/ci.yml`. Original November 9 audit remains a historical reproduction tied to its tested SHA. |

## Executed checks

| Check | Result |
| --- | --- |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-09-verification-synthetic-repro.mjs` on the starting head | Reproduced all three original failures. Exit 1 was expected. |
| `npm ci --ignore-scripts --no-audit --no-fund` | Passed, 475 locked dependencies. Local Node 24.22.1/npm 11.9.0. |
| `node --experimental-strip-types scripts/verify-audited-trust.mjs` | Passed. Seven stubbed publisher calls cover outage, bypass of stale namespace, retry recovery, valid empty cache reuse, partial failure and malformed response. Scoped confirmation emits one stub event, with zero for absent or repeat rows. The actual renderer distinguishes six score cases, rejects five malformed payloads, and preserves missing/zero scores on refinement. Rare-search retry UI state exercised. Fake storage and provider. No outbound requests or real database writes. |
| `node --experimental-strip-types scripts/verify-ddx-stream-lifecycle.mjs`, `npm run test:ddx-embedding-handlers`, `npm run test:retrieval-ui` | Passed. Nine stream fixtures, both handlers and the grounding SSR checks. |
| `npm run check`, `node --import tsx script/build.ts`, `node --experimental-strip-types scripts/verify-packaged-migrations.mjs` | Passed locally. Build emitted the existing PostCSS and size warnings. The relocated production-format migration proof still passes. |
| `npm run test:safety` and seed, DDXPlus and demo fixtures | Passed locally. Seed dry-run prepared 10 synthetic cases in one batch, imported 0. |
| Browser and full database-backed app startup | Chromium denied its process-singleton socket and exited 134. No browser workflow ran. Local Docker and psql were absent. Existing CI database jobs cover their own pgvector/PostGIS tests. The new loopback confirmation fixture does not exercise deployed auth or RLS. |

## Published verification

Application commit [`51ff022761de`](https://github.com/Mrperkins/Cortexa_Atlas_v1/commit/51ff022761de440d4bae756e52fc4abfdb8645d1) passed all five [exact-head CI jobs](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/42833070122). The typed job ran the new trust regression, stream lifecycle, TypeScript, production build and packaged SQL proof on Node 22/npm 10.9.4. The other jobs verified offline proofs and disposable pgvector and Wave 2/3 PostGIS fixtures. The database jobs did not run the new legacy HTTP routes against PostgreSQL.

## Source, rollback and next action

- **0 public imports, 0 live source requests, 0 live model calls.** The Orphanet requests in the regression were stubs. No approved durable public job or configured staging control endpoint was available. Cursor, lag, freshness, rights/coverage, rejection and correction evidence remain unknown for live feeds. INGEST-01–04 gate weather and public-health adapters in INGEST-05/06.
- No database schema migration is needed. The cache key change bypasses old entries without rewriting or deleting them. Reverting this code would restore the old cache read path and prior review/DDx behavior. Any rollout rollback requires a reviewed artifact and validation of the affected paths before use. The synthetic fixtures did not touch deployment data.
- PR #7 stays draft for independent review and release validation. No clinical or production activation was authorized in this checkpoint.
- Next is BASE-03 characterization of generated alert scoring, timestamps and preservation of reviews through regeneration before TRUST-03/04. Keep the broader TRUST-07 authenticated isolation gate, reproducible combined database startup, and RARE/PLACE evidence gates open.
