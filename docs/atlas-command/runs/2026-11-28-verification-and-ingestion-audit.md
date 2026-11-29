# Cortexa Atlas verification and ingestion audit — November28,2026

Role: separate independent verifier. Tested integration SHA `3d46fc07d585c9317c696f792d4257f08194d894`, draft PR7. Atlas main `9642dbbeb7831a04f685e253a9df99e001485f42`; Copilot main `3742cb862f636a8818e386775de4bd58c581447d`. Latest durable engineering code `0d402449ea14fe31a8dd91b24e11931f1c0dacb0`, evening source-inbox checkpoint. Writer lease null. Sole open PR remains draft/unmerged, reviews empty. Main-protection endpoint403 and rulesets[] do not waive review. No application/backlog/governing-doc mutation by this audit.

## Decision

**No-go for a complete full-scope launch.** December3,2026 is not supported by current capability, source/runtime and clinical/release gate evidence. No scope reduction, shortened pilot or activation authorized. All86original items/12packages retained;13verified,7in_progress,66not_started,0accepted. These counts are machine states, not completion percentages. No package accepted. Code tests, intended-use acceptance and production authorization remain separate.

Master plan libfile_57e61d1d40d881918007e20e22d1b619 freshly read, plus current runbook/backlog/directive/ontology/implementation/gap ledger/capability contract/full-scope execution addendum. Fresh recursive tree has no AGENTS; accessible ancestor scan found none. Fresh source bytes matched remote Git blob hashes before tests; final original-path hash check found zero modifications. Binary assets not materialized. Existing fixtures operate only on fictional synthetic records.

## Exact-head CI

[Latest head CI46215510722](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46215510722): allfivejobs/every step success, no skipped/pending steps credited. PR merge7b840fde08608c072e05e80a797aa58351446a64 and head have identical tree7b31d42505b7e4a9f6867804881baa7b7ee09ce0. Fresh final branch read remained at tested SHA. Code-head [CI46215270779](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46215270779) also passes. Eight runs including mandatory11–15review evidence were freshly inspected; raw SHA/job/step mappings are in the JSON.

Decoded latest SQL job141198626825 confirms checked event/outbox/CAS, exclusive claims, DB-clock expiry/reclaim/fencing, receipt/inbox/checkpoint rollback and post-receipt expiry rollback, restarted retry/backoff, rejection checkpoint, withdrawal/three-attempt dead letters, forced RLS/reused tenant/environment sessions, owner WHERE and poisoned receipt binding. Eight disposable synthetic receipts/inbox batches; parser synthetic-air-v1, publisher fixture_v1, external versions1→2→3; duplicate attempts3 before corrections, rejected rows2, same-version conflict1. These are test observations, not operational source health or public imports. Separate receipt suite logs6valid receipts and deliberate poison; do not sum different fixtures into an ingestion total.

Latest typed-contract job141198626824 confirms actual auth/permission loopback HTTP/SSR,13normalization scenarios, preserved retrieval/archive/model/realtime/Command/enterprise proofs, full typecheck, normal remote build and relocated migration-package checks. Green builds alone do not establish clinical, live source, browser or production readiness.

## Independently executed local checks

Locked npm install exit0 (475packages). Node24.22.3 locally versus pinned CI22/npm10.9.4. Of36suite/environment command attempts,33exit0; three nonzero results are explained below. Additional signed-route/retrieval/SSR/replay/source-worker tests are real executable behavior over explicit fake identity/DB/clock where documented; SQL evidence above is actual disposable PostgreSQL in CI, not a local database claim.

