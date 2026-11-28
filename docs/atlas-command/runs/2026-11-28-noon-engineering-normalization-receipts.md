# November28 noon — durable synthetic normalization receipts

Run atlas-engineering-20261128-noon; single application writer; owner Ashanti Perkins.

## Baseline/prework

Atlas main9642dbbeb7831a04f685e253a9df99e001485f42; integration7cb52408a493529b69ee18907520c064af609978; Copilot3742cb862f636a8818e386775de4bd58c581447d unchanged. Sole draftPR7; initial null lease; CI46153966278all5jobs/every step success. Current master plan/governing docs/backlog/runbook/ontology/implementation/gap/contract/execution plan and newest audit3802de6 refreshed.360materialized text blobs matched fresh Git hashes; unnecessary historical attachments/reports and30binary assets not materialized. No AGENTS in current tree/ancestors. Lease c14817e88e19a44084f7892e7fdf4301c5278bb3 acquired by CAS without force push.

Recorded before implementation:
```json
{
  "run_id": "atlas-engineering-20261128-noon",
  "role": "single_application_writer",
  "started_at": "2026-11-28T18:06:41.733Z",
  "expires_at": "2026-11-28T19:36:41.733Z",
  "base_sha": "7cb52408a493529b69ee18907520c064af609978",
  "objective_ids": [
    "BASE-01.source_normalization_receipt_baseline"
  ],
  "prerequisite_evidence": [
    "Fresh7cb5240 exact-head CI46153966278 five jobs/every step success",
    "Null lease; sole draftPR7; current master/governing docs/newest audit refreshed",
    "Verified immutable source declarations and deterministic normalization preview; existing checked append-only event/outbox foundation"
  ],
  "expected_behavior": "Persist immutable synthetic normalization receipts/rejections bound to declaration/parser/raw hashes using actual atomic event/outbox writer. Actor/key-bound exact replay survives source correction/withdrawal; new work requires current registry/declaration and expected receipt stream. Read UI labels historic receipts ineligible after drift/withdrawal rather than presenting old success as current admission. No publisher fetch or clinical publication.",
  "surfaces": [
    "shared/source-normalization-receipts.ts",
    "server/command/source-normalization-receipts.ts",
    "server/command/commands.ts",
    "server/command/workflow.ts",
    "server/command/wave2-routes.ts",
    "client/src/components/command/source-normalization-receipts.tsx",
    "actual behavioral/API/SSR/checked PostgreSQL fixtures",
    ".github/workflows/ci.yml",
    "backlog/gap/ontology/contract/run evidence"
  ],
  "required_tests": [
    "Receipt strict input/hash/content/actor/key/replay/CAS/withdrawal/drift/malformed-latest negatives",
    "Actual registered auth/permission HTTP, SSR unavailable/history states",
    "Disposable checked event/outbox workflow SQL: atomic rollback, concurrent CAS, row locking across declaration change, RLS/reused/owner scopes, no clinical projector mutation",
    "Full typecheck/safety/build/package/preservation and required exact-head CI",
    "Supported rights-approved staging only if available; otherwise publisher jobs/fetches/imports0 and explicit gaps",
    "Required third rolling five-capability review at15 if verified; bounded cycle time distinct from full-scope/external throughput"
  ],
  "rollback": "No new physical DDL/backfill; reuse append-only events/outbox. Disable canonical write/remove receipt routes/UI; retain immutable nonclinical source events. Never restore obsolete receipt as current source approval.",
  "definition_of_done": "One coherent persisted receipt capability passes actual domain/API/UI/real SQL and exact-head CI; update same checkpoint without changing86original parent acceptance/dependencies/status. Count15once including allsurfaces, publish mandatory11–15 reassessment, release lease byCAS; no merge/activation.",
  "next_ready_if_complete": "Durable source worker/inbox/lease/checkpoint technical foundation with fixture transport and rights-approved dispatch boundary; integrated Place/case remains full scope."
}
```

## Functional delta

