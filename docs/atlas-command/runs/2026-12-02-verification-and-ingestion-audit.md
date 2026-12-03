# December2 verification and ingestion audit

**Full-scope readiness: NO-GO. Narrow writer code/test claims confirmed; integrated ingestion qualified by new finding AUDIT-20261202-CAP-IDENTITY-01.**

Observed 2026-12-03T04:18:47.213Z (December2local). Tested integration `5e0d01646299b70d7c946cb690644ee5d095f140`, tree `f6d303d6c0c8c5fd1dc051ccbababeadb346c3a2`; main `9642dbbeb7831a04f685e253a9df99e001485f42`; Copilot `922ddf4ce45793bb6eb3c45e758436715c75ff52`. Sole PR7 remains draft/unmerged, reviews empty, writer lease null. PR merge tree equals tested head tree. No application/backlog mutation or approval/merge/activation by this audit. Separate audit evidence is not an independent GitHub review approval.

[Exact-head CI47019088446](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/47019088446) passed all5jobs and every returned step, none pending/skipped. **48existing local commands passed**:46in the recorded batch plus relocated-migration and explicit capability checks. **One new audit-only reproduction fails.** Green CI does not establish full source/production readiness.

## New sender-identity batching failure

**AUDIT-20261202-CAP-IDENTITY-01**; owner **application writer**; original parents **BASE-01.public_adapter_job_baseline / public_parser_manifest_transition / public_message_lineage_resolution, INGEST-03, WORLD-04**. Newly discovered; introducing commit not determined. No actual NWS collision, clinical harm or live-source incident is asserted.

The unchanged parser accepts each of two synthetic reports with the same identifier but distinct senders. The unchanged current history resolver treats those receipts as two unique message identities. When the exact same two features appear in one response, identifier-only duplicate logic rejects both and clears the checkpoint:

| Observation | Actual |
|---|---:|
| Distinct synthetic senders | 2 |
| Separate parser accepted counts | 1 and1 |
| Separate history unique message versions | 2 |
| Combined accepted | 0 |
| Combined rejected as duplicate_conflict | 2 |
| Combined checkpoint | null |
| Publisher calls/public imports | 0/0 |

