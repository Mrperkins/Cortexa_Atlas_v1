# November29 afternoon engineering — pinned source-world references

Status: code implemented, local checks complete, exact-head CI/checked PostgreSQL pending. PR7 draft; no source/clinical/release authorization.

## Recorded prework objective

```json
{
  "objective_ids": [
    "BASE-01.source_world_reference_integration_baseline"
  ],
  "prerequisite_evidence": [
    "2846d5b exact CI46294489388 all5jobs/every step success; lease null; sole draftPR7.",
    "Current master/runbook/directive/ontology/implementation/gap/capability/full-scope/backlog and latest auditab22ecda read. Prior inbox sequence repair and immutable source-world snapshot tests retained. 378local blobs match fresh remote Git SHA."
  ],
  "expected_behavior": "Pinned source-world snapshot/record reference inspection with exact event/sequence/result hash, immutable source/inbox/receipt/declaration bindings and separately recomputed currentness. Inspect minimal synthetic region/deidentified-case metadata under policy without patient payload. Stale pins conflict; correction/withdrawal/removal excludes current links; identifiers/temporal matches never imply exposure, entitlement or clinical truth.",
  "changed_surfaces": [
    "new shared/server source-world-reference contracts and read-only route",
    "snapshot administration reference/case metadata UI",
    "actual source fixture workflow/HTTP/SSR and checked PostgreSQL isolation/currentness/poison tests",
    "backlog/original gap/run and mandatory20-capability reassessment if verified"
  ],
  "required_tests": [
    "snapshot event/sequence/hash/record mismatch; no source writes/model calls/patient payloads",
    "current vs corrected/retracted/withdrawn/stale/removed evidence; unavailable vs zero",
    "case_context purpose and scoped case:read before case SQL; patient-linked/cross-tenant/env/org/source metadata denied; temporal available-at diagnostics",
    "actual route auth/no-store/schema/API and failed/loading UI clearing",
    "PostgreSQL forced RLS/reused sessions/owner WHERE/repeatable-read source/case corrections; full typecheck/build/safety/preservation exact-head CI"
  ],
  "rollback": "Read-only integration; no DDL/backfill. Remove new route/UI/modules and retain immutable snapshot/inbox history, currentness validation and original clinical workflows.",
  "definition_of_done": "One bounded new source-world reference capability passes targeted HTTP/UI/SQL and all exact-head checks; all86original tuples/12packages unchanged; actual fixture/source counts and blockers recorded, 20-capability reassessment without invented calendar, CAS checkpoint/lease release.",
  "next_ready": "Implement versioned Place/briefing evidence composition over pinned source-world records with correction invalidation; retain unreviewed-rights/geometry/claim-entailment/case authorization denial and all original dependencies."
}
```

## Fresh baseline and ownership

Main9642dbbeb7831a04f685e253a9df99e001485f42; integration2846d5bfb682f9a64d6ce3903c4e21c4d8eabf43, sole open draftPR7. ExactCI46294489388 all5jobs/every step success. Null prior lease; current writer lease8d8b358df1cf6873cafd9c2d2324b207aa80a977 acquired with expected-head CAS before edits. Current master Library file, runbook, backlog/directive/ontology/implementation/gap/capability/full-scope plan and latest auditab22ecda78cd679a1a9dc7e828c663930b3212c6 read. Audit inbox sequence finding already repaired/verified morning; no repeat credit. All378local materialized blobs match fresh remote Git SHA (235verified copies plus143fresh downloads), no mismatches. No AGENTS in remote tree or accessible ancestors. Copilot3742cb862f636a8818e386775de4bd58c581447d unchanged. Reviews empty/rulesets empty; protection403 unavailable, not waived.

## Functional delta and boundaries

New read-only GET /api/v1/command/source-world/references requires exact source/snapshot event/sequence/result hash/record ID and rejects wrong or stale pins before registry lookup. Actual immutable saved-inbox-derived source lineage carries exact record/version/raw/parser/publisher/receipt/declaration/inbox pins. Currentness is independently recomputed: correction/retraction/staleness/withdrawal/removal denies current source/case/region links while retaining immutable lineage history.

For a case-context snapshot only, separately checked case:read policy permits minimal synthetic deidentified canonical-case metadata. SQL explicitly scopes tenant/environment/organization, requires synthetic source-event lineage and excludes patient-linked cases; no title/capsule/diagnosis/patient identifier read. Case source and projection update time must be available at capture; post-capture correction is unavailable, not a historical reconstruction. Region metadata remains unversioned, no geometry containment or exposure. UI optional case inspection is nested beneath current saved snapshot rows and hides old metadata on loading/error/filter changes. No source-content entailment, rare-diagnosis relevance, patient linkage, inference or admission is claimed; all source/clinical/patient flags remainfalse.

No physical DDL/backfill/mutation path added. Existing checked migrations/events used only by disposable test fixtures. Rollback removes new read modules/route/UI, retaining immutable source histories and stricter currentness validation. Original clinical workflows preserved.