| Command | Exit | Seconds |
|---|---:|---:|
| `npm run test:ddx-embedding-handlers` | 0 | 1.09 |
| `npm run test:retrieval-ui` | 0 | 0.34 |
| `node --experimental-strip-types scripts/verify-ddx-stream-lifecycle.mjs` | 0 | 0.4 |
| `node --experimental-strip-types scripts/verify-audited-trust.mjs` | 0 | 1.11 |
| `node --experimental-strip-types scripts/verify-reputation-time.mjs` | 0 | 0.59 |
| `node --import tsx scripts/verify-outcome-attribution.mjs` | 0 | 1.13 |
| `node --import tsx scripts/verify-clinician-actor-links.mjs` | 0 | 1.09 |
| `node --import tsx scripts/verify-contribution-usefulness.mjs` | 0 | 1.15 |
| `node --import tsx scripts/verify-reputation-reconciliation.mjs` | 0 | 1.03 |
| `node --experimental-strip-types scripts/verify-embedding-corpus.mjs` | 0 | 0.8 |
| `node --import tsx scripts/verify-world-evidence.mjs` | 0 | 0.8 |
| `node --import tsx scripts/verify-world-drafts.mjs` | 0 | 1.45 |
| `node --import tsx scripts/verify-world-references.mjs` | 0 | 1.36 |
| `node --import tsx scripts/verify-source-manifests.mjs` | 0 | 1.28 |
| `node --import tsx scripts/verify-source-normalization.mjs` | 0 | 1.28 |
| `node --import tsx scripts/verify-source-normalization-receipts.mjs` | 0 | 1.2 |
| `node --import tsx scripts/verify-source-worker.mjs` | 0 | 1.54 |
| `node --import tsx scripts/verify-source-import.mjs` | 0 | 0.87 |
| `node --import tsx scripts/verify-source-provenance.mjs` | 0 | 0.76 |
| `node --import tsx scripts/verify-model-policy.mjs` | 0 | 0.88 |
| `node --import tsx scripts/verify-realtime-policy.mjs` | 0 | 0.93 |
| `node --import tsx scripts/verify-realtime-http.mjs` | 0 | 2.06 |
| `node --import tsx scripts/verify-legacy-archive.mjs` | 0 | 1.83 |
| `node --import tsx scripts/verify-legacy-derived.mjs` | 0 | 1.47 |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-startup-repro.mjs` | 0 | 0.31 |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-retrieval-repro.mjs` | 0 | 0.45 |
| `npm run test:command:contracts` | 0 | 0.25 |
| `npm run test:wave2` | 0 | 0.24 |
| `npm run test:wave3` | 0 | 0.23 |
| `npm run check` | 0 | 10.77 |
| `npm run test:safety` | 0 | 2.9 |
| `npm run build` | 1 | 0.18 |
| `node --import tsx script/build.ts` | 0 | 4.61 |
| `node --experimental-strip-types scripts/verify-packaged-migrations.mjs` | 0 | 0.12 |
| `node --experimental-strip-types scripts/verify-source-worker-postgres.mjs` | 1 | 0.6 |
| `chromium --version` | 127 | 0.0 |

Nonzero interpretation: normal npm build launcher hits `listen EPERM` on tsx IPC; direct loader build and package check succeed, and normal remote build passes. Local source-worker PostgreSQL command stops at the explicit disposable-test flag guard before any DB connection; no DATABASE_URL/psql/Docker exists. Chromium is absent (exit127), and no staging base URL/identity is configured. No local SQL, full combined startup, browser/mobile/accessibility, real IdP, load/restore or pilot pass is claimed. Shell checkout `git ls-remote` exits128, username unavailable; authenticated GitHub inspection and separate docs-only persistence work. These are concrete access limitations, not requests that the owner run tests.

## Daily objectives versus actual behavior

| Recorded objective | Exact verified code/run | Independent assessment |
|---|---|---|
| BASE-01.source_normalization_policy_baseline | 06f0ea964514ea4f0443fa8014c5273567760a43 / CI46153747592 | Confirm bounded deterministic declaration/parser/hash/time/unit/coverage/use rejection preview and declaration-fit repair. No live feed or clinical evidence admission. |
| BASE-01.source_normalization_receipt_baseline | 35941d39582db9d7f2da75841c40cbe203f9fdbd / CI46175101380 | Confirm bounded immutable atomic receipt/replay/CAS/currentness and history API/UI. No publisher refresh. |
| BASE-01.source_worker_checkpoint_baseline | 762bdce481daa19306e85dcf80d39648f4925ae6 / CI46195968157 | Confirm bounded durable fixture enqueue/claim/run/restart/lease/retry/dead-letter/receipt checkpoint and atomic rollback. No operational public scheduler claim. Initial SQL key fixture failure is recorded/corrected; not a passed check. |
| BASE-01.source_raw_inbox_policy_baseline | 0d402449ea14fe31a8dd91b24e11931f1c0dacb0 / CI46215270779; final3d46fc0 / CI46215510722 | Confirm core metadata-only version/dedup/conflict/correction/retraction/API/UI and atomic checkpoint behavior; **qualify fail-closed receipt-row metadata coverage** with new finding below. No raw/live/clinical/full-parent acceptance. |

