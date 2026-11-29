# November28 evening engineering — versioned source fixture inbox

Run: atlas-engineering-20261128-evening. Single application writer. User-facing date November28,2026 America/Chicago. Start clock 2026-11-29 02:08:53 UTC.

## Objective recorded before implementation

Starting integration 611060778cec81aaf211985c7795a5addefab6c3; main9642dbbeb7831a04f685e253a9df99e001485f42; Copilot3742cb862f636a8818e386775de4bd58c581447d. Draft PR7 is the sole open Atlas PR; reviews[]; main-protection403 and rulesets[] do not waive review. Latest observed prior exact-head CI46196233868 success. Newest audit3802de610d9f8a2b18d99daffc13d03a952b2959 read, including DECL-FIT issue already repaired at the morning checkpoint. Source files freshly read/materialized against remote Git blob hashes; no applicable AGENTS in tree/accessible ancestors. No app/backlog writer active. Durable objective/lease commit e656c633ca2978ea53a90f5c60662d82e9c6b8da acquired with expected-head CAS.

```json
{
  "id": "BASE-01.source_raw_inbox_policy_baseline",
  "prerequisites": [
    "Exact6110607 CI46196233868 passed; lease free; immutable declarations, normalization receipts and fenced worker verified; newest independent audit3802de6 read. Original parent dependencies/acceptance unchanged."
  ],
  "behavior": "Worker commits metadata-only versioned inbox lineage atomically with receipt/checkpoint; exact duplicates do not create independent evidence, conflicting versions quarantine, corrections supersede and retractions invalidate current metadata; no raw content retention or live/clinical admission.",
  "surfaces": [
    "shared/source-inbox.ts",
    "server/command/source-inbox.ts",
    "source normalization/worker",
    "guarded inbox GET/UI",
    "behavioral/API/SSR/PostgreSQL fixtures",
    "CI",
    "backlog/gap/run evidence"
  ],
  "tests": [
    "normalization correction/retraction/version-conflict fixtures",
    "version dedup/conflict/currentness and retained history",
    "atomic receipt/inbox/checkpoint rollback and expired lease",
    "tenant/environment/owner query and replay",
    "registered guarded HTTP and SSR",
    "full typecheck/build/safety and exact-head CI"
  ],
  "rollback": "Disable canonical writes or remove inbox route/UI/worker binding; retain immutable events. No destructive physical migration; existing checked append-only event/outbox foundation reused.",
  "done": "New behavior tests and exact-head required checks pass; precise unavailable live/browser/runtime gates recorded; no parent acceptance/review waiver; checkpoint and lease release.",
  "next": "Rights-reviewed real adapter admission and integrated Place-to-case evidence under unchanged original dependencies."
}
```

## Functional delta and preservation

BASE-01.source_raw_inbox_policy_baseline adds a strict metadata-only external-record/version inbox through the existing checked append-only event/outbox foundation. The fixture worker now atomically writes normalization receipt, exact-receipt-bound inbox batch and job checkpoint; retries reuse their prior result. Checkpoint gains optional inbox event/sequence so old persisted worker histories remain readable without rehash/default injection. No new physical DDL, destructive migration, backfill or clinical connector-inbox mutation.

Identical external versions/raw hashes remain one record; attempts are counted as duplicates, never independent evidence. Same-version conflicting content quarantines that version and its correction descendants. Explicit correction parent/version/event-time/publication-order requirements quarantine orphan/mismatched revisions. Correction supersedes immutable old metadata; retraction is a tombstone with null value, no current value and unavailable current fit. Withdrawn/superseded/stale declarations invalidate fit without deleting history. Parser now has fixed correction/retraction/conflict fixtures (13 scenarios total), not caller supplied raw/patient data or arbitrary URLs. Undetermined retention cannot queue a worker; raw content retention is alwaysfalse. No source approval inferred.

