# December 1 verification and ingestion audit

**Full-scope readiness: NO-GO. Writer claim: QUALIFY. New finding: AUDIT-20261201-CADENCE-01.**

Observed 2026-12-02 04:36:02 UTC (December1 local). Tested integration `8f86c1c06bc7b016a6c4fa47a21d0184ed3636a6`, tree `f950fb4bfdaf6baf2fa0777f36de464976e7ad43`; main `9642dbbeb7831a04f685e253a9df99e001485f42`; Copilot `922ddf4ce45793bb6eb3c45e758436715c75ff52`. PR7 remains draft/unmerged, reviews empty, writer lease null. PR merge tree equals tested head tree. No application code/backlog mutation, approval, merge or activation by this audit. This artifact is a separate verification record, not an independent GitHub review approval.

[Exact-head CI46795654794](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46795654794) passed all5jobs and every returned step, none pending/skipped. **45existing local commands passed** on a hash-checked current snapshot. A separate newly added audit reproduction **fails** the declared restart cadence. CI green therefore does not establish source/production readiness.

## New restart/cadence failure

**AUDIT-20261201-CADENCE-01**, owner **application-code writer**, original parents **BASE-01.public_adapter_job_baseline, INGEST-02, INGEST-04**. Fix before any live public source activation. No application exploit, real publisher throttling or clinical harm is asserted.

