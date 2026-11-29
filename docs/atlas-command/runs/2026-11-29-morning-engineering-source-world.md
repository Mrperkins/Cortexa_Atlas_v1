# November29 morning engineering — source-derived world observations

Run: atlas-engineering-20261129-morning. Role: single application writer. Date November29,2026 America/Chicago.

## Prework recorded before implementation

Starting integration3d46fc07d585c9317c696f792d4257f08194d894; Atlas main9642dbbeb7831a04f685e253a9df99e001485f42; Copilot3742cb862f636a8818e386775de4bd58c581447d. Sole draftPR7, reviews[], rulesets[] and main protection403 (not waived). Exact baseline CI46215510722 all5jobs/every step success freshly rechecked. Latest auditab22ecda78cd679a1a9dc7e828c663930b3212c6 read including reproduction and all-scope gate matrix. Master Library plan and governing remote docs freshly read; fresh materialized text bytes verified against Git blobs. No AGENTS in recursive tree/accessible ancestors. Existing migration head0009_manual_source_provenance inspected; existing event/outbox storage adequate, no new physical DDL/backfill required.

No active writer; leased objective committed with CAS at97cae063340b39d248b56fd7d4bbd3c7c166998b. Repeated instruction received during the same run resumes this lease rather than starting another writer.

```json
{
  "objective_ids": [
    "BASE-01.source_raw_inbox_policy_baseline.AUDIT-20261128-INBOX-SEQUENCE-01",
    "BASE-01.source_world_correction_policy_baseline"
  ],
  "prerequisites": [
    "Fresh3d46fc0, CI46215510722 allfivejobs/every step success, sole draftPR7, null writer lease.",
    "Newest independent auditab22ecda read; checked canonical receipt/inbox/worker/world contracts provide bounded technical prerequisites; original86parent acceptance/dependencies unchanged."
  ],
  "expected_behavior": "Complete receipt-row validation is shared by receipt and inbox reads; malformed sequence/history cannot retain current fit. Build a read-only world observation view from actual saved fixture inbox metadata with exact record/receipt/declaration/inbox pins and explicit time/geography/use filters; correction/retraction/quarantine/staleness/withdrawal removes current dependent values. Remain synthetic/nonclinical, rights unreviewed.",
  "changed_surfaces": [
    "receipt/inbox validators",
    "source-to-world shared/server/read API/UI",
    "behavioral/auth HTTP/SSR and ingestion fixtures",
    "actual checked PostgreSQL poison/isolation/correction tests",
    "backlog/gap/run evidence"
  ],
  "required_tests": [
    "Reproduce audit before repair and deny after; actual SQL poison expected sequence vs row sequence.",
    "Saved source→world zero/corrected value, receipt/declaration/record pins and frozen inbox-sequence CAS.",
    "Retraction/conflict/withdrawal/stale/time/geography/use exclusion; no current fallback.",
    "Registered guarded API and hidden-stale/denied UI; actual checked SQL/RLS/reuse/owner isolation.",
    "Typecheck/safety/build/package/preservation and required exact-head CI."
  ],
  "rollback": "No new physical DDL/backfill: existing checked immutable events/outbox retained. Remove new read API/UI, retain strengthened integrity validation and histories; no clinical admission/production activation.",
  "definition_of_done": "Repair audit with meaningful negative behavior/SQL; new bounded source-to-world behavior passes API/UI/SQL/exact-head tests, original86tuples/12packages unchanged, actual ingestion0 and missing runtime/rights gates recorded, safe CAS checkpoint/lease release. Repair earns no separate capability credit; new verified view may count18 once.",
  "next_ready": "Continue approved source/world/Place-to-case integration under original dependencies; no repeated fixture/repair credits or scope reduction."
}
```

## Actual functional delta

