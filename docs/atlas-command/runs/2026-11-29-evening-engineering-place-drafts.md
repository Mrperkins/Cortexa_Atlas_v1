# November29 evening engineering — versioned Place evidence drafts

Status: code implemented, local checks complete, exact-head CI/checked PostgreSQL pending. Synthetic administration only; PR7draft, no source/clinical/release admission.

## Recorded prework objective

```json
{
  "objective_ids": [
    "BASE-01.place_evidence_composition_baseline"
  ],
  "prerequisite_evidence": [
    "22338ce exact CI46316084211 all5jobs/every step success, no prior lease, sole draftPR7.",
    "Current master/runbook/backlog/directive/ontology/implementation/gap/capability/full-scope plan, newest auditab22ecda and recorded20-capability reassessment read; all original dependencies retained.",
    "381local source blobs hash-match current remote tree; noAGENTS; shell auth unavailable, connectorCAS/CI available."
  ],
  "expected_behavior": "Persist versioned synthetic Place briefing drafts composed only from exact current source-world snapshot/record pins. Server derives observation cards and source/region/optional deidentified-case lineage for one region/use/window. No supplied measurements/claims. Exact retries retain original capture after correction/withdrawal; current read invalidates dependent cards on source/snapshot/region/case change. No rights, geometry, patient, clinical or production admission.",
  "changed_surfaces": [
    "shared/server Place draft composition contracts",
    "canonical append/outbox workflow, guarded administration GET/POST API",
    "saved-source snapshot UI compose/read/history",
    "actual fixture worker/snapshot/composition HTTP/SSR and checked SQL concurrency/locks/rollback/isolation/poison tests",
    "backlog/original gap/ontology/durable run evidence"
  ],
  "required_tests": [
    "pin mismatch/duplicate/region/use/window/case gate denial; no arbitrary measurement/claim input",
    "zero vs unknown and exact source pins; retry/CAS/actor conflicts; event/outbox/credential rollback and registry locks",
    "correction/retraction/stale/source withdrawal/removal/new snapshot/case/region update invalidates current cards while retaining capture/history",
    "actual auth/permission HTTP/no-store/UI failed/loading clearing",
    "checked PostgreSQL concurrency/RLS/reused sessions/owner WHERE plus full typecheck/safety/build/package/preservation and exactheadCI"
  ],
  "rollback": "Reuse checked immutable event/outbox DDL; no physical migration/backfill. Disable new Place compose/read/UI/canonical writes; retain source/draft events and existing clinical workflows.",
  "definition_of_done": "One coherent durable Place draft composition capability and failure paths pass actual API/UI/SQL/exact-head checks; record fixture/source counts, blockers, all86tuples/12packages unchanged, pending independent review, safeCAS checkpoint and lease release. Count21once only after verified; last rollingreview20,next25.",
  "next_ready": "Extend versioned briefing evidence with explicit claim-span/evidence-kind and service-area boundary contracts, then admitted real-source/Place workflow and rare-case capsule integration. Keep full original prerequisites, rights/entailment/geography/patient and release gates."
}
```

## Fresh baseline and ownership

Main9642dbbeb7831a04f685e253a9df99e001485f42; integration22338ce7f8efa1aa41078961beea4cc5cc0fb073, sole open draftPR7. ExactCI46316084211 freshly checked all5jobs/every step success. Prior lease null; writer leasef0eb4deffed201a96a68f6dd35430740743d4759 acquired via expected-head CAS before app edits. Current master Library file/current runbook/backlog/directive/ontology/implementation/gap/capability/full-scope plan and newest auditab22ecda78cd679a1a9dc7e828c663930b3212c6 read. Prior inbox sequence finding repaired morning; last mandatory capacity review20 recorded afternoon, next25. No repeat credit.381local blobs match fresh remote Git SHA (235verified copies+146fresh downloads), no mismatch. No remote/ancestor AGENTS found. Copilot3742cb862f636a8818e386775de4bd58c581447d untouched. Reviews/rulesets empty; branch protection403 unavailable, not waived.

## Functional delta and rollback