Changed paths:
- shared/source-world-references.ts
- server/command/source-world-references.ts
- client/src/components/command/source-world-references.tsx
- client/src/components/command/source-world-snapshots.tsx
- server/command/wave2-routes.ts
- docs/atlas-command/ATLAS_CAPABILITY_CONTRACT.json
- scripts/verify-source-world-snapshots.mjs
- scripts/verify-source-world-snapshots-postgres.mjs

## Actual tests and environment

npm ci --ignore-scripts --no-audit --no-fund exit0,475packages. LocalNode24.22.3 vs CI22; noDB/Docker/psql/Chromium/DATABASE_URL/ATLAS_STAGING_BASE_URL. Shell git ls-remote exit128 username/auth unavailable; authenticated connector CAS is the write path. Real browser/staging unavailable; SSR is not browser acceptance.

All35commands executed below:34passed; normal npm build launcher IPC pipe EPERM, same build via node --import tsx script/build.ts passed. Exact-head normal build/SQL pending. New target test passed after correcting a test-only frozen clock helper on the realtime HTTP path; application guard unchanged. Additional final target rerun with deny-before-SQL/stale/withdrawal/poison tests passed. Capability contract66capabilities/90sourcefiles exit0; syntax newserver/SQLtest exit0.

```json
[
  {
    "command": "npm run test:ddx-embedding-handlers",
    "exit": 0,
    "seconds": 1.17
  },
  {
    "command": "npm run test:retrieval-ui",
    "exit": 0,
    "seconds": 0.37
  },
  {
    "command": "node --experimental-strip-types scripts/verify-ddx-stream-lifecycle.mjs",
    "exit": 0,
    "seconds": 0.47
  },
  {
    "command": "node --experimental-strip-types scripts/verify-audited-trust.mjs",
    "exit": 0,
    "seconds": 1.35
  },
  {
    "command": "node --experimental-strip-types scripts/verify-reputation-time.mjs",
    "exit": 0,
    "seconds": 0.62
  },
  {
    "command": "node --import tsx scripts/verify-outcome-attribution.mjs",
    "exit": 0,
    "seconds": 1.34
  },
  {
    "command": "node --import tsx scripts/verify-clinician-actor-links.mjs",
    "exit": 0,
    "seconds": 1.34
  },
  {
    "command": "node --import tsx scripts/verify-contribution-usefulness.mjs",
    "exit": 0,
    "seconds": 1.12
  },
  {
    "command": "node --import tsx scripts/verify-reputation-reconciliation.mjs",
    "exit": 0,
    "seconds": 1.17
  },
  {
    "command": "node --experimental-strip-types scripts/verify-embedding-corpus.mjs",
    "exit": 0,
    "seconds": 0.66
  },
  {
    "command": "node --import tsx scripts/verify-world-evidence.mjs",
    "exit": 0,
    "seconds": 0.83
  },
  {
    "command": "node --import tsx scripts/verify-world-drafts.mjs",
    "exit": 0,
    "seconds": 1.54
  },
  {
    "command": "node --import tsx scripts/verify-world-references.mjs",
    "exit": 0,
    "seconds": 1.4
  },
  {
    "command": "node --import tsx scripts/verify-source-manifests.mjs",
    "exit": 0,
    "seconds": 1.56
  },
  {
    "command": "node --import tsx scripts/verify-source-normalization.mjs",
    "exit": 0,
    "seconds": 1.2
  },
  {
    "command": "node --import tsx scripts/verify-source-normalization-receipts.mjs",
    "exit": 0,
    "seconds": 1.23
  },
  {
    "command": "node --import tsx scripts/verify-source-worker.mjs",
    "exit": 0,
    "seconds": 1.53
  },
  {
    "command": "node --import tsx scripts/verify-source-world-snapshots.mjs",
    "exit": 0,
    "seconds": 1.59
  },
  {
    "command": "node --import tsx scripts/verify-source-import.mjs",
    "exit": 0,
    "seconds": 0.82
  },
  {
    "command": "node --import tsx scripts/verify-source-provenance.mjs",
    "exit": 0,
    "seconds": 0.76
  },
  {
    "command": "node --import tsx scripts/verify-model-policy.mjs",
    "exit": 0,
    "seconds": 0.97
  },
  {
    "command": "node --import tsx scripts/verify-realtime-policy.mjs",
    "exit": 0,
    "seconds": 0.97
  },
  {
    "command": "node --import tsx scripts/verify-realtime-http.mjs",
    "exit": 0,
    "seconds": 2.63
  },
  {
    "command": "node --import tsx scripts/verify-legacy-archive.mjs",
    "exit": 0,
    "seconds": 1.63
  },
  {
    "command": "node --import tsx scripts/verify-legacy-derived.mjs",
    "exit": 0,
    "seconds": 1.72
  },
  {
    "command": "node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-startup-repro.mjs",
    "exit": 0,
    "seconds": 0.35
  },
  {
    "command": "node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-retrieval-repro.mjs",
    "exit": 0,
    "seconds": 0.51
  },
  {
    "command": "npm run test:command:contracts",
    "exit": 0,
    "seconds": 0.25
  },
  {
    "command": "npm run test:wave2",
    "exit": 0,
    "seconds": 0.26
  },
  {
    "command": "npm run test:wave3",
    "exit": 0,
    "seconds": 0.23
  },
  {
    "command": "npm run check",
    "exit": 0,
    "seconds": 2.26
  },
  {
    "command": "npm run test:safety",
    "exit": 0,
    "seconds": 3.03
  },
  {
    "command": "npm run build",
    "exit": 1,
    "seconds": 0.19
  },
  {
    "command": "node --import tsx script/build.ts",
    "exit": 0,
    "seconds": 4.83
  },
  {
    "command": "node --experimental-strip-types scripts/verify-packaged-migrations.mjs",
    "exit": 0,
    "seconds": 0.14
  }
]
```

