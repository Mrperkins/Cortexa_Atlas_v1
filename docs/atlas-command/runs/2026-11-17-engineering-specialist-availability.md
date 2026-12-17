# Atlas engineering checkpoint, November 17, 2026

Writer run `atlas-engineering-20261117-specialist-availability`. [Draft PR #7](https://github.com/Mrperkins/Cortexa_Atlas_v1/pull/7) was the sole open Atlas PR, with no submitted reviews. Starting branch `8d19309c3c42c375a1ccd61ffebc360921e55c34`, Atlas main `9642dbbeb7831a04f685e253a9df99e001485f42`, Copilot main `80c47b6cc8ee047353aa4b8555cbd5ea6c71c991`, writer lease `ea079c27af6c3945da5e833c37d2242a7eadca2a`. [Starting head CI](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/43894118580) passed all five jobs. No applicable AGENTS.md was found in the Atlas tree or workspace ancestors. Reviewed the master plan, runbook, governing directive, ontology, implementation plan, gap ledger, capability contract, backlog, November 16 engineering and [independent audit](https://github.com/Mrperkins/Cortexa_Atlas_v1/blob/04eff0ec908a85478e1dab4a2a89aff9c4707e9e/docs/atlas-command/runs/2026-11-16-verification-and-ingestion-audit.md).

## BASE-03 / TRUST-05 / V-10

- Removed the specialist simulation from startup, the five-minute timer and three legacy ingestion completion paths. Retained ingestion and stats event publication from remaining paths.
- The specialist directory continues to return clinician records, but suppresses legacy availability and response-time values that cannot be distinguished from simulated data. Demo seed and stored legacy rows are retained. Dashboard and consult roster label availability unknown. The profile separately returns and edits its saved response-time goal and reports measured average as unknown. Timing-based achievements remain locked and unsupported timed-response points are absent from the breakdown.
- Removing the simulation also halts its reputation writes. Existing scores and unrelated ranking logic are preserved. TRUST-06 remains open for previously inflated values, evidenced contributions/outcomes and replay-idempotent reputation.
- No schema or data migration. The JSON profile goal is additive and the directory fields were optional. Preserve database values for a future provenance-backed migration. A code revert would restore unsupported claims and writes and should only be considered in isolated synthetic testing. No Copilot changes.

## Checks

- 261 text/code blobs verified against Git. Binary assets omitted. Shell Git lacked credentials. Locked dependency installation succeeded locally. Authenticated GitHub connector used for publish.
- `npm run check && npm run test:safety` passed, including the capability contract, Wave 2/3 synthetic proofs and replay.
- `node --experimental-strip-types scripts/verify-audited-trust.mjs && npm run test:ddx-embedding-handlers && npm run test:retrieval-ui` passed. The new fixture executes the actual directory projection and profile method with synthetic persisted values and mocked database access, checks saved goal separation and verifies the obsolete refresh calls are gone. It also checks the availability label in source. This does not exercise a browser or authenticated database role.
- `node --import tsx script/build.ts && node --experimental-strip-types scripts/verify-packaged-migrations.mjs` passed, including packaged migration relocation, replay and rollback. Existing build warnings remain.
- `node --experimental-strip-types server/seed/verify.seed.ts && node --experimental-strip-types scripts/seed-demo.mjs --dry-run` passed. Ten synthetic demo cases were prepared, zero written.
- Chromium exited 134 when the process-singleton socket could not be created. No local Docker or psql, and no authorized disposable staging endpoint was available. Browser and authenticated API acceptance remain open.
- All five jobs passed on exact implementation head `205257088f4cc6939996f138ab5d6a67a95318d7`, including the specialist fixture, build and disposable PostgreSQL. [CI results](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/44106066861)

No public records, live models, publisher calls, ingestion leases or checkpoints. The legacy scheduled jobs remain disabled and no approved durable public source was implemented by this slice, so source versions, rejects, lag and freshness remain unmeasured. INGEST-01–04 precede the first production-ready public adapters. No activation. Next prioritize TRUST-06 and keep independent review open.