New Place draft contracts, server composer, canonical workflow/atomic event-outbox and guarded administration GET/POST /api/v1/command/place-drafts. The request supplies1–10exact source-world snapshot event/sequence/result-hash/record pins and one region/use/window; no measurement or claim input. Duplicate evidence and incompatible region/window/use/case metadata fail. Server composes typed synthetic observation cards with immutable source/inbox/receipt/declaration/raw/parser/publisher lineage; optional case-context inspection retains only separately eligible synthetic deidentified metadata. No patient payload, source narrative, diagnostic/outbreak/causal claim or source-independence count is generated.

Each version seals actor/request/evaluation/cards/result. Global canonical append lock precedes source/region/case row locks; append/outbox and credential checks are one transaction. Same-key exact retry preserves original draft after corrections/withdrawal/removal; actor/request/CAS conflicts fail. Read-only repeatable read revalidates all dependencies and excludes all current cards if source/snapshot/region/case bindings change. Immutable metadata/history remains available; malformed latest history propagates unavailable, no old fallback. Zero stays0, unknown remainsunknown/unavailable; retraction is never measuredzero.

Saved-source administration UI can compose current selected records (limit10,narrow filters if exceeded), optional synthetic case metadata, inspect current cards/history and retry identical requests. Failed/loading paths hide old cards; no public/clinical feature is activated. Metadata fit is not rights, geographic containment, source-span entailment, patient exposure, rare-disease relevance or clinical validation.

No physical DDL/backfill required: reuse checked immutable event/outbox foundation. Rollback disables/removes new Place routes/UI/workflow or canonical writes and retains immutable source/draft history/currentness validation and existing clinical behavior. Full WORLD physical/source/spatial migrations remain open.

Changed paths:
- .github/workflows/ci.yml
- shared/place-drafts.ts
- server/command/place-drafts.ts
- server/command/workflow.ts
- server/command/wave2-routes.ts
- client/src/components/command/place-drafts.tsx
- client/src/components/command/source-world-snapshots.tsx
- scripts/verify-place-drafts.mjs
- scripts/verify-place-drafts-postgres.mjs
- docs/atlas-command/ATLAS_CAPABILITY_CONTRACT.json

## Actual checks and environment

npm ci --ignore-scripts --no-audit --no-fund exit0,475packages. LocalNode24.22.3 vs CI22; noPostgreSQL/psql/Docker/Chromium/DATABASE_URL/ATLAS_STAGING_BASE_URL. Shell git ls-remote exit128 username/auth unavailable; authenticated connectorCAS used. No actual browser/staging test; SSR is not browser acceptance.

All36commands below executed:35passed; standard npm run build launcher IPC EPERM, same build via node --import tsx script/build.ts passed. Newserver and SQLtest syntax exit0; capability contract67capabilities/93sourcefiles exit0. Targeted suite rerun after final credential/reader/unknown-render tests passed. Initial test-only escaped template, SELECT-clause assertion and too-short retry-key issues corrected without weakening guards. New payload validation is applied before appending as well as on history read.

