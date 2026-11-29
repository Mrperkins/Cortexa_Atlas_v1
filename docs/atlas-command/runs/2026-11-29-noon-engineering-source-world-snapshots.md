# November 29 noon engineering: immutable source-world snapshots

Status: implemented; exact-head CI/checked PostgreSQL pending. No release or clinical activation.

## Prework objective recorded before application edits

```json
{
  "objective_ids": [
    "BASE-01.source_world_persistence_policy_baseline"
  ],
  "prerequisite_evidence": [
    "Fresh f84352a with exact CI46271702933 allfivejobs/every step success; null lease and sole draftPR7.",
    "Morning saved-inbox-derived world view/complete receipt-row validator verified; newest independent auditab22ecda read and morning repair evidence retained. Original86parent dependencies/acceptance unchanged."
  ],
  "expected_behavior": "Persist server-derived immutable source-world snapshots with exact source/inbox/receipt/declaration/record pins, actor/request/result sealing, CAS/idempotent replay and atomic outbox. Preserve snapshot history after source corrections/withdrawal/removal; independently recompute currentness and exclude invalid saved values from current UI/API display. No arbitrary measurements or clinical/source approval.",
  "changed_surfaces": [
    "shared/source-world-snapshots.ts",
    "server/command/source-world-snapshots.ts",
    "workflow and guarded administration routes",
    "source-world snapshot UI",
    "behavioral/auth HTTP/SSR and checked PostgreSQL replay/correction/isolation/rollback/poison fixtures",
    "backlog/gap/run evidence"
  ],
  "required_tests": [
    "Exact retry survives correction/withdrawal/removal with original result/time; changed key/request/actor and stale CAS deny.",
    "Actual receipt/inbox/source pins, saved/current separation after duplicate/correction/retraction/stale/withdrawal, and malformed-latest no fallback.",
    "Atomic event/outbox rollback, registry locks, concurrent same-key replay/CAS and RLS/reused sessions/owner WHERE.",
    "Guarded API/UI no-stale/loading/error states, unavailable vs empty and history metadata.",
    "Full typecheck/safety/build/package/preservation and required exact-head SQL CI."
  ],
  "rollback": "Reuse existing checked append-only event/outbox DDL; no destructive migration/backfill. Disable new save route/UI/canonical writes and retain immutable snapshots plus prior source/clinical views.",
  "definition_of_done": "New snapshot persistence/read/currentness behavior and failure paths pass actual API/UI/SQL/exact-head CI; all86tuples/12packages and source/runtime/clinical gates retained, record actual fixture counts/source0, safe CAS evidence checkpoint and lease release. Count19once only after verification, next mandatory review20.",
  "next_ready": "Connect immutable source-world snapshot references into shared world evidence/Place-case prerequisites; keep exact entailment/geometry/patient rights unresolved and real-adapter/owner gates distinct."
}
```

## Fresh baseline and ownership

Main9642dbbeb7831a04f685e253a9df99e001485f42; integrationf84352a87df37a54dafd563e5210821200b98fe0; sole open draftPR7. Exact baselineCI46271702933 allfivejobs/every step success. Newest auditab22ecda78cd679a1a9dc7e828c663930b3212c6 read alongside current master/runbook/directive/ontology/implementation/backlog/gap/capability/full-scope plan. Copilot3742cb862f636a8818e386775de4bd58c581447d untouched. No applicable AGENTS found. Existing reviews empty; protection403 unavailable, not waived. Lease f91905ce07811656593a2fccbeb4c3d41ef497a7 acquired by expected-head CAS, expires19:36:33UTC. Local source237hash-matching copied blobs +140fresh text downloads, zero mismatches; not old scratch authority.

## Functional delta

New shared contracts, canonical snapshot workflow, guarded GET/POST /api/v1/command/source-world/snapshots and administration UI save/read immutable server-derived snapshots from the actual stored source inbox. Full request/result hashes and source/declaration/receipt/record pins, original actor/time and exact CAS sequence are sealed. Exact same-key retry returns the original capture after corrections, withdrawal or registry removal; conflicting actor/request/source/CAS fails. Global canonical lock precedes registry/declaration locks; actual event/outbox append remains atomic.

