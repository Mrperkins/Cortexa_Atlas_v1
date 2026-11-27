# Cortexa Atlas independent verification and ingestion audit — November 26, 2026

Run `atlas-verification-20261126-night`. Tested application SHA `c410813f159709ff4afd3c9533a18d2df9b26a5f`; verification/ingestion-audit role only. No application code, machine backlog, integration branch, production data, review policy or activation state changed.

## Verdict

Confirm the day's four bounded engineering capabilities against their recorded objectives, actual current behavior and exact implementation CI. Qualify every claim as prerequisite engineering rather than accepted full-scope delivery: all86 parent items retain their prior status/dependencies/acceptance, no item/package is accepted, and supported live-source ingestion remains unavailable. Reproduce the remaining derived aggregate/cache boundary as AUDIT-20261126-CACHE-01; this aligns with the writer's recorded next item rather than contradicting its explicit14-method coverage limit. Full-scope production readiness is a **no-go on current November26 evidence**; December3 remains the future formal decision, not authorization or a reason to reduce scope/validation.

## Fresh state and audit isolation

- Atlas main `9642dbbeb7831a04f685e253a9df99e001485f42`; integration `agent/atlas-delivery-20261107` at `c410813f159709ff4afd3c9533a18d2df9b26a5f`; sole open [draft PR7](https://github.com/Mrperkins/Cortexa_Atlas_v1/pull/7). Writer lease null; last durable engineering run is the November26 evening archive boundary, implementation `07ef63b1758d5fe5299513bece05dd0984eb2221`. Copilot main `3742cb862f636a8818e386775de4bd58c581447d`, untouched.
- Read current master plan via its supplied persistent identity; fresh remote runbook/backlog/directive/ontology/implementation/gap/capability/full-scope execution documents, four day-of-audit run records, newest independent audit at f5d1020 and first-five reassessment. Historical baseline paragraphs/appendix are not current state. Remote tree/ancestor checks found no applicable AGENTS instructions.
- Fresh tree has390 blobs. A new audit snapshot contains360 text blobs, each matched to the fresh remote Git blob hash;242 unchanged bytes were reused only after hash verification and118 text files fetched. Thirty PNG/DOCX assets were not materialized; no complete local binary checkout is claimed. Remote CI used the repository checkout. Shell git ls-remote freshly failed128 (username unavailable); authenticated connector reads/docs-only writes work.
- Independent artifacts use a separate audit branch, not the writer's application/backlog files. New audit reproduction is a test of actual functions over a disposable synthetic loopback server with explicit fakes, not a public-source importer or app-code fix.

## Exact-head CI independently inspected

[Final CI45929972982](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45929972982) names `c410813f159709ff4afd3c9533a18d2df9b26a5f` exactly: all five jobs and every step completed successfully. Fresh job details and decoded logs were independently inspected. No pending, skipped or older-head check is counted as a pass. CI checks the PR merge checkout; its Git tree `edb139b08a802057ac7a68167da5cd02bee64aa2` equals the actual integration-head tree. These jobs were inspected, not remotely rerun by this audit.

| Job | Job ID | Executed evidence |
| --- | --- | --- |
| proofs | 140280096385 | Truth/security/governance/upload/Command/capability preservation;56 capability IDs across60 source files, not56 release approvals |
| typed-contracts | 140280142557 | Actual callback/SSR and signed auth/real loopback HTTP, QueryClient/controller fixtures; full tsc, normal build, relocated/missing/tampered/history/rollback package tests |
| embedding-postgres | 140280142568 | Real pgvector/key migration/atomic imports/provenance;14 actual case/study/alert/profile queries, text/vector/edge/linked summary isolation and admin-only totals; forced RLS/NOSUPERUSER/NOBYPASSRLS, wrong/reused session and owner-WHERE defense |
| wave2-postgis | 140280142537 | Checked PostGIS/index/RLS; generated alert replay/review; historical dry-run, outcome/actor/usefulness source correction/withdrawal/replay |
| wave3-postgres | 140280142529 | Checked governance/21 forced-RLS tables, real identity/membership/intersections/revocations, model-readiness denial/outage/reuse, actual LISTEN/NOTIFY into sanitized realtime hub |

The two evening failures are preserved and independently confirmed: [89382ea / CI45929213035](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45929213035) failed new archive SQL because `id=ANY(($3,$4))` is not an array; [6aebd73 / CI45929490286](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45929490286) failed preserved realtime credential revocation with Missing expected rejection. Current code uses typed IN and database statement-time effective/expiry revocation predicates. Original assertions plus deterministic earlier-application-clock/current/future/expired revocation cases remain and pass on replacement07ef63b and finalc410813. This does not prove instantaneous existing-session revocation or real IdP/browser acceptance. Expected negative constraint/RLS ERROR log lines in successful SQL jobs are not failing jobs.

## Actual local execution

Locked npm ci exit0 (475 packages). Local Node24.22.3/npm11.19.1 differs from CI Node22/npm10.9.4; no version-equivalence claim. The following commands actually ran in the hash-verified audit snapshot; seconds are observed command durations, not engineering effort or feature throughput.

| Command | Exit | Seconds |
| --- | --- | --- |
| `npm run check` | 0 | 11.2 |
| `npm run test:safety` | 0 | 3.68 |
| `npm run test:ddx-embedding-handlers` | 0 | 1.2 |
| `node --import tsx scripts/verify-legacy-archive.mjs` | 0 | 2.01 |
| `node --import tsx scripts/verify-realtime-policy.mjs` | 0 | 0.94 |
| `node --import tsx scripts/verify-realtime-http.mjs` | 0 | 2.76 |
| `node --import tsx scripts/verify-model-policy.mjs` | 0 | 0.9 |
| `node --import tsx scripts/verify-source-provenance.mjs` | 0 | 0.78 |
| `node --import tsx scripts/verify-source-import.mjs` | 0 | 0.88 |
| `node --import tsx scripts/verify-world-evidence.mjs` | 0 | 0.94 |
| `node --import tsx scripts/verify-reputation-reconciliation.mjs` | 0 | 1.35 |
| `node --import tsx scripts/verify-outcome-attribution.mjs` | 0 | 1.26 |
| `node --import tsx scripts/verify-clinician-actor-links.mjs` | 0 | 1.22 |
| `node --import tsx scripts/verify-contribution-usefulness.mjs` | 0 | 1.24 |
| `node --import tsx scripts/verify-audited-trust.mjs` | 0 | 1.5 |
| `node --experimental-strip-types scripts/verify-ddx-stream-lifecycle.mjs` | 0 | 0.4 |
| `node --experimental-strip-types scripts/verify-embedding-corpus.mjs` | 0 | 0.71 |

Additional actual commands: normal `npm run build` exit1 due tsx Unix-socket listen EPERM; alternative `node --import tsx script/build.ts` exit0; `node --experimental-strip-types scripts/verify-packaged-migrations.mjs` exit0. Bundle-size/PostCSS warnings remain. `chromium --version` exit127 (command unavailable). Existing `node --import tsx scripts/verify-legacy-archive-postgres.mjs` exit1 with Explicit disposable legacy archive database required before DB connection. DATABASE_URL/staging/test URLs and explicit disposable flags absent; psql/Docker absent. Local SQL/browser E2E acceptance is unavailable, not passed. Actual signed HTTP/SSE tests above bind loopback and use fake identity/consent/audit/database stores; actual SQL evidence is remote CI. Broad e2e-smoke was not run against a guessed host or unauthorized federation/export environment.

## Recorded daily objectives versus observed work

| Bounded objective | Exact implementation | Independently refreshed CI | Assessment |
| --- | --- | --- | --- |
| BASE-01.manual_source_provenance | `d638512ffc61972531ce3d46bcf666d0aa9eb169` | [CI45836411127](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45836411127) | Confirm bounded objective; qualify full acceptance |
| BASE-01.model_policy_baseline | `da148291d0145721252a2850aed843e3acc16e79` | [CI45875844026](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45875844026) | Confirm bounded objective; qualify full acceptance |
| BASE-01.policy_isolation_baseline | `5c4de394eacb236d8859efc635493bdf32a763ed` | [CI45904318476](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45904318476) | Confirm bounded objective; qualify full acceptance |
| BASE-01.legacy_case_policy_baseline | `07ef63b1758d5fe5299513bece05dd0984eb2221` | [CI45929765759](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45929765759) | Confirm bounded objective; qualify full acceptance |

- Source provenance: actual import/extraction/DTO/UI fixtures retain unknown publisher/publication, calendar precision/conflicts and distinct case/import times; checked nullable0009/atomic/RLS/replay tests pass. Close prior AUDIT-20261125-PROV-01 **for newly implemented paths only**. No historical corpus inspection/backfill, actual publisher verification or rights approval occurred; original source/preservation/rare acceptance remains open.
- Model policy: actual dispatch paths deny staging/production/invalid configuration before provider I/O; fixed model/index identity unchanged; synthetic same-name approved-stage rows do not approve providers. Diagnostic read is scoped, bounded and read-only with failed/empty/malformed semantics. Development compatibility remains explicitly unadmitted. Full evaluated registry bindings/tokenizer limits/source-use/PHI rights and clinical evaluation remain open.
- Identity/realtime: disjoint nonempty scope intersections deny rather than become unrestricted; canonical deployment checks and immutable context constrain purpose/permission-scoped invalidation hints, bounded credential lifetime and reconnect. Actual signed HTTP and real SQL/listener tests pass. No raw case facts are streamed; existing-session revocation is bounded up to60seconds, not instantaneous. Real native EventSource cannot supply the current Bearer header; actual IdP/session integration remains unresolved.
- Legacy archive:14 current domain/query methods deny unresolved constrained subjects/role/purpose/expiry and use explicit SQL scope plus forced RLS; linked cases/edges/profile samples and source-admin totals tested. Actual request cache clears failed case/study/alert/profile payloads/timestamps with unavailable notice. Narrative-only difficult-case behavior remains while archive grounding is unavailable. This is not full canonical patient/encounter/consent/public-knowledge entitlement, generalized cache/export policy or clinical admission. Domain warning diagnostics do not substitute for complete durable object-denial audit; legacy SC profile identity remains a separate gate.

The original86 IDs/status/dependency/acceptance tuples were compared against fresh prior-day2948c91 remote backlog and are unchanged. Scope was not silently reduced. No broad TRUST-07/08 or BASE acceptance is granted by this audit. Four coherent bounded new capabilities are supported today; repairs/UI/tests within one capability are not additional credits. Audit reruns add zero implementation credits.

## Reproduced remaining issue — AUDIT-20261126-CACHE-01

Engineering targets BASE-01.derived_cache_policy_baseline, BASE-03/04, TRUST-07; original AUTH-003/004/006/009, PRES-013 and REL-02/03. Existing unresolved derived-boundary/currentness issue, not a new regression attributed to the14-method repair. Do not activate affected clinical/aggregate paths before policy/privacy/freshness acceptance.

[storage.ts#L1196](https://github.com/Mrperkins/Cortexa_Atlas_v1/blob/c410813f159709ff4afd3c9533a18d2df9b26a5f/server/storage.ts#L1196) uses one aggregate_stats_v3 key; lines1199–1205 return its payload before any subject-specific derivation validation. A future cache timestamp makes Date.now()-cachedAt negative and still passes the five-minute TTL test. [routes.ts#L1986](https://github.com/Mrperkins/Cortexa_Atlas_v1/blob/c410813f159709ff4afd3c9533a18d2df9b26a5f/server/routes.ts#L1986) invokes it through broad atlas:read permission. [archive-cache.ts#L10](https://github.com/Mrperkins/Cortexa_Atlas_v1/blob/c410813f159709ff4afd3c9533a18d2df9b26a5f/client/src/lib/archive-cache.ts#L10) removes failed covered archive requests only; aggregate results are outside that matcher.

Reproduction command: `node --import tsx docs/atlas-command/runs/2026-11-26-verification-derived-cache-repro.mjs` (exit0 means reproduced defect, not passed invariant). It executes actual signed JWT/permission middleware, actual registered case-map/aggregate callbacks and actual storage/cache code through real loopback HTTP. Identity/consent/audit/KV/DB are explicit fakes; only fictional SYN values are used.

Observed:
1. Each of patient/facility/region/investigation-constrained signed requests gets403 for case map, yet200 with the same unsuppressed fictional one-count diagnosis aggregate.
2. All reads use exactly aggregate_stats_v3; no actor/purpose/resource fingerprint is checked on this cache-hit path. SQL reads0, so DB RLS cannot validate the cached derivation in this reproduction.
3. Cache timestamp24hours in the future is accepted.
4. Real QueryClient using actual app cache retains previous aggregate payload after a failed refresh.

This proves unresolved derived-cache admission/currentness and stale-data behavior. It is **not** proof of real cross-tenant/cross-patient production disclosure: aggregate access can intentionally differ from member access, but needs an explicit evaluated policy, provenance/authorized derivation, suppression and scope-aware cache contract. No real DB/source data was read. Writer already records aggregate/KV policy as the next item; current bounded claim is qualified, not falsely rejected. Retain this reproduction, decide permitted aggregate semantics, then cover scoped keys/query/RLS, allowed and denied audiences, schema/future/expiry, invalidation/revocation/recovery and client unavailable states. Do not blindly reuse case permissions where legitimate aggregate-only access is intended.

## World/rare/place evidence and source-health assessment

Fresh world preflight and rare-catalog/retrieval/outcome tests pass within their stated limits. assessWorldEvidence explicitly says structural/context-fit preflight, not authorization/entailment/causation/clinical validation. It tests event/publication/ingestion/as-of support, region membership, rights declarations, zero/missingness and case-ID matching. Briefing/card/exposure/forecast linked objects are excluded with linked_evidence_not_resolved and clinicalUseAllowed alwaysfalse. Safe exclusion is not the finished Place-to-patient journey.

No real claim-span entailment, geometry/pathway resolution, independent-source graph, lifetime travel/occupation/family/phenotype join, location-neutral inherited/imported rare-disease benchmark, reviewer-confirmed clinical outcome or calibrated forecast is established. Industrial permits/proximity cannot imply release/dose; habitat/migration cannot imply infection. Region-ID membership is not actual spatial transport validation. Preserve existing synthetic expertise/outcome/reconciliation behavior without treating it as real credentials, clinical truth or training authorization. RARE-01–09, PLACE-01–05, AI-01/02 and WORLD-02–05 remain unaccepted.

Publisher fetch attempts/jobs/records imported this audit: **0/0/0**; model calls0. No operational checkpoint/lag/rejection/dead-letter count was available; these are unknown, not zero/fresh. The actual connector implementation retains synthetic adapter admission and production-like denial; legacy startup intervals remain disabled, while manual import remains possible. No supported rights-approved live development/staging interface or service identity was available, so no ad-hoc importer or unimplemented live source was called. Deterministic source/import fixtures ran; they are not publisher health evidence.

| Source audit dimension | Actual limitation | Missing gates |
| --- | --- | --- |
| Job leases/checkpoints/cadence/rate limits | Synthetic mechanisms only; no operational admitted publisher worker exercised | INGEST-01/02 |
| Freshness/reporting lag/coverage | Current live as-of/last-success/lag unknown; not disease zero | INGEST-03/04/05, WORLD-03/04 |
| Rejections/dead letters/schema drift/restart | Fixture negatives pass; no operational counts/parser drift or publisher restart drill | INGEST-02/03/04/06 |
| License/endpoint/terms/service identity | Declared labels and fictional rights refs do not establish actual source/record permitted use | INGEST-01, TRUST-08, RARE-02/03 |
| Raw snapshots/source versions/independence | No permitted real raw snapshot/version/retention or shared-upstream graph audited | INGEST-03/06, NET-01 |
| Corrections/retractions/withdrawal | Synthetic outcome/reputation invalidation passes; no live source -> persistent world/card/retrieval propagation | WORLD-03/05, INGEST-06, RARE-02/06 |

Applies across the full registry: NWS/ECMWF/weather; CDC respiratory/FluSight/NWSS and Texas/local surveillance; WHO/BEACON; PubMed/PMC and HPO/MONDO/ORDO; AirNow/AQS/CAMS/FIRMS; USGS/rain/flood/coastal/HAB; insects/ticks/vector/wildlife/host movement; EIA/EPA/TCEQ/power plants/data centers/industrial assets; OSHA/FARS/BLS/trauma; reviewed envenomation; population/access/vulnerability; and gated local EMS/ED/outcome/MME/research sources. No feed's current rights, endpoint availability, cadence, import volume or local coverage is invented.

## Full-scope census and every release gate

The [machine audit matrix](2026-11-26-verification-results.json) retains all86 original IDs/dependencies/acceptance criteria verbatim and maps them once across12 packages. States:13verified,7in_progress,66not_started,0accepted; packages accepted0. This is not a percent of engineering effort or a claim that preserved synthetic modules have no code.

| Package | Recorded state | Unavailable full-scope acceptance |
| --- | --- | --- |
| P01 | 4 in_progress, 3 verified | Full original PRES/gap inventory, reproducible authorized combined runtime/browser and startup/restore acceptance remain open. |
| P02 | 10 verified, 2 in_progress, 2 not_started | Derived aggregate/KV/cache subject/currentness defect reproduced below; canonical consent/object/service/session and evaluated provider/tokenizer/index admission incomplete. Historical reconciliation remains a dry run. |
| P03 | 1 in_progress, 4 not_started | Ten draft/preflight types exist; persisted world/source/spatial objects, correction/retraction events, unified queries and integrated replay not accepted. |
| P04 | 6 not_started | No operational rights-approved publisher job/lease/checkpoint/raw snapshot/health/drift/correction path exercised or accepted. |
| P05 | 5 not_started | Full clinician Place sections, evidence drill-through, comparison/offline/revocation and Place-to-case workflow absent/unaccepted. |
| P06 | 9 not_started | Lifetime/phenotype/travel/occupation/exposure capsule, licensed terminology, source spans, calibrated hybrid retrieval and first-presentation/rare-context benchmark not accepted. |
| P07 | 6 not_started | Authorized ontology tools, claim entailment/injection controls, independent cross-case signals, full collaboration/actions/outcomes/learning not accepted. |
| P08 | 6 not_started | Target-matched operational forecasts, available-at/revision/rolling-origin/geographic validation, uncertainty and Earth/vector candidate admission not accepted. |
| P09 | 8 not_started | Operational weather/air/water/vector/animal/envenomation/industrial/power/data-center/trauma evidence, exposure pathways and clinical content reviews missing. |
| P10 | 7 not_started | Synthetic enterprise/longitudinal code is preserved; real clinical connectors, capacity, federation/research/writeback/denial/outcome partners not accepted. |
| P11 | 5 not_started | Trajectory research/Copilot full fault-path validation and intended-use gates remain; no clinical prediction activation. |
| P12 | 8 not_started | REL-01–08 open: staging/security services; full API/browser; security/privacy/accessibility; load/backup/restore/rollback; pilot; named approvals; canary; full-scope acceptance. |

REL-09 packaged-loader evidence is verified but full packaged startup with PostGIS+pgvector, independent review and runtime/restore acceptance remain open. No full SLO/load/abuse, disaster restore, real session/browser, adversarial privacy/SSRF/injection, accessibility, prospective crew pilot, canary or production authorization is supplied by green component CI. All original PRES-001–018 survive; a source-token inventory is not equivalent to full user-flow behavior.

All OWN-001–012 are unverified by this audit, not automatically denied/approved: identity/provisioning; PostgreSQL/PostGIS/pgvector/backup; approved de-identification; scanner/extraction; model/embedding permitted hosting/BAA; consent/purpose/legal basis; licensed terminology/payer data; public-health partners; clinician credentials; EHR/ePCR/writeback; receiving-facility outcome truth; research governance. Named owner/runtime administrators, data/source stewards/partners and independent/security/clinical reviewers own the respective evidence. Clinical activation and owner production authorization remain separate from engineering readiness.

Fresh PR reviews=[], protection API403 Resource not accessible by integration, rulesets=[]; none waives repository review. PR7 remains draft/unmerged. Copilot remains independent, patient trajectory research-only. No production writes/migration, paid resources, PHI, agreement, external notification, restricted export, deployment or clinical activation occurred.

## Capacity and next priorities

The first-five reassessment exists and was freshly read. All five cited implementation run heads and their five jobs/every step independently match successful CI; the four subsequent capability runs likewise match. Counter9 correctly includes four new November26 bounded capabilities; next required five-capability reassessment is10, not due because an audit reran tests. The four recorded lease-to-observed verification intervals798/1098/871/1950seconds omit setup/inspection, independent review, real source/clinical/runtime gates and cannot be treated as full-time effort. Accepted-package throughput and external gate turnaround remain unmeasured.

The evidence still cannot support promising approximately November2027 under current demonstrated automation capacity. It remains a conditional subjective47–85full-time-engineer-week scenario with working staging and timely reviewers/partners; no automation-only date is defensible. December3 full-scope launch remains infeasible under current evidence. No scope, pilot, validation or approval is reduced.

Next dependency-ready engineering: BASE-01.derived_cache_policy_baseline using the attached reproduction; include signal/tag/vector/ingestion aggregates and KV caches, canonical subject/use/privacy semantics, unavailable/stale/future/revoked states and actual query/HTTP/client/SQL tests. Then continue dependency-ready world persistence/corrections and rights-admitted durable ingestion alongside Place/rare-case evidence. Do not repeat completed synthetic reputation/source/SSE fixes as new capability delivery.

Owner/runtime: supply authorized synthetic staging/IdP/nonprivileged combined DB/browser capability for BASE-02/REL-01–04. Source/data stewards: actual manifest/rights/coverage/endpoint/service identity and permitted raw/correction evidence for INGEST and rare corpora. Independent/security/clinical reviewers: intended-use/retrieval/forecast/entailment thresholds, review and pilot evidence. Owner: eventual explicit production authorization. These are actionable gates, not instructions to fabricate a runtime or approvals.

No full-scope completion/authorization stop condition is met. Existing engineering and audit tasks remain active. This separate docs-only checkpoint adds audit evidence/reproduction, zero application capabilities and no application/backlog mutation.