Read-only repeatable administration GET /api/v1/command/source-inbox joins exact scoped receipt events, checking result/entry/request hashes, source stream, actor/type/system/organization/time/declaration/sequence, not merely object IDs. Immutable history replay is bounded (1000batches/records), fails unavailable rather than giving a truncated authoritative current view; operational pagination/large-corpus storage remains future work. Guarded UI shows counts, versions/status/reasons and receipt/correction lineage. Failed/loading views hide old content; superseded/retracted/quarantined values cannot appear as current. Worker mutations invalidate inbox reads. Other source/world/rare/legacy/Command/enterprise/trajectory features remain preserved and default-off/nonclinical.

## Actual local commands

Locked install exit0 (475packages); localNode24.22.3 differs from required CI22/npm10.9.4. All required exact-head remote checks remain pending at this checkpoint; no old or pending run credited.

| Command | Exit | Seconds |
|---|---:|---:|
| `npm run test:ddx-embedding-handlers` | 0 | 1.2 |
| `npm run test:retrieval-ui` | 0 | 0.33 |
| `node --experimental-strip-types scripts/verify-ddx-stream-lifecycle.mjs` | 0 | 0.45 |
| `node --experimental-strip-types scripts/verify-audited-trust.mjs` | 0 | 1.46 |
| `node --experimental-strip-types scripts/verify-reputation-time.mjs` | 0 | 0.56 |
| `node --import tsx scripts/verify-outcome-attribution.mjs` | 0 | 1.29 |
| `node --import tsx scripts/verify-clinician-actor-links.mjs` | 0 | 1.12 |
| `node --import tsx scripts/verify-contribution-usefulness.mjs` | 0 | 1.14 |
| `node --import tsx scripts/verify-reputation-reconciliation.mjs` | 0 | 1.11 |
| `node --experimental-strip-types scripts/verify-embedding-corpus.mjs` | 0 | 0.62 |
| `node --import tsx scripts/verify-world-evidence.mjs` | 0 | 0.86 |
| `node --import tsx scripts/verify-world-drafts.mjs` | 0 | 1.68 |
| `node --import tsx scripts/verify-world-references.mjs` | 0 | 1.32 |
| `node --import tsx scripts/verify-source-manifests.mjs` | 0 | 1.45 |
| `node --import tsx scripts/verify-source-normalization.mjs` | 0 | 1.25 |
| `node --import tsx scripts/verify-source-normalization-receipts.mjs` | 0 | 1.31 |
| `node --import tsx scripts/verify-source-worker.mjs` | 0 | 1.46 |
| `node --import tsx scripts/verify-source-import.mjs` | 0 | 0.78 |
| `node --import tsx scripts/verify-source-provenance.mjs` | 0 | 0.79 |
| `node --import tsx scripts/verify-model-policy.mjs` | 0 | 0.9 |
| `node --import tsx scripts/verify-realtime-policy.mjs` | 0 | 0.91 |
| `node --import tsx scripts/verify-realtime-http.mjs` | 0 | 2.76 |
| `node --import tsx scripts/verify-legacy-archive.mjs` | 0 | 1.72 |
| `node --import tsx scripts/verify-legacy-derived.mjs` | 0 | 1.55 |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-startup-repro.mjs` | 1 | 0.05 |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-retrieval-repro.mjs` | 1 | 0.06 |
| `npm run test:command:contracts` | 0 | 0.3 |
| `npm run test:wave2` | 0 | 0.26 |
| `npm run test:wave3` | 0 | 0.23 |
| `npm run check` | 0 | 2.29 |
| `npm run test:safety` | 0 | 2.85 |
| `npm run build` | 1 | 0.19 |
| `node --import tsx script/build.ts` | 0 | 4.59 |
| `node --experimental-strip-types scripts/verify-packaged-migrations.mjs` | 0 | 0.13 |

Initial local worker test after adding a retention-declaration fixture failed because the poisoning assertion targeted the last event (now a declaration) instead of the last worker event. Corrected test selection; actual worker behavior/validation unchanged. Final targeted worker/API/SSR rerun exit0. Two bootstrap repros initially failed MODULE_NOT_FOUND because their historical files were omitted during fresh materialization; fetched exact remote files, then both reruns exit0 (0.46/0.52seconds). Normal npm build failed EPERM on tsx IPC; direct loader build and relocated package check exit0. This is not a normal launcher local pass.