- Actual atomic canonical workflow/event/outbox receipts preserve immutable declaration/parser/raw fixture/result/request/actor hashes and normalized/rejected outcomes. Caller cannot supply preview/raw/patient payloads or admission flags.
- Same global-position lock order as canonical writer, then registry/declaration-head FOR SHARE through append. Idempotency is rechecked after the global lock so concurrent exact retries reuse original server ingestion time/result. Different request/actor/key conflicts and expected receipt stream CAS stay explicit.
- Exact historical replay survives source correction/removal/withdrawal. New work requires current declaration and registry. Post-append access expiry aborts the transaction. Metadata outbox excludes values/source content; nonclinical atlas.source events never enter clinical projections.
- Read-only repeatable history distinguishes saved success from current fixture fit. Correction/removal, superseded/withdrawn declaration, stale sample or rejected result makes fit unavailable; history/hashes remain immutable.
- Actual guarded GET/POST API and relevant administration UI provide frozen retry, reload, no-stale unavailable/loading and history after declaration withdrawal/removal. Preview copy distinguishes receipt persistence from source-record publication.
- No physical migration/backfill: existing checked domain_events/event_stream_heads/data_sources/event_outbox and forced RLS reused. Durable live worker/checkpoint/rights dispatch are still separate.

## Actual local checks

Locked npm ci succeeded. Full typecheck/safety/all28typed-workflow commands, loader build and relocated package tests passed; normal npm build failed known local tsx IPC EPERM. Final targeted tests/typecheck/build repeated after lock/UI refinement.61capability tokens/75source files are preservation inventory, not61release approvals. One intermediate fake-DB assertion incorrectly assumed global advisory lock queries carry tenant parameters; fake corrected while retaining tenant/environment assertions on every resource query. That failing invocation was not credited as a pass.

| Actual command | Exit | Seconds |
| --- | --- | --- |
| `npm run check` | 0 | 3.9 |
| `npm run test:safety` | 0 | 3.13 |
| `npm run test:ddx-embedding-handlers` | 0 | 1.08 |
| `npm run test:retrieval-ui` | 0 | 0.37 |
| `node --experimental-strip-types scripts/verify-ddx-stream-lifecycle.mjs` | 0 | 0.43 |
| `node --experimental-strip-types scripts/verify-audited-trust.mjs` | 0 | 1.38 |
| `node --experimental-strip-types scripts/verify-reputation-time.mjs` | 0 | 0.67 |
| `node --import tsx scripts/verify-outcome-attribution.mjs` | 0 | 1.26 |
| `node --import tsx scripts/verify-clinician-actor-links.mjs` | 0 | 1.36 |
| `node --import tsx scripts/verify-contribution-usefulness.mjs` | 0 | 1.34 |
| `node --import tsx scripts/verify-reputation-reconciliation.mjs` | 0 | 1.21 |
| `node --experimental-strip-types scripts/verify-embedding-corpus.mjs` | 0 | 0.66 |
| `node --import tsx scripts/verify-world-evidence.mjs` | 0 | 0.83 |
| `node --import tsx scripts/verify-world-drafts.mjs` | 0 | 1.67 |
| `node --import tsx scripts/verify-world-references.mjs` | 0 | 1.48 |
| `node --import tsx scripts/verify-source-manifests.mjs` | 0 | 1.43 |
| `node --import tsx scripts/verify-source-normalization.mjs` | 0 | 1.24 |
| `node --import tsx scripts/verify-source-normalization-receipts.mjs` | 0 | 1.33 |
| `node --import tsx scripts/verify-source-import.mjs` | 0 | 0.9 |
| `node --import tsx scripts/verify-source-provenance.mjs` | 0 | 0.88 |
| `node --import tsx scripts/verify-model-policy.mjs` | 0 | 0.94 |
| `node --import tsx scripts/verify-realtime-policy.mjs` | 0 | 0.9 |
| `node --import tsx scripts/verify-realtime-http.mjs` | 0 | 2.31 |
| `node --import tsx scripts/verify-legacy-archive.mjs` | 0 | 2.19 |
| `node --import tsx scripts/verify-legacy-derived.mjs` | 0 | 1.74 |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-startup-repro.mjs` | 0 | 0.35 |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-retrieval-repro.mjs` | 0 | 0.47 |
| `npm run test:command:contracts` | 0 | 0.25 |
| `npm run test:wave2` | 0 | 0.27 |
| `npm run test:wave3` | 0 | 0.25 |
| `npm run build` | 1 | 0.2 |
| `node --import tsx script/build.ts` | 0 | 4.92 |
| `node --experimental-strip-types scripts/verify-packaged-migrations.mjs` | 0 | 0.15 |

