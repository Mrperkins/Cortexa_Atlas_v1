# December 2 morning engineering — durable cadence recovery

**Verified material blocker removal; independent audit/review and source/runtime/clinical/production gates remain open.**

Code `d7198746b2cd7d793046758b54b9ed62bdd7db74`, [CI46901318963](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46901318963), observed2026-12-02T14:22:51.038Z:all5jobs/every returned step success; none pending/skipped. Source8blob hashes match tested local bytes. Final docs-only checkpoint CI is checked after push and linked in PR7 metadata.

Starting integration 8f86c1c06bc7b016a6c4fa47a21d0184ed3636a6, main9642dbb, Copilot922ddf4 independent. Sole draft PR7; null lease acquired by CAS dfa8685639777963f811070f3e12006ae38d1298. Current master/runbook/directive/ontology/implementation/originalgap/capability/fullscope86item/12package plan, latest writer and independent audit3104245 read. No AGENTS. Fresh remote snapshot390 runnable/document UTF8 blobs match; attached scratch imports/historical runs/binaries omitted. Shellgit exit128 username unavailable; connector used. Node22.23.5/npm10.9.4 clean locked470package install.

## Recorded before-work objective

```json
{
  "ids": [
    "BASE-01.public_adapter_job_baseline",
    "AUDIT-20261201-CADENCE-01",
    "INGEST-02",
    "INGEST-04"
  ],
  "prerequisites": [
    "Fresh integration8f86/main9642, sole draftPR7, null lease, all5 exact-headCI46795654794 jobs/steps success; independent audit3104245 cadence reproduction read.",
    "Current master and governing docs read; runnable source snapshot matches fresh remote hashes, no AGENTS. Existing next_attempt_at and row-lock protocol can store cooldown without changing checked migration0010."
  ],
  "behavior": "Persist conservative per-scope dispatch/backoff budget atomically before network, require cadence and lease expiry on reclaim, retain budget through receipt rollback, retries, exhaustion and enqueue/admission changes. Expose truthful eligible dispatch time and add controlled-clock plus actual PostgreSQL/API negative-path coverage. Continue safe admission recovery if feasible after exact-head verification.",
  "surfaces": [
    "server/sources/public-source-jobs.ts",
    "shared/public-source-jobs.ts if needed",
    "public-source API/UI",
    "behavioral/controlled clock/real PostgreSQL tests and CI",
    "original gap ledger/backlog/dated run"
  ],
  "tests": [
    "Reproduce unchanged audit failure first; controlled31second denial/301second reclaim with fenced old owner; persisted next eligible time before transport; rollback does not erase committed budget.",
    "PostgreSQL/API early reclaim409/no dispatch, due reclaim succeeds, SQL row locks/RLS/checkpoint atomicity/replay; retry/deadletter/enqueue/changed admission cannot shorten budget.",
    "Node22/npm10.9.4 typecheck/build/safety/public source behavioral/HTTP/UI/package migration/security checks, exact-head all5CI jobs and no skipped steps. Browser/live probe only available approved runtime; never create source approval."
  ],
  "rollback": "Disable source dispatch/API/UI; retain immutable receipts/checkpoints and persisted next_attempt_at budget, checked0010 schema/checksum and security patches. No destructive migration/backfill.",
  "done": "Audit cadence reproduction fixed with actual SQL/API coverage and required exact-head CI. Preserve all86 original acceptance/dependency/status tuples and12packages. Record misses/access failures/actual fixture counts and zero live imports; no new capability credit for repair, CAS lease release and reviewable PR handoff."
}
```

## Actual behavior and verification

Unchanged audit reproduction failed exit1 at8f86: dispatch0/31seconds, no persisted cooldown, old owner fenced. Added regression derives from that fixture, updates its SQL reader to model the new persisted claim field and retains the original assertion. It passes: committed300second budget before any result;31/299.999seconds denied;300second reclaim succeeds; old owner fenced; second attempt reserves600seconds. This controlled SQL clock is not actual PostgreSQL or wall-clock waiting.

