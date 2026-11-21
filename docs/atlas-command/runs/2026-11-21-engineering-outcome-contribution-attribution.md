# Atlas engineering checkpoint — November 21, 2026

Run `atlas-engineering-20261121-outcome-contribution-attribution`. Scope: TRUST-06 / BASE-03/04, original OUT-001, PRES-009/012. Resume [draft PR #7](https://github.com/Mrperkins/Cortexa_Atlas_v1/pull/7).

## Baseline and authorization

Read the current master delivery plan `libfile_57e61d1d40d881918007e20e22d1b619` in full, current runbook/backlog, directive, ontology, implementation plan, original gap ledger, capability contract, latest engineering checkpoint, November 20 independent audit and Copilot predictive-trajectory roadmap. No tracked or ancestor AGENTS.md applies.

Atlas main `9642dbbeb7831a04f685e253a9df99e001485f42`; starting integration head `8a135861744a92c90f8211aa7891da31ee638ced`; Copilot main `80c47b6cc8ee047353aa4b8555cbd5ea6c71c991`. PR #7 is the sole open Atlas PR and remains draft with zero submitted reviews. All five jobs passed on the exact starting head in [run 44757729491](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/44757729491).

The writer lease was null; acquired it by expected-head fast-forward at `4ebb5d0b98f9d1fefa67da137c6a0248994404a7`. New code stays on the existing integration branch. 269 text/code blobs were reverified against the fresh remote tree before reuse; binary/reference assets omitted. The source-rebaseline header and OUT-001 note now reflect this bounded slice; original acceptance statuses are not promoted.

## Problem and resulting behavior

The outcome service previously accepted decisive-contribution IDs without resolving their scoped author and source lineage. The UI always sent an empty list. This was insufficient groundwork for later outcome-based expertise admission.

The new read-only `resolveOutcomeContributionReview` checks selected IDs against synthetic contributions in the same tenant, environment and investigation. Its source event must match the author, contribution, investigation, synthetic flag and independent-opinion state, and must be in the canonical synthetic command namespace. Source occurrence and recording cannot be later than the declared review time. An independent opinion can be attributed by its own author, or after a recorded matching controlled-reveal event available by that time; a backdated revealed_at field alone is insufficient. Missing, wrong-scope, duplicate, provenance-mismatched or unavailable references fail uniformly with `outcome_contribution_reference_not_ready`, mapped to the existing 409 workflow-conflict response.

The outcome service derives a versioned `outcome_attribution_v1` snapshot containing reviewer actor/time, contribution IDs, author IDs and immutable source event IDs. It is computed before outcome/signal/reanalysis commands are appended and overwrites any caller-supplied internal review metadata. Empty selections remain supported. The snapshot is retained in the existing outcome domain-event payload. The scoped workspace query reads it through the outcome's source event; old/missing or mismatched event metadata returns unknown attribution.

The Command investigation workspace now offers optional visible-contribution selection, resets it between investigations, and submits only current visible IDs. Recorded outcomes show the review actor/time and source-linked attribution. Known empty attribution differs from unavailable old attribution. Neither the service nor UI awards reputation, verifies credentials or declares a contribution clinically useful. Existing synthetic-only write/permission guards remain in place; real consultation routing and PHI workflows are not activated.

Changed implementation paths:
- `server/command/outcome-attribution.ts`: scoped source-lineage resolution.
- `shared/outcome-attribution.ts`: browser-safe validated DTO.
- `server/command/workflow.ts`: pre-write admission, immutable review snapshot, scoped readback.
- `client/src/components/command/outcome-contribution-attribution.tsx` and `investigation-workspace.tsx`: selection and truthful attribution display.
- `scripts/verify-outcome-attribution.mjs`, `scripts/verify-outcome-attribution-postgres.mjs`, `.github/workflows/ci.yml`: behavior/SSR and actual Drizzle database checks.
- Backlog, original ledger and this dated evidence updated in the same checkpoint.

## Data compatibility and rollback

No physical schema change or database migration is required: existing contribution, outcome and domain-event tables hold all data, and JSON event payloads retain the added snapshot. No existing event, reputation total or identity is rewritten. Old outcomes stay readable with unavailable attribution. Rebuilding the existing outcome projection retains its source event ID, from which review metadata is read.

Rollback is a code revert of this slice; no down migration or data deletion is needed. Stored attribution remains in immutable events for audit, while older code ignores the added metadata. The existing packaged migration/rollback fixtures still pass. This does not establish full projector/HTTP/browser or clinical validation.

## Actual local execution

Local Node 24.22.3/npm 11.19.1. Locked `npm ci --ignore-scripts --no-audit --no-fund` passed (475 packages). Required Node 22/npm 10.9.4 and actual database checks are delegated to exact-head CI.

| Command | Actual result |
| --- | --- |
| `npm run check && npm run test:safety` | Exit 0: typecheck, truth, embeddings/schema, security/governance/uploads, Command/Wave 2/3, UI source contracts and preservation checks. Typecheck repeated after the browser-safe DTO change and passed. |
| `node --import tsx scripts/verify-outcome-attribution.mjs` | Exit 0: real resolver with fake result rows; actual outcome service stops invalid references before writes, uses server-derived metadata, preserves empty/repeat resolution; actual UI callback filters hidden/stale IDs; SSR checks source links, unknown/empty and hidden-opinion suppression; actual 409 error mapper. No external requests or real DB writes. |
| `node --experimental-strip-types scripts/verify-reputation-time.mjs && node --experimental-strip-types scripts/verify-audited-trust.mjs && npm run test:ddx-embedding-handlers && npm run test:retrieval-ui && node --experimental-strip-types scripts/verify-ddx-stream-lifecycle.mjs` | Exit 0: existing reputation, rare catalog, alert, DDx/trajectory/archive/fallback, profile/responder and nine stream regressions. Fake services/SSR, not full authenticated HTTP/browser. |
| `node --import tsx script/build.ts && node --experimental-strip-types scripts/verify-packaged-migrations.mjs` | Initial build failed because the first UI schema import reached server-only node:crypto. Moved the DTO into a browser-safe shared module; rerun exited 0 for build plus relocated/missing/tampered/history/rollback fixtures. Existing PostCSS and bundle-size warnings remain. |
| `node --experimental-strip-types server/seed/verify.seed.ts && node --experimental-strip-types server/seed/sources/verify.ddxplusLoader.ts && node --experimental-strip-types server/seed/sources/verify.demoCases.ts && node --experimental-strip-types scripts/seed-demo.mjs --dry-run` | Exit 0. License/normalization/source fixtures; 10 synthetic cases prepared, 0 imported, one batch. |
| `node --check --experimental-strip-types server/command/outcome-attribution.ts && node --check scripts/verify-outcome-attribution-postgres.mjs` | Exit 0; syntax only, not local database execution. |
| `git ls-remote https://github.com/Mrperkins/Cortexa_Atlas_v1.git HEAD` | Exit 128: Git shell credentials unavailable; authenticated GitHub tree/commit/expected-head mutations available. |
| `command -v psql postgres initdb docker` | No executables found. |
| `chromium --headless --no-sandbox --disable-dev-shm-usage --user-data-dir=/tmp/atlas-20261121-browser --dump-dom about:blank` | Exit 134: process-singleton socket EPERM. Browser acceptance remains blocked. |

The first direct SSR run also caught a missing React import under the test transform; fixed before the passing run. No failed check is represented as passed without a recorded repair/rerun.

## Database and source fixtures

The new guarded PostgreSQL script uses only explicit loopback atlas_wave2 with `ATLAS_OUTCOME_TEST_DATABASE=true`. It creates and drops disposable minimal tables/schema. Actual Drizzle execution tests missing IDs, duplicates, repeat reads, tenant/environment/investigation scope, mismatched source/author, unadmitted source, future source times, independent-opinion concealment, reveal-event timing and actual workspace outcome query readback. Full existing migration/RLS integration remains in the separate Wave 2/3 jobs. Local database execution is unavailable. All five jobs passed on exact implementation head `9bda2e3cc12fc1590036ba51398a693d501db2fb` in [CI run 44914664111](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/44914664111). Completed jobs: proofs, typed-contracts, embedding-postgres, wave2-postgis and wave3-postgres. Decoded Wave 2 logs explicitly report the new outcome-attribution source/author/scope/duplicate/time/reveal/workspace tests passed through actual Drizzle; typed-contracts logs report the actual service/UI-callback and SSR fixture passed. Existing PostGIS/pgvector, forced-RLS and enterprise tests passed as separate jobs. No pending or skipped result is counted as passed.

No new public source adapter, publisher probe or public import occurred. Public imports **0**, live model calls **0**, no public connector lease/checkpoint advanced. The seed dry run is **10 prepared, 0 imported**. The new database source-event fixtures are synthetic provenance records, not ingested clinical/publisher records. Public versions, rejects/dead letters, raw snapshots, lag/freshness, rights/coverage and correction/retraction propagation remain unmeasured under INGEST-01–04 and prerequisites. No ad-hoc public importer was created.

## Review and remaining scope

TRUST-06 remains in progress. This implements attribution admission, not identity/credential verification, confirmed-outcome clinical usefulness, reputation credit, correction/retraction-aware expertise admission, historical score reconciliation or causal intervention attribution. Confirming evidence spans and other hypothesis/evidence references still require their separate entitlement/admission work. A probable/inconclusive/false-signal outcome with attribution does not become a score-bearing confirmed success.

The canonical contribution/outcome substrate supports the preserved rare/difficult-case collaboration loop, while integrated Place/rare-case evidence, regional/world objects and public feeds remain on the original backlog. Patient trajectories stay research-only; Copilot is unmodified and independently authoritative. No merge, production/clinical activation, PHI, external clinical message, cohort export, agreement or paid resource.

Completion checkpoint: the writer lease is released. This follow-up changes only backlog/ledger/run evidence, and the PR remains draft. Repository rulesets returned an empty collection; main branch-protection read returned HTTP 403 (integration permission limitation), which is not proof that protection is absent. No submitted review or merge approval exists. Final documentation-head CI will be checked separately; exact implementation evidence is pinned above.

Next action: map reviewed actor identities to verified clinicians and implement explicit certainty/usefulness and correction/retraction eligibility before any real expertise credit. Keep historical reconciliation and independent/browser/clinical gates open. Continue the preserved world/ingestion/Place and rare-case dependencies without bypassing rights or activation controls. Both automations remain active because full accepted scope and actual production authorization are absent.