Behavioral fixtures execute actual worker/normalizer/inbox code, registered loopback auth/permission HTTP and SSR with explicit fake DB/governance/clock. Tested duplicate/correction/retraction/conflict/ancestor invalidation/orphan quarantine, null retraction display, retention refusal, no-stale/denied/no-store behavior, hash poison, expiry/reclaim/retry and transactional checkpoint failure. PostgreSQL script extended to actual checked writer/outbox/RLS with exact receipt/inbox/checkpoint rollback, restarted version history, correction/retraction/conflict, foreign tenant/environment/owner WHERE and poisoned receipt binding. Actual SQL execution awaits CI; no local psql/Docker/DATABASE_URL. Browser/combined runtime/IdP/load/restore/clinical pilot unavailable, not passed.

## Actual ingestion and release gates

Publisher jobs0; fetches0; public imports0; live model calls0. No implemented rights-approved live staging adapter/interface or approved runtime identity available. No ad-hoc importer, real PHI, paid resource, agreement, external clinical message/export, production data write/deploy or clinical activation. Fixed synthetic receipt/inbox counts will be recorded only after actual SQL execution. Operational freshness/lag/rejections/dead letters/raw snapshots/license/coverage/source independence/correction propagation remain unavailable/unknown, not zero/healthy. Same-record fixture dedup is not a verified real-source independence claim. Place-to-patient/rare-case source spans, entitlement, clinical entailment and temporal/geographic fit remain full-scope gates.

All86 original ID/status/dependency/acceptance tuples retained;13verified/7in_progress/66not_started,0accepted;12packages0accepted. Counter16until exact-head verification, then this bounded inbox capability17once; last mandatory review15, next20. No scope/gate reduction. Current bounded throughput does not support approximatelyNovember2027 or an automation-only launch;47–85full-time-engineer-weeks remains subjective conditional planning. December3fullscope launch infeasible; honest full go/no-go due then, continue afterwards. Both automations remain enabled.

## Rollback, blockers and handoff

Disable canonical writes or remove inbox route/UI/worker binding; retain immutable events. No destructive physical migration; existing checked append-only event/outbox foundation reused. The canonical clinical projector ignores this namespace. Old receipts/jobs remain readable; no events deleted. Remove new fixtures/disable new routes before rollback if older software cannot parse newly emitted correction fields; retain their immutable source history.

Writer owns remaining source health/correction-world bindings, spatial/source migrations, rights-admitted real adapters and integrated Place/case/rare work. Source/legal stewards owe actual immutable approved manifest/rights/intended-use/retention/cadence/coverage evidence. Runtime/identity owner owes authorized staging/browser/IdP/combined package/restore. Independent clinical/security reviewers and owner owe intended-use/entailment/pilot/review and explicit production authorization. Unknown assignee/turnaround is not approval.

Next: BASE-01.source_ingestion_health_policy_baseline: derive truthful fixture job/inbox health (coverage/rejections/drift/dead-letter/current-version/retention) and source-to-world invalidation bindings from exact durable records, preserving unknown operational freshness; then rights-reviewed real adapters and integrated Place/case evidence under unchanged original dependencies. Do not repeat worker/inbox proofs for new credits.

Code/exact-head CI and final lease release pending.

Pre-acceptance review at initial code head 63bb3a6628d2bbc1edf8cbfb1be6dab56fac9db7 found an incompatible correction could quarantine its new version while leaving the prior version marked current. Tightened reducer to quarantine both and make unresolved version conflict explicit. Actual mismatched-event-time fixture now verifies no old current value survives; targeted worker/API/SSR rerun exit0. This is part of the same capability, not another credit. Initial CI46215023788 remains old-head evidence only for the refined candidate.

Both initial63bb3a6 / CI46215023788 and refinedd621b6f / CI46215104346 passed all5jobs/every step. The refined merge/head tree matched2315ae8ff01993f1cf76e43448879a0ab2c58f94. Initial decoded actual PostgreSQL logs recorded eight synthetic receipts/inbox batches, dedup/correction/retraction/ancestor quarantine/atomic rollback/RLS/owner/poison tests. These old heads are not final acceptance evidence for the next hardening commit.

