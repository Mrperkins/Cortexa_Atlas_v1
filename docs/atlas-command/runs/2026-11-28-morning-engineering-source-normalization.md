# November 28 morning — declaration-locked source normalization

Run atlas-engineering-20261128-morning; single application writer, owner Ashanti Perkins.

## Baseline/prework

Main9642dbbeb7831a04f685e253a9df99e001485f42; integration3002ed1e3f15294f032c295db9068405145685e2; Copilot3742cb862f636a8818e386775de4bd58c581447d unchanged. Sole open draftPR7; initial null lease. Baseline exact-head CI46098258970 all5jobs/every step success. Lease81ae2b2f7a3dcdca133bbbe9b6eb78ffd5af2885 acquired by CAS. Current governing docs/master plan and audit3802de6 refreshed;383text blobs verified against fresh Git hashes;30binary assets not materialized; no applicable AGENTS found. Scratch reuse required matching remote hash.

Prework recorded before implementation:
```json
{
  "run_id": "atlas-engineering-20261128-morning",
  "role": "single_application_writer",
  "started_at": "2026-11-28T14:07:13.062Z",
  "expires_at": "2026-11-28T15:37:13.062Z",
  "base_sha": "3002ed1e3f15294f032c295db9068405145685e2",
  "objective_ids": [
    "BASE-01.source_normalization_policy_baseline",
    "AUDIT-20261127-DECL-FIT-01"
  ],
  "prerequisite_evidence": [
    "Fresh3002ed1 exact-head CI46098258970 all five jobs/every step success",
    "Null durable lease, sole draftPR7, governing docs/master plan refreshed",
    "Independent audit3802de6 confirms version/use diagnostics lack declaration-to-record semantic fit; current non-admission safe"
  ],
  "expected_behavior": "Read-only immutable declaration-locked deterministic synthetic normalization/rejection preview: exact event/hash/parser/source version, external record identity, event/publication/server-ingestion times, evidence kind, units, geography and requested uses. Reject unknown/mismatched mappings, versions, times, coverage and drift; no patient/raw arbitrary input, fetch or clinical publication.",
  "surfaces": [
    "shared/source-normalization.ts",
    "server/command/source-normalization.ts",
    "server/command/world-references.ts",
    "server/command/wave2-routes.ts",
    "client/src/components/command/source-normalization.tsx",
    "source normalization behavioral/API/SSR/real SQL fixtures",
    "backlog/original gap/contract/run evidence"
  ],
  "required_tests": [
    "Actual domain/schema known-good and mismatch/drift/null/withdrawal/time/unit/use negative fixtures",
    "Actual registered authentication/permission HTTP and SSR unavailable/rejection states",
    "Existing checked disposable PostgreSQL declaration/ref snapshot and scope/RLS/withdrawal/correction integration",
    "Typecheck/safety/build/package/preserved suites and exact-head CI",
    "Rights-approved supported live staging only if available; otherwise0 actual imports and explicit blocker"
  ],
  "rollback": "Read-only preview, no new physical DDL/backfill/publisher call. Remove preview routes/UI/modules; retain declaration events. Global non-admission remains false.",
  "definition_of_done": "Coherent deterministic normalization preview and declaration-to-record diagnostic fix pass targeted API/UI/real SQL and required exact-head CI; original86 IDs/status/dependencies/acceptance retained. Bounded capability14 only, no full parent/clinical acceptance. CAS evidence checkpoint/release lease, draftPR7 retained.",
  "next_ready_if_complete": "Version-locked durable normalization receipts/inbox checkpoint foundation under original BASE/WORLD/INGEST dependencies, then approved source jobs and integrated Place/case."
}
```

## Functional delta and failure paths