Current source fit is independently recomputed; historical snapshot metadata stays visible while stale, corrected, retracted, withdrawn or removed values disappear from currentRows. Different viewer correlation does not invalidate source provenance. Bad latest history fails closed with no fallback. UI distinguishes history/current/unavailable and removes values during failed/loading requests. No patient, clinical, geometry/exposure or source-rights admission.

No physical DDL/backfill required: reuse checked immutable event/outbox foundation. Rollback disables new save/read UI/routes or canonical writes, retaining immutable history and existing source/clinical behavior.

Changed application/test/contract paths:
- .github/workflows/ci.yml
- client/src/components/command/source-world.tsx
- docs/atlas-command/ATLAS_CAPABILITY_CONTRACT.json
- server/command/wave2-routes.ts
- server/command/workflow.ts
- shared/source-world-snapshots.ts
- server/command/source-world-snapshots.ts
- client/src/components/command/source-world-snapshots.tsx
- scripts/verify-source-world-snapshots.mjs
- scripts/verify-source-world-snapshots-postgres.mjs

## Actual local checks

npm ci --ignore-scripts --no-audit --no-fund: exit0,475packages. Local Node24.22.3 vs CI22. All35commands below actually executed:34exit0; npm run build exit1 because tsx launcher IPC pipe EPERM. Same build via node --import tsx script/build.ts passed; normal launcher requires exact-head CI confirmation.

```json
[
  {
    "command": "npm run test:ddx-embedding-handlers",
    "exit": 0,
    "seconds": 1.08
  },
  {
    "command": "npm run test:retrieval-ui",
    "exit": 0,
    "seconds": 0.5
  },
  {
    "command": "node --experimental-strip-types scripts/verify-ddx-stream-lifecycle.mjs",
    "exit": 0,
    "seconds": 0.43
  },
  {
    "command": "node --experimental-strip-types scripts/verify-audited-trust.mjs",
    "exit": 0,
    "seconds": 1.66
  },
  {
    "command": "node --experimental-strip-types scripts/verify-reputation-time.mjs",
    "exit": 0,
    "seconds": 0.63
  },
  {
    "command": "node --import tsx scripts/verify-outcome-attribution.mjs",
    "exit": 0,
    "seconds": 1.24
  },
  {
    "command": "node --import tsx scripts/verify-clinician-actor-links.mjs",
    "exit": 0,
    "seconds": 1.58
  },
  {
    "command": "node --import tsx scripts/verify-contribution-usefulness.mjs",
    "exit": 0,
    "seconds": 1.63
  },
  {
    "command": "node --import tsx scripts/verify-reputation-reconciliation.mjs",
    "exit": 0,
    "seconds": 1.36
  },
  {
    "command": "node --experimental-strip-types scripts/verify-embedding-corpus.mjs",
    "exit": 0,
    "seconds": 0.72
  },
  {
    "command": "node --import tsx scripts/verify-world-evidence.mjs",
    "exit": 0,
    "seconds": 0.97
  },
  {
    "command": "node --import tsx scripts/verify-world-drafts.mjs",
    "exit": 0,
    "seconds": 1.97
  },
  {
    "command": "node --import tsx scripts/verify-world-references.mjs",
    "exit": 0,
    "seconds": 1.62
  },
  {
    "command": "node --import tsx scripts/verify-source-manifests.mjs",
    "exit": 0,
    "seconds": 1.48
  },
  {
    "command": "node --import tsx scripts/verify-source-normalization.mjs",
    "exit": 0,
    "seconds": 1.38
  },
  {
    "command": "node --import tsx scripts/verify-source-normalization-receipts.mjs",
    "exit": 0,
    "seconds": 1.54
  },
  {
    "command": "node --import tsx scripts/verify-source-worker.mjs",
    "exit": 0,
    "seconds": 1.75
  },
  {
    "command": "node --import tsx scripts/verify-source-world-snapshots.mjs",
    "exit": 0,
    "seconds": 1.54
  },
  {
    "command": "node --import tsx scripts/verify-source-import.mjs",
    "exit": 0,
    "seconds": 0.9
  },
  {
    "command": "node --import tsx scripts/verify-source-provenance.mjs",
    "exit": 0,
    "seconds": 0.84
  },
  {
    "command": "node --import tsx scripts/verify-model-policy.mjs",
    "exit": 0,
    "seconds": 1
  },
  {
    "command": "node --import tsx scripts/verify-realtime-policy.mjs",
    "exit": 0,
    "seconds": 0.9
  },
  {
    "command": "node --import tsx scripts/verify-realtime-http.mjs",
    "exit": 0,
    "seconds": 2.17
  },
  {
    "command": "node --import tsx scripts/verify-legacy-archive.mjs",
    "exit": 0,
    "seconds": 1.87
  },
  {
    "command": "node --import tsx scripts/verify-legacy-derived.mjs",
    "exit": 0,
    "seconds": 1.57
  },
  {
    "command": "node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-startup-repro.mjs",
    "exit": 0,
    "seconds": 0.33
  },
  {
    "command": "node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-retrieval-repro.mjs",
    "exit": 0,
    "seconds": 0.53
  },
  {
    "command": "npm run test:command:contracts",
    "exit": 0,
    "seconds": 0.25
  },
  {
    "command": "npm run test:wave2",
    "exit": 0,
    "seconds": 0.25
  },
  {
    "command": "npm run test:wave3",
    "exit": 0,
    "seconds": 0.26
  },
  {
    "command": "npm run check",
    "exit": 0,
    "seconds": 2.99
  },
  {
    "command": "npm run test:safety",
    "exit": 0,
    "seconds": 3.02
  },
  {
    "command": "npm run build",
    "exit": 1,
    "seconds": 0.21
  },
  {
    "command": "node --import tsx script/build.ts",
    "exit": 0,
    "seconds": 5.43
  },
  {
    "command": "node --experimental-strip-types scripts/verify-packaged-migrations.mjs",
    "exit": 0,
    "seconds": 0.13
  }
]
```

