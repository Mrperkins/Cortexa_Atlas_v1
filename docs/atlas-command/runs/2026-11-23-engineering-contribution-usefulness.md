# Atlas engineering checkpoint — November 23, 2026

Run `atlas-engineering-20261123-contribution-usefulness`. Single application-code writer. Scope: TRUST-06, BASE-03/04, EXP-002, OUT-001 and PRES-009/012. Resume [draft PR #7](https://github.com/Mrperkins/Cortexa_Atlas_v1/pull/7).

## Baseline and isolation

Read the current master plan `libfile_57e61d1d40d881918007e20e22d1b619`, runbook/backlog, governing directive, ontology, implementation plan, original gap ledger, capability contract, November 22 engineering checkpoint, separate November 22 audit at `69a03c8adcfbb53ed4510235fee1533d8ded9bf5`, and current Copilot trajectory roadmap. Governing documents remain consistent with source: clinical usefulness is distinct from attribution, credential verification and clinical authorization. The ledger header and OUT-001 note are rebaselined for this bounded slice; wider acceptance statuses are not promoted.

Atlas main: `9642dbbeb7831a04f685e253a9df99e001485f42`; starting integration head: `9472ecd3f326aa3efc59d75489ede953ae452687`; Copilot main: `80c47b6cc8ee047353aa4b8555cbd5ea6c71c991`. Sole open Atlas PR #7 is draft, zero submitted reviews. All five exact starting-head jobs succeeded in [run 45036464010](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45036464010). No tracked or ancestor AGENTS.md applies.

The writer lease was null and was acquired by expected-head fast-forward at `488155269f1b78c2685a3c33ab0cedcf1eeb728d`. Prepared a separate engineering directory; 281 text/code blobs matched the freshly fetched remote tree, zero mismatches. Binary/reference files were omitted. Shell Git credentials remain unavailable; authenticated GitHub trees/commits and expected-head non-force ref updates provide the publication path. No competing application writer was observed.

## Problem and resulting behavior

The existing outcome snapshot recorded which author/source contributions a reviewer selected, and the prior slice added synthetic actor-to-clinician mapping. Neither represented an explicit independent usefulness judgment or a correction-aware admission prerequisite. Treating attribution itself as clinical success would reward unsupported contributions.

The new versioned synthetic review records `useful`, `not_useful`, `uncertain` or `withdrawn`, a reason, reviewer, outcome/contribution IDs, immutable source-event references and stream version. A reviewer cannot review their own contribution. Admission requires a synthetic non-production administrator with operations purpose and investigation scope; existing canonical-write guards still apply. Input is strict and the server derives reviewer/source metadata. Staging, production, human principals, disallowed purpose, wrong role/scope and self-review fail closed.

Source resolution requires an attributed contribution in a synthetic outcome whose event matches the canonical outcome stream, scoped outcome ID, investigation, certainty, confirming actor and review timestamp/actor. The contribution is re-resolved through the existing source-author/reveal policy, and its author/source event must match the outcome snapshot. Missing, changed, mismatched or concealed evidence prevents a new non-withdrawal review. This verifies stored provenance, not the truth or entitlement of clinical confirming evidence.

Reviews use `atlas.identity.synthetic_contribution_usefulness.recorded.v1`, outside the clinical projector namespace, in a deterministic per-investigation/outcome/contribution stream. The existing event writer supplies idempotency, optimistic version, recorded time, integrity and metadata outbox. Identical requests replay; changed payload with the same key or stale stream version conflicts. Corrections append a new version. Withdrawal retains prior immutable lineage and remains possible after source/contribution removal; a malformed latest review cannot be used to manufacture a withdrawal or resurrect older state.

The read model selects the latest review, validates stream/reviewer identity, and recomputes current synthetic prerequisites. A positive state requires a useful verdict, unchanged current outcome/contribution source IDs, a confirmed certainty class and an active eligible synthetic actor link. Source corrections/removal, possible/probable/inconclusive/false-signal certainty, link revocation, not-useful/uncertain or withdrawn reviews block the result. Infrastructure errors propagate as unavailable requests rather than healthy empty data. Recorded timestamps retain milliseconds.

`syntheticPrerequisitesMet` is an advisory test-state field. It never awards credit, verifies real credentials, validates confirming-evidence entitlement, admits a training label or authorizes clinical use. `creditAwarded`, `realIdentityVerified` and `clinicalUseAuthorized` remain false. Reads are query-time checks, not an atomic authorization for any future score-writing transaction.

An administration-gated GET/POST under the investigation workspace serves the review ledger. The investigation panel exposes attributed contribution selection, verdict/reason, original source events, reviewer/time/version, human-readable blocking reasons and withdrawal. It resets form state across investigations/outcomes, hides failed cached results and refreshes after success/failure. It is enabled only for synthetic administrators and preserves existing investigation/outcome controls. Non-admin clinical workflows are unchanged.

Changed paths:

- `shared/contribution-usefulness.ts`: browser-safe strict contracts and deterministic prerequisite policy.
- `server/command/contribution-usefulness.ts`: source resolution, independent-review admission, withdrawal and current-source read model.
- `server/command/workflow.ts`, `wave2-routes.ts`: guarded writer and scoped administration API.
- `client/src/components/command/contribution-usefulness.tsx`, `investigation-workspace.tsx`, `client/src/pages/command.tsx`: role-gated investigation UI.
- `scripts/verify-contribution-usefulness.mjs`, `scripts/verify-clinician-actor-links-postgres.mjs`, `.github/workflows/ci.yml`: behavior/handler/SSR plus extended real-writer/database fixtures.
- Backlog, original ledger, target ontology review-contract note and this dated evidence updated in the same checkpoint.

## Compatibility, migration and rollback

No physical migration is required: existing domain-event, stream-head and outbox tables hold the new namespace. No historical points, old events, identities, outcomes or patient records are rewritten. Missing old usefulness reviews remain unknown. The clinical reducer ignores the identity namespace; no review becomes a diagnosis or changes outcome certainty. Current source/link checks are recalculated on read rather than copied as a permanent positive assertion.

Rollback is a code revert of this slice, with immutable reviews retained for audit and ignored by older code. No down migration or destructive deletion is needed. Existing packaged migration/rollback fixtures pass. The new PostgreSQL scenarios use the existing isolated loopback test schema and authoritative event-table DDL; they append revised source events and change disposable projection pointers to model source correction while retaining prior events. This is not a production correction workflow or a complete projector rebuild test.

## Actual local execution

Local Node 24.22.3/npm 11.19.1. Locked `npm ci --ignore-scripts --no-audit --no-fund` passed, 475 packages. Required Node 22/npm 10.9.4 and actual database execution require exact-head CI.

| Command | Actual result |
| --- | --- |
| `npm run check && npm run test:safety` | Exit 0: typecheck, embedding/schema, truth/security/governance/uploads, Command/Wave 2/3/replay, UI source contracts and 54-capability preservation contract. |
| `node --import tsx scripts/verify-contribution-usefulness.mjs` | Exit 0: actual source/preparation/read functions with fake DB; stable source-bound payload, independent reviewer and role/purpose/environment/investigation denial, confirmed/uncertain/withdrawn policy, changed source/revoked link, withdrawal after source loss, malformed latest suppression, outage propagation, clinical reducer separation, actual registered handler status/validation/envelope and React SSR. Middleware/network/browser acceptance is not claimed. |
| `npm run test:ddx-embedding-handlers && npm run test:retrieval-ui && node --experimental-strip-types scripts/verify-ddx-stream-lifecycle.mjs && node --experimental-strip-types scripts/verify-audited-trust.mjs && node --experimental-strip-types scripts/verify-reputation-time.mjs && node --import tsx scripts/verify-outcome-attribution.mjs && node --import tsx scripts/verify-clinician-actor-links.mjs` | Exit 0: preserved DDx/archive/catalog/alert/specialist/responder/reputation/attribution/link regression fixtures. |
| `npm run build` | Exit 1 locally, tsx CLI IPC pipe `listen EPERM`; not a passed command. |
| `node --import tsx script/build.ts && node --experimental-strip-types scripts/verify-packaged-migrations.mjs` | Exit 0 through the same build module via loader; frontend/server build and relocated/missing/tampered/history/rollback fixtures. Existing PostCSS/bundle-size warnings remain. |
| `node --experimental-strip-types server/seed/verify.seed.ts && node --experimental-strip-types server/seed/sources/verify.ddxplusLoader.ts && node --experimental-strip-types server/seed/sources/verify.demoCases.ts && node --experimental-strip-types scripts/seed-demo.mjs --dry-run` | Exit 0, license/normalization/source fixtures; 10 synthetic cases prepared, 0 imported, one batch. |
| `node --check scripts/verify-clinician-actor-links-postgres.mjs` | Exit 0, syntax only; not local database execution. |
| `git ls-remote https://github.com/Mrperkins/Cortexa_Atlas_v1.git HEAD` | Exit 128, shell credentials unavailable. |
| Database/tool configuration probe | No psql/postgres/initdb/Docker and no configured DATABASE_URL. |
| `chromium --headless --no-sandbox --disable-gpu --user-data-dir=/tmp/atlas-e23-browser --dump-dom about:blank` | Exit -6, singleton socket EPERM; full browser/API runtime gate remains unavailable. |

## Exact-head CI / database

Initial implementation `bfefed7957ccb22cf2d50b1033ac687a9d0fb049` passed all five jobs in run 45199061047. Complete implementation head `d5799b0b31fea0a418af6cfb32c507ebfc845c6f` includes the canonical-stream source guard and passed all five jobs in [run 45199302137](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45199302137). Decoded typed-contract and Wave 2 logs explicitly report the new handler/SSR and actual database review lifecycle passed. No old-head, pending or skipped result is counted as a final implementation pass.

| Exact implementation job | Result |
| --- | --- |
| [proofs](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45199302137/job/137778149952) | Success |
| [typed-contracts](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45199302137/job/137778266068) | Success: behavior/handler/SSR, typecheck, normal npm build and packaged migration/rollback |
| [embedding-postgres](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45199302137/job/137778266442) | Success |
| [wave2-postgis](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45199302137/job/137778266104) | Success: new real-writer review lifecycle and existing migration/RLS/alert/reputation/attribution/link checks |
| [wave3-postgres](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45199302137/job/137778265892) | Success |

The extended existing actor-link PostgreSQL job uses real Drizzle and actual extracted workflow/command/event-writer functions with a test integrity key. It checks usefulness append/outbox, replay/idempotency/stale version, self-review denial, tenant/environment scope, positive synthetic prerequisites, changed/missing/wrong-stream outcome source, confirmed vs unconfirmed certainty, not-useful correction, revoked actor link and withdrawal after contribution removal. The private schema is minimal; full authenticated HTTP/UI, multi-process races, general source retractions, clinical evidence entitlement and production readiness remain separate gates. No score-bearing evidence or real identity is created.

## Actual ingestion and preserved scope

Public records imported **0**; live model calls **0**; no public connector lease/checkpoint advanced. Seed dry run is **10 prepared, 0 imported**. New source/review events in database tests are synthetic fixtures, not publisher/clinical imports. No public probe or ad-hoc importer was run or created.

Current connector admission remains synthetic-only. INGEST-01–04 still require rights-aware public admission/workers, snapshots/versions/independence, cadence/leases/checkpoints/retry/dead letters and actual freshness/lag/coverage/schema-drift/correction evidence. Public source versions and reject counts remain unmeasured, not zero or healthy. The known CONN-006 legacy manual-import license gate is not treated as an approved public worker. Existing three-source/five-facility/42-encounter fixtures passed within their synthetic scope.

Rare/difficult-case attribution and independent collaboration remain connected to the outcome substrate. World/Place/card pipelines, literature claim entitlement/entailment, lifetime exposure joins and geographic/time-fit evaluation remain on the backlog. Inherited/imported alternatives cannot be excluded by current regional prevalence. Copilot is unchanged and independently authoritative; patient trajectories remain research-only.

## Review and next action

TRUST-06 remains in progress: this is explicit synthetic usefulness review and prerequisite invalidation, not complete expertise admission. Next connect admitted reviewed sources to replay-safe synthetic expertise evidence, including correction/withdrawal propagation and positive/nonzero replay proofs. Keep real identity/credential, confirming-evidence entitlement and historical score-reconciliation gates distinct. No real routing, clinical usefulness claim, training-label admission or automatic reputation award is enabled.

PR #7 stays draft pending independent review and full runtime/browser/release evidence. No merge, PHI, paid resource, agreement, external clinical notification/message, cohort export, production migration or activation occurred. Both existing automations remain active because full scope is not accepted and production authorization is absent. The writer lease is released in this documentation-only completion checkpoint. PR #7 remains draft with zero submitted reviews after a fresh check. Main and Copilot are unchanged. Repository rulesets returned an empty collection; main protection read returned HTTP 403 (integration permission limitation), which is not evidence that protection is absent. Final documentation-head CI is checked separately and recorded in the PR.

Source-binding refinement before final verification: require the canonical `outcome:<id>` stream as well as payload IDs. The PostgreSQL fixture includes wrong-stream rejection and sequential source versions; deliberate fixture corruption is restored after its negative assertion. The final implementation head passed its own exact-head CI; the initial-head pass is not substituted for it.