- New strict read-only POST /api/v1/command/source-normalization/preview behind administration permission, synthetic deployment/tenant/purpose/credential scope. Only source ID, declaration event/sequence/hash and enumerated scenario accepted. No raw/patient payload, arbitrary URL or activation flag.
- Repeatable-read read-only declaration+registry snapshot. Old pin, withdrawal, corrected/removed registry or poisoned latest history fails without older-version fallback. Access rechecked after async read.
- Implemented parser synthetic-air-v1 maps only fixed server-generated fixtures. Exact parser/publisher/mapping contract required. Preserve measured zero, external record/version, distinct event/publication/server-ingestion times, units, region/precision, requested uses, declaration pin and deterministic raw fixture hash. No arbitrary field execution or publisher input.
- Ten scenarios: valid, duplicate, schema drift, publisher mismatch, coverage mismatch, evidence mismatch, unit mismatch, missing time, future publication, stale. Duplicates rejected together rather than counted as independent records. Unknown parser/mapping/version/staleness/use cannot normalize.
- Source declaration administration UI shows explicit preview counts, pin/hash/parser, normalized provenance or rejection reasons. Loading/failure/scenario changes hide previous data. A preview does not persist imported records.
- AUDIT-20261127-DECL-FIT-01 repaired in actual world resolver: declaration evidence kind/region/precision mismatch, unknown parser or missing/duplicate required mapping becomes unavailable. Necessary semantic match remains unreviewed and does not prove raw mapping, rights, geometry, entailment or exposure. Old test reported declaration vs observed air now expects mismatch; positive SQL fixture explicitly declares observed.

Shared contract, server read model/parser/API, relevant UI, domain/API/SSR fixtures, actual checked PostgreSQL integration, CI and capability preservation updated. No new physical migration: read-only preview reuses existing checked declaration event/RLS foundation and produces no event/outbox/normalized row. Persisted receipts/inbox remain next scope.

## Actual tests

Locked npm ci succeeded. Node24.22.3 vs CI22/npm10.9.4. Local full typecheck/safety, all27 typed-workflow commands, loader build and relocated checked SQL packaging passed. Normal npm build launcher failed known tsx IPC EPERM; direct loader build passed. Capability contract60tokens/72files passed (preservation inventory, not release approval). After final UI/test refinement, targeted normalization/typecheck/build are repeated as appropriate.

| Actual command | Exit | Seconds |
| --- | --- | --- |
| `npm run check` | 0 | 2.74 |
| `npm run test:safety` | 0 | 3.27 |
| `npm run test:ddx-embedding-handlers` | 0 | 0.95 |
| `npm run test:retrieval-ui` | 0 | 0.44 |
| `node --experimental-strip-types scripts/verify-ddx-stream-lifecycle.mjs` | 0 | 0.46 |
| `node --experimental-strip-types scripts/verify-audited-trust.mjs` | 0 | 1.24 |
| `node --experimental-strip-types scripts/verify-reputation-time.mjs` | 0 | 0.57 |
| `node --import tsx scripts/verify-outcome-attribution.mjs` | 0 | 1.23 |
| `node --import tsx scripts/verify-clinician-actor-links.mjs` | 0 | 1.19 |
| `node --import tsx scripts/verify-contribution-usefulness.mjs` | 0 | 1.11 |
| `node --import tsx scripts/verify-reputation-reconciliation.mjs` | 0 | 1.18 |
| `node --experimental-strip-types scripts/verify-embedding-corpus.mjs` | 0 | 0.77 |
| `node --import tsx scripts/verify-world-evidence.mjs` | 0 | 0.84 |
| `node --import tsx scripts/verify-world-drafts.mjs` | 0 | 1.52 |
| `node --import tsx scripts/verify-world-references.mjs` | 0 | 1.39 |
| `node --import tsx scripts/verify-source-manifests.mjs` | 0 | 1.27 |
| `node --import tsx scripts/verify-source-normalization.mjs` | 0 | 1.4 |
| `node --import tsx scripts/verify-source-import.mjs` | 0 | 0.86 |
| `node --import tsx scripts/verify-source-provenance.mjs` | 0 | 0.79 |
| `node --import tsx scripts/verify-model-policy.mjs` | 0 | 0.87 |
| `node --import tsx scripts/verify-realtime-policy.mjs` | 0 | 0.91 |
| `node --import tsx scripts/verify-realtime-http.mjs` | 0 | 2.33 |
| `node --import tsx scripts/verify-legacy-archive.mjs` | 0 | 1.79 |
| `node --import tsx scripts/verify-legacy-derived.mjs` | 0 | 1.66 |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-startup-repro.mjs` | 0 | 0.47 |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-retrieval-repro.mjs` | 0 | 0.44 |
| `npm run test:command:contracts` | 0 | 0.25 |
| `npm run test:wave2` | 0 | 0.26 |
| `npm run test:wave3` | 0 | 0.25 |
| `npm run build` | 1 | 0.18 |
| `node --import tsx script/build.ts` | 0 | 4.59 |
| `node --experimental-strip-types scripts/verify-packaged-migrations.mjs` | 0 | 0.14 |