New behavioral test passed twice: actual guarded HTTP/SSR and workflow tests zero/corrected values, exact retries after correction/withdrawal/removal, actor/request/CAS denial, postappend expiry rollback, stale/current separation, malformed history and no stale UI. New checked PostgreSQL test added to existing CI: concurrency, registry locks, atomic event/outbox rollback, RLS/session reuse/owner WHERE, correction/retraction/withdrawal/removal and poisoned latest. NOT run locally: no PostgreSQL/Docker/DATABASE_URL. No Chromium or staging base URL; real browser/staging checks unavailable, SSR is not browser acceptance. Shell git ls-remote failed128 because username/auth unavailable; authenticated connector CAS used instead.

## Actual ingestion and release gates

All fixtures disposable synthetic. New SQL fixture intends four valid snapshots and three normalization receipt/inbox batches; counts UNVERIFIED until actual CI logs. Public publisher calls/jobs/imports0, live modelcalls0. No supported rights-admitted public adapter/staging credential/runtime available, so no ad-hoc importer or live source call. Operational source freshness/lag/raw retention/schema drift/independence/license/correction propagation unknown beyond fixture evidence. Source/legal stewards own actual rights and coverage; runtime owner approved staging and credentials; writer implements admitted adapters/workers; independent reviewers and clinical/security owners own acceptance/pilot; owner retains production authorization. No production/historical data touched, real PHI, paid resources, exports, agreements or notifications.

All86original parent tuples and12packages preserved;13verified,7in_progress,66not_started,0accepted,0packages accepted. Bounded capability counter remains18until CI; snapshot capability counts19once only after verification, latest required rollingreview15, next20. No extra credits for helper/tests/repeated proofs. December3full-scope launch infeasible. November2027 remains subjective conditional47–85engineer-week scenario, unsupported as an automation promise. No deployment/clinical/source approval. Next: Connect immutable source-world snapshot references into shared world evidence/Place-case prerequisites; keep exact entailment/geometry/patient rights unresolved and real-adapter/owner gates distinct.
