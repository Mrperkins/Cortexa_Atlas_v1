# Cortexa Atlas verification and ingestion audit — November29,2026

Observed 2026-11-30T04:52:44Z (November29local). **Full-scope readiness: not ready.** December3,2026full-scope launch remains infeasible under current evidence and gates. No release/clinical/source authorization follows from green CI. Audit only; application code, writer backlog and integration branch are unchanged.

## Exact baseline and current checks

Tested integration`4afcaf49811f3dbc6902c2d04e627d9fdc11ea6b`; main`9642dbbeb7831a04f685e253a9df99e001485f42`; Copilot`3742cb862f636a8818e386775de4bd58c581447d` remains independent/research boundary unchanged. Sole open PR7draft/unmerged, writer lease null. [Current exact-head CI46339284204](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46339284204) is success: allfivejobs and every step freshly verified, no skipped/pending/old-head pass credit. PR merge0652ec885c000fb2ae94218cea2d35ddb54f256d and actual head share treeb722f688640068d9a246da437698739d9e23cd63. Jobs:proofs141586837295,embedding-postgres141586896210,wave2-postgis141586896244,typed-contracts141586896276,wave3-postgres141586896350.

Main's separate exact run30530367118 remains success; it covers main only, not current integration behavior. Current master plan, runbook, backlog, directive, ontology, implementation plan, original gap ledger, capability contract and full-scope execution plan were freshly read. No AGENTS in remote tree or accessible ancestors. Reviews empty/rulesets empty; protection403 inaccessible and not waived. Latest prior auditab22ecda was used only as comparison baseline; prior receipt-row sequence issue was repaired and is independently reverified below.

Materialized389fresh-Git-hash-matching source blobs:235verified copies+154current downloads, zero mismatches before/after tests. No old scratch assumption. npm ci --ignore-scripts --no-audit --no-fund exit0,475packages. Node24.22.3local vs CI22. No psql/Docker/DATABASE_URL or Chromium/approved staging URL. Shellgit ls-remote failed128 username/auth unavailable; authenticated repository connector works. SQL was NOT invoked locally; exact-head CI's actual execution/logs were inspected. Real browser/staging tests were NOT run. SSR is not browser acceptance.

## Independent local execution

All36existing commands below actually ran:35passed. Normal npm build exited1 with tsx IPC `listen EPERM /tmp/tsx-1000/*.pipe`; same build through `node --import tsx script/build.ts` passed. Current CI's normal build passed. This is a reproduced local launcher limitation, not an inferred application build regression. Actual registered auth HTTP, fixture workers/receipts/inbox/source-world/Place behavior, replay/isolation/safety/typecheck/preservation/package tests ran; no clinical efficacy claim.

| Actual command | Exit | Seconds |
|---|---:|---:|
| `npm run test:ddx-embedding-handlers` | 0 | 0.87 |
| `npm run test:retrieval-ui` | 0 | 0.32 |
| `node --experimental-strip-types scripts/verify-ddx-stream-lifecycle.mjs` | 0 | 0.41 |
| `node --experimental-strip-types scripts/verify-audited-trust.mjs` | 0 | 1.13 |
| `node --experimental-strip-types scripts/verify-reputation-time.mjs` | 0 | 0.54 |
| `node --import tsx scripts/verify-outcome-attribution.mjs` | 0 | 1.04 |
| `node --import tsx scripts/verify-clinician-actor-links.mjs` | 0 | 1.4 |
| `node --import tsx scripts/verify-contribution-usefulness.mjs` | 0 | 1.21 |
| `node --import tsx scripts/verify-reputation-reconciliation.mjs` | 0 | 1.12 |
| `node --experimental-strip-types scripts/verify-embedding-corpus.mjs` | 0 | 0.64 |
| `node --import tsx scripts/verify-world-evidence.mjs` | 0 | 0.94 |
| `node --import tsx scripts/verify-world-drafts.mjs` | 0 | 1.71 |
| `node --import tsx scripts/verify-world-references.mjs` | 0 | 1.43 |
| `node --import tsx scripts/verify-source-manifests.mjs` | 0 | 1.54 |
| `node --import tsx scripts/verify-source-normalization.mjs` | 0 | 1.38 |
| `node --import tsx scripts/verify-source-normalization-receipts.mjs` | 0 | 1.3 |
| `node --import tsx scripts/verify-source-worker.mjs` | 0 | 1.62 |
| `node --import tsx scripts/verify-source-world-snapshots.mjs` | 0 | 1.52 |
| `node --import tsx scripts/verify-place-drafts.mjs` | 0 | 1.57 |
| `node --import tsx scripts/verify-source-import.mjs` | 0 | 0.93 |
| `node --import tsx scripts/verify-source-provenance.mjs` | 0 | 0.87 |
| `node --import tsx scripts/verify-model-policy.mjs` | 0 | 0.92 |
| `node --import tsx scripts/verify-realtime-policy.mjs` | 0 | 0.82 |
| `node --import tsx scripts/verify-realtime-http.mjs` | 0 | 2.94 |
| `node --import tsx scripts/verify-legacy-archive.mjs` | 0 | 1.84 |
| `node --import tsx scripts/verify-legacy-derived.mjs` | 0 | 1.56 |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-startup-repro.mjs` | 0 | 0.37 |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-retrieval-repro.mjs` | 0 | 0.4 |
| `npm run test:command:contracts` | 0 | 0.24 |
| `npm run test:wave2` | 0 | 0.25 |
| `npm run test:wave3` | 0 | 0.23 |
| `npm run check` | 0 | 11.77 |
| `npm run test:safety` | 0 | 3.4 |
| `npm run build` | 1 | 0.24 |
| `node --import tsx script/build.ts` | 0 | 5.06 |
| `node --experimental-strip-types scripts/verify-packaged-migrations.mjs` | 0 | 0.21 |

