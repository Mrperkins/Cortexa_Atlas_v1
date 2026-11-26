# Atlas independent verification and ingestion audit — November 25, 2026

Run: `atlas-verification-20261125-night`. Role: verification/ingestion audit only. Tested application SHA: `2948c91baf6a29b48e1db6d9d9df434f0a2f3c56`. No application code, backlog, integration branch, production data or activation state changed.

## Verdict

Confirm the bounded atomic manual-import capability, with the writer's stated limitations. Exact-head CI has five completed successful jobs and every step successful; available local behavioral suites/typecheck/safety also pass. Qualify the source/clinical boundary: manual import still invents fallback source/publication presentation, reproduced below, and world/place-to-case checks remain synthetic structural preflight rather than clinical entailment. Public ingestion and full runtime/browser/clinical/release gates are unavailable or incomplete. Full-scope production launch is a **no-go on current November25 evidence**; this is not the separately scheduled December3 decision or an authorization to reduce scope.

## Fresh evidence and isolation of the audit

- Atlas main: `9642dbbeb7831a04f685e253a9df99e001485f42`.
- Active integration branch: `agent/atlas-delivery-20261107`, head `2948c91baf6a29b48e1db6d9d9df434f0a2f3c56`. Sole open PR: [draft#7](https://github.com/Mrperkins/Cortexa_Atlas_v1/pull/7). Writer lease was null; last durable writer run was `atlas-engineering-20261125-evening`, implementation `b4ccb59ac5c15e9624ffa7b701c7952fc7709fc8`.
- Copilot main: `3742cb862f636a8818e386775de4bd58c581447d`, untouched. No changes to Copilot or trajectory activation.
- Read the current360-line master plan by its persistent file identity, all eight required governing/backlog/runbook/capability/execution documents from the current remote head, the evening report and five-capability reassessment. Remote tree contains no AGENTS.md; no workspace ancestor instructions found. Historical document baselines are not current runtime evidence.
- Restored a fresh snapshot of all358 tracked blobs from the current remote tree, verified every Git blob hash (including30 binary assets via supported base64 reads). Older local copies supplied bytes only when their hash exactly matched the fresh remote tree. This is an authenticated-connector snapshot, not a claim of shell GitHub checkout authentication.
- Independent audit artifacts are published on a separate docs-only audit branch. No application/backlog file is written and no competing application PR is created.

## Exact-head CI independently checked

[CI45740905957](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45740905957) names the tested SHA exactly. Fresh run/job/step results and decoded logs for all five jobs were read; no pending/skipped/older-head check is counted as passed.

| Job | Job ID | Result and relevant evidence |
| --- | --- | --- |
| proofs | 139645379288 | All steps success; truth/security/governance/upload/Command/capability proofs and syntax |
| typed-contracts | 139645452553 | All steps success; actual API callback/SSR fixtures, world preflight, reputation/outcome/identity/contribution, full typecheck, normal build and relocated packaged SQL |
| embedding-postgres | 139645452527 | All steps success; real pgvector preservation, checked key migration/all10 preserved demo IDs, actual atomic import storage wrapper/transaction, rollback/retry/replay/collision, two-connection concurrency, actual notification rollback, forced RLS under NOSUPERUSER/NOBYPASSRLS and unknown/tenant/environment denial/recovery |
| wave2-postgis | 139645452525 | All steps success; PostGIS migration/index/RLS, generated alert rollback, actual historical reconciliation dry run, provenance/replay/correction/expiry, outcome/actor/usefulness invalidation |
| wave3-postgres | 139645452567 | All steps success; idempotent migration,21 forced-RLS tables, tenant denial, synthetic-production/model-activation gates |

The logged PostgreSQL ERROR lines for deliberately invalid constraints/duplicate IDs/RLS are asserted negative fixtures, not failing jobs. The audit did not rerun these remote DB jobs; it independently inspected their exact-head executed results. Implementation CI45740499980 is also freshly verified at b4ccb59, rather than being substituted for final-head CI.

## Local commands actually executed

Node24.22.3/npm11.19.1 locally; CI uses Node22/npm10.9.4. No version-equivalence assertion is made.

| Command | Actual result | Scope/limit |
| --- | --- | --- |
| `npm ci --ignore-scripts --no-audit --no-fund` | exit0;475 packages | Locked dependency installation |
| `npm run check` | exit0 | Full TypeScript |
| `npm run test:safety` | exit0 | Existing safety suite;56 capabilities/43 files is preservation coverage, not release approval |
| `node --import tsx scripts/verify-source-import.mjs` | exit0 | Actual registered import/extract callback, sourcer callback and notice SSR; fake storage/HTTP/model |
| `node --import tsx scripts/verify-world-evidence.mjs` | exit0 | Ten synthetic object contracts, temporal/geographic/case context-fit boundaries, unknown/zero/rights/linked-evidence denial and SSR |
| `node --import tsx scripts/verify-outcome-attribution.mjs` | exit0 | Authoritative review payload, source attribution, failure before writes, hidden opinions and SSR using fakes |
| `node --import tsx scripts/verify-clinician-actor-links.mjs` | exit0 | Role/purpose/environment/revocation/latest-malformed and registered handler/SSR fixtures |
| `node --import tsx scripts/verify-contribution-usefulness.mjs` | exit0 | Synthetic source-derived credit/replay/correction/withdrawal/outage and handler/SSR fixtures |
| `node --import tsx scripts/verify-reputation-reconciliation.mjs` | exit0 | Legacy totals including zero preserved, no guessed identity/replacement/write; outage is an expected fixture |
| `node --experimental-strip-types scripts/verify-ddx-stream-lifecycle.mjs` | exit0 | Nine synthetic stream lifecycle fixtures |
| `npm run test:ddx-embedding-handlers` | exit0 | Actual JSON/SSE retrieval/fallback/negation/timeline transport fixtures; fake services |
| `node --experimental-strip-types scripts/verify-embedding-corpus.mjs` | exit0 | Complete Unicode/negative/timeline/unit documents and zero writes on incomplete provider responses; fake transport/DB |
| `npm run build` | exit1 | Local tsx Unix-socket IPC EPERM, not a passed local normal build |
| `node --import tsx script/build.ts` | exit0 | Alternative launcher produced application bundle; bundle-size warning remains |
| `node --experimental-strip-types scripts/verify-packaged-migrations.mjs` | exit0 | Moved/missing/tampered/history/rollback fixtures against built bundle |
| `node --import tsx scripts/verify-source-import-atomic-postgres.mjs` | exit1, refused before DB access | Explicit disposable database flags/URL absent; actual DB proof is CI above |
| `chromium --version` | exit127 | Wrapper exists; /usr/lib/chromium/chromium absent |
| Read-only localhost5000 aggregate reachability | exit2, ECONNREFUSED | No running local Atlas service; no application route was exercised over HTTP |

DATABASE_URL, ATLAS_BASE_URL, ATLAS_TEST_BASE_URL and disposable DB flags are absent; psql/Docker unavailable. `scripts/e2e-smoke.mjs` was inspected but not run: no authorized running synthetic HTTP environment, and its federation/export operations are not a substitute for read-only audit access. No production/default host is probed. Full authenticated HTTP/browser/pooled-session/Copilot integration acceptance remains open under BASE-02/04, TRUST-07 and REL-02/03. SSR/callback execution is labeled as such.

## Recorded objective versus observed capability

The evening objective was recorded in lease fc35027 and the durable report before implementation: atomic admitted new cases/studies; preserve skips/conflict counts; no publication on transaction failure; retry/concurrency and scope denial; no historical backfill or live ingestion.

- **Confirm**: actual `DatabaseStorage.importSourceBatch` supplies server deployment scope to `importLegacySourceBatch`; all admitted new entries share one transaction. Scoped existing-case checks and INSERT RETURNING distinguish actual inserts. Study collision/error rolls back earlier case/study writes. Actual case notification SQL is transactional; failed batch emits none. Local API fixture confirms no manual refresh event on failure. DB retry/replay and concurrent single-pair results are executed CI evidence, not source-token inference.
- **Confirm**: generic legacy addCase/addCaseStudy behavior remains preserved; no new migration was needed. Retain0008/widened keys/data on rollback; do not narrow or delete data. All10 original deterministic demo IDs survive migration fixtures.
- **Qualify**: a response/corpus-total failure after commit remains unavailable/unknown, not proven rollback. Historical pre-existing case-without-study is skipped and not repaired. There is no canonical durable job/outbox restart guarantee for this manual path, no admitted public-source worker and no rights verification from this transaction.
- **Qualify**: local full DB/browser gates could not run, and no actual independent review/clinical approval exists. Writer disclosed these limits and did not mark parent BASE-01/03/04 or INGEST-01 accepted. The bounded objective is met; broad release acceptance is not.

## Remaining reproduced provenance defect — AUDIT-20261125-PROV-01

**Existing unresolved material source-integrity defect; not a new regression attributed to the atomic transaction.** Target IDs: BASE-01, PRES-006, PRES-010, INGEST-01, WORLD-03, RARE-06. Engineering owner.

At [routes.ts#L1814](https://github.com/Mrperkins/Cortexa_Atlas_v1/blob/2948c91baf6a29b48e1db6d9d9df434f0a2f3c56/server/routes.ts#L1814), the importer creates `{label:"Published",time:c.date||"Imported",done:true}`; lines1817/1839 default an unknown case/study source to PubMed; line1822 stores publication date separately; line1836 defaults a study date to today's date. A declared license label does not establish any of these source/time facts.

Reproduction: `node --import tsx docs/atlas-command/runs/2026-11-25-verification-provenance-repro.mjs`. This audit-only script executes the actual registered callback with fake storage/events/model state, not a new importer or public feed. Exit0 means the defect was reproduced, **not that the source invariant passed**.

Observed fictional cases:
1. Missing source and publication date -> source `PubMed`, timeline `Published / Imported / done:true`.
2. Explicit sourcePubDate `2014-01-01`, general date `2026-11-25` -> displayed Published2026-11-25 while sourcePubDate remains2014-01-01.

Real DB writes0, public requests0, model calls0. Unknown source/publication must remain unknown; keep case/event/publication/ingestion times separate, reject/surface contradictory provenance and bind publisher attribution to evidence. Preserve rejection/duplicate/count behavior and add this negative characterization to the writer's next source/policy slice. Do not silently rewrite old source facts or infer the corpus is static from disabled schedules.

## World, rare-case and place-to-patient evidence audit

`shared/world-evidence.ts:174–202` explicitly defines structural/context-fit preflight, not authorization/entailment/causation/clinical validation. Tested scope, as-of availability, requested time overlap, rights-use labels, known zero/missing coverage, region membership, exposure case ID and source-quality checks behave as specified. Industrial proximity does not become dose/release; vector occurrence does not become infection.

Briefing, briefing-card, exposure-context and forecast-artifact rows are excluded with linked_evidence_not_resolved; clinicalUseAllowed is always false. This is safe exclusion, not a working Place-to-case evidence journey. No live source claim spans, clinical entailment benchmark, actual exposure-pathway geometry, patient lifetime/travel/occupation join, inherited/imported-disease counterexample acceptance, globally independent case clustering or reviewer-confirmed rare-case outcome is established. Region-ID membership is not full spatial/pathway validation. RARE-01–09, PLACE-01–05, WORLD-02–05 and AI-01/02 remain unaccepted; existing DDx/term/retrieval and synthetic outcome proofs do not close those gates.

Historical reconciliation remains a bounded source-aware dry run, not recovery of real historical identity or production credit. Current synthetic source/outcome/actor links and withdrawal/correction fixtures pass. Real credential verification, actual outcome truth and clinician/patient authorization remain separate.

## Ingestion and source-health audit

Public publisher fetch attempts/jobs/records imported this audit: **0/0/0**. Live model calls0. No operational source has a verified current checkpoint or live-health claim in this run. Existing corpus contents/counts were not queried.

`server/command/connectors.ts:48–51,240–247` retains synthetic-only/production-like denial. Legacy search/extract/manual/seed code exists, but is not an admitted durable publisher-cadence job with real rights/versions/health. The four legacy background schedules at `server/index.ts:626–630` remain commented out; manual imports remain possible. An ad-hoc live importer/probe was therefore not created or called.

| Audit dimension | Actual evidence / limitation | Missing parent gates |
| --- | --- | --- |
| Leases/checkpoints/cadence/rate limits | Synthetic connector mechanics exist; no rights-approved live job/interface/runtime exercised | INGEST-01/02 |
| Freshness/reporting lag/coverage | Live lag and last success unknown, not zero/fresh; world fixtures test expiry/unknown/partial region states only | INGEST-03/05, WORLD-03/04 |
| Rejected/dead-letter counts | Manual fake fixture rejection counts are tested; operational rejected/dead-letter counts unknown | INGEST-02/03/05 |
| Schema drift/partial/restart | Existing contracts/DB negative fixtures pass; no publisher parser/version/change/restart drill observed | INGEST-02/03/05/06 |
| License/endpoint/terms | Six recognized declared labels are a minimum, not per-source/per-record rights; synthetic rights refs are fictional | INGEST-01, TRUST-08, RARE-02 |
| Raw snapshots/source versions | Synthetic metadata hashes/contracts exist; no permitted live raw snapshot retention evidence | INGEST-03/05, WORLD-02/03 |
| Upstream independence | Upstream statement field exists; no live duplicate-ministry/report graph tested | INGEST-03/06, NET-01 |
| Correction/retraction/withdrawal | Synthetic reputation/outcome invalidation passes; no live source correction -> persistent world/card/retrieval propagation established | INGEST-06, WORLD-03/05, RARE-02/06 |

This limitation applies to the entire promised registry: NWS/ECMWF/weather; CDC respiratory/FluSight/NWSS and Texas/local surveillance; WHO/BEACON; PubMed/PMC/terminologies; AirNow/AQS/CAMS/FIRMS; USGS/rain/flood/coastal/HAB; vector/animal/migration sources; EIA/EPA/TCEQ/power/data-center/industrial inventory; OSHA/FARS/BLS/trauma; toxicology/envenomation; population/vulnerability/access; and gated local EMS/ED/outcome/MME/research systems. No endpoint availability, commercial-use terms, provider cadence or current source health is invented. Missing rights/runtime/admission is recorded rather than calling an unimplemented source live.

## All-scope and release gate census

The machine backlog still has86 unique items mapped exactly once across12 packages:13verified,7in_progress,66not_started,0accepted. A verified item is a bounded engineering/test status, not clinical/release acceptance; no complete package is accepted. The [machine audit matrix](2026-11-25-verification-results.json) preserves every original ID/dependency/acceptance verbatim and records all86 as unaccepted without modifying the backlog.

| Package | State and unavailable full-scope gate |
| --- | --- |
| P01 execution/preservation | 3verified/4in_progress; complete original-ledger/preservation inventory and full runnable authorized runtime/browser acceptance missing |
| P02 trust/retrieval/policy | 10verified/2in_progress/2not_started; full cache/vector/SSE/session/purpose/consent isolation and evaluated model/source-use policy missing; historical real identity/outcome gates separate |
| P03 world ontology | 1in_progress/4not_started; persistent source/version/spatial/event/correction and unified evidence query/replay missing |
| P04 durable ingestion | 6not_started; rights admission, jobs/leases/checkpoints/snapshots/drift/health/corrections and permitted live probes missing |
| P05 Place | 5not_started; clinician region briefing, evidence navigation and integrated patient/case flow not accepted |
| P06 rare/difficult cases | 9not_started; lifetime phenotype/exposure/travel/evidence/contradiction/matching/reviewer and first-presentation benchmark not accepted |
| P07 AI/network/outcomes | 6not_started; authorized ontology tools, claim entailment, independent cross-case patterns, governed collaboration/outcomes not accepted |
| P08 forecasting/Earth | 6not_started; available-at/revision/geographic/rolling-origin/interval/baseline evaluation and workflow admission missing |
| P09 environment/industry | 8not_started; operational industrial/power/data-center/pathway, weather/air/water/vector/animal/envenomation/trauma source/content gates missing |
| P10 enterprise | 7not_started; preserved synthetic implementations do not establish full real connector/federation/writeback/research/enterprise acceptance |
| P11 trajectories | 5not_started; independent Copilot boundary full integration/clinical trajectory intended-use gates unavailable; research-only retained |
| P12 assurance/release | 8not_started; REL-01–08 unaccepted: hosting/security; real end-to-end/browser; privacy/accessibility; load/restore/rollback; clinical pilot; named approvals; canary; full-scope final acceptance |

REL-09 packaging is recorded verified under P01, but its blocker still includes independent review and full packaged startup with PostGIS plus pgvector. Component DB jobs and relocated artifact proof do not silently satisfy that combined-runtime gate. No measured SLO/load, full disaster restore, prospective pilot, security/privacy/accessibility acceptance, canary or production authorization was supplied by this audit.

Original owner gates OWN-001–012 remain **unverified by this audit**, not silently approved: identity/provisioning; PostgreSQL/PostGIS/pgvector/backup; de-identification standard; malware/extraction services; model/embedding BAA or permitted hosting path; consent/purpose/legal basis; licensed terminology/payer policies; public-health partners; real credential verification; EHR/ePCR/writeback access; actual outcome capture/confirmation; research governance. Evidence ownership remains with owner/runtime administrators, source/data stewards/partners and named independent/security/clinical reviewers. Their existence cannot be inferred from synthetic configuration.

Fresh reviews endpoint returned[]; branch-protection read returned403. These are separate from engineering CI and never waive review. Draft PR remains open and unmerged. No production activation authorization appears in the current backlog; clinical trajectories remain research-only.

## Five-capability and daily throughput reassessment

Independently refreshed all five cited CI runs and each job/step: every expected implementation SHA matched the actual run head, five jobs/all steps success for each. The machine census and12-package coverage match the writer's reassessment. First-to-fifth success interval independently calculates86114seconds (23h55m14s). The first capability was November24 local evening; four bounded capabilities fall on November25, not five new day-of-audit completed roadmap tasks.

Confirm the five bounded changes: historical reconciliation dry-run; full-input/rejection transport; synthetic world draft preflight; minimum manual admission/ID compatibility; atomic manual batches. Qualify them as prerequisite capabilities, not accepted parent items or full world/rare/clinical/ingestion workflows. Re-running these suites tonight adds **zero new capability credits**.

Confirm the writer's forecast limitation: recorded lease intervals673/1295/474seconds omit earlier inspection/setup and independent/external/clinical gates; first two durations are unknown. No accepted package velocity, prospective clinical/source gate delay or sustained full-time engineering capacity is measured. The subjective47–85engineer-week/approximately November2027 scenario remains conditional and unvalidated; it cannot become a promised automation-only launch date. December3 full-scope launch is unsupported. Next reassessment remains at10total bounded capabilities or earlier on material gate/capacity evidence; no scope, pilot or validation reduction is approved.

## Precise next priorities and handoff

1. Engineering: repair AUDIT-20261125-PROV-01 under the already recorded BASE-01 source/policy baseline; retain unknown source/publication and separate event/publication/ingestion times, review conflicting fields, add actual callback/UI tests and a safe historical review plan. Do not treat a declared label as verified source rights.
2. Engineering: finish BASE-01/03 policy/model/preservation prerequisites; full TRUST-07/08 admission/purpose/cache/vector/SSE scope and evaluated model/version behavior, without deleting broad dependencies. Advance persistent world/source/version/correction and rights-approved durable ingestion/Place-to-case/rare evidence once prerequisite criteria allow.
3. Owner/runtime administrator: provide authorized synthetic/staging service/IdP/nonprivileged DB/browser execution access for REL-02/03/04 and full integration; no production endpoint is requested or probed here.
4. Source/data stewards and clinical/independent reviewers: record actual source rights/coverage/endpoint evidence, outcome/credential authority, entailment/retrieval/forecast evaluation thresholds, pilot and named release reviews. These decisions cannot be fabricated by code or CI.

No scope completion/authorization stop condition is met. Existing delivery/audit tasks remain active. No app/backlog mutation, real PHI, paid resource, source import, external notification, agreement, restricted export, production write, merge or clinical activation occurred.