The parser's [seen.get(p.id)](https://github.com/Mrperkins/Cortexa_Atlas_v1/blob/5e0d01646299b70d7c946cb690644ee5d095f140/server/sources/nws-alerts.ts#L38) and result contract's [externalId-only uniqueness](https://github.com/Mrperkins/Cortexa_Atlas_v1/blob/5e0d01646299b70d7c946cb690644ee5d095f140/shared/public-source-jobs.ts#L29) differ from the current sender/id/sent lineage identity. Parser blob17be7c07c533fff70e408c3b596218b8b2bda102; contract blob358891d155f92ba94c416af74f60dec7c2dcb59a.

[Audit-only reproduction](2026-12-02-verification-public-identity-repro.mjs):

```sh
node --import tsx docs/atlas-command/runs/2026-12-02-verification-public-identity-repro.mjs
```

Actual exit **1** / AssertionError: expected combined accepted2, got0. Script SHA256 f99ab9336b3b6e3fe4f17af8c982d5b1fbb7feed8d8ac8fa61ffd72f48e3fd00; log SHA256 7e8f8986994e9d184082f989efaa9801469fafa45c12a8c0080e2d35840f1e19. It imports current application functions unchanged, uses recorded synthetic NWS-shaped JSON and makes no source/network/SQL call. Raw observation is in companionJSON.

[CAP primary reference](https://docs.oasis-open.org/emergency/cap/v1.2/CAP-v1.2-os.html) describes sender-assigned message identifiers and extended references using sender/identifier/sent. This is not a full CAP XML conformance claim: fixtures are independently admitted by the current JSON adapter. Actual current NWS global-ID guarantees/schema/occurrence are unverified. If a narrower publisher namespace guarantee is intended, it must be explicit, evidenced and enforced consistently. No unobserved real-feed collision is inferred.

Required recovery: Reconcile parser and result uniqueness with declared sender/identifier/sent identity; exact repeat dedup and true same-identity conflicting hash rejection need separate tests. Preserve retained v1/v2 receipt hashes and reviewed manifest/parser/admission migration policy; do not silently rewrite old DTOs or self-admit current source use. If a narrower globally-unique-ID publisher contract is intended, supply and enforce/test that upstream guarantee explicitly. Add realSQL/API batch-vs-separate/lineage/partial/checkpoint fixtures under original parents.

This is a normalization availability/integrity failure: distinct individually admitted identities can be removed when batched, causing an unadvanced checkpoint and missing ancestry. The existing direct resolver over separately accepted receipts still works. No public/world/Place/patient correction was applied.

## Writer objective versus actual behavior

The pre-work objective below is copied from the current durable checkpoint; this audit does not rewrite its acceptance:

```json
{
  "ids": [
    "BASE-01.public_message_lineage_resolution",
    "INGEST-03",
    "WORLD-04",
    "PLACE-02",
    "RARE-03"
  ],
  "prerequisites": [
    "Fresh662306f/main9642, sole draftPR7, lease null, CI46984598613 all5/every step success; v2 issuer/time reference parser and retained v1 history verified.",
    "Current master/runbook/directive/ontology/implementation/gap/contract/full86item12package plan and newest audit read. No remoteAGENTS. Existing scoped immutable receipts and metadata-only admission support read-only lineage prerequisite; real publication remains separately gated."
  ],
  "behavior": "Resolve current-admission v2 Update/Cancel reference identity against successful immutable prior receipts in one repeatable-read scope. Deduplicate exact message repeats, distinguish absent/conflicting/not-earlier ancestry, bound history/records/edges and deny poisoned/future/foreign data. Report reference provenance and missingness in supported admin API/UI, never apply cancellation from omission or publish world/patient/clinical evidence.",
  "surfaces": [
    "shared lineage result contract",
    "bounded scoped receipt-history reader and deterministic resolver",
    "existing administration API/UI",
    "behavioral/SSR/registered API and actual PostgreSQL receipt lineage/RLS/poison fixtures",
    "backlog/originalgap/run evidence and required26–30throughput reassessment"
  ],
  "tests": [
    "Exact sender/id/sent matching, repeat dedup, changed hash conflict, absent and wrong issuer/time, equal/future ancestry denial, Alert no fabricated edge; empty/304/partial and history bounds do not infer cancellation.",
    "RealSQL current-admission receipt history, controls/admission withholding, forcedRLS/owner/reused scope, immutable hash/future-time poison denial and no writes; API/UI loading/error and reference labels.",
    "Node22/npm10.9.4 targeted/type/build/safety/audit/package and exact-head all5CI/every step. No live source unless real independent grant/runtime supplied."
  ],
  "rollback": "Disable lineage view/API fields; retain immutable receipts and v1/v2 decoders, checked0010/0011 schema/checksums/cadence. Read-only derived result requires no DDL/backfill/down migration. No source rights or downstream clinical activation.",
  "done": "Coherent new bounded lineage capability with actual behavioral/API/UI and SQL checks plus exact-headCI; all86original tuples/12packages preserved, real source/browser/runtime gates explicit, one capability credit only after verification; rolling26–30review using actual recorded intervals, CAS lease release."
}
```

| Claim/criterion | Independent evidence | Disposition |
|---|---|---|
| New retirement, parser transition and direct-reference code/API/UI | Current source, existing local behavior/HTTP/SSR/callback tests, exact-headSQL | Confirm bounded delivery |
| Full timestamp-text identity repair | Current precision regression/local and exactSQL .123456/.123457 denial | Confirm repaired narrow case |
| Sender-aware normalization/history identity | New same-ID/distinct-sender batch reproduction | Qualify integrated ingestion; parser/result identity inconsistency remains |
| Limits, immutability, recovery/replay/cadence/isolation | Current source suites and exact-headSQL/logs | Confirm existing tested paths; not comprehensive operational certification |
| Source admission/default-off/no clinical publication | Actual supported read disabled/unconfigured, lineagenull, SQLqueries0 | Confirm limited claim |
| Live sync/current schema/operational health/browser/patient/clinical completion | No grant/runtime/DB/staging supplied; browser executable missing | Unavailable, not passed |
| Original86items/12packages and intended acceptance | Exact tuple comparison against prior independent audit | Unchanged,0accepted |

Day's material code deltas:28admission recovery,29parser transition,30direct lineage plus precision repair. Morning cadence remediation is material blocker removal without extra capability credit. Prior bounded historical reconciliation remains verified test behavior, not new historical identity/credential reconstruction. Existing synthetic trust/Place proofs are not recounted as new implementation by this audit. No audit counter/backlog/application change.

## Execution and available tests

Current Library master360lines, current governing docs/full plan, INTEGRATION_TODO, last engineering objective/evidence, prior audit3104245 and current Copilot roadmap read. No AGENTS in current remote tree/accessible ancestors.402runnable/doc blobs matched current remote Git hashes:200verified cached+202downloaded; post-test mismatches0. No full authenticated shell checkout: git ls-remote exits128(username unavailable).

Node22.23.5/npm10.9.4 locked install exit0,470packages.46batch commands pass, including all41typed-contract CI commands, typecheck, safety, build and full/production advisory audits. Two further existing commands pass: packaged-migration relocation and explicit preservation76contracts/116sourcefiles. Exact commands/exits/durations/log hashes in JSON. Both npm graphs report0vulnerabilities at observation; not a comprehensive security review.

No local psql/docker/DB runtime. RealSQL evidence comes from the existing current-head CI executed before this audit; fresh logs inspected, no new local DDL claimed. Includes PostgreSQL/PostGIS/pgvector, RLS/reused sessions/owner predicates, atomic rollback, replay, lease/fence/cadence, late admission expiry/revocation and registered HTTP. New failing audit reproduction is in-memory recorded fixtures, not real PostgreSQL.

Actual browser attempt: Python Playwright exists; bundled executable absent and system launcher points to missing /usr/lib/chromium/chromium. Launch fails before a page. No browser/accessibility/staging/load/restore gate passed; HTTP/SSR/callback tests remain narrower evidence.

## Ingestion and source health

Supported existing readiness function, with actual ambient disabled settings and synthetic principal, returned disabled/unconfigured, dispatchfalse, statenull, lineagenull, SQLqueries0, imports0, clinicalfalse. No live grant was manufactured and no publisher or unimplemented source was called. There is no approved running DB/staging/service-dispatcher interface or independent source decision/terms snapshot. NWS API-key absence is not asserted.

| Evidence | Observed state |
|---|---|
| Publisher calls/public imports/live app modelcalls | 0/0/0 |
| Adapter/parser | nws-alerts-tx-v1 / nws-cap-metadata-v2 |
| Manifest | 0552230cda9df7e30ff2cf0525aba996bad95fe8098085ccaf3438e75d7137c2 |
| Operational source/version/checkpoint | None available |
| Real lag/freshness/rejections/dead letters/drift/coverage | Unknown live, not global zero/healthy |
| New lineage SQL fixture | 103seeded rows:101scoped including initial8,1additional time/hash/source-time poison row,1foreign row |
| Separate recovery SQL fixture | 5controls/5fixture probes including1v1seed |
| Separate public-job SQL fixture | 9immutable recorded-fixture receipts |
| Raw snapshot rights/retention | No actual publisher snapshot retained; hash/metadata-only code and fixtures |
| Source independence | Unassessed; senders/IDs/reports are not independent patients/cases |
| Correction/retraction | Direct identity metadata only; no applied source-world/Place/case/patient publication |
| Publisher response/schema | Synthetic fixtures only; current actual endpoint schema/namespace still unverified |

These fixture counts are separate suites, not additive public imports or clinical outcomes. Primary [NWS API](https://www.weather.gov/documentation/services-web-api), [alerts](https://www.weather.gov/documentation/services-web-alerts) and CAP guidance rechecked. Publisher open-use guidance is not Atlas admission or proof of operational synchronization. Documentation lookup is not feed ingestion. Other promised health/weather/air/water/vector/industrial/forecast sources were not called live without implemented/admitted interfaces.

Current conservative300second persisted cadence/retry/dead-letter tests pass local controlled SQL/clock companion and exactCI SQL. No wall-clock database wait or live polling by this audit. Durable application workers, not audit invocations, must provide refresh. Empty/304/partial omission is not cancellation. New batching failure can remove ancestry before persistence; actual downstream source corrections remain unaccepted.

## Entailment, Place-to-patient and rare evidence

Existing Place tests validate server-authored structured fixture spans, source version, value/unit, evidence kind and time/region fit, contradiction/unavailable and retention/retraction states. Publisher NLP entailment remains unavailable. Exact IDs/boundary pins/region equality are not actual spatial containment, exposure route/dose, inherited/imported-disease exclusion or independent corroboration.

Source-world case query explicitly requires synthetic deidentified subject and patient_id IS NULL; patientLinkAllowed/sourceAdmissionAllowed/clinicalUseAllowed remain false. No actual Place→patient lifetime exposure→common/rare evidence→independent investigation→confirmed outcome journey accepted. All9RAREoriginal items remain not_started/unaccepted, including rights-eligible fulltext, phenotype/lifetime history, location-neutral ablation, retrieval evaluation and credential/outcome authority. Copilot current922ddf4roadmap retains independence, research-only trajectory and separatePT8.

## Full86item/12package audit

Original ID/status/dependency/acceptance tuples match prior audited backlog exactly.13verified/7in_progress/66not_started/0accepted;0complete packages. Verified test code is not intended-use acceptance. Every unchanged original acceptance/dependency is included in companionJSON.

| Package | Preserved scope | Items | Recorded states | Accepted | Evidence/gates |
|---|---|---:|---|---:|---|
| P01 | Execution foundation and preserved-capability baseline | 7 | in_progress:4, verified:3 | 0 | Preservation76contracts/116files;47existing local commands and exactCI pass. Actual browser/staging/runtime and full acceptance absent. |
| P02 | Remaining trust, retrieval and governed legacy admission | 14 | verified:10, in_progress:2, not_started:2 | 0 | Bounded historical reconciliation and trust/retrieval policy tests pass; no new historical reconstruction claim. Real credentials/evidence/model/identity gates open. |
| P03 | Physical-world ontology, migrations and source corrections | 5 | in_progress:1, not_started:4 | 0 | Synthetic source-world/Place immutable lineage/currentness/replay pass. Actual source correction publication/spatial exposure unaccepted. |
| P04 | Durable rights-aware ingestion and first live sources | 6 | not_started:6 | 0 | Default-off NWS metadata parser/jobs/recovery/version transition/direct lineage pass narrower tests; new sender-identity batch regression fails. No admitted live sync/runtime/operational health. |
| P05 | Clinician Place briefing and complete navigation | 5 | not_started:5 | 0 | Synthetic Place boundary/claim-span/retention checks pass; real source-backed briefing/complete Place-to-case/outcome journey unaccepted. |
| P06 | Rare/difficult-case evidence integrated with place and lifetime history | 9 | not_started:9 | 0 | All9originalRAREitems remain not_started; no admitted fulltext/phenotype/lifetime-exposure/location-neutral clinical evaluation or patient link accepted. |
| P07 | Governed AI tools, cross-case patterns, collaboration and outcomes | 6 | not_started:6 | 0 | Synthetic collaboration/outcome/reputation/policy foundations preserved; real verified expert/independent clinical/outcome/model governance gates open. |
| P08 | Population/environment forecasts and Earth/vector models | 6 | not_started:6 | 0 | No admitted operational environment/population forecast/Earth/vector versions or target-matched hindcast/calibration/subgroup evidence accepted. |
| P09 | Environmental, vector, envenomation, industrial and trauma intelligence | 8 | not_started:8 | 0 | No accepted actual environmental/vector/envenomation/industrial/trauma coverage/pathway intelligence; no proximity-to-exposure inference. |
| P10 | Preserved enterprise, longitudinal and operational breadth | 7 | not_started:7 | 0 | Enterprise/longitudinal/federation/research/writeback/terminology/outcome/partner breadth preserved, real intended-use and permissions unaccepted. |
| P11 | Trajectory research and independent Copilot boundary | 5 | not_started:5 | 0 | Copilot922ddf4current roadmap preserves independence/research-only/PT8; no clinical predictive activation. |
| P12 | Production assurance, pilot, release and full-scope acceptance | 8 | not_started:8 | 0 | No actual staging/IdP/browser/accessibility/security/load/DR/restore/pilot/clinical/legal/production/full-scope acceptance; CI is narrower. |

## Owner and release gates

Current original OWNtable remains present. Actual activation evidence is not supplied to this audit; this is not an assertion that no off-repository discussion exists.

| ID | Decision | Gates | Evidence |
|---|---|---|---|
| OWN-001 | Identity provider and organization provisioning model | Human auth, tenant membership, SSO/session lifecycle | Not evidenced as activated by this audit |
| OWN-002 | PostgreSQL deployment, PostGIS/pgvector versions, backup target | Integration, geospatial, migration, DR tests | Not evidenced as activated by this audit |
| OWN-003 | PHI de-identification standard: Safe Harbor vs Expert Determination | Upload and cross-tenant/network publication | Not evidenced as activated by this audit |
| OWN-004 | Malware scanning and document/image extraction services | Quarantine pipeline production implementation | Not evidenced as activated by this audit |
| OWN-005 | Voyage/Anthropic BAA or self-hosted embedding/model path | PHI-adjacent AI and vector processing | Not evidenced as activated by this audit |
| OWN-006 | Consent/purpose-of-use policy and legal bases | Patient/cohort/network/research access | Not evidenced as activated by this audit |
| OWN-007 | Licensed terminology and payer-policy sources | Clinical coding/filtering/denial claims | Not evidenced as activated by this audit |
| OWN-008 | Public-health escalation partners/jurisdictions | External alerts/actions | Not evidenced as activated by this audit |
| OWN-009 | Clinician credential verification provider/process | Verified expertise network | Not evidenced as activated by this audit |
| OWN-010 | EHR/ePCR connector access and write-back governance | Live connector/write-back validation | Not evidenced as activated by this audit |
| OWN-011 | Outcome capture at EMS handoff vs receiving-facility confirmation | Learning-label quality and Copilot UX | Not evidenced as activated by this audit |
| OWN-012 | Research governance/IRB/data-access committee process | Cohort export/model learning | Not evidenced as activated by this audit |

Current failed/unavailable gates: new batch identity regression(application writer); real source rights/schema/sync/coverage/lag/independence(source/legal+runtime); staging/real IdP/service identity/browser/accessibility/security/load/DR/restore(runtime/security/identity); Place-to-patient/rare/model intended-use validation(clinical/source/partner); enterprise/federation/research/writeback/terminology/agreements(owner/legal/privacy/partners); trajectoryPT8(separate clinical/regulatory/owner); approximately10clinician/two-week pilot(clinical/partner+owner); independent review and branch policy(reviews empty, protection403unknown/not waived); all86items/12packages accepted and explicit production authorization(owner). None is satisfied by a green build.

December3desired full-scope launch remains **NO-GO under present evidence**. No scope removal, shortened pilot, weakened validation or deployment authorization. Continue full scope beyond the target if incomplete.

## Five-capability throughput reassessment

Required26–30review is present. Fresh commit timestamps, exact historical head/CI checks and arithmetic independently match:

| Capability | Exact SHA | Fresh committed UTC | Commit→recorded verification seconds | Fresh CI |
|---|---|---|---:|---|
| BASE-01.source_content_retention_baseline | c12fa992271be7f22c1fd68a605dd71f03cc866d | 2026-12-01T22:32:15Z | 145 | Exact head/all5/every step pass |
| BASE-01.public_adapter_job_baseline | 38bea4cf58534130da6187418ad9a74a93ee5848 | 2026-12-02T02:24:25Z | 258 | Exact head/all5/every step pass |
| BASE-01.public_adapter_admission_recovery | 7e36d449c451ce6c5fc6ed6bd11a58b8848bc95d | 2026-12-02T18:37:19Z | 612.207 | Exact head/all5/every step pass |
| BASE-01.public_parser_manifest_transition | e6d37c2d164ff2e3839f020334b7fbd989090e31 | 2026-12-02T22:19:59Z | 186.073 | Exact head/all5/every step pass |
| BASE-01.public_message_lineage_resolution | 731485d0c3e1c2dbe9e4f0eab193055a8f13b300 | 2026-12-03T02:16:33Z | 230.24 | Exact head/all5/every step pass |

Median230.24seconds/range145–612.207are commit-to-observed-check intervals, including CI/observation/repairs. Row30two recorded lease windows total1094seconds; objective→final verification1192.9seconds, arithmetic confirmed. These are not active engineer-hours or full-time capacity. Calendar session gaps are not working time. No counter mutation; next review35. New upstream batch identity failure qualifies integrated ingestion readiness but does not erase the correctly tested direct resolver or falsify the timing arithmetic.

No accepted-package, actual source/clinical/pilot or authorization velocity supports a committed November2027 or automation-only date.47–85full-time engineer-weeks remains the previous subjective scenario conditional on a full-time experienced engineer with AI, working staging and timely decisions, not a new recalculation from fixtures. Real gate clearance dates/durations remain unknown.

## Priorities and handoff

1. Application writer: resolve AUDIT-20261202-CAP-IDENTITY-01 under original BASE-01/INGEST-03/WORLD-04. Align parser/result/history identities with exact repeats versus true conflicts; preserve versioned hashes and admission. Add batch-vs-separate, mixed-sender, partial/checkpoint, SQL/API/lineage tests. Evidence any narrower publisher namespace contract instead of assuming it.
2. Source/legal and runtime/identity: provide actual source decision/terms/current schema and approved service/runtime/dispatcher/staging; restore working browser. No new paid resources or real grant created here.
3. Application writer after applicable admission: correction/withdrawal propagation into World/Place/case with real rights/content/time/geographic/independence evidence under INGEST-03/WORLD-04/PLACE-02/05/RARE-03/05.
4. Independent/clinical/partner reviewers and owner: close original release, intended-use, pilot, partner and explicit production gates.

Audit adds no application capability and changes no application/backlog/activation state. It records48existing command passes, one new reproduced failure, current exact-head CI, precise source/runtime failures and unchanged full scope. No PHI, new paid resource, production write, external clinical message/agreement/export or activation. Both automation completion conditions remain false.