Behavior/auth HTTP/SSR covers exact event/sequence/hash/record conflicts, malformed input400/conflict409/no-store, regional-use denial before case SQL, synthetic scope/role/patient constraints before SQL, registry outage, post-capture case/region timestamps, correction/retraction/withdrawal/stale source invalidation, poisoned history, and hidden failed/loading UI. Existing snapshot atomic replay/rollback preserved. Extended checked PostgreSQL suite includes real region/case DDL and forced RLS, patient/organization exclusion even owner bypass, reused tenant/environment sessions, repeatable read during concurrent case correction and current-source invalidation. These SQL cases NOT executed locally, pending CI.

## Ingestion, blockers and full scope

No newly admitted live adapter, approved staging credential/runtime or source-rights evidence. Publisher calls/jobs/imports0, public records0, live models0. No ad-hoc importer or unsupported live call. Snapshot SQL fixture expects four valid snapshots/three synthetic receipt/inbox batches plus one synthetic deidentified case and region; counts pending actualCI. Operational lag/freshness/rejections/dead letters/schema drift/raw retention/source independence/coverage/license/retraction propagation beyond synthetic evidence remain unknown, not healthy/zero.

Source/legal stewards own actual publisher rights/manifests/coverage/cadence/rate/retention; runtime/identity/security owner approved staging/browser/credentials/restore; writer dependency-ready implementation/adapters; independent reviewers/clinical/partner owners entailment/geometry/rare retrieval/intended-use/pilot; owner explicit production authorization. NoPHI/newpaidresources/agreements/notifications/exports/production writes or activation. Copilot independent; trajectories research-only.

All86original tuples/12packages retained:13verified,7in_progress,66not_started,0accepted/0packagesaccepted. Capability counter19until exactCI; count20once if verified, then mandatory16–20reassessment in same evidence handoff. No extra credits for helper/UI/tests or repeated prior proofs. December3full-scope launch infeasible; November2027/47–85fulltime engineer-weeks remains subjective conditional scenario, no measured automation date. Next: Implement versioned Place/briefing evidence composition over pinned source-world records with correction invalidation; retain unreviewed-rights/geometry/claim-entailment/case authorization denial and all original dependencies.


## Verified code acceptance and handoff

Observed 2026-11-29T22:07:11Z: code`1e9ee7878f2ceb705ee6f0ec6cc830aee8415ce9`/[CI46315760458](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46315760458) **allfivejobs/every step success**. PR merge3730155bc90aab44ee87d438441d6239df3fde93 and head share tree0b13d9a379148585b9b75da9e04fe8ca0362faae. Jobs:proofs141512150112,embedding-postgres141512217068,wave3-postgres141512217075,wave2-postgis141512217135,typed-contracts141512217288.

Decoded actual SQL log: “Pinned source-world references PostgreSQL passed actual source/case/region metadata lineage, repeatable-read concurrent case correction, patient/organization/RLS/session exclusion, exact pins and correction invalidation”. Existing snapshot atomic event/outbox/expiry rollback, concurrent replay/CAS, registry lock, history after correction/retraction/withdrawal/removal, zero/stale/RLS/owner/immutable/poison tests also pass. Four valid synthetic snapshots, three synthetic receipt/inbox batches, one deidentified synthetic case and region; publisher calls/imports0. Negative fixture events are not valid imported records. Actual registered auth HTTP/SSR, typecheck, safety, normal CI22build/package/preservation pass; local normal launcher still IPC EPERM, real browser/staging unavailable.

Objective delivered as bounded capability20pending independent review. Required16–20review [recorded](2026-11-29-twenty-capability-reassessment.md); next25. Original86tuples/12packages and every source/runtime/clinical/release gate unchanged. No full parent/package or source/clinical acceptance; no additional credit for docs/UI/helper/tests. No missed bounded objective; broader live/browser acceptance remains explicitly unavailable. Final evidence checkpoint releases writer lease and requires its own exact-head CI. Do not merge/self-waive review/activate partial features.

Next exact dependency-ready step: BASE-01.place_evidence_composition_baseline: Implement versioned Place/briefing evidence composition over pinned source-world records with correction invalidation; retain unreviewed-rights/geometry/claim-entailment/case authorization denial and all original dependencies.