Original recorded prework/objectives/definition-of-done are preserved in JSON, not rewritten by the auditor. Four new bounded capabilities advance source foundations; repeated historical reputation/trust proofs are not new product progress. No new end-to-end Place-to-case/rare/lifetime/clinical acceptance is demonstrated. This audit adds zero implementation capability credits and leaves counter17 unchanged.

## AUDIT-20261128-INBOX-SEQUENCE-01

Targets: BASE-01.source_raw_inbox_policy_baseline, INGEST-03, WORLD-03; integrity hardening before downstream source-to-world admission. Current impact is a bounded synthetic read-consistency gap. It is **not** a demonstrated normal-writer CAS bypass, unauthorized SQL mutation or clinical/production data exposure.

Reproduce from repository root:

`node --import tsx docs/atlas-command/runs/2026-11-28-verification-receipt-sequence-repro.mjs`

Actual code executes seed→queue→claim→run and inbox read through a scoped fake database. It then simulates a deliberately corrupted receipt: actual stored stream sequence1, request expectedReceiptSequence100, with recomputed valid request hash. Receipt result/entry/source/declaration pins remain the same. The actual receipt reader rejects with `normalization_receipt_history_not_ready`; actual inbox still returns `currentFixtureFit=true`, record `current_unreviewed`. `sourceAdmissionAllowed=false` and `clinicalUseAllowed=false` remain intact. Script exit0 means this limitation was reproduced, not that the missing check passed. Actual DB/network connections0.

Cause: `readSourceInbox` reuses complete receipt **payload** validation and compares joined sequence to its inbox receipt pin, but omits the receipt-row invariant already enforced by the receipt reader: actual sequence must equal request.expectedReceiptSequence+1. Normal checked writer CAS and immutable DB protection make this impossible through the supported ordinary write path; the gap concerns malformed-history fail-closed validation, consistent with existing poison-history testing. No current source/clinical authority follows.

Writer priority: reuse the complete validated receipt row/metadata contract (sequence plus existing actor/type/system/org/time/source checks), add a disposable SQL poison regression, then advance source-to-world binding. Keep all current admission guards; do not count the repair as a new full-scope feature or self-accept this parent. No application fix is made by the verifier.

## Ingestion, environmental and rare-case evidence

Actual publisher jobs0, fetch attempts0, public imports0, live model calls0. No implemented rights-approved live development/staging adapter/interface and approved identity/base URL exists in the available environment. No unimplemented source was called, no ad-hoc importer created, and no cadence/rate-limit bypass occurred. Existing synthetic worker/API/SQL tests exercise implemented fixture jobs only. Operational refresh must be provided by durable application workers after source admission, not by this report.

Operational freshness, publisher lag, rejected/dead-letter totals, schema drift, actual source coverage/license evidence, permitted raw snapshots, source independence and real correction/retraction propagation are unavailable/unknown, not zero/fresh/healthy. Unreviewed source declarations are not lawful-access evidence. Metadata-only fixture retention and same-record dedup do not establish per-publisher rights or independence across derivative reports.

World cards and rare-case references still need exact immutable evidence versions/spans, claim entailment, allowed use, geometry/temporal support and actual patient lifetime/travel/residence/occupation exposure windows. IDs/version strings and synthetic source matching do not prove patient exposure, local case mix or a rare diagnosis. Inherited/imported/location-neutral alternatives, first-presentation/diagnosis-removed retrieval, licensed HPO/MONDO/ORDO/Phenopackets and literature retractions remain open. The real Place→evidence→case→investigation→reviewed-outcome journey is unaccepted; new inbox histories have not supplied clinical source content to it.

## Full-scope gate matrix

Every original item/acceptance/dependency is retained in the JSON snapshot. The following package gates remain unavailable or unaccepted; no broad exit criterion is closed by the synthetic prerequisites.