Final receipt-binding hardening reuses the receipt reader's complete validated source/request/preview/declaration/count/row semantics, instead of duplicating only a subset in the inbox. A self-consistent hashed request with a mismatched source must fail inbox read; actual negative fixture and receipt/worker auth HTTP/SSR reruns exit0. Counter unchanged pending newest exact-head CI. Next ready handoff refined to source-to-world correction propagation rather than repeating completed inbox/worker proofs: BASE-01.source_world_correction_policy_baseline: bind saved world fixture evidence to exact durable inbox record/version/receipt/declaration pins and propagate supersession, quarantine, retraction, stale/withdrawn source and time/geographic/use mismatch into unavailable dependent views. Preserve original WORLD/INGEST/Place/rare acceptance; no ID-only clinical admission or repeat worker/inbox credits. Continue rights-reviewed real-adapter readiness and integrated Place-to-case work, with external rights/runtime gates recorded separately.

## Final exact-code verification and handoff

Code `0d402449ea14fe31a8dd91b24e11931f1c0dacb0`, [CI46215270779](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46215270779), observed 2026-11-29T02:22:38.000Z: all5jobs/every step success; run REST head exactly matches code, PR merge commit46f121e2034a7b3ea9df5736ef0c3082bf423a9c tree matchesfae19200008de9ae6dc816b8b396e92b4e77b320. No old/pending/skipped step counted. Jobs: proofs=141197834609, embedding-postgres=141197878158, wave2-postgis=141197878166, wave3-postgres=141197878173, typed-contracts=141197878177.

Decoded actual SQL evidence:
> 2026-11-29T02:21:08.9927244Z Source worker PostgreSQL passed actual checked event/outbox/CAS, concurrent idempotent enqueue and exclusive claim, DB-clock expiry/reclaim/fencing, wrong-owner denial, receipt+checkpoint rollback and late-expiry rollback, restarted transient retry/backoff, rejection checkpoint, withdrawal dead-letter, three-attempt exhaustion, forced RLS/reused sessions/owner WHERE, immutable/poisoned history and nonclinical exclusion. Eight synthetic receipts/inbox batches; duplicate versions stay one record, correction/retraction and ancestor-conflict invalidation, receipt/inbox/checkpoint rollback, forced RLS/owner WHERE and poisoned receipt binding pass. Publisher fetches/imports0.

Actual typed-contract logs confirm all13normalization scenarios and registered auth/permission HTTP/SSR, including source/request binding mismatch, incompatible correction and no-stale values. Full TypeScript check, normal remote build and relocated package/preservation checks passed. Final local post-hardening typecheck and targeted worker/receipt tests exit0. No real browser/combined-runtime/IdP/load/restore/pilot evidence added.

Fixture version: parser synthetic-air-v1; publisher fixture_v1; external fixture record versions1→2→3 retain correction/retraction lineage; receipts/inbox batches8, duplicate attempts3 before subsequent correction/retraction/conflict, rejected fixture rows2, same-version conflict1. These are disposable SQL test observations, not public feed imports, freshness or source approval. Publisher attempts/imports/live models remain0; real source-health evidence unavailable.

Functional objective verified as bounded capability17once; original86tuples/12packages and0accepted unchanged. 825seconds lease-to-observed-code-verification excludes setup/inspection/review and is not full-time/package velocity. Last mandatory review15 remains current; next20. No supported automation-only completion date or full-scope December3launch. Source-to-world/Place/rare, approved real adapters, runtime/browser and clinical/production gates remain open.

Writer lease released in this safe docs/evidence checkpoint; PR7draft/unmerged. Both automations continue. This final documentation head requires its own exact-head CI; its eventual SHA/check link is maintained in PR7 without a self-referential commit loop.

Next exact action: BASE-01.source_world_correction_policy_baseline: bind saved world fixture evidence to exact durable inbox record/version/receipt/declaration pins and propagate supersession, quarantine, retraction, stale/withdrawn source and time/geographic/use mismatch into unavailable dependent views. Preserve original WORLD/INGEST/Place/rare acceptance; no ID-only clinical admission or repeat worker/inbox credits. Continue rights-reviewed real-adapter readiness and integrated Place-to-case work, with external rights/runtime gates recorded separately.