Behavioral suite executes actual preparation/workflow and registered route/auth/permission over loopback HTTP, hash/result/replay/CAS/rollback/rejected/currentness/poison/denial fixtures and SSR; its DB/governance/consent are explicit fakes. Actual checked SQL is separately required in candidate CI: atomic writer/outbox, same-key concurrent replay, different-key concurrent CAS, injected rollback/post-append expiry, registry/head lock timeouts, correction/supersession/withdrawal history, forced RLS/reused sessions and poisoned latest. Six valid receipt versions plus a deliberately poisoned seventh are test expectations until actual CI execution.

Local Node24.22.3 vs CI22/npm10.9.4. Shell checkout auth128 (Username unavailable); authenticated connector writes work. No psql/Docker/Chromium/DATABASE_URL/staging base. No local SQL/browser/full packaged-runtime/real IdP/clinical pilot pass claimed.

## Source operation and release

Actual publisher jobs/fetch attempts/public imports/live model calls0. Receipt/fixture counts are not publisher import totals. No rights-approved supported live staging adapter/identity. Operational cadence/lease/checkpoint/lag/dead-letter/raw publisher snapshot/independence/rights/correction propagation unavailable, not fresh/healthy/zero. Durable app workers must supply operational source cadence.

Source/legal stewards owe approved rights/manifests/coverage/retention; runtime/identity owner approved staging/browser/restore; independent clinical/security/partner reviewers intended-use/entailment/pilot; owner production authorization. Reviews[] and protection403 do not waive review; draftPR7unmerged. No PHI/paid resource/agreement/external clinical message/cohort export/production write/deploy/clinical activation. Admission flags stayfalse; trajectories research-only, Copilot independent.

## Scope/capacity/rollback/handoff

All86 original ID/status/dependency/acceptance tuples and12packages retained;0accepted. Counter14until exact-head candidate success then15once, including helper/UI/tests; mandatory third rolling11–15reassessment due then. Earlier four window CIheads freshly rechecked all5jobs/allsteps. Session intervals are not full-time effort or accepted-package velocity; external delays unmeasured. December3fullscope launch infeasible; approximately November2027/47–85fulltime engineer-weeks subjective conditional planning, not an automation-only date. No scope/gate reduction.

Rollback disables canonical writes/removes receipt route/UI, retains append-only nonclinical source history. No destructive schema reversal. Next ready: BASE-01.source_worker_checkpoint_baseline: inspect existing connector inbox/outbox/lease mechanisms and implement a durable fixture-only source worker/checkpoint vertical slice with lease ownership, retry/restart/CAS/rejection semantics, stored receipt bindings and current declaration/rights dispatch denial. Reuse existing tables where adequate; preserve full original WORLD/INGEST prerequisites, approved real adapter/rights/runtime and integrated Place/rare journey gates. Do not count repeated normalization/receipt tests as new capabilities.

## Exact-head acceptance

Code `35941d39582db9d7f2da75841c40cbe203f9fdbd`: [CI46175101380](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46175101380) all5jobs/every step success, observed 2026-11-28T18:21:22.466Z; merge/head trees match. Decoded checked SQL confirms6valid receipt versions plus deliberately poisoned seventh; exact concurrent replay/CAS, rollback/post-append expiry, registry/declaration locks, correction/withdrawal/currentness, RLS/reused-session and nonclinical exclusion pass. Full typecheck/normal CI build/package and all preserved checks pass. No candidate job failed or skipped. Final targeted local typecheck/normalization/receipts/loader build/package allpass after refinements. Lease released in evidence checkpoint; capability15once. [Required11–15review](2026-11-28-fifteen-capability-reassessment.md) completed, next boundary20. Final evidence head requires separate exact-head CI; older passes do not count for it.


### Final targeted local refinements

- `npm run check`: exit0, 3.8s.
- `node --import tsx scripts/verify-source-normalization.mjs`: exit0, 1.58s.
- `node --import tsx scripts/verify-source-normalization-receipts.mjs`: exit0, 1.43s.
- `node --import tsx script/build.ts`: exit0, 4.81s.
- `node --experimental-strip-types scripts/verify-packaged-migrations.mjs`: exit0, 0.13s.

No application delta is left untested for a later session. Next durable fixture worker/checkpoint scope is recorded above; original full-scope acceptance and external/production authorization remain open.