| Package | Machine states | Remaining full-scope gates |
|---|---|---|
| P01 | {"in_progress": 4, "verified": 3} | Full preservation/gap inventory, authorized combined runtime/disposable stack, browser/identity and independent baseline acceptance. |
| P02 | {"verified": 10, "in_progress": 2, "not_started": 2} | Full canonical tenant/environment/purpose/consent/object/service/job/export/cache/vector/SSE policy; real credential/outcome/historical evidence; tokenizer/model/index/source-use admission. |
| P03 | {"in_progress": 1, "not_started": 4} | World spatial/source-uniqueness migrations, full ontology/graph/action/query semantics and correction/retraction propagation to dependent world/case views. |
| P04 | {"not_started": 6} | INGEST-01–06 actual rights-approved manifests/adapters, operational leases/cadence/checkpoints/rate budgets/raw retention/rejections/drift/health/coverage/independence and permitted live synchronizations. |
| P05 | {"not_started": 5} | PLACE-01–05 source-backed cards, role/setting geography, map/list/comparisons/offline/revocation and complete Place-to-case journeys. |
| P06 | {"not_started": 9} | RARE-01–09 lifetime/negation/family/travel/occupation/exposure capsule, licensed terminology, claim spans/retractions, first-presentation/location-neutral/common/rare retrieval evaluation and collaboration/federation. |
| P07 | {"not_started": 6} | AI-01/02 and NET-01–04 authorized tools, entailment/time/geographic/source-independence validation, injection containment, reviewed cross-case patterns/actions/outcomes/learning. |
| P08 | {"not_started": 6} | FORE-01–06 target/geography-matched forecasts, availability/revision-aware rolling origins, baselines/WIS/CRPS/coverage/holdouts and Earth/vector challengers. |
| P09 | {"not_started": 8} | ENV-01–05 and IND-01–03 operational air/fire/heat/water/flood/coastal/vector/wildlife/envenomation/population/industrial/power/data-center/trauma evidence, exposure pathways and clinical review. |
| P10 | {"not_started": 7} | ENTER-01–07 full real expertise/clinical connectors/capacity/denominators/outcomes/enterprise/federation/research/write-back/denial parity and partner acceptance. |
| P11 | {"not_started": 5} | PT-01–05 and original PT-0–8 research artifact/replay/evaluation/correction/staleness/Copilot boundary and separately approved patient-prediction dossier; no clinical activation. |
| P12 | {"not_started": 8} | REL-01–08 approved staging/security/browser/mobile/accessibility/adversarial validation, load/queue/restore/replay/rollback, prospective two-week clinician pilot, named approvals/canary and full-scope authorization. |

All REL-01–08 and original OWN-001–012 external approvals remain unverified/unaccepted. REL-09 packaging proof is not a full runtime/restore certification. All regional, rare-case, industrial/environmental, forecasts, enterprise and independent trajectory scope remains intact.

## Capacity, owners and handoff

Mandatory review at15 was read and its11–15 exact code runs independently rechecked:46047841788/46074925169/46097974808/46153747592/46175101380, allfivejobs/every step success. Current counter17; next boundary20 is not yet due. Today's recorded intervals658/881/903/825seconds are session bounds including waits, not full-time effort or comparable package throughput. No measured accepted-package/clinical/source/runtime gate velocity supports approximatelyNovember2027 or an automation-only date.47–85full-time-engineer-weeks remains a subjective conditional scenario, with unbounded external/validation uncertainty. Do not derive a completion date from these four small capabilities. December3 full-scope launch remains infeasible; publish formal exact-evidence go/no-go then and continue full work afterwards.

- Writer: repair receipt-row sequence consistency, then BASE-01.source_world_correction_policy_baseline with exact inbox/receipt/declaration/record pins and supersession/quarantine/retraction/stale/withdrawal/time/geographic/use invalidation. Continue approved real-adapter readiness and integrated Place/case/rare scope under unchanged dependencies; do not repeat completed fixtures for credit.
- Runtime/identity/security owner: authorized combined staging, browser/mobile/IdP/service identity, load/security/backup/restore/rollback evidence. Actual local access limitations above remain unresolved.
- Source/legal stewards: immutable source versions, real license/terms/coverage/retention/permitted-use/cadence/rate/independence evidence and supported adapters.
- Clinical/partner reviewers and owner: source-span entailment/geospatial/intended-use/rare-retrieval evaluation, prospective pilot and independent review; explicit production authorization. Unknown named assignee or turnaround is not approval.

No PHI, paid resource, agreement, external message/export, production data write/deploy or clinical activation. Copilot remains independent and trajectories research-only. Both Atlas tasks remain enabled: verification work is possible, the run is not fully blocked, and full verified scope plus production authorization are absent.

This report, JSON and reproduction are saved only on `audit/atlas-verification-20261128-night`, based on the tested SHA. The writer application branch, backlog, original gap ledger and PR remain untouched by the verifier.