1. **AUDIT-20261128-INBOX-SEQUENCE-01 repaired.** Before modification, exact audit reproduction returned receiptReaderError=normalization_receipt_history_not_ready while inboxCurrentFixtureFit=true for actual receipt sequence1/request expected100 with recomputed request hash. It used explicit fake DB,0DB connections/0publisher calls; no production or normal-writer bypass claimed. Receipt row validation (sequence=expected+1, actor/type/system/org/time/source/payload semantics) is now one shared validator used by both reader paths. The same malformed history is denied by inbox; normal receipts/replay/worker behavior preserved. Existing immutable/CAS guards remain unchanged. Repair is not a separate capability credit.
2. **BASE-01.source_world_correction_policy_baseline.** New read-only repeatable GET /api/v1/command/source-world derives environmental WorldRecord observations from actual saved inbox metadata, not regenerated measurements or matching IDs. Exact source/inbox batch/receipt sequence/event/declaration/hash/external record version/raw hash/parser/publisher pins are returned. Zero remains0; correction value1 supersedes the prior observation ID. Declarations/rights remain unreviewed, source rights unknown, geometry/boundary unavailable, verification unverified, and context/clinical/source/live admission false.
3. Caller freezes expected inbox sequence and supplies explicit region/use/time window. Current correction/retraction/quarantine/staleness/withdrawal/pin/time/geographic/use failure excludes values; a changed inbox sequence conflicts409 rather than showing old success. Query cannot carry patient/case/raw content. Case-context filtering is metadata only, not patient exposure or rare-disease entitlement. Research is outside the fixed fixture parser's requested uses and is explicitly excluded, not removed from full platform scope.
4. Administration UI exposes filters, values only for current matching synthetic records, pin/correction lineage and explicit unresolved rights/context reasons. Errors/loading hide old values; inbox reload/refetch/remount resets the dependent view. No public/clinical card, persisted new world ledger, source independence/entailment/geometry or Place-to-case journey is claimed. Existing world snapshots/references and regional/rare/Command/enterprise/trajectory surfaces retained.

Changed paths: client/src/components/command/source-inbox.tsx, docs/atlas-command/ATLAS_CAPABILITY_CONTRACT.json, scripts/verify-source-worker-postgres.mjs, scripts/verify-source-worker.mjs, server/command/source-inbox.ts, server/command/source-normalization-receipts.ts, server/command/wave2-routes.ts, shared/source-world.ts, server/command/source-world.ts, client/src/components/command/source-world.tsx. Contract inventory extended as preservation metadata, not acceptance. Original86parent ID/status/dependency/acceptance tuples and12packages unchanged;0accepted. All parent dependencies remain: this is an explicit BASE-01 technical split, not acceptance or deletion of WORLD/INGEST/PLACE/RARE prerequisites.

## Actual local execution

Locked npm ci --ignore-scripts --no-audit --no-fund exit0 (475packages). Node24.22.3 locally vs pinned CI22/npm10.9.4. Audit before-repair repro exit0 means limitation reproduced, not a passed missing check. Postrepair worker/receipt behavior and source-world API/SSR regressions exit0; syntax/typechecks pass. Explicit fake DB/governance/clock in loopback behavior tests; actual checked SQL execution remains pending CI.

| Command | Exit | Seconds |
|---|---:|---:|
| `npm run test:ddx-embedding-handlers` | 0 | 1.4 |
| `npm run test:retrieval-ui` | 0 | 0.35 |
| `node --experimental-strip-types scripts/verify-ddx-stream-lifecycle.mjs` | 0 | 0.4 |
| `node --experimental-strip-types scripts/verify-audited-trust.mjs` | 0 | 1.34 |
| `node --experimental-strip-types scripts/verify-reputation-time.mjs` | 0 | 0.6 |
| `node --import tsx scripts/verify-outcome-attribution.mjs` | 0 | 1.08 |
| `node --import tsx scripts/verify-clinician-actor-links.mjs` | 0 | 1.32 |
| `node --import tsx scripts/verify-contribution-usefulness.mjs` | 0 | 1.21 |
| `node --import tsx scripts/verify-reputation-reconciliation.mjs` | 0 | 1.11 |
| `node --experimental-strip-types scripts/verify-embedding-corpus.mjs` | 0 | 0.62 |
| `node --import tsx scripts/verify-world-evidence.mjs` | 0 | 0.89 |
| `node --import tsx scripts/verify-world-drafts.mjs` | 0 | 1.65 |
| `node --import tsx scripts/verify-world-references.mjs` | 0 | 1.48 |
| `node --import tsx scripts/verify-source-manifests.mjs` | 0 | 1.54 |
| `node --import tsx scripts/verify-source-normalization.mjs` | 0 | 1.34 |
| `node --import tsx scripts/verify-source-normalization-receipts.mjs` | 0 | 1.27 |
| `node --import tsx scripts/verify-source-worker.mjs` | 0 | 1.68 |
| `node --import tsx scripts/verify-source-import.mjs` | 0 | 0.94 |
| `node --import tsx scripts/verify-source-provenance.mjs` | 0 | 0.81 |
| `node --import tsx scripts/verify-model-policy.mjs` | 0 | 1.05 |
| `node --import tsx scripts/verify-realtime-policy.mjs` | 0 | 0.98 |
| `node --import tsx scripts/verify-realtime-http.mjs` | 0 | 2.08 |
| `node --import tsx scripts/verify-legacy-archive.mjs` | 0 | 1.81 |
| `node --import tsx scripts/verify-legacy-derived.mjs` | 0 | 1.51 |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-startup-repro.mjs` | 0 | 0.43 |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-retrieval-repro.mjs` | 0 | 0.46 |
| `npm run test:command:contracts` | 0 | 0.24 |
| `npm run test:wave2` | 0 | 0.3 |
| `npm run test:wave3` | 0 | 0.26 |
| `npm run check` | 0 | 2.31 |
| `npm run test:safety` | 0 | 3.28 |
| `npm run build` | 1 | 0.19 |
| `node --import tsx script/build.ts` | 0 | 4.79 |
| `node --experimental-strip-types scripts/verify-packaged-migrations.mjs` | 0 | 0.13 |