```json
[
  {
    "command": "npm run test:ddx-embedding-handlers",
    "exit": 0,
    "seconds": 1.45
  },
  {
    "command": "npm run test:retrieval-ui",
    "exit": 0,
    "seconds": 0.49
  },
  {
    "command": "node --experimental-strip-types scripts/verify-ddx-stream-lifecycle.mjs",
    "exit": 0,
    "seconds": 0.42
  },
  {
    "command": "node --experimental-strip-types scripts/verify-audited-trust.mjs",
    "exit": 0,
    "seconds": 1.53
  },
  {
    "command": "node --experimental-strip-types scripts/verify-reputation-time.mjs",
    "exit": 0,
    "seconds": 0.58
  },
  {
    "command": "node --import tsx scripts/verify-outcome-attribution.mjs",
    "exit": 0,
    "seconds": 1.29
  },
  {
    "command": "node --import tsx scripts/verify-clinician-actor-links.mjs",
    "exit": 0,
    "seconds": 1.44
  },
  {
    "command": "node --import tsx scripts/verify-contribution-usefulness.mjs",
    "exit": 0,
    "seconds": 1.11
  },
  {
    "command": "node --import tsx scripts/verify-reputation-reconciliation.mjs",
    "exit": 0,
    "seconds": 1.1
  },
  {
    "command": "node --experimental-strip-types scripts/verify-embedding-corpus.mjs",
    "exit": 0,
    "seconds": 0.62
  },
  {
    "command": "node --import tsx scripts/verify-world-evidence.mjs",
    "exit": 0,
    "seconds": 0.84
  },
  {
    "command": "node --import tsx scripts/verify-world-drafts.mjs",
    "exit": 0,
    "seconds": 1.55
  },
  {
    "command": "node --import tsx scripts/verify-world-references.mjs",
    "exit": 0,
    "seconds": 1.39
  },
  {
    "command": "node --import tsx scripts/verify-source-manifests.mjs",
    "exit": 0,
    "seconds": 1.42
  },
  {
    "command": "node --import tsx scripts/verify-source-normalization.mjs",
    "exit": 0,
    "seconds": 1.31
  },
  {
    "command": "node --import tsx scripts/verify-source-normalization-receipts.mjs",
    "exit": 0,
    "seconds": 1.37
  },
  {
    "command": "node --import tsx scripts/verify-source-worker.mjs",
    "exit": 0,
    "seconds": 1.57
  },
  {
    "command": "node --import tsx scripts/verify-source-world-snapshots.mjs",
    "exit": 0,
    "seconds": 1.48
  },
  {
    "command": "node --import tsx scripts/verify-place-drafts.mjs",
    "exit": 0,
    "seconds": 1.53
  },
  {
    "command": "node --import tsx scripts/verify-source-import.mjs",
    "exit": 0,
    "seconds": 0.82
  },
  {
    "command": "node --import tsx scripts/verify-source-provenance.mjs",
    "exit": 0,
    "seconds": 0.77
  },
  {
    "command": "node --import tsx scripts/verify-model-policy.mjs",
    "exit": 0,
    "seconds": 0.95
  },
  {
    "command": "node --import tsx scripts/verify-realtime-policy.mjs",
    "exit": 0,
    "seconds": 0.93
  },
  {
    "command": "node --import tsx scripts/verify-realtime-http.mjs",
    "exit": 0,
    "seconds": 2.16
  },
  {
    "command": "node --import tsx scripts/verify-legacy-archive.mjs",
    "exit": 0,
    "seconds": 1.87
  },
  {
    "command": "node --import tsx scripts/verify-legacy-derived.mjs",
    "exit": 0,
    "seconds": 1.71
  },
  {
    "command": "node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-startup-repro.mjs",
    "exit": 0,
    "seconds": 0.37
  },
  {
    "command": "node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-retrieval-repro.mjs",
    "exit": 0,
    "seconds": 0.44
  },
  {
    "command": "npm run test:command:contracts",
    "exit": 0,
    "seconds": 0.32
  },
  {
    "command": "npm run test:wave2",
    "exit": 0,
    "seconds": 0.26
  },
  {
    "command": "npm run test:wave3",
    "exit": 0,
    "seconds": 0.24
  },
  {
    "command": "npm run check",
    "exit": 0,
    "seconds": 11.37
  },
  {
    "command": "npm run test:safety",
    "exit": 0,
    "seconds": 3.11
  },
  {
    "command": "npm run build",
    "exit": 1,
    "seconds": 0.19
  },
  {
    "command": "node --import tsx script/build.ts",
    "exit": 0,
    "seconds": 4.93
  },
  {
    "command": "node --experimental-strip-types scripts/verify-packaged-migrations.mjs",
    "exit": 0,
    "seconds": 0.13
  }
]
```

New actual workflow/registered auth HTTP/SSR behavior: source worker→snapshot→reference→Place composition, zero/unknown/pins/case metadata; duplicate/raw/claim/scope/window/version denial, actor/key replay/CAS, postappend failure/expiry rollback, case/region/source correction/stale/retraction/withdrawal/removal, malformed latest, role/patient/environment denial beforeSQL and no-stale UI. New checked PostgreSQL suite includes actual source fixtures/region/case DDL, concurrency/replay/CAS, source/region/case row locks, event/outbox/expiry rollback, repeatable snapshot during concurrent case correction, patient/org/RLS/reused-session/owner WHERE exclusion, updated value1 composition and poison denial. SQL not run locally; exact-headCI pending.

