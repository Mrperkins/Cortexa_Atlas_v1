# Atlas engineering checkpoint — 2026-11-07

Run: `atlas-engineering-20261107-trust01`. Work: BASE-01–04 partial rebaseline; BASE-05 scoped characterization; TRUST-01 query/document embedding repair. PR: #7; branch: `agent/atlas-delivery-20261107`.

## Source and concurrency baseline

- Main: `9642dbbeb7831a04f685e253a9df99e001485f42`.
- Starting PR head: `fbf52b7733f4104af2e9b41db99c1c9f084105be`.
- Starting PR CI run `42364519380`: success. Main CI run `30530367118`: success.
- Writer lease claimed by commit `143f336e22b88aaefbd06936487f5c0ff08244eb`; no competing writer/open implementation PR found at bootstrap. Lease cleared in the implementation checkpoint.
- Read the current master delivery plan, governing directive/ontology/implementation plan/gap ledger/capability contract/runbook and integration TODO from authoritative sources. No AGENTS.md was found in the repository tree.
- Source snapshot retrieved through authenticated GitHub tools. Unchanged local text files were checked against Git blob hashes. An initial snapshot-writing extra newline caused a local migration-hash proof failure; corrected the local snapshot bytes, verified no remaining unchanged-file hash mismatch, and reran the suite successfully. No migration checksum or SQL was changed to make the test pass.

## Implementation

1. Added a database-free embedding transport in `server/embedding-client.ts`. Both batch and single-text APIs require an explicit query/document mode; invalid/missing modes fail before external transport.
2. DDx generate and stream now use `query`; trajectory-aware generation preserves its historical action context in the query text. Corpus embedding batches explicitly remain `document`.
3. Kept the existing provider endpoint, model identifier and stored-vector space unchanged. This is not a provider/model migration, index rebuild, clinical calibration or production activation. No schema migration/UI change is required for this internal request-mode repair.
4. Kept the legacy 32,000-character guard for compatibility and corrected its description. Token-aware chunking remains TRUST-02, not complete.
5. Provider HTTP-error text no longer includes response bodies that could echo clinical input. This is a bounded improvement, not completion of the broader PHI-safe logging program.
6. Added fake-transport tests and actual DDx callback execution tests, plus CI/package commands. The callback harness extracts and executes the production callback AST with fake storage/literature/model/embedding services. It is not a full HTTP, authentication, RLS or browser test.
7. Rebaselined gap-ledger interpretation without falsely marking 204 historical rows verified. Added BASE-05 so the bounded safe embedding repair does not require falsely declaring the entire route characterization backlog complete. BASE-01–04 remain in progress.

## Tests actually executed locally

Local runtime: Node 24.22.1/npm 11.9.0, not the CI-pinned Node 22/npm 10.9.4.

| Command/check | Outcome |
|---|---|
| `npm ci --ignore-scripts --no-audit --no-fund` | Passed; 475 packages installed from lockfile |
| `npm run test:embeddings` | Passed; explicit modes, provider bodies, input ordering, invalid mode/credentials, HTTP/network errors; fake services only |
| `npm run test:ddx-embedding-handlers` | Passed; generate, trajectory, stream, input rejection, vector-not-ready text search, grounded downstream request and preserved trajectory result |
| Regression mutation: temporarily change both route calls back to document mode | Handler tests fail as required; restored the fixed source before further verification |
| `npm run check` | Passed after implementation and new handler tests |
| `npm run test:safety` | Passed after snapshot-byte correction: embedding, truth/security/governance/uploads/Command/Wave2/Wave3/UI/contracts/capabilities |
| `npm run build` | Local runner blocked before build: tsx CLI IPC socket `EPERM` |
| `node --import tsx script/build.ts` | Passed; same checked-in build script, without tsx CLI IPC listener |

Existing build warnings include large client chunks, PostCSS source metadata and CJS `import.meta` use in the migration module. Successful bundling is not a production-startup proof. Preserve and investigate the startup issue under production-hardening work rather than hiding the warning.

## Live data and environment limitations

- Actual public-source imports this run: **0**. No new source adapter or durable public-feed job was implemented or represented as live.
- Real model/provider calls: **0**. No patient data or paid API use.
- Docker/psql/browser runtime was not available locally. Database/Node-22/build verification is delegated to the candidate head's existing CI matrix and must be inspected after publication.
- Direct Git shell clone failed because no shell GitHub credential was available. Authenticated GitHub reads/mutations worked and are the publication path. No credential was requested, printed or added to files.
- Existing legacy model availability/clinical suitability remains unverified. Do not use this fix to authorize it.

## Newly recorded source risk

TRUST-09: `server/db.ts` can automatically drop the embedding column/index on its dimension check. Verify actual pgvector typmod semantics and replace destructive startup behavior with explicit additive migration/rollback before production. No DB was started or modified in this run.

## Rollback and release state

Revert the embedding/route/client/test changes as a coherent commit to restore the previous internal behavior. No data conversion, vector recomputation or destructive rollback is needed. Keep PR draft and production activation unchanged. No merge, deployment, clinical authorization, research promotion, federation/export or external notification occurred.

## Next action

Inspect exact implementation-head CI, fix failures, then continue the route/job/cache characterization and remaining trust repairs (score semantics, real timestamps, specialist/reputation behavior and scoped legacy actions). Do not repeat TRUST-01 or claim remaining baseline/clinical gates are complete. The source-ingestion platform and regional/rare-case workflows remain on the linked full-scope backlog.

## Published code-head verification

Code commit: `c3d7090355afcbdefc00a46505a4e1955d858675`.
CI: https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/42382199929 — **success**.
All four required jobs completed successfully: proofs, typed-contracts (new handler tests, Node 22 typecheck and normal production build), wave2-postgis, wave3-postgres. This closes the local-runtime-version/DB test gap for this code checkpoint, not broader browser or clinical assurance.

An additional local production-bundle launch with an intentionally empty credential environment exited with the expected `DATABASE_URL must be set`; it did not contact a database or establish production startup readiness. The CJS import.meta warning remains an unvalidated deployment concern, not a reproduced startup failure.

This following metadata-only checkpoint records the verified code-head evidence. Its own exact-head CI must still be checked; later runs must not substitute an older green commit for their current head.