## New reproducible finding

**AUDIT-20261129-PLACE-HISTORY-01 — medium usability; BASE-01.place_evidence_composition_baseline, PLACE-01/02/04.** [Actual parent condition](https://github.com/Mrperkins/Cortexa_Atlas_v1/blob/4afcaf49811f3dbc6902c2d04e627d9fdc11ea6b/client/src/components/command/source-world-snapshots.tsx#L22) mounts the entire PlaceDraftPanel only while `visible.currentRows.length>0`.

Reproduction: `node --import tsx docs/atlas-command/runs/2026-11-29-verification-place-history-repro.mjs` from the tested root; exit0 confirms the finding. The executable [reproduction](2026-11-29-verification-place-history-repro.mjs) uses existing actual fixture worker/snapshot/Place functions and actual parent JSX with injected query state/child marker. Before correction:1source row,1Place history version, panel mounted. After correction:0current source rows, API retains1Place history version and hides current cards, but parent no longer mounts the history/reload panel. No data loss, stale-value display, PHI leak or critical isolation regression demonstrated. This is SSR/component-state evidence, not a real browser run.

Writer action: keep read-only saved-history/unavailable inspection independent of composer eligibility; saving remains disabled when evidence invalid. Add parent-level correction/retraction/withdrawal/empty-source tests while preserving hidden stale values. Repair under original Place acceptance, not a new capability credit. The server persistence/currentness claim is supported; the evening UI completion claim is **qualified** until this gap is addressed. Application code/backlog were not edited by this audit.

## Compare daily objectives with delivered behavior

| Recorded objective | Exact code/CI | Assessment |
|---|---|---|
| Morning18: source-derived world view and prior audit sequence repair | fd3c4b780770dbfee171c7fb6a475e7fca8756ce / CI46271399128 | Confirm bounded behavior: complete receipt-row sequence integrity, original actor/time, zero/correction/retraction/stale/time/geography/use/withdrawal exclusion. Repair not counted separately. |
| Noon19: immutable source-world snapshots | 0499862f3433eb5a0bd00954eea3c04ac402d916 / CI46294242191 | Confirm bounded capture/replay/CAS/rollback and current/history separation. No source/clinical acceptance. |
| Afternoon20: pinned source-world reference metadata | 1e9ee7878f2ceb705ee6f0ec6cc830aee8415ce9 / CI46315760458 | Confirm minimal synthetic deidentified-case/region metadata and exact pins/correction/policy denial. Not patient evidence or exposure. |
| Evening21: durable Place evidence drafts | 943fb860b7180e5872c698d760bedd7acaaeb578 / CI46338974737 | Confirm server/API/composition/replay/currentness/SQL behavior; qualify UI stale-history acceptance with new finding. Not clinician Place/rare workflow completion. |

Historical code runs above were freshly checked for their own exact SHAs; they are not substituted for current-head checks. Existing current-head behavior/SQL remains green. Four distinct bounded prerequisite capabilities progressed; no credit for docs/commits/repeated trust proofs. Historical reputation reconciliation remains a completed bounded report; actual identity/credential/outcome history gates remain external, not newly implemented today.

## Actual source ingestion and health evidence

**Public jobs/fetches/imports run by this audit:0.** No newly implemented rights-admitted live adapter or configured approved staging credential/runtime exists in inspected scope. The supported worker transport enum is fixture/fail_once/fail_always, with no live URL/transport callback; source/live/clinical admission remainsfalse. No unimplemented source called and no ad-hoc importer created. This is an implementation/runtime/rights blocker, not an observed publisher denial.

Current exact-head SQL log confirms:

- Source-worker suite:8synthetic receipts/inbox batches; actual lease/reclaim/fence/owner/retry/backoff/dead-letter/attempt exhaustion, receipt+inbox+checkpoint rollback, duplicate/correction/retraction/ancestor quarantine and forced RLS/owner/poison tests. AUDIT-20261128-INBOX-SEQUENCE-01 malformed valid-hash receipt sequence is denied and rolled back.
- Source-world snapshot/reference suite:4valid snapshots/3synthetic receipt-inbox batches, exact pins/zero/correction/retraction/stale/history, concurrent replay/CAS/registry lock/event-outbox rollback, source withdrawal/removal, actual case/region metadata/concurrent case correction/patient/org/RLS/session/owner exclusion.
- Place suite:3valid Place drafts/4source-world snapshots/3synthetic receipt-inbox batches and1synthetic deidentified case/region; zero→correctedvalue1 composition, source/region/case locks, replay/CAS/event-outbox/expiry rollback, repeatable correction, source/snapshot/case/region invalidation, patient/RLS/session/owner/poison tests passed. Negative foreign/poison rows are not valid imports.

These are separate disposable test invocations and must not be added together as operational imports or independent cases. Actual source versions/checkpoints/hashes are synthetic test bindings, not proof of publisher access. No live models/PHI/production records touched.

| Health dimension | Actual audit state / missing work |
|---|---|
| Cadence/rate limits and operational scheduler | Not exercised live. Durable fixture leases/checkpoints exist; INGEST-01–06 require admitted adapters, actual cadence/rate budgets and authorized runtime. |
| Freshness/reporting lag | Unknown for real sources. Trusted-clock stale exclusion tested; no operational feed deemed fresh/healthy. |
| Rejections/dead letters | Fixture rejection/retry/dead-letter behavior passed; actual operational record counts/backlogs unknown. |
| Schema drift | Deterministic fixture parser/version mismatch scenarios tested; actual publisher drift unknown. |
| Rights/coverage | Immutable declarations are unreviewed metadata, not agreements/licenses or geographic coverage authorization. |
| Raw snapshots | Implemented fixture retention is metadata_only; raw hash does not prove stored publisher bytes. Actual rights-admitted raw retention/recovery unavailable. |
| Source independence | Same-record/version dedup/quarantine tested; independence across derivative reports is unverified. |
| Correction/retraction | Synthetic source→world→Place current-read invalidation passed; real publisher propagation unavailable, and history UI has the new gap. |

Missing real-source tasks remain INGEST-01–06 and original WORLD/PLACE/RARE source requirements. Environmental and rare-case evidence remain connected only by typed/pinned prerequisites; no live disease/environment feed health is inferred.

## Rare-case and place-to-patient evidence

SourceWorldReferences only inspects separately policy-eligible synthetic deidentified canonical-case metadata: tenant/environment/organization/source event checks, patient_id IS NULL, no title/capsule/diagnosis/patient identifier query, post-capture case metadata unavailable. Place/source/patient/clinical admission flags remainfalse. This confirms a safe metadata boundary; it does not establish patient authorization, temporal residence/travel/occupation/contact fit, exposure pathway/dose, clinical source content, a rare diagnosis or outcome.

Source-backed cards still need exact source versions/spans and claim entailment, allowed use, geographic support/geometry and temporal fit; IDs/hash matches alone are insufficient. RARE-01–09 lifetime/negation/family/travel/occupation capsule, licensed HPO/MONDO/ORDO/Phenopackets, article rights/retractions, first-presentation/diagnosis-removed/duplicate-source splits, common-vs-rare/location-neutral comparisons and collaboration/federation remain unaccepted. Regional context cannot exclude inherited/imported or unusual disease. Complete Place→evidence→case→investigation→reviewed outcome has not been validated by these drafts.

## Full-scope gate matrix

All86original ID/status/dependency/acceptance tuples are byte-equivalent as structured tuples to prior audit baseline;13verified,7in_progress,66not_started,0accepted. All12packages remain unaccepted. JSON companion preserves every original acceptance/dependency and package mapping. No scope reduction/reclassification or clinical promotion.

| Package | Machine states | Unavailable or unaccepted full-scope gates |
|---|---|---|
| P01 | {"in_progress":4,"verified":3} | Complete preservation/gap inventory and authorized combined PostGIS/pgvector runtime, real identity/browser and independent baseline acceptance. |
| P02 | {"verified":10,"in_progress":2,"not_started":2} | Full tenant/environment/purpose/consent/object/service/job/export/cache/vector/SSE policy; real credential/outcome/historical evidence; token-aware retrieval/model/index/source-use admission. |
| P03 | {"in_progress":1,"not_started":4} | Full physical-world ontology/graph/actions, spatial/source-uniqueness migrations and correction propagation through dependent real views. |
| P04 | {"not_started":6} | INGEST-01–06 rights-approved manifests/adapters, operational leases/cadence/rate/checkpoint/raw retention/drift/rejections/health/coverage/independence and permitted live synchronization. |
| P05 | {"not_started":5} | PLACE-01–05 source-backed/entailed cards, role/geography/map/list/comparison/offline/revocation and complete Place-to-case navigation; new history-panel finding. |
| P06 | {"not_started":9} | RARE-01–09 lifetime/negation/family/travel/occupation/exposure capsule, licensed terminology, claim spans/retractions and first-presentation/common/rare/location-neutral retrieval evaluation. |
| P07 | {"not_started":6} | AI-01/02 and NET-01–04 authorized tools, entailment/time/geographic/independent-source checks, injection containment, reviewed cross-case patterns/actions/outcomes/learning. |
| P08 | {"not_started":6} | FORE-01–06 target/geography-matched available-at/revision rolling origins, baselines/WIS/CRPS/coverage/holdouts and Earth/vector challengers. |
| P09 | {"not_started":8} | ENV-01–05/IND-01–03 real air/fire/heat/water/flood/coastal/vector/wildlife/envenomation/population/industrial/power/data-center/trauma evidence, exposure pathways and clinical review. |
| P10 | {"not_started":7} | ENTER-01–07 actual expertise/clinical connectors/capacity/denominators/outcomes/enterprise/federation/research/write-back/denial parity and partner acceptance. |
| P11 | {"not_started":5} | PT-01–05 plus original PT-0–8 research artifact/replay/evaluation/corrections/Copilot independence and separately authorized patient-prediction dossier; research-only. |
| P12 | {"not_started":8} | REL-01–08 approved staging/security/browser/mobile/accessibility/adversarial validation, load/queues/restore/replay/rollback, prospective two-week pilot, named approvals/canary/full-scope authorization. |

All REL-01–08 and original OWN-001–012 external approval gates remain unverified/unaccepted. Packaging REL-09 is not full runtime/restore certification. No new clinical/production readiness from green build.

## Capacity, owners and next work

Required16–20reassessment is present and was independently checked against actual five exact code-head runs46195968157/46215270779/46271399128/46294242191/46315760458: all5jobs/every step success and matching recorded SHA. Counter21; next review25not yet due. Recorded16–20lease intervals903/825/850/676/435seconds and evening614seconds exclude bootstrap/review/external gates; these are nonrepresentative prerequisite session bounds, not full-time/package velocity. No accepted-package/source/clinical/release throughput supports approximatelyNovember2027 or an automation-only date.47–85fulltime engineer-weeks remains a subjective conditional planning scenario; the five-capability review does not validate a tighter calendar. December3full-scope launch remains infeasible. Publish formal exact-evidence full-scope go/no-go on that date and continue afterwards without shrinking scope/pilot/validation.

- Writer: repair AUDIT-20261129-PLACE-HISTORY-01 under existing Place item, then continue BASE-01.place_claim_boundary_contract_baseline with real claim-span/evidence-kind and service-area boundary contracts. Preserve every original prerequisite; no repeat credits for the repair.
- Source/legal stewards: actual approved publisher versions/rights/manifests/coverage/retention/cadence/rate/independence and supported adapter evidence.
- Runtime/identity/security owner: authorized combined staging/IdP/service identity/browser/mobile/load/backup/restore/security evidence and credentials. Actual noDB/noBrowser/noStaging limitations above remain open.
- Independent/clinical/partner reviewers and owner: clinical entitlement/intended-use/entailment/geometry/rare retrieval/prospective pilot/agreements, independent review and explicit production activation. Unnamed assignee/turnaround is not assumed approval.

No PHI, paid resources, production data writes/deployments, external notifications/exports/agreements or activation. Both Atlas tasks remain enabled: verification/engineering remain available and full verified completion plus recorded production authorization are absent. This audit is persisted only on a separate docs/test-evidence branch, leaving writer code/backlog/gap/PR unchanged.