34suite commands:33exit0, normal npm build launcher exits1 at known tsx IPC EPERM. Direct loader build and relocated package check pass; normal build remains required remotely. Final strict response/targeted API/SSR rerun exit0. Shell checkout auth128 username unavailable; authenticated GitHub mutations used. No psql/Docker/Chromium/DATABASE_URL/staging base URL. Local SQL/browser/combined runtime/IdP/load/restore/pilot unavailable, not passed.

Actual extended SQL fixture uses checked event/outbox writer, nonprivileged RLS/reused sessions and separate connections. It now requires source-world zero/pins/correction/retraction/withdrawal/time/geography/use/stale exclusion, frozen sequence, and deliberate valid-hash receipt payload with impossible expected sequence linked to inbox; both readers must reject and rollback must retain8prior receipt/inbox batches. Existing concurrency/fencing/expiry/retry/rollback/owner/poison tests remain. Actual SQL outcome pending exact-head CI; counts not claimed as this run's observed SQL until executed.

## Source evidence, release state and capacity

Actual publisher jobs0, fetches0, public imports0, live model calls0. No supported rights-approved live staging adapter/interface/identity exists in the available environment. No ad-hoc importer or unimplemented live source called. Operational publisher freshness/lag/rejected/dead-letter totals/raw snapshots/license/coverage/source independence/correction propagation unknown/unavailable, not healthy/fresh/zero. Fixed generated parser synthetic-air-v1/publisher fixture_v1/versions1→2→3 and all temporary receipt counts are synthetic tests only. Durable in-app operational workers still own future source cadence after rights/runtime admission.

Full regional/rare/difficult-case/pattern/collaboration/outcome/industrial/environment/forecast/enterprise/trajectory scope preserved. Source-span entailment, boundary geometry, patient lifetime/travel/occupation exposure, governed real evidence, full Place-to-case journey, real source/job operational evidence and all external release gates remain open. No PHI/paid resource/agreement/external clinical message/export/production write/deploy/clinical activation. Copilot independent; trajectories research-only. PR7draft/unmerged; no review self-waived.

Counter17until exact-head verification, then source-world view18once; audit repair/tests/UI count within the same capability. Last required review15 read, next20notdue. Small session intervals do not establish full-time/package or external-gate throughput. December3fullscope launch remains infeasible; approximatelyNovember2027 and47–85engineer-weeks remain subjective conditional planning, no supported automation-only date. Both tasks continue because full scope and production authorization absent.

## Rollback, blockers and next action

No new physical DDL/backfill: existing checked immutable events/outbox retained. Remove new read API/UI, retain strengthened integrity validation and histories; no clinical admission/production activation. Old source/inbox/worker events and legacy APIs are not migrated or deleted. New view is recomputed in one repeatable read snapshot; snapshot persistence/full spatial/currentness projections remain original work.