Worker now commits next_attempt_at with claim before HTTP; reclaim requires due budget plus lease expiry. Finalization keeps the maximum of persisted/publisher/backoff deadlines. Existing enqueue/deadletter/admission guard cannot reset a future budget. UI uses evaluated server time, disables early controls and requires reload; server rechecks locks. PostgreSQL/API suite expanded for atomic-finish rollback retaining budget, early expired-lease409/no dispatch, deadletter/renewed-admission denial and persisted2day Retry-After. Actual PostgreSQL/API cases passed in this exact-head CI:9immutable recorded-fixture receipts, no publisher calls/imports. Local SQL remains unavailable and is not counted executed. SQL tests adjust only their owned disposable mutable deadline/lease rows; precise31/299.999/300second offsets come from the separate controlled SQL-reader clock, not a real300second wall-clock wait.

All40commands in current typed CI block passed locally. Typecheck/build/safety/packaged migrations/full+production audits passed; both audits0vulnerabilities. Final public behavior/actual component callbacks and capability contract pass. One invocation of nonexistent verify-capability-preservation.mjs failed; corrected actual npm run test:capabilities passes. Detailed command exits/durations/loghashes in JSON. Browser launch exit1 missing Playwright, no localpsql/docker/DB/staging/grant. No browser/realIdP/load/restore acceptance inferred from SSR/fixtureCI.

## Migration, ingestion and rollback

No physical DDL or checked0010 checksum change; next_attempt_at already exists. Checked loader/startup/package tests retained. Disable dispatch/API/UI for rollback and retain immutable receipts/checkpoints and durable deadlines/security patches. Outstanding claims created by older workers lack trustworthy budgets: keep dispatch off, drain old workers, require guarded recovery before any live activation. No destructive migration/backfill or manual receipt deletion.

Actual publisher calls/public imports/live modelcalls0. No real operational checkpoint, freshness/lag/deadletter/coverage/independence evidence. No external source admission/terms snapshot/approved running development runtime or service dispatcher supplied. No rights grant manufactured, no public/clinical source activation. Fixtures remain synthetic metadata; regional/Place/case/rare/patient evidence not published by this path.

## Scope and next action

All86original status/dependency/acceptance tuples/12packages preserved;13verified/7in_progress/66not_started/0accepted/0complete packages. Repair receives0new capability credits: recorded27 cadence repair passes currentCI, pending independent verification; review25 retained,next30. No accepted-package/live-source/clinical/pilot velocity supports a calendar forecast;47–85engineer-weeks/November2027 is prior subjective conditional planning, not automation capacity. December3fullscope launch remains infeasible; scope/validation/pilot unchanged.

BASE-01/INGEST-01/02: guarded old-admission retirement/renewal and parser/checkpoint transitions preserving durable cooldown, then admitted source-world/Place/case corrections. Keep live dispatch off; source/legal owner supplies independent terms/decision evidence and runtime owner approved deployment/service dispatcher.

Source/legal, runtime/security/identity, independent/clinical/partner reviewers and owner retain actual rights/runtime/review/pilot/production decisions. PR draft/unmerged, reviews empty, protection403not waiver. Production authorization absent. Both automation stop conditions false; no PHI, paid resources, external messages/agreements/exports or production/clinical writes. Owned lease released by CAS in this docs-only handoff. Final documentation-head CI will be checked separately; no old/pending/skipped result substituted.


## Objective disposition and exact handoff

The daily goal of a verified material blocker removal is met; no new capability is credited. Guarded old-admission retirement/renewal/parser transitions were not implemented in this session: safe recovery requires an audited coherent storage/API/UI/test cycle, and no status-reset shortcut was introduced. Next recovery action remains the exact engineering queue above. Live rights-approved exercise was missed because no source admission/approved runtime is supplied; browser test unavailable (Playwright import exit1), not passed. Original acceptance/dependencies/status tuples are exactly unchanged. Code readiness, independent review, external rights/runtime approvals, clinical validation and production authorization remain separate.

[Independent finding and original reproduction](https://github.com/Mrperkins/Cortexa_Atlas_v1/blob/310424543f5c1e0796c03e46b119a81ae1832905/docs/atlas-command/runs/2026-12-01-verification-and-ingestion-audit.md) remains unchanged. This writer's repair is not independent acceptance. Latest required five-capability reassessment25 was freshly read; next30 remains due after five additional meaningful capabilities, not this repair. Current pace/gate evidence does not support committing the November2027 scenario or any automation-only date.