## Ingestion, scope and gates

No rights-admitted live source adapter/staging credential/runtime. Publisher calls/jobs/imports0, public records0, live modelcalls0. No ad-hoc importer/unsupported live source. New SQL fixture intends3valid Place drafts/4source-world snapshots/3synthetic normalization receipt-inbox batches plus one synthetic deidentified case/region; counts pendingactualCI. Deliberately foreign/poisoned rows are negative fixtures, not valid imports. Operational source freshness/lag/rejections/dead letters/schema drift/raw retention/coverage/license/source independence/correction propagation remain unknown beyond labeled synthetic evidence.

Source/legal stewards own real publisher access/manifests/rights/coverage/cadence/rate/retention. Runtime/identity/security owner approved staging/credentials/browser/restore/load/security; writer remaining implementation/adapters; independent/clinical/partner reviewers claim entailment/geometry/rare retrieval/intended-use/pilot/agreements; owner explicit production authorization. No named owner or turnaround is invented. No PHI/newpaidresources/agreement/notification/export/production data mutation or activation. Copilot independent; trajectories research-only.

All86original ID/status/dependency/acceptance tuples/12packages preserved:13verified,7in_progress,66not_started,0accepted/0packagesaccepted. Counter20until exactCI, then21once; mandatory review20alreadyrecorded,next25. No extra credits for helper/UI/tests/docs or repeated prior proofs. December3full-scope launch infeasible; November2027/47–85fulltime engineer-weeks subjective conditional scenario, not a supported automation forecast. Next ready: Extend versioned briefing evidence with explicit claim-span/evidence-kind and service-area boundary contracts, then admitted real-source/Place workflow and rare-case capsule integration. Keep full original prerequisites, rights/entailment/geography/patient and release gates.


## Exact code verification and handoff

Observed 2026-11-30T02:10:03Z: code`943fb860b7180e5872c698d760bedd7acaaeb578`/[CI46338974737](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46338974737) **all5jobs/every step success**. PR mergea3e38bb8da3cf48463efe35d736ea6dd22725d00 and head share tree00fc802f24ff7230762df1ce6fec4d85fd631533. Jobs:proofs141585842376,wave2-postgis141585909777,embedding-postgres141585909821,wave3-postgres141585909847,typed-contracts141585909903.

Decoded new SQL log confirms actual composed source-world cards/case metadata, concurrent same-key replay/CAS, source/region/case row locks, event/outbox/expiry rollback, read-only repeatable concurrent correction, source/snapshot/case/region invalidation, patient/RLS/session/owner exclusion and poisoned latest denial. Actual correctedvalue1 Place recomposition passes. **Three valid synthetic Place drafts, four valid source-world snapshots, three normalization receipt/inbox batches, one synthetic deidentified case/region; publisher calls/imports0.** Negative foreign/poison fixtures are not valid imports. Existing source inbox/world/worker tests remain passing. Actual registered authHTTP/SSR, typecheck/safety/normal CI22build/package/preservation pass. No real browser/staging test; local launcher IPC failure remains accurately recorded.

One bounded capability21pending independent review; latest required rollingreview20retained,next25. Lease-to-observed-verification614seconds excludes bootstrap/review/external gates, not full-time engineering capacity or a launch forecast. No missed bounded objective; broader source/runtime/browser/clinical acceptance remains unavailable. Original86tuples/12packages unchanged with0accepted; no extra credit for helper/UI/tests/docs or prior proofs. No merge/review waiver/clinical or source/patient/production activation.

Final docs-only handoff releases writer lease and requires its own exact-headCI; checkPR7 for final candidate SHA/CI before resuming. Next exact ready item: BASE-01.place_claim_boundary_contract_baseline: Extend versioned briefing evidence with explicit claim-span/evidence-kind and service-area boundary contracts, then admitted real-source/Place workflow and rare-case capsule integration. Keep full original prerequisites, rights/entailment/geography/patient and release gates.