Writer owns immutable source-world persistence/shared reference/Place/case integration and real-adapter implementation. Source/legal stewards own actual approved manifests/rights/coverage/retention/cadence; runtime/identity owner approved staging/browser/service/IdP/restore; clinical/security reviewers intended-use/entailment/rare/geospatial evaluation/pilot; owner explicit production authorization. Unknown named owner/turnaround is not approval.

Next: BASE-01.source_world_persistence_policy_baseline: persist immutable source-derived world observation snapshots with exact inbox/receipt/declaration/record pins, currentness invalidation and replay/rollback, then connect shared world references and Place/case evidence under unchanged original dependencies. Keep real rights-admitted adapters/runtime/clinical gates separate and do not count repeated repair/view proofs.

Code/exact-head CI and safe final lease-release checkpoint pending.

Pre-acceptance provenance refinement: the computed inbox read model now exposes the original batch actor from already-stored payloads, without event/hash/backfill mutation. Derived world createdAt/createdBy use original ingestion time and actor, not current viewer/read time. A different administrator's read must preserve the original metadata; local actual source-world/API/SSR test passes and actual SQL equivalent added. Same capability only; initial8d329142f8ea66845deb80e5dc81812c4a291656 / CI46271287866 is old-head evidence for the refined candidate.

## Final exact-code verification and handoff

Implementation8d329142f8ea66845deb80e5dc81812c4a291656 / CI46271287866 allfivejobs passed; provenance refinement `fd3c4b780770dbfee171c7fb6a475e7fca8756ce` / [CI46271399128](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46271399128) observed2026-11-29T14:14:03.000Z, all5jobs/every step success. Run REST head matches code; PR merge9ca7e425a72f1b7d17022909ef5b80ddbf527a17 tree matches77e5bffb6c2c0c1dd5b74dbeb579923f14efe79c. No old/pending/skipped pass credited. Jobs: proofs=141372900095, wave3-postgres=141372956565, wave2-postgis=141372956566, embedding-postgres=141372956574, typed-contracts=141372956579.

Decoded actual SQL:
> 2026-11-29T14:12:17.1755871Z Source worker PostgreSQL passed actual checked event/outbox/CAS, concurrent idempotent enqueue and exclusive claim, DB-clock expiry/reclaim/fencing, wrong-owner denial, receipt+checkpoint rollback and late-expiry rollback, restarted transient retry/backoff, rejection checkpoint, withdrawal dead-letter, three-attempt exhaustion, forced RLS/reused sessions/owner WHERE, immutable/poisoned history and nonclinical exclusion. AUDIT-20261128-INBOX-SEQUENCE-01 actual receipt/inbox row-metadata poison denied and rolled back. Source-derived world exact pins/zero/correction/retraction/time/geography/use/withdrawal/RLS exclusion passed. Eight synthetic receipts/inbox batches; duplicate versions stay one record, correction/retraction and ancestor-conflict invalidation, receipt/inbox/checkpoint rollback, forced RLS/owner WHERE and poisoned receipt binding pass. Publisher fetches/imports0.

Actual checked SQL also asserts original actor/ingestion time across a different administrator's view, stale trusted-clock removal and frozen sequence conflict. Malformed valid-hash receipt sequence is rejected by both reader paths; deliberate poison transaction rolls back to8prior receipt/inbox batches. Local actual auth HTTP/SSR and full typecheck/normal CI build/package/preservation pass. No source call/model/live/public import or persisted new world snapshot; operational freshness/rights/coverage/source independence remain unknown/unavailable.

AUDIT-20261128-INBOX-SEQUENCE-01 code repair verified pending independent review, not a newly counted capability. New bounded view18once; original86tuples/12packages and0accepted unchanged. 850seconds lease-to-code-verification includes waits/excludes earlier inspection and is not full-time/package velocity. Last mandatory review15 retained, next20notdue. No supported automation-only completion date or December3fullscope launch.

Writer lease released in final safe evidence checkpoint; PR7draft/unmerged, production unchanged, both tasks continue. This final documentation head requires its own exact-head CI; SHA/check link maintained in PR7 without a self-reference commit loop.

Next: BASE-01.source_world_persistence_policy_baseline: persist immutable source-derived world observation snapshots with exact inbox/receipt/declaration/record pins, currentness invalidation and replay/rollback, then connect shared world references and Place/case evidence under unchanged original dependencies. Keep real rights-admitted adapters/runtime/clinical gates separate and do not count repeated repair/view proofs.
