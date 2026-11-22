# Atlas engineering checkpoint — November 22, 2026

Run `atlas-engineering-20261122-clinician-actor-links`. Role: single application-code writer. Scope: TRUST-06, BASE-03/04, original EXP-002 and PRES-012. Resume [draft PR #7](https://github.com/Mrperkins/Cortexa_Atlas_v1/pull/7).

## Baseline and writer isolation

Read the current full master plan `libfile_57e61d1d40d881918007e20e22d1b619`, runbook/backlog, directive, ontology, implementation plan, original gap ledger, capability contract, November 21 engineering evidence, November 21 independent audit and current Copilot predictive-trajectory roadmap. No tracked or ancestor AGENTS.md applies. The audit qualified database/HTTP/browser acceptance and required real identity, clinical usefulness and correction-aware admission; those limits are retained.

Atlas main is `9642dbbeb7831a04f685e253a9df99e001485f42`; starting integration head `e70c3702791c6ab84419d122f212f394eeabcaa7`; Copilot main `80c47b6cc8ee047353aa4b8555cbd5ea6c71c991`. All five jobs passed at the exact starting head in [run 44914885872](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/44914885872). PR #7 is the sole open Atlas PR, remains draft and has zero submitted reviews.

The writer lease was null. Acquired it by expected-head fast-forward at `3e0b7202810f2e059d7e36ce55d7cd785cab308f`; 275 selected text/code blobs were hash-verified against the fresh remote tree before reuse. Binary/reference assets were not copied. Rechecked main, open PR head and rules before publishing; no competing writer was observed. Repository rulesets returned an empty collection. Main branch-protection read returned HTTP 403 (integration permission limitation), which does not establish that protection is absent.

## Problem and resulting behavior

Reviewed outcome attribution identifies a contributor actor and source event, but no supported link existed between that actor and a canonical clinician. Inferring it from a display name, legacy specialist profile or points would fabricate identity evidence.

Administration now exposes a synthetic-only actor-to-clinician link and revocation workflow. A link requires an existing synthetic contribution whose immutable source event matches the author, contribution, investigation and canonical synthetic command namespace within the same tenant/environment. Its occurrence and recording cannot be in the future. The target must be a synthetic clinician with the existing synthetic identity and credential fixture state. The server binds the reviewer actor and source event; callers cannot provide internal review metadata.

The strict input includes actor, contribution, clinician (null for revocation), reason, expected stream version and idempotency key. Existing canonical-write, synthetic-principal, administrator and operations-purpose guards apply. Human principals and staging/production are denied. Concurrent/stale writes and idempotency conflicts use the existing event-store safeguards. Repeated identical requests reuse the prior event instead of appending credit or another version.

The append-only event type is `atlas.identity.synthetic_clinician_actor_link.recorded.v1`; its deterministic per-actor stream is scoped by tenant/environment. Existing `domain_events`, `event_stream_heads` and metadata outbox hold the ledger. It is outside the `atlas.command.*` clinical projector namespace, with a direct reducer-separation regression. This is a query-time identity read model, not a clinical projection. A valid latest record and eligible synthetic target are required for display; a malformed latest record suppresses that stream and reports unavailable rather than reviving an older link. Recorded event time retains millisecond precision.

Revocation records another version with no clinician. It obtains the immutable source lineage from the prior link, so withdrawal remains possible when the original contribution is no longer available. The UI lists reviewer, recorded time, link event, original contribution source event, contribution and version, offers link/revoke controls and explicit failure/unavailable states, and refreshes current versions after either success or failure. It does not verify real identities or credentials, award reputation, migrate historical points, change outcome certainty, or enable clinical routing. Those response flags are explicitly false.

Changed paths:

- `shared/clinician-actor-links.ts`: browser-safe strict input/read contracts.
- `server/command/clinician-actor-links.ts`: role/purpose/environment admission, source/target validation and fail-closed latest-ledger reads.
- `server/command/workflow.ts`, `server/command/wave2-routes.ts`: existing guarded event writer plus administration GET/POST API.
- `client/src/components/command/clinician-actor-links.tsx`, `governance-center.tsx`: synthetic account-link UI.
- `scripts/verify-clinician-actor-links.mjs`, `scripts/verify-clinician-actor-links-postgres.mjs`, `.github/workflows/ci.yml`: local behavior/registered-handler/SSR and real event-writer database fixtures.
- Backlog, original ledger and this evidence updated in the same checkpoint. No acceptance status is promoted for the wider item.

## Data compatibility, migration and rollback

No physical migration is required: this slice uses existing versioned event, stream-head and outbox tables. No old identity, event, reputation total, patient or contribution is rewritten. Absence of a ledger returns an empty list, not an inferred account mapping. Existing projection rebuilds ignore this separate identity namespace; the query-time reader reads its immutable ledger directly.

Rollback is a code revert of the slice. No destructive down migration or data deletion is needed; older code ignores the retained event type. The private database fixture creates event tables/indexes from authoritative migration 0001/0002/0003 statements and minimal synthetic contribution/clinician fixtures, then drops only its randomly named test schema. It does not assume the preceding Wave 2 job created public event tables. No staging/production schema was touched.

## Actual local execution

Local Node 24.22.3/npm 11.19.1; locked `npm ci --ignore-scripts --no-audit --no-fund` passed (475 packages). Node 22/npm 10.9.4 and actual PostgreSQL execution require exact-head CI.

| Command | Actual result |
| --- | --- |
| `npm run check && npm run test:safety` | Exit 0: typecheck, embedding/schema, truth, security/governance/uploads, Command/Wave 2/3, UI contracts and 54-capability preservation contract. |
| `node --import tsx scripts/verify-clinician-actor-links.mjs` | Exit 0: real preparation/read functions with fake DB, stable lineage, role/purpose/environment denial, strict input, malformed-latest failure, reducer separation, actual registered GET/POST handler validation/status/envelope and React SSR. Middleware/network/browser execution is not claimed. |
| `npm run test:ddx-embedding-handlers && npm run test:retrieval-ui && node --experimental-strip-types scripts/verify-ddx-stream-lifecycle.mjs && node --experimental-strip-types scripts/verify-audited-trust.mjs && node --experimental-strip-types scripts/verify-reputation-time.mjs && node --import tsx scripts/verify-outcome-attribution.mjs` | Exit 0: existing DDx, archive, catalog, alert, specialist/responder, reputation and outcome-attribution regression fixtures. |
| `npm run build` | Failed locally: tsx CLI IPC pipe creation returned `listen EPERM`; not counted as a passed command. |
| `node --import tsx script/build.ts && node --experimental-strip-types scripts/verify-packaged-migrations.mjs` | Exit 0 using the same build module via loader: production bundle and relocated/missing/tampered/history/rollback migration fixtures. Existing PostCSS/bundle-size warnings remain. |
| `node --experimental-strip-types server/seed/verify.seed.ts && node --experimental-strip-types server/seed/sources/verify.ddxplusLoader.ts && node --experimental-strip-types server/seed/sources/verify.demoCases.ts && node --experimental-strip-types scripts/seed-demo.mjs --dry-run` | Exit 0; license/normalization fixtures; 10 synthetic cases prepared, 0 imported, one batch. |
| `node --check scripts/verify-clinician-actor-links-postgres.mjs` | Exit 0, syntax only. No local PostgreSQL test execution. |
| `git ls-remote https://github.com/Mrperkins/Cortexa_Atlas_v1.git HEAD` | Exit 128: shell credentials unavailable. Authenticated GitHub tree/commit/expected-head mutations are available. |
| Executable/configuration probe | No psql/postgres/initdb/Docker or configured DATABASE_URL. |
| `chromium --headless --no-sandbox --disable-gpu --dump-dom about:blank` | Process exit -6: singleton socket EPERM; full browser acceptance remains unavailable. |

## Exact-head CI and database scope

Initial implementation `229d701e63e6d8283828d736e57c6360a2ba4bfc` passed all five jobs in [run 45036024249](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45036024249). The final source/time display and revoked-state SSR refinement is implementation head `1e153b4d9589654ebe8498b998474819797a8f19`; all five jobs passed in [run 45036243107](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45036243107). Decoded Wave 2 logs explicitly report actual event append/outbox, replay/idempotency/conflict, scope, synthetic target, source-removal revocation and malformed-latest isolation passed through real Drizzle. Typed-contract logs report the registered-handler/SSR fixture passed; that includes distinct source event/time and revoked-state display. No pending, skipped or old-head result is counted as a pass.

| Exact implementation-head job | Result |
| --- | --- |
| [proofs](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45036243107/job/137250521797) | Success |
| [typed-contracts](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45036243107/job/137250570940) | Success: behavior/SSR, full typecheck, normal npm build and relocated migration/rollback fixtures |
| [embedding-postgres](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45036243107/job/137250570918) | Success |
| [wave2-postgis](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45036243107/job/137250570961) | Success: new private-schema lifecycle plus existing PostGIS/RLS, alert, reputation and outcome-attribution checks |
| [wave3-postgres](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45036243107/job/137250570979) | Success |

The new guarded script accepts only explicit loopback `atlas_wave2` plus `ATLAS_CLINICIAN_LINK_TEST_DATABASE=true`. It uses actual Drizzle and the real extracted existing event-writer/command-wrapper/workflow functions, with a synthetic test integrity key. It checks canonical-write disabled denial, durable append/outbox, stable replay, idempotency conflict, stale version rollback, tenant/environment isolation, non-synthetic target denial, revocation after original contribution removal, repeat revocation and malformed-latest suppression. Minimal fixture tables are not full authenticated API/RLS acceptance; separate existing migration/isolation jobs retain their own scope.

## Source-ingestion evidence

No public job/probe was run: public records imported **0**, live model calls **0**, no public connector lease/checkpoint advanced. Seed dry run: **10 prepared, 0 imported**. Database origin/link events are synthetic test fixtures, not publisher/clinical ingestion. No ad-hoc importer was built.

The current durable connector path remains synthetic-only; rights-approved public admission/workers are not yet implemented. Thus source versions/raw snapshots, public rejects/dead letters, source independence, correction/retraction propagation, lag/freshness and coverage/license execution evidence remain unmeasured under INGEST-01–04. Existing normalization/license and three-batch synthetic connector fixtures passed within their test scope. No live publisher access or healthy public feed is implied.

## Review, activation and next action

TRUST-06 remains in progress. Synthetic actor mapping is a bounded foundation for reviewed contribution/outcome expertise, not verified real identity or clinical usefulness. Next implement explicit certainty/usefulness and correction/retraction eligibility, while preserving the separate real identity/credential and historical score-reconciliation gates. Do not infer a confirmed success from probable/inconclusive/false-signal outcomes or turn a linked account into expert authority.

Preserved rare/difficult-case investigation, cross-case collaboration/outcomes and enterprise/Command features remain. World/Place ontology, rights-aware public workers, evidence entailment and patient-context joins remain on the backlog; regional prevalence must not suppress inherited/imported alternatives. Source IDs alone do not prove a claim or geographic/time fit. Copilot is unmodified and independently authoritative; trajectories stay research-only.

No merge, PHI, paid resources, agreements, cohort exports, external notifications/messages, clinical or production activation occurred. Independent review, authenticated runtime/browser, credential/source/legal/clinical approval, security/accessibility/load/recovery and full-scope production authorization remain outstanding. Both automations stay active because completion criteria are unmet. The writer lease is released in this documentation-only completion checkpoint. PR #7 remains draft with zero submitted reviews after a fresh check. Main and Copilot are unchanged. Final documentation-head CI is checked separately and recorded in the PR; implementation evidence is pinned above.

Next exact engineering priority: add explicit certainty/usefulness and correction/retraction eligibility to reviewed contribution/outcome admission before any expertise award. Preserve the separate real identity/credential gate; continue world/ingestion/Place/rare-case dependencies without interpreting synthetic linkage as clinical authorization.