The [fixed adapter manifest](https://github.com/Mrperkins/Cortexa_Atlas_v1/blob/8f86c1c06bc7b016a6c4fa47a21d0184ed3636a6/shared/public-source-jobs.ts) declares a300second minimum, and [supported-interface documentation](https://github.com/Mrperkins/Cortexa_Atlas_v1/blob/8f86c1c06bc7b016a6c4fa47a21d0184ed3636a6/docs/atlas-command/PUBLIC_SOURCE_PROBE_JOBS.md) claims that conservative minimum. In the [worker](https://github.com/Mrperkins/Cortexa_Atlas_v1/blob/8f86c1c06bc7b016a6c4fa47a21d0184ed3636a6/server/sources/public-source-jobs.ts), line59 permits an expired leased job without applying next_attempt_at; line61 writes only a30second lease at claim. The300second next attempt is written only at result finalization(lines71–73). A stalled/lost in-flight result can therefore lose the budget across restart/reclaim.

I executed the **unchanged worker** with a controlled SQL-reader/DB clock and recorded synthetic responses. The first dispatch was held in flight, DB time advanced31seconds past its30second lease, and a new owner dispatched again. No real PostgreSQL server/process kill/31second wall-clock wait or publisher call was used in this additional reproduction. The real SQL suite still passes its narrower existing cases.

| Observed field | Actual result |
|---|---:|
| Declared minimum | 300seconds |
| Lease | 30seconds |
| Durable due offset immediately after claim | 0seconds |
| Fixture dispatch offsets | 0and31seconds |
| Reclaim blocked before cadence deadline | false |
| Old owner fenced | true |
| Fixture receipts committed in this controlled reproduction | 1 |
| Actual publisher calls/imports | 0 |

[Runnable reproduction](2026-12-01-verification-public-cadence-repro.mjs):

```sh
node --import tsx docs/atlas-command/runs/2026-12-01-verification-public-cadence-repro.mjs
```

Actual exit **1**, AssertionError: expired lease must not bypass declared300second connector cadence after a lost in-flight result. Source blob a37000a04d1cf70603ae729c42b11529270df53f; script SHA256 a0d8c3845e6ebe6a0ae722fe4f9663e79f7af162824081ec1899dba29f9a0cb5; log SHA256 67b270a4486a81c7725f748d21ec24650c922df5149cbf6d3c650711343d4e02. Raw evidence is in companionJSON. This is a new failure under testedSHA8f86c1c06bc7b016a6c4fa47a21d0184ed3636a6, not an old-head/pending/skipped check or a fixture syntax error.

NWS [official alert guidance](https://www.weather.gov/documentation/services-web-alerts) recommends requests no more often than every30seconds. The reproduced31second interval does **not** demonstrate violating that publisher guidance. The demonstrated contract failure is Atlas's own declared300second budget. Old-owner fencing still works and only one result committed; duplicate published source records were not demonstrated.

Required recovery: persist the connector's next eligible dispatch/start budget atomically **before HTTP**; apply both lease-expiry and cadence eligibility on reclaim; preserve the budget through restart/dead-letter/new enqueue/admission recovery. Add deterministic31second-denied/300-or301second-allowed and real PostgreSQL/API regressions while retaining current fence, receipt/checkpoint rollback, RLS and admission guards. Keep live dispatch off until fixed and independently verified. The audit supplies reproduction/priority and does not patch application code or backlog.

## Writer objective versus actual behavior

The writer recorded the following objective and done criteria **before work**; this audit does not rewrite them:

```json
{
  "ids": [
    "BASE-01.public_adapter_job_baseline",
    "INGEST-01",
    "INGEST-02",
    "INGEST-03",
    "INGEST-04",
    "PLACE-02",
    "RARE-03"
  ],
  "prerequisites": [
    "Fresh ea06cc49/main9642dbb/sole draftPR7; writer lease null; baselineCI46761960706 all5jobs/every step success.",
    "Current master/runbook/directive/ontology/implementation/originalgap/capability/fullscope plan, latest Nov30audit and afternoon checkpoint read;466UTF8 remote blob matches;5binary DOCX unavailable/excluded. NoAGENTS in remote tree.",
    "Existing durable fixture worker explicitly excludes real transports and synthetic command provenance cannot represent real publisher data. Add separate nonclinical public-probe storage; preserve clinical and synthetic paths."
  ],
  "behavior": "Versioned fixed NWS Texas alert adapter with bounded conditional transport, schema/temporal/revision metadata normalization and explicit no-clinical admission. Durable per-scope job/lease/fence/retry/dead-letter/checkpoint/immutable receipt store and supported guarded API/UI. Live dispatch default-off, requires independently supplied scoped expiring server admission evidence; no approval created in this run. Recorded synthetic publisher fixtures exercise actual adapter and worker, never labeled live or real imports.",
  "surfaces": [
    "shared public adapter contracts and fixed manifest",
    "server NWS parser/transport and public job workflow",
    "0010 additive forced-RLS job/receipt migration + checked loader/rollback",
    "guarded administration API/UI",
    "behavioral/HTTP/UI/ingestion/PostgreSQL isolation/replay/lease/rollback tests and CI",
    "capability/ontology/originalgap/backlog/dated run"
  ],
  "tests": [
    "Fixed endpoint/manifest pin, no caller URL/text/admission, default-off/scoped/expiry/permission denial before SQL/network; no clinical/staging/production activation.",
    "NWS alert/update/cancel/reference metadata, duplicates/conflicts/rejections/schema drift/future/expired/empty-vs-missing; exact raw hash/parser/ETag and304 eligibility; timeout/size/redirect/rate-limit errors with sanitized diagnostics.",
    "Actual PG row-lock exclusive claim, CAS/replay/restart/expiredlease/fencing, atomic receipt/checkpoint rollback, late credential/admission expiry, non-superuser forced RLS/reused sessions/owner scope; no real publisher SQL.",
    "Actual registered HTTP roles/purpose/no-store and UI loading/error/missing/deadletter/metadata states; locked Node22/npm10.9.4 typecheck/build/safety/preservation/dependency audit/package and exact-head5jobCI. Browser/live source only if available/authorized."
  ],
  "rollback": "Default off. Disable routes/dispatch flag; retain additive jobs, immutable receipts and checksummed migration; no destructive down migration/backfill or reuse as clinical evidence. Do not roll back ws/security patches.",
  "done": "One coherent supported, durable nonclinical adapter-job capability with available targeted and exact-head checks passed; actual commands/counts/errors and absent live admission recorded. Preserve all86original status/dependency/acceptance tuples and12packages, keep external rights/runtime/review/clinical gates separate; CAS release and handoff."
}
```

| Claim or criterion | Evidence checked | Disposition |
|---|---|---|
| New fixed NWS adapter and separate durable job/API/UI/migration | Current source, new existing behavior tests, exact-head SQL/HTTP and build | Confirm code delivery and bounded checks |
| Replay/lease/fence/rollback/retry and truthful source-state behavior | Eight recorded-fixture SQL receipts; current tests and new cadence reproduction | **Qualify**: original cases pass; crash/reclaim cadence contract fails |
| External admission default-off; no live/clinical completion claim | Actual supported readiness read: disabled/unconfigured, no state, SQLqueries0, imports0, clinicalfalse; ambient runtime/grant absent | Confirm limited claim; not a rights or production approval |
| Original86items/12packages and acceptance preserved | Exact ID/status/dependency/acceptance tuple comparison against prior audited backlog | Confirm unchanged,0accepted |
| Browser/live source/runtime proof | Playwright package absent, psql/docker/DB/staging/grant absent | Unavailable, not passed or substituted by SSR/fixtureCI |
| Recorded capability27 | Meaningful adapter-job foundation exists, with new missing failure path | Qualified pending cadence repair; no audit counter mutation/new credit |

The writer accurately records undelivered live sync/operational health, real identity/staging/browser, actual source approval, downstream Place/case publication and full acceptance. The new cadence miss prevents confirming an unqualified working-behavior/done claim. This is not grounds to erase the original acceptance or reduce the promised scope.

Daily deltas:25structured fixture claim/span support at499bfd4;26retained synthetic claim content atc12fa99;27public adapter-job prerequisite at38bea4c, now qualified by the new failure. Morning dependency remediation is material blocker removal with no extra product credit. Prior22/23 were earlier implementations with delayed CI recovery, not new December1 implementation. Bounded historical reconciliation/report behavior passes; no real identity/credential/historical-production reconstruction is inferred or recounted as new work.

Initial evening dc81a4a / CI46794203487 failed the existing startup AST test's new migration bindings; later typed steps were skipped. Repaired38bea4c / CI46794800620 and final8f86c1c / CI46795654794 passed all5jobs. Afternoon8d5c61a / CI46759466129 retention CAS clock failure remains a failed historical head; current DB-clock repair/retention SQL passes. No failed or old head is substituted for a current pass.

## Actual execution and access evidence

Current Library master360lines, all governing repository docs/full execution plan, current daily engineering JSON, latest prior auditbe37ed4, five-capability review and current Copilot roadmap were freshly read. No AGENTS in current remote tree/accessible ancestors. Snapshot436runnable UTF8 blobs matched fresh remote hashes(231verified cached+205downloaded); unneeded historical artifacts/binaries omitted. Hash mismatches before/after tests0; all19writer-changed source hashes also match. No full authenticated shell checkout claimed: git ls-remote exit128(username unavailable).

Node22.23.5/npm10.9.4 clean locked install: exit0/470packages. The45existing commands were derived from the current typed-contract CI block plus typecheck/safety/build/relocated migration and full/production audit checks. Exact commands/exits/durations/log hashes are in companionJSON. Includes actual registered HTTP/auth middleware, UI callbacks/SSR and source/Place/claim/content/retention/reputation/worker/replay/isolation cases. Those mocks/SSR are not a real browser or IdP. Both dependency audits return0vulnerabilities. Prior AUDIT-20261130-DEPENDENCY-01 remediation and bounded security tests are independently reverified at this point in time; broad security review still open.

No local psql/docker/DB runtime. Real SQL evidence comes from the **current exact-head CI**, including non-superuser tenant/org/environment RLS, reused sessions/owner WHERE, atomic receipt/checkpoint rollback, lease recovery/fencing, late credential expiry/admission revocation and registeredAPI202/200/400/409/no-store. New cadence reproduction uses controlled SQL/clock, not that real PostgreSQL environment. Browser import/launch attempt exits1 because Playwright package unavailable; no browser/accessibility/staging/load/restore gate passed.

## Ingestion and source-health audit

No approved running backend/DB/staging/public-admission/service-identity interface is supplied. The implemented NWS path exists but is default-off. The supported readiness function in a synthetic context returned **disabled/unconfigured, dispatchfalse, statenull, SQLqueries0, imports0, clinicalfalse**, without manufacturing a live grant. No ad-hoc importer or unimplemented source was called. No actual feed synchronization/operational checkpoint is recorded; actual deployed totals, lag, dead letters and source health remain **unknown**, not global zero or healthy. Documentation lookup is not feed ingestion.

| Source evidence | Actual observed state |
|---|---|
| Publisher feed calls/public imports/live modelcalls this audit | 0/0/0 |
| Adapter/parser | nws-alerts-tx-v1 / nws-cap-metadata-v1 |
| Manifest SHA256 | 1e66320af9f04dd3d7310dca9090efe88b77d8dd101d75190523106605865df5 |
| Real operational source/version/checkpoint | None available |
| New SQL public-probe suite | 8immutable **recorded-fixture** receipts |
| Existing fixture worker suite | Separate8receipt/inbox batches |
| Retained synthetic claim suite | Separate4valid versions/2documents/1withdrawal plus1deliberate poison |
| Freshness/lag/real rejections/dead letters/drift | Unknown live; fixture drift/rejection/retry/deadletter cases pass, crash cadence fails |
| Raw publisher content/attribution/terms | No real publisher snapshot retained; metadata/hash-only code. Actual Atlas decision/terms snapshot not supplied |
| Source independence | Unassessed; document hashes/revisions/duplicate reports are not independent cases |
| Geography/coverage | TX alert metadata and UGC codes do not establish county/patient containment or complete all-hazard coverage |
| Correction/retraction | Update/Cancel metadata references parsed, but new path has no downstream world/Place/case publication. Active-snapshot omission is not retraction |

Counts from separate fixtures are **not additive public records/patients/cases**. [NWS API](https://www.weather.gov/documentation/services-web-api), [alert](https://www.weather.gov/documentation/services-web-alerts) and [use/disclaimer](https://www.weather.gov/disclaimer) primary guidance was rechecked. Candidate open-use guidance and attribution/endorsement conditions do not prove an Atlas admission decision, real synchronization or clinical suitability. No NWS API key is asserted missing: the missing gates are Atlas admission and an authorized runtime. Other promised health/weather/air/water/vector/industrial/forecast sources have no evidenced rights-admitted operational worker here; legacy literature search/import is not a durable live refresh guarantee. Durable application workers must establish actual cadence; this audit/assistant invocation does not supply it.

## Claim entailment, Place-to-patient and rare evidence

Current Place claim tests pass15scenarios with exact hash/Unicode span/source-version binding and value/unit/evidence-kind/time/region fit, contradiction/unavailable/retention/retraction/prompt denial. They assess **server-authored structured fixture text**, not publisher NLP entailment. Retained-content tests deny withdrawn/stale/expired/use-revoked/current-pin errors and suppress stale UI body/history leakage. Real publisher text/rights/clinical support remains unverified.

Source-world reference queries explicitly select synthetic deidentified cases with **patient_id IS NULL** and return sourceAdmissionAllowed/clinicalUseAllowed/patientLinkAllowed false. Unreviewed boundary pins/region-ID equality are not spatial containment, exposure pathway/dose, inherited/imported disease exclusion or rare-case evidence. No current Place→patient→rare investigation→collaboration→confirmed outcome journey is accepted. All9RAREparent items remain not_started/unaccepted, including rights-eligible full text, phenotype/lifetime history, location-neutral ablation, retrieval/evaluation and expert/outcome linkage. Copilot's current roadmap retains independent functionality/research-only forecasting and separatePT-8 authorization; this audit changes neither repository.

## Full86item/12package audit

All86original ID/status/dependency/acceptance tuples match the prior audited backlog. Current original states:13verified,7in_progress,66not_started,0accepted; **0complete full-scope packages**. Verified code status is not intended-use acceptance. Every item's unchanged acceptance text and dependencies are retained in companionJSON.

| Package | Preserved scope | Items | Recorded states | Accepted | Audit/gate evidence |
|---|---|---:|---|---:|---|
| P01 | Execution foundation and preserved-capability baseline | 7 | in_progress:4, verified:3 | 0 | Preservation73contracts/112files,45local commands and exactCI; full staging/browser/runtime/acceptance absent. |
| P02 | Remaining trust, retrieval and governed legacy admission | 14 | verified:10, in_progress:2, not_started:2 | 0 | Trust/legacy isolation/retrieval/security behavior passes; bounded historical reconciliation exists. Real identity/credentials/evidence entitlement/model admission and broad intended-use gates unresolved. |
| P03 | Physical-world ontology, migrations and source corrections | 5 | in_progress:1, not_started:4 | 0 | Synthetic world/boundary/Place immutable versions/currentness/replay tested; reviewed actual geographic source authority/spatial exposure/correction publication incomplete. |
| P04 | Durable rights-aware ingestion and first live sources | 6 | not_started:6 | 0 | New default-off NWS metadata probe/SQL fixture protocol; AUDIT-20261201-CADENCE-01 fails controlled restart cadence. No external admission/runtime, live sync/checkpoint/health/coverage/rights evidence. |
| P05 | Clinician Place briefing and complete navigation | 5 | not_started:5 | 0 | Saved synthetic Place/boundary/claim-span/content prerequisites pass. No reviewed real source-backed clinician briefing/complete Place-to-case/outcome journey. |
| P06 | Rare/difficult-case evidence integrated with place and lifetime history | 9 | not_started:9 | 0 | No rights-admitted rare-case full-text/phenotype/lifetime exposure retrieval/evaluation or patient link accepted. Source references explicitly exclude patient_id and remain nonclinical. |
| P07 | Governed AI tools, cross-case patterns, collaboration and outcomes | 6 | not_started:6 | 0 | Synthetic investigation/collaboration/outcome/reputation proofs preserved; real independent expert/network contribution, outcome-label entitlement and model governance acceptance absent. |
| P08 | Population/environment forecasts and Earth/vector models | 6 | not_started:6 | 0 | No admitted operational forecast/Earth/vector source versions, hindcast/baseline/calibration/subgroup/expiry evidence accepted. |
| P09 | Environmental, vector, envenomation, industrial and trauma intelligence | 8 | not_started:8 | 0 | No accepted operational environmental/vector/envenomation/industrial/trauma coverage/pathway intelligence; no inference from proximity/habitat to exposure/infection. |
| P10 | Preserved enterprise, longitudinal and operational breadth | 7 | not_started:7 | 0 | Enterprise/longitudinal/federation/research/write-back foundations preserved; real partner/service identity/consent/license/outcome/clinical and operational validation gates open. |
| P11 | Trajectory research and independent Copilot boundary | 5 | not_started:5 | 0 | Current Copilot roadmap retains independence and separate PT-8/research-only boundary. No clinical patient-trajectory approval or production model/license evidence accepted. |
| P12 | Production assurance, pilot, release and full-scope acceptance | 8 | not_started:8 | 0 | CI narrower checks pass; real staging/IdP/browser/accessibility/security/load/DR/pilot/clinical/legal/canary/production authorization/full-scope acceptance unavailable. |

## External owner and release gates

The original OWNdecisions are not silently accepted. This audit lacks actual activation evidence for them; absence in this audit is not an assertion that no off-repository discussion exists.

| Original ID | Decision/prerequisite | What it gates | Evidence state |
|---|---|---|---|
| OWN-001 | Identity provider and organization provisioning model | Human auth, tenant membership, SSO/session lifecycle | Actual activation decision not evidenced by this audit |
| OWN-002 | PostgreSQL deployment, PostGIS/pgvector versions, backup target | Integration, geospatial, migration, DR tests | Actual activation decision not evidenced by this audit |
| OWN-003 | PHI de-identification standard: Safe Harbor vs Expert Determination | Upload and cross-tenant/network publication | Actual activation decision not evidenced by this audit |
| OWN-004 | Malware scanning and document/image extraction services | Quarantine pipeline production implementation | Actual activation decision not evidenced by this audit |
| OWN-005 | Voyage/Anthropic BAA or self-hosted embedding/model path | PHI-adjacent AI and vector processing | Actual activation decision not evidenced by this audit |
| OWN-006 | Consent/purpose-of-use policy and legal bases | Patient/cohort/network/research access | Actual activation decision not evidenced by this audit |
| OWN-007 | Licensed terminology and payer-policy sources | Clinical coding/filtering/denial claims | Actual activation decision not evidenced by this audit |
| OWN-008 | Public-health escalation partners/jurisdictions | External alerts/actions | Actual activation decision not evidenced by this audit |
| OWN-009 | Clinician credential verification provider/process | Verified expertise network | Actual activation decision not evidenced by this audit |
| OWN-010 | EHR/ePCR connector access and write-back governance | Live connector/write-back validation | Actual activation decision not evidenced by this audit |
| OWN-011 | Outcome capture at EMS handoff vs receiving-facility confirmation | Learning-label quality and Copilot UX | Actual activation decision not evidenced by this audit |
| OWN-012 | Research governance/IRB/data-access committee process | Cohort export/model learning | Actual activation decision not evidenced by this audit |

Available exact-head code checks pass narrowly. Crash/reclaim cadence fails. Real source rights/sync/freshness/coverage/independence, staging/real IdP/service identity, browser/accessibility/security/load/DR/restore, patient/rare/clinical intended-use/model evaluation, enterprise/federation/research/writeback/terminology/partner agreements, and trajectoryPT-8 remain unavailable/unaccepted. No recorded10-user/two-week pilot pass, independent review or explicit production authorization. Reviews are empty; branch-protection read403is unknown/not a waiver. These gates have runtime/security/identity, source/legal/privacy, independent/clinical/partner and owner responsibility—not permission for the automation to authorize them.

December3is a desired launch/readiness decision, not release authorization. **Full-scope NO-GO under present evidence**; no shortened pilot, weakened validation or scope reduction. Continue full scope after that date if incomplete.

## Five-capability throughput reassessment

Required rolling21–25review exists. I freshly verified commit timestamps, computed recorded-observation intervals and inspected exact-head job/step results: four relevant historical CI runs, including attempt2for delayed22/23, all5jobs/every step success. Recorded verification observations follow CI completion. The next review remains30; recorded count27 is qualified by this audit's cadence finding. No count/backlog/plan changed.

| Credit | Functional commit | Fresh committed UTC | Recorded observed verification UTC | Commit→observation seconds | Arithmetic |
|---:|---|---|---|---:|---|
| 21 | 943fb860b7180e5872c698d760bedd7acaaeb578 | 2026-11-30T02:07:59Z | 2026-11-30T02:10:03Z | 124 | matches |
| 22 | 39794f21ae1cffcf58458701de50fc7a755bc107 | 2026-11-30T14:17:56Z | 2026-12-01 02:01:26 UTC | 42210 | matches |
| 23 | 66b8737453240caed6609e1199cebeab40bc4ec0 | 2026-11-30T22:20:09Z | 2026-12-01 02:01:26 UTC | 13277 | matches |
| 24 | 801e4434292b6b819517ccbdac0b423bc777dd99 | 2026-12-01T02:19:19Z | 2026-12-01 02:21:51 UTC | 152 | matches |
| 25 | 499bfd492618f63a2c7ae4a56e2e9de3cf5308a9 | 2026-12-01T18:11:22Z | 2026-12-01 18:15:14 UTC | 232 | matches |

Intervals124/42210/13277/152/232seconds include delayed verification/retries/gate waits. Available recorded lease intervals614/1225/955seconds exclude prior setup/review/external gates. These are not active engineer-hours, full-time capacity or accepted-package throughput. No accepted real-source, clinical/pilot or authorization velocity supports a November2027 delivery forecast or any automation-only date.47–85full-time-engineer-weeks remains the prior **subjective conditional scenario**, not a fresh recalculation from fixtures. Full-time engineering, working staging and timely decisions remain unestablished assumptions. The cadence miss further limits code-readiness inference; no tighter forecast follows.

## Next dependency-ready engineering and handoff

1. Application writer: fix AUDIT-20261201-CADENCE-01 under BASE-01/INGEST-02/04 with persisted dispatch budget plus realSQL/API and deterministic expiry/cadence tests.
2. Application writer: guarded old-admission retirement/renewal and parser/checkpoint transitions; preserve budget through recovery.
3. Application writer after real source/runtime gates: source versions/corrections into world/Place/case evidence under INGEST-03/WORLD-04/PLACE-02/05/RARE-03/05. Require actual rights/content/time/geography/independence before clinical cards.
4. Runtime/security/identity, source/legal, independent/clinical/partner and owner: provide actual staging/browser/load/restore/source/pilot/clinical/review/explicit authorization evidence under REL-01–08/PT-05. Do not substitute green CI.

Audit outcome:45existing commands and exact-headCI pass;1new controlled cadence regression fails; live/runtime/browser/full-scope gates remain open. No application/backlog edit, self-approval, clinical activation, PHI, new paid resource, production write, external message/agreement/export or source access fabricated. Both task stop conditions remain false; useful engineering/audit work remains.
