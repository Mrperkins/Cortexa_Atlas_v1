# December 3, 2026 — independent verification and ingestion audit

**Full-scope decision: NO-GO. One new reproduced rebuild-integrity failure.** All86 original items and12packages remain in scope with0accepted/complete. This audit does not change application code, backlog, writer lease, production flags or clinical authority.

## Exact state and existing checks

Tested integration **6edf0e342e3f3f4dceb814c81f2990ea2e9ac361**, latest functional writer code cef5f11c32e08a19c83c4052a5debb1cdc1a1880. Main remains 9642dbbeb7831a04f685e253a9df99e001485f42. Sole [PR7](https://github.com/Mrperkins/Cortexa_Atlas_v1/pull/7) remains draft/unmerged, reviews0; writer lease null. Branch protection403unknown, not waived; rulesets empty. No remote/ancestor AGENTS found. Master Library plan and current governing docs, execution addendum, all four day reports, prior audit/backlog and current Copilot trajectory roadmap were read.

[Current exact-head CI47251993192](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/47251993192) is completed/success: all5jobs and every recorded step now pass. The writer's earlier stale step-summary metadata is now resolved. This is fresh inspection of an existing exact-current-head run, not a newly dispatched SQL run. Old-head historical checks below are used only to audit their own throughput rows, never as current-head acceptance.

Independent local execution: **49 existing commands all passed**, including real registered HTTP fixture handlers, behavior, API/UI callback/SSR, scope/denial/replay/source/Place/history suites, preservation contract, typecheck, build and safety. Post-build packaged-migration regression also passed. The new audit reproduction below exits1. Complete command exits/durations/log hashes and CI job IDs are in the companion JSON. This audit adds0product capabilities.

415fresh text-source/config blobs matched the remote Git hashes;198were reused only after matching,217fetched/fresh docs. Node22.23.5/npm10.9.4 locked install added470packages. Shell Git auth failed128; authenticated connector used. No local PostgreSQL/PostGIS/pgvector tool/URL exists; database claims below come from exact-head CI. Binary assets were excluded from materialization.

Actual browser command `chromium --headless --no-sandbox --dump-dom about:blank` exited127 because `/usr/lib/chromium/chromium` is missing. No page/browser/accessibility/staging pass is claimed.

## New finding — AUDIT-20261203-HISTORY-REBUILD-SCOPE-01

**P2 replay/poisoned-history defense gap; owner: application writer.** IDs: BASE-01.case_history_revision_baseline, BASE-03, TRUST-07 and RARE-01.

The new [history reducer](../../../server/command/case-history-reducer.ts#L6) validates an event's own scope/hash/actor against its payload, then checks prior sequence/event/history hash. It does not compare the prior case's tenant/organization/environment to that event. The rebuild reads the tenant/environment stream across organizations. An internally valid organization-B correction pinned to an organization-A case is applied: the resulting case retains organizationA but has the B event's changed history/source event and projection2. The [live projector](../../../server/command/projector.ts#L456) has an explicit organization predicate; the controlled SQL executor returns no matching case and its actual function rejects.

Reproduction:

```bash
node --import tsx docs/atlas-command/runs/2026-12-03-verification-history-scope-repro.mjs
```

Actual result: same-organization positive control passes; internally self-consistent foreign event passes its envelope validator; actual pure reducer applies it (`foreign_event_applied:true`), then the expected rejection assertion fails, exit1. The original state remains untouched by the pure reducer. The controlled projector function rejects with `case_history_revision_projection_not_ready`.

**Limits:** this executes the actual reducer with fictional in-memory records and the actual projector function with a controlled SQL executor. It is not a new local DB test, HTTP write exploit or observed production/cross-tenant data leak. The current guarded write path rejects foreign deployment scope before SQL. Supplying an inconsistent/poisoned historical event is required. No evidence was fabricated that such an event exists operationally. This independently disproves unqualified poisoned-history rebuild parity, while preserving the verified same-organization/API behavior.

Writer recovery: bind the prior case's tenant/organization/environment and subject/patient restrictions to the event; retain exact prior pins/hash. Add actual rebuild/generation tests with mixed-organization poisoned history, failure/quarantine/rollback before a ready generation, and live-projector/rebuild parity. Do not bypass the existing HTTP/deployment guard to reach replay logic. Resolve before expanding historical as-of readback. Audit did not implement a fix or rewrite the backlog.

## Daily objectives versus evidence

| Objective | Audit decision | Actual delta and limits |
|---|---|---|
| Morning CAP sender identity repair | Confirm bounded repair;0new capability credit | Current v3 unit/batch/SQL and retainedv2 hash/recovery tests pass; correct sender/identifier/original-sent identity and checkpoint preservation. No live admission. |
| Noon revision preview, capability31 | Confirm bounded read-only metadata preview | Transitive missing/conflicting ancestry withholding and late-ancestor recovery/API contract pass. No World/Place/patient correction publication. |
| Afternoon case history, capability32 | Confirm bounded synthetic reported-history baseline | Findings/time precision/units/zero/source wording and legacy preservation/API/UI/SQL pass. Terminology/authority/clinical acceptance absent. |
| Evening corrections, recorded capability33 | Qualify; reject unqualified rebuild scope parity | Guarded append/CAS/replay/current read/rollback and same-org rebuild tests pass. New mixed-org reducer negative fails. Exact historical information-time readback was explicitly split and remains incomplete. |

Current SQL case fixture:5events/5outbox/3synthetic cases, including2corrections. That is no publisher import or real patient. The writer's bootstrap dependency failure and foreign-org fixture expectation failure were repaired without gate changes; no extra credit. Historical as-of, live ingestion/browser and full RARE acceptance remain misses/open work with recovery actions recorded. No original acceptance was rewritten.

Bounded historical reputation reconciliation remains previously completed technical work. Its rerun is preservation evidence, not new reputation reconstruction, real credential verification or additional product credit.

## Ingestion, freshness and source rights

The existing supported `readPublicSourceJob` returned disabled/unconfigured; `executePublicSourceJob` admission check returned `public_probe_not_enabled`, before SQL/transport. Actual ambient probe flag, admissionJSON, DATABASE_URL and stagingURL were absent. No grant was manufactured; no unimplemented source or ad-hoc importer was called.

| Evidence | Actual result |
|---|---|
| Publisher calls / public imports / real patient cases | 0 / 0 / 0 |
| Supported readiness/dispatch SQL queries | 0; denied before SQL/transport |
| Adapter/parser | nws-alerts-tx-v1 / nws-cap-metadata-v3 |
| Current manifest | f222c53d766d4fc030ea83a234fa60bb24ed1e0a85669e54e102bbe13b3a4d8e |
| Operational source/version/checkpoint/last receipt | None available |
| Live freshness / lag / rejections / dead letters / schema drift | Unknown; not zero/healthy |
| Current identity SQL fixture |3receipts including1retainedv2seed,1control,2recorded-fixture transports |
| Current lineage/revision SQL fixture |103seeded rows:101scoped including initial8,1foreign,1future/hash/time poison |
| Separate recovery fixture |5controls/5fixture probes including1legacy seed |
| Separate public job fixture |9immutable recorded-fixture receipts |
| Raw publisher snapshot | None captured/retained; metadata/hash fixtures only |
| Coverage/license/source independence | Actual admission/terms/schema/coverage and independent-source evidence unavailable |
| Correction/retraction | Metadata preview/replay fixtures pass; no admitted World/Place/patient publication accepted |

Counts belong to separate suites and are not additive public imports. Current exactCI verifies durable lease/fence/retry/dead-letter/conditional304/checkpoint/rollback/recovery and conservative300second cadence plus persisted2dayRetry-After. This audit does not wait on a wall clock or poll a publisher. Application workers, not audit frequency, must provide operational refresh. No missing NWS API-key assertion. Actual source/legal decision and approved service/staging/dispatcher remain necessary. Other promised health/weather/air/water/vector/industrial/forecast feeds were not called live without implemented/admitted interfaces.

## Entailment, rare evidence and Place-to-patient links

Current Place tests check server-authored structured spans, source/boundary/Place versions, temporal/region/value/unit fit, contradiction/missingness and retention/retraction invalidation. These do not establish actual publisher NLP entailment, spatial containment, exposure route/dose, source independence or current operational coverage. Identifier equality and reported placeRef alone are insufficient.

Current case history preserves present/absent/unknown, onset/time precision, units/zero and original source wording; it does not provide HPO/MONDO/ORDO/Phenopackets, reviewed authority/units, rights-eligible fulltext, clinical retrieval/ablation evaluation, or information-time reconstruction. Geography cannot exclude inherited/imported disease. Current source-world and case-history queries require synthetic deidentified cases with patient_idNULL. No actual Place→patient lifetime history→common/rare evidence→independent investigation→confirmed outcome journey is accepted.

Copilot current922ddf4roadmap preserves independent operation, research-only trajectories and separatePT8 authorization; it was not modified.

## All86items and12work packages

Original ID/status/dependency/acceptance tuples match the prior audited backlog exactly:13verified/7in_progress/66not_started/0accepted;0complete packages. The November24 appendix is historical; current backlog governs state. Every original acceptance/dependency is retained in the companion JSON.

| Package | Scope | Items | Current states | Accepted/complete |
|---|---|---:|---|---|
| P01 | Execution foundation and preserved-capability baseline | 7 | in_progress:4, verified:3 |0 / no |
| P02 | Remaining trust, retrieval and governed legacy admission | 14 | verified:10, in_progress:2, not_started:2 |0 / no |
| P03 | Physical-world ontology, migrations and source corrections | 5 | in_progress:1, not_started:4 |0 / no |
| P04 | Durable rights-aware ingestion and first live sources | 6 | not_started:6 |0 / no |
| P05 | Clinician Place briefing and complete navigation | 5 | not_started:5 |0 / no |
| P06 | Rare/difficult-case evidence integrated with place and lifetime history | 9 | not_started:9 |0 / no |
| P07 | Governed AI tools, cross-case patterns, collaboration and outcomes | 6 | not_started:6 |0 / no |
| P08 | Population/environment forecasts and Earth/vector models | 6 | not_started:6 |0 / no |
| P09 | Environmental, vector, envenomation, industrial and trauma intelligence | 8 | not_started:8 |0 / no |
| P10 | Preserved enterprise, longitudinal and operational breadth | 7 | not_started:7 |0 / no |
| P11 | Trajectory research and independent Copilot boundary | 5 | not_started:5 |0 / no |
| P12 | Production assurance, pilot, release and full-scope acceptance | 8 | not_started:8 |0 / no |

## Full-scope gates and owners

| Owner | IDs | Failed/unavailable gate |
|---|---|---|
| application writer | BASE-01, BASE-03, TRUST-07, RARE-01 | failed_new_negative_path: Resolve reproduced history rebuild prior-organization binding and actual rebuild parity; then bounded historical information-time readback. |
| source/legal and runtime/identity | INGEST-01, INGEST-02, INGEST-03, INGEST-04, INGEST-05, INGEST-06, REL-01 | unavailable: Actual source decision/terms/current endpoint schema, source/version/coverage/independence evidence, allowed raw retention, approved staging/service identity/dispatcher and operational synchronization/correction evidence. |
| runtime/security/identity and owner | BASE-02, BASE-04, REL-02, REL-03, REL-04 | unavailable: Running authorized stack and real IdP; browser/accessibility/privacy/security/abuse/load/latency/backup/DR/restore and packaged full-startup drill. |
| clinical/source/model reviewers | RARE-01, RARE-02, RARE-03, RARE-04, RARE-05, RARE-06, RARE-07, RARE-08, RARE-09, PLACE-02, PLACE-05, AI-01, AI-02, NET-01, NET-02, NET-03, NET-04, REL-05 | unaccepted: HPO/MONDO/ORDO/Phenopackets/units/authority and rights-eligible source spans/retractions; frozen retrieval/ablation evaluation; actual Place→patient lifetime exposure→common/rare evidence→independent investigation→confirmed outcomes; reviewer evidence and source independence. |
| environmental/industrial/forecast domain reviewers and source/runtime stewards | FORE-01, FORE-02, FORE-03, FORE-04, FORE-05, FORE-06, ENV-01, ENV-02, ENV-03, ENV-04, ENV-05, IND-01, IND-02, IND-03 | unaccepted: Admitted measured/reported/modeled/forecast products, real coverage/pathways/cadence; target-matched revision/availability-aware baselines/hindcasts/calibration/subgroups; reviewed industrial/vector/envenomation/trauma context. |
| owner/legal/privacy/partners | ENTER-01, ENTER-02, ENTER-03, ENTER-04, ENTER-05, ENTER-06, ENTER-07 | unaccepted: Enterprise/longitudinal/denial/federation/research/write-back/terminology/partner agreements and intended-use/permissions. |
| clinical/regulatory/owner; independent Copilot team | PT-01, PT-02, PT-03, PT-04, PT-05 | research_only: Independent Copilot operation and separate roadmap PT-8 intended-use/clinical/regulatory authorization; no predictive clinical activation. |
| clinical/partner reviewers and owner | REL-06 | not_evidenced_started: Full proposed approximately ten-clinician/two-week pilot with agreed measures and reviewed outcomes; no shortened validation. |
| repository/independent reviewers and owner | REL-07, REL-08, REL-09 | not_authorized: Required independent review, applicable branch policy (reviews0, protection403unknown), all86items/12packages accepted and explicit production authorization. |

Original owner decisions remain:

| ID | Decision | Gates | Original activation point |
|---|---|---|---|
| OWN-001 | Identity provider and organization provisioning model | Human auth, tenant membership, SSO/session lifecycle | Wave 1 production activation |
| OWN-002 | PostgreSQL deployment, PostGIS/pgvector versions, backup target | Integration, geospatial, migration, DR tests | Wave 1 |
| OWN-003 | PHI de-identification standard: Safe Harbor vs Expert Determination | Upload and cross-tenant/network publication | Wave 1 activation |
| OWN-004 | Malware scanning and document/image extraction services | Quarantine pipeline production implementation | Wave 1 activation |
| OWN-005 | Voyage/Anthropic BAA or self-hosted embedding/model path | PHI-adjacent AI and vector processing | Before real PHI |
| OWN-006 | Consent/purpose-of-use policy and legal bases | Patient/cohort/network/research access | Wave 1–3 |
| OWN-007 | Licensed terminology and payer-policy sources | Clinical coding/filtering/denial claims | Wave 1–3 |
| OWN-008 | Public-health escalation partners/jurisdictions | External alerts/actions | Wave 2–3 |
| OWN-009 | Clinician credential verification provider/process | Verified expertise network | Wave 2 activation |
| OWN-010 | EHR/ePCR connector access and write-back governance | Live connector/write-back validation | Wave 3 |
| OWN-011 | Outcome capture at EMS handoff vs receiving-facility confirmation | Learning-label quality and Copilot UX | Wave 2 |
| OWN-012 | Research governance/IRB/data-access committee process | Cohort export/model learning | Wave 3 |

These decisions are not evidenced as activated/accepted by this audit; no claim is made about off-repository discussions. Source, runtime/security, clinical/model/partner, independent review and production authorization remain separate. The full proposed approximately10clinician/two-week pilot has no accepted start/outcome evidence. Production authorization is `not_authorized_by_this_plan`. December3full-scope **NO-GO** is reaffirmed with the new replay finding, not weakened scope or shortened validation.

## Capacity and next steps

The26–30 rolling review exists and its five commit timestamps/own-head CI statuses and arithmetic were independently rechecked: median230.24seconds, range145–612.207seconds from commit to recorded observation. Current day31/32/33 intervals225.005/283.18/200.552seconds match fresh timestamps; evening lease interval1054.249seconds. These include CI/observation/repairs and exclude unmeasured active work/gate waits; they do not prove full-time capacity. The backlog records33technical credits; the new finding qualifies33, and this audit changes no counter. Next rolling review35; no new five-capability boundary yet.

No accepted-package, real-source/clinical/pilot/authorization throughput supports committing approximatelyNovember2027 or an automation-only date.47–85full-time engineer-weeks remains the previous subjective scenario conditional on an experienced full-time engineer with AI, authorized staging and timely decisions. No invented replacement calendar or scope reduction follows.

1. Application writer: repair AUDIT-20261203-HISTORY-REBUILD-SCOPE-01 and test actual generation/rollback/scope parity.
2. Then continue bounded exact historical version/information-time readback under BASE-01/RARE-01, retaining all original dependencies and acceptance.
3. Source/legal + runtime/identity: actual rights/terms/schema decision, approved service/staging/dispatcher and working browser. No operational freshness claim before real synchronization.
4. Clinical/security/source/partner/repository reviewers and owner: original intended-use, full pilot, release and explicit production gates.

No application/backlog/activation mutation, PHI, paid resource, production write, external notification/agreement/export or clinical activation. The full-completion/authorization stop condition is false, and independent engineering remains ready; preserve both existing tasks.