Behavioral normalization test executes actual registered route/auth/permission over loopback HTTP, strict inputs, zero/time/hash provenance, all10scenarios, parser/mapping/use/stale/registry/currentness/withdrawal/poison/mid-read-expiry failures, world mismatch and no-stale SSR. Its DB/governance stores are explicit fakes. Real checked SQL is separately required: initial declaration normalization, all10scenarios, correction/latest-version/withdrawal/reused-session rejection; event/outbox counts unchanged; existing CAS/lock/rollback/RLS/owner-WHERE tests retained.

Shell checkout auth128 (username unavailable). psql/Docker/Chromium absent, DATABASE_URL/staging base unset. No local SQL/browser/full-runtime pass claimed. Exact-head database/normal-build checks pending candidate CI.

## Source operation, rollback, acceptance and handoff

Actual publisher jobs/fetches/public imports/live model calls0. No rights-approved supported staging interface/identity. Fixture received/normalized/rejected totals are not real imports. Operational lease/checkpoint/lag/dead-letter/raw publisher snapshot/independence/rights/correction evidence unavailable, not healthy or zero. Durable in-app workers must refresh sources.

Rollback removes read-only preview route/UI/modules, retains append-only declarations and necessary mismatch exclusion; no destructive schema/backfill rollback. All source/live/clinical admission false. No PHI/paid resource/agreement/external clinical message/cohort export/production write/deploy/clinical activation. Copilot independent; trajectories research-only.

Original86ID/status/dependency/acceptance tuples and12packages retained;0accepted. Counter13 until exact-head checks, then14once including UI/helper/tests. Next rolling review15; no measured package/external throughput supports a date. December3fullscope launch infeasible. November2027/47–85engineer-weeks subjective conditional scenario, no automation-only promise.

Source/legal stewards owe real rights/manifests/coverage/retention; runtime/identity owners approved staging/browser/restore; clinical/security reviewers intended-use/entailment/pilot; owner eventual production authorization. Writer continues ready engineering. Reviews/policy must pass before any merge; draftPR7 remains unmerged.

Next ready: BASE-01.source_normalization_receipt_baseline: persist immutable declaration/parser/raw-hash-bound synthetic normalization receipts and rejection outcomes through existing scoped event/outbox/inbox foundation, with exact replay/CAS/correction/withdrawal invalidation and read-only UI. Preserve all original WORLD/INGEST dependencies; no live fetch or clinical admission until rights-approved source/runtime gates. Then advance durable adapter workers/checkpoints and integrated Place/rare evidence; no repeat credits for this preview.

## Exact-head CI checkpoint

Implementation `06f0ea964514ea4f0443fa8014c5273567760a43`: [CI46153747592](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46153747592) all five jobs/every step success, observed 2026-11-28T14:18:10.968Z; merge/head trees match. No candidate check failed or skipped. Decoded checked SQL explicitly confirms all10normalization scenarios/correction/withdrawal/reused-session denial and no event/outbox writes; preserved database/model/realtime/embedding/legacy and typecheck/normal-build/package all pass. Final UI refinement loader build/typecheck/targeted HTTP+midread expiry reruns and packaging passed locally. Lease released in this CAS evidence checkpoint. Count14once; next rolling review15 (not yet due); no broad acceptance or activation. Final evidence head gets its own required exact-head CI; old-head checks do not count for it.


### Verification versus full acceptance

Recorded daily objective achieved as a bounded prerequisite; not a live-source or Place/case capability launch. No original acceptance/dependency/status changed. New normalization receipt/worker scope remains ready for the next writer; real source/runtime/clinical/owner gates separate. This checkpoint provides an exact safe handoff; no unfinished application change or stale active lease is left for another session.
