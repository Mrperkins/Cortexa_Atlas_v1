# Atlas engineering checkpoint — November 20, 2026

Run `atlas-engineering-20261120-reputation-time-precision`. Scope: TRUST-06 / BASE-03 / BASE-04 / PRES-012 and independent audit V-19-01.

## Remote baseline and writer control

- Atlas main `9642dbbeb7831a04f685e253a9df99e001485f42`; integration starting head `858c54a534a1b26269d84fedaaf41bd849551f21`.
- [Draft PR #7](https://github.com/Mrperkins/Cortexa_Atlas_v1/pull/7) is the sole open Atlas PR; no submitted reviews at bootstrap. Copilot main `80c47b6cc8ee047353aa4b8555cbd5ea6c71c991`.
- Starting exact-head [CI run 44542398716](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/44542398716) passed all five jobs.
- Read the current master delivery plan `libfile_57e61d1d40d881918007e20e22d1b619`, runbook, backlog, master directive, target ontology, implementation plan, gap ledger, capability contract, latest engineering checkpoint, November 19 audit and Copilot research roadmap. No tracked or ancestor AGENTS.md applies.
- Writer lease was null; acquired it with optimistic expected-head fast-forward at commit `7113db5eb43e418a0eb80d5bd13f500992115147`. Application writes stay on the existing integration branch.
- The old ledger source-rebaseline header now records the current main and inspected PR starting head. Historical roadmap/PRES/OWN rows are preserved; no mass promotion to accepted.

## Repair and preserved behavior

V-19-01 showed a pg expiry of `2026-02-01T00:00:00.750Z` becoming `.000Z` after String(Date), hiding still-valid evidence at an as-of time of `.500Z`. The same conversion lost occurrence milliseconds. `server/command/workflow.ts` now normalizes Date objects directly with toISOString and parses textual values separately, preserving JavaScript millisecond precision in both matching and reputation inputs.

The existing clinician-match API and Command investigation UI consume the corrected projection without a DTO/UI contract change. No stored reputation, availability, identity, outcome or provenance was rewritten. Evidence remains source-event/scoped/verified, replay-idempotent and synthetic-only; real consultation routing is not enabled. Null expiry remains nonexpiring; equality at expiry remains excluded.

**Audit qualification:** inspection of pinned drizzle-orm/node-postgres/session.js shows its raw execute parser returns timestamptz text, whereas plain pg returns Date objects. Yesterday's plain-pg-shaped reproduction therefore proves the Date conversion defect, not a live failure on the current Drizzle raw-query path. Both representations are supported by this repair. The database regression now executes the actual function through the real Drizzle adapter as well as plain pg, and checks the differing result types. No live endpoint failure or production impact is claimed.

New `scripts/verify-reputation-time.mjs` executes the actual extracted API function with pg-parsed Date values, PostgreSQL text, ISO and offset strings. It checks occurrence/expiry precision, before/at/after expiry, repeat reads and no-expiry behavior. It runs in the existing typed-contracts CI job. An initial fixture setup used the pg wire parser with ISO rather than PostgreSQL text and was corrected; the valid baseline fixture then failed on lost occurrence milliseconds before the repair, and passed afterward.

The existing `scripts/verify-reputation-postgres.mjs` now exercises the actual SQL query against pg Date results at occurrence .124/.125 and expiry .749/.750/.751, retaining provenance/tenant/environment/withdrawal/replay tests. It uses the existing explicit loopback test-database guard and disposable schema cleanup. The final version also binds the extracted function to drizzle(client) and validates the actual raw text parser, in addition to the plain-pg Date path.

No schema change is required, so no migration or down migration is added. Rollback is a code revert of the timestamp normalization and its test/CI changes, without any database write; it would restore V-19-01 and is not a recommended production action. Existing packaged migration and rollback fixtures still pass.

## Local execution

267 current text/code blobs were verified against the fresh remote Git tree before modification; binary/reference assets omitted. This is not a complete visual asset checkout. Locked install `npm ci --ignore-scripts --no-audit --no-fund` passed (475 packages). Local Node 24.22.3/npm 11.19.1 differs from required Node 22/npm 10.9.4; required-version and real database validation use exact-head CI.

| Command | Actual outcome |
| --- | --- |
| `node --experimental-strip-types scripts/verify-reputation-time.mjs` | Before fix: exit 1, occurrence .125 became .000. After fix: exit 0 for pg Date, ISO/offset strings, fractional expiry boundaries, repeat reads and no expiry. No DB/network. |
| `node --check scripts/verify-reputation-postgres.mjs` | Exit 0, syntax only locally. Real database execution is recorded below; none was run locally. |
| `npm run check && npm run test:safety` | Exit 0; typecheck plus embeddings/schema, truth, security, governance, uploads, Command, Wave 2/3, source UI/contracts and capability preservation. |
| `node --experimental-strip-types scripts/verify-audited-trust.mjs && npm run test:ddx-embedding-handlers && npm run test:retrieval-ui && node --experimental-strip-types scripts/verify-ddx-stream-lifecycle.mjs` | Exit 0; actual extracted handlers/storage callbacks and SSR, synthetic/fake services, nine stream fixtures. Not full authenticated application/browser acceptance. |
| `node --import tsx script/build.ts && node --experimental-strip-types scripts/verify-packaged-migrations.mjs` | Exit 0; build and relocated/missing/tampered/history/rollback fixtures. Existing PostCSS from-option and oversized bundle warnings remain. |
| `node --experimental-strip-types server/seed/verify.seed.ts && node --experimental-strip-types server/seed/sources/verify.ddxplusLoader.ts && node --experimental-strip-types server/seed/sources/verify.demoCases.ts && node --experimental-strip-types scripts/seed-demo.mjs --dry-run` | Exit 0; source license/normalization and recorded synthetic fixtures. Prepared 10, imported 0, one batch. |
| `git ls-remote https://github.com/Mrperkins/Cortexa_Atlas_v1.git HEAD` | Exit 128, shell credentials unavailable. Authenticated connector tree/commit/CAS updates are available. |
| `command -v psql postgres initdb docker` | No executable found. No local database test claimed. |
| `chromium --headless --no-sandbox --disable-dev-shm-usage --user-data-dir=/tmp/atlas-20261120-browser --dump-dom about:blank` | Exit 134, process-singleton socket EPERM. Browser acceptance blocked, not passed. |

## Ingestion and scope

No new public adapter, public publisher probe, source lease/checkpoint advancement, external model call or public import occurred. Public records imported: **0**. Synthetic demo dry run: **10 prepared, 0 imported**. Existing Wave 2 fixtures retain 3 synthetic sources, 5 facilities and 42 encounters; these are not measured public ingestion counts.

INGEST-01–04 and their WORLD/TRUST prerequisites remain open. Public source versions, raw snapshots, rejected/dead-letter counts, source independence, coverage, freshness/lag and correction/retraction propagation are unmeasured. Legacy manual sources are not substituted for an admitted durable public worker. The broader weather/vector/industrial/air/water and regional briefing work, integrated rare/difficult-case evidence and Place-to-patient journeys remain in the backlog. This repair preserves the expertise/collaboration slice, not completion of those modules.

## Review, CI and resume

Implementation commit `21fe12559603d0981c7ca60d2b584960ae520c81` passed **all five jobs** in [exact-head CI run 44757335055](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/44757335055): proofs, typed-contracts, embedding-postgres, wave2-postgis and wave3-postgres. Hosted Node was 22.23.5 with the workflow's npm 10.9.4 setup. Inspected completed step results and logs; the Wave 2 log explicitly reports fractional occurrence/expiry boundaries passing through plain pg Date and actual Drizzle text results. Typed-contracts logs also report PostgreSQL text/ISO/offset/Date fixture success. The first code commit `753d4d2900f5974bdc4725a0607af07efbb09c02` independently passed run 44757039418 before the real-Drizzle expansion.

This completion checkpoint updates only the backlog, original ledger and this evidence report, releases the writer lease and retains the active draft PR. The PR title/body now describe the accumulated trust work and the audit qualification. Main and Copilot remain unchanged. Repository rulesets returned an empty collection; branch-protection read returned HTTP 403 (integration permission limitation), not proof that protection is absent. There are no submitted reviews; none was self-waived and no merge/activation occurred. Final documentation-head CI will be rechecked separately; implementation test evidence is pinned above.

TRUST-06 remains in progress for real clinician identity/reviewed contribution and outcome admission, independent event/outcome reconciliation and historical-score migration decisions. No reviewed clinical eligibility is inferred from a test score. BASE-02/04 and REL-01/02 retain authenticated runtime/browser acceptance. Patient trajectories stay research-only, Copilot is unmodified and independently authoritative, and production activation stays unauthorized. No merge, PHI, agreements, paid resources, cohort exports or external clinical messages.

Next action: characterize the authorized clinician identity mapping and reviewed contribution/outcome admission into expertise evidence, including source provenance and correction/retraction behavior; reconcile legacy totals only against independently reviewed events. Keep real routing gated and TRUST-06 in progress. WORLD-01/02, TRUST-08 and INGEST-01–04 still precede operational public feeds; regional/rare-case scope remains preserved. Both automations remain active because full-scope acceptance and production authorization are absent.

