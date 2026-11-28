# Cortexa Atlas independent verification and ingestion audit — 2026-11-27

Role: separate verifier, not application writer. Date is America/Chicago; evening verification runs on November 28 UTC. No application/backlog mutation, clinical activation, production write, external notification, paid resource or real PHI.

## Verdict

Confirm the writer's four bounded daily objectives against their recorded prework and actual code/API/UI/SQL evidence. Qualify every claim of broader acceptance. Current full-scope readiness is **NO-GO**: all 86 original items and 12 packages remain in scope; 13 items verified, 7 in progress, 66 not started, 0 accepted; 0 packages accepted. December 3, 2026 is an infeasible full-scope launch target under demonstrated capacity and outstanding gates, not release authorization. Publish the formal dated decision on December 3 and continue afterwards.

A new reproducible admission-fit limitation is recorded below. Existing global source/clinical non-admission remains intact; no current authorization bypass or clinical leak was demonstrated. No other material regression was reproduced in the examined bounded paths.

## Fresh authoritative baseline and isolation

- Atlas main: `9642dbbeb7831a04f685e253a9df99e001485f42`.
- Tested integration head: `3002ed1e3f15294f032c295db9068405145685e2`, branch `agent/atlas-delivery-20261107`; tree `910e9e00481c45012dac5ed76ec9b0ae5fbd8bdd`.
- Sole open [PR #7](https://github.com/Mrperkins/Cortexa_Atlas_v1/pull/7) remains draft; no reviews. Rulesets returned an empty list. Main branch-protection read returned HTTP 403, Resource not accessible by integration: unknown protection is not waived.
- Durable writer lease was null. No lease acquired or integration ref changed by this verifier.
- Copilot main: `3742cb862f636a8818e386775de4bd58c581447d`; separate roadmap read, repository untouched.
- Freshly read runbook, machine backlog, master directive, ontology, implementation plan, original gap ledger, capability contract, November 24 execution plan, newest writer runs and prior independent audit. Master Library plan libfile_57e61d1d40d881918007e20e22d1b619 read completely (360 lines).
- No applicable AGENTS instructions found in current tree/ancestors. All 413 remote blobs inventoried; 383 text blobs materialized and Git-blob-hash verified before and after tests. Thirty PNG/DOCX assets remain remote; not browser-verified. Reused local bytes only after matching fresh remote Git hashes.
- Compared every original ID/status/dependency/acceptance tuple against prior-day c410813f159709ff4afd3c9533a18d2df9b26a5f: unchanged. The companion JSON preserves all 86 tuples and maps each exactly once to 12 packages.
- Shell `git ls-remote` failed exit128 because username authentication was unavailable. Authenticated connector reads and isolated audit-branch writes are available.

## Exact-head CI inspected

[Current run 46098258970](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46098258970) belongs to the exact tested head. All five jobs and every reported step succeeded, with decoded logs inspected. PR merge commit aeb3bd9282c942f06733f2ac2b55958e55c76203 has the same tree. No old-head, pending or skipped check was credited.

| Job | Job ID | Observed result |
| --- | --- | --- |
| proofs | [140834566437](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46098258970/job/140834566437) | success; every step success |
| embedding-postgres | [140834618992](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46098258970/job/140834618992) | success; every step success |
| typed-contracts | [140834618996](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46098258970/job/140834618996) | success; every step success |
| wave2-postgis | [140834619026](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46098258970/job/140834619026) | success; every step success |
| wave3-postgres | [140834619044](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46098258970/job/140834619044) | success; every step success |

Evidence includes actual disposable PostgreSQL/pgvector/PostGIS tests, forced RLS and reused/foreign sessions, SQL owner WHERE protection, correction visibility, event/outbox atomicity, CAS/replay/concurrency/rollback, registry locking/drift/withdrawal, and source declaration/world-reference integration. Typed contracts exercise registered middleware/HTTP, QueryClient and SSR; SSR is not a real-browser pass. Proofs report 59 capability tokens across 69 files, not 59 release approvals. Wave3 checks 21 RLS tables, governance/revocation and sanitized LISTEN/NOTIFY delivery. Normal build/typecheck/migration packaging passed remotely.

Historical failures were inspected and are not counted as passes:
- [46013618914](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46013618914), head 7733b9ac4f6fb4ccbb9329eed2cb45b9e1af4040: typed-contracts stream terminal assertion saw ping before session:expired. Replacement test accumulates terminal event and EOF while preserving expiry denial; corrected morning exact head passed.
- [46047184097](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46047184097), head ae374ba0f9ef910ad18a7b147b6c45c893dfe5ad: wave2 world ledger readback failed world_draft_history_not_ready. Raw Drizzle timestamptz normalization was corrected; strengthened noon exact head passed.

## Actual local commands and limits

Fresh `npm ci --ignore-scripts --no-audit --no-fund` succeeded. Local Node24.22.3 differs from CI Node22/npm10.9.4. The following 33 commands were actually run: 30 exited0, three explicit environment/nonzero outcomes. Times are command wall seconds, not engineering effort. Audit reproduction below is an additional command.

| Command | Exit | Seconds |
| --- | --- | --- |
| `npm run check` | 0 | 9.81 |
| `npm run test:safety` | 0 | 2.69 |
| `npm run test:ddx-embedding-handlers` | 0 | 0.86 |
| `npm run test:retrieval-ui` | 0 | 0.3 |
| `node --experimental-strip-types scripts/verify-ddx-stream-lifecycle.mjs` | 0 | 0.37 |
| `node --experimental-strip-types scripts/verify-audited-trust.mjs` | 0 | 0.93 |
| `node --experimental-strip-types scripts/verify-reputation-time.mjs` | 0 | 0.49 |
| `node --import tsx scripts/verify-outcome-attribution.mjs` | 0 | 1.19 |
| `node --import tsx scripts/verify-clinician-actor-links.mjs` | 0 | 1.05 |
| `node --import tsx scripts/verify-contribution-usefulness.mjs` | 0 | 1.29 |
| `node --import tsx scripts/verify-reputation-reconciliation.mjs` | 0 | 1.17 |
| `node --experimental-strip-types scripts/verify-embedding-corpus.mjs` | 0 | 0.64 |
| `node --import tsx scripts/verify-world-evidence.mjs` | 0 | 0.78 |
| `node --import tsx scripts/verify-world-drafts.mjs` | 0 | 1.63 |
| `node --import tsx scripts/verify-world-references.mjs` | 0 | 1.5 |
| `node --import tsx scripts/verify-source-manifests.mjs` | 0 | 1.34 |
| `node --import tsx scripts/verify-source-import.mjs` | 0 | 0.84 |
| `node --import tsx scripts/verify-source-provenance.mjs` | 0 | 0.77 |
| `node --import tsx scripts/verify-model-policy.mjs` | 0 | 0.94 |
| `node --import tsx scripts/verify-realtime-policy.mjs` | 0 | 0.85 |
| `node --import tsx scripts/verify-realtime-http.mjs` | 0 | 1.97 |
| `node --import tsx scripts/verify-legacy-archive.mjs` | 0 | 1.74 |
| `node --import tsx scripts/verify-legacy-derived.mjs` | 0 | 1.61 |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-startup-repro.mjs` | 0 | 0.36 |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-retrieval-repro.mjs` | 0 | 0.39 |
| `npm run test:command:contracts` | 0 | 0.26 |
| `npm run test:wave2` | 0 | 0.24 |
| `npm run test:wave3` | 0 | 0.24 |
| `npm run build` | 1 | 0.31 |
| `node --import tsx script/build.ts` | 0 | 4.67 |
| `node --experimental-strip-types scripts/verify-packaged-migrations.mjs` | 0 | 0.12 |
| `node --experimental-strip-types scripts/verify-source-manifests-postgres.mjs` | 1 | 0.6 |
| `chromium --version` | 127 | 0 |

Nonzero interpretation:
- Normal npm build launcher: `Error: listen EPERM: operation not permitted /tmp/tsx-1000/811.pipe`; direct `node --import tsx script/build.ts` succeeded. Remote normal launcher also passed.
- Source-manifest PostgreSQL script: line12 rejected missing explicit disposable flag (`undefined !== 'true'`) before any database connection. No DATABASE_URL, psql or Docker available. This is unavailable local SQL verification, not an application SQL regression or a local pass. Real disposable SQL evidence comes from exact-head CI.
- Chromium executable absent. No configured staging/test base URL. No real-browser, combined productionlike runtime, real IdP/session, load, restore, prospective pilot or clinical acceptance was claimed.

## Daily objective versus behavior

Full original prework, expected behavior, surfaces, required tests, rollback and definition of done are preserved verbatim in the JSON.

| Recorded objective | Verified code/test head | Exact-head run | Assessment |
| --- | --- | --- | --- |
| BASE-01.derived_cache_policy_baseline | `1068b1bcbb6a76fd1662465f55703a9d2e412cd7` | [46014116380](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46014116380) | Confirm bounded objective; qualify full-scope acceptance |
| BASE-01.world_storage_policy_baseline | `150688dc2e5e8e912cd66d1a3c6cb3842a1ec218` | [46047841788](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46047841788) | Confirm bounded objective; qualify full-scope acceptance |
| BASE-01.world_reference_policy_baseline | `742d70f32bb79b7c7ff160a8c6417bbe3396ae89` | [46074925169](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46074925169) | Confirm bounded objective; qualify full-scope acceptance |
| BASE-01.source_manifest_version_baseline | `dffbbb25f2e5ccce2e03677c43fd0e701a199a0b` | [46097974808](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46097974808) | Confirm bounded objective; qualify full-scope acceptance |

1. Derived/cache policy: actual eight derivative methods require resolved scoped access; retired global/materialized/stale success as authority, fresh scoped SQL or unavailable, client clears failed data/time. Correction, RLS, reused sessions, owner SQL and preserved aliases/events tested. This repairs the prior CACHE finding; repeated audit proofs earn no new implementation credit.
2. World storage: only server-generated ten-record synthetic snapshots; immutable scoped versions/history, replay/CAS/outbox/rollback and nonclinical UI. No arbitrary patient/publisher data and no full operational world ledger admission.
3. World references: pinned snapshot edges and repeatable read-only source/region/synthetic deidentified case registry metadata; missing/wrong-kind/cycle/time/coverage/use diagnostics and patient exclusion. Matching IDs do not establish immutable real evidence, rights, geometry, entailment or patient eligibility.
4. Source declarations: immutable unreviewed versioned declarations/withdrawal, content/actor/request/registry fingerprints, atomic event/outbox writer, FOR SHARE registry locking, removal/replay/RLS and UI diagnostics. No fetch, rights approval or clinical publication. No new physical DDL; existing append-only migrations reused.

Lease-to-recorded-verification intervals were approximately 1,024 / 835 / 553 / 1,027 seconds. They are observed session intervals, not full-time work measurements or accepted-package velocity.

## Finding AUDIT-20261127-DECL-FIT-01

Classification: unimplemented admission fit, not current clinical authorization bypass.

Actual resolver `server/command/world-references.ts:80` matches an unreviewed declaration's publisher version/requested uses without checking declaration-to-record evidence kind, geographic coverage/precision or required parser/field/time/unit semantics.

Reproduction: `node --import tsx docs/atlas-command/runs/2026-11-27-verification-declaration-fit-repro.mjs` (exit0, limitation reproduced). It executes the actual current resolver and schema with explicit synthetic registry/declaration fakes, consistent registry pin and computed manifest hash; it does not claim SQL/rights approval. An observed county record in SYN-REGION is paired with a forecast/state declaration in SYN-OTHER-REGION and null required mappings. Result remains `declaration_match_unreviewed`, with only `immutable_source_manifest_unavailable` and `declaration_version_only_rights_unreviewed` reasons.

`sourceAdmissionAllowed=false`, `clinicalUseAllowed=false`, `referencesFullyResolved=false`. A diagnostic version/use match must not be interpreted as full evidentiary fit. This does not contradict the narrowly recorded version/use objective. Follow up under BASE-01.source_normalization_policy_baseline and original WORLD/INGEST acceptance; retain the global block and reject/diagnose these mismatches before any publication/admission.

## Ingestion and evidentiary audit

Actual publisher jobs run **0**, fetch attempts **0**, public records imported **0**, live model calls **0**. No rights-approved supported live development/staging worker/interface or identity was available. Existing synthetic connector rejects productionlike deployment; unreviewed declaration endpoints do not authorize a feed. Legacy scheduled intervals being off does not prove the corpus static: manual source import exists. No ad-hoc importer or unimplemented live source was called.

Operational leases/checkpoints, freshness/lag, rejected/dead-letter totals, schema drift, raw snapshots, correction/retraction propagation, source independence and actual license/coverage evidence are **unavailable/unknown**, not zero, healthy or fresh. Synthetic fixtures test denial, provenance, drift, replay, correction and withdrawal semantics; they are not live synchronization evidence. No refresh cadence is supplied by this audit; durable in-app workers must own it.

Source-backed cards and rare-case evidence still need claim-span entailment, publication/event/ingestion time, precise geographic/temporal fit, independent origins and permitted intended use. Registry IDs and matching version strings are insufficient. Synthetic non-admission and deidentified case reference guards do not verify a real Place-to-patient journey, lifetime/travel/occupation/family evidence, licensed terminology, rare-disease calibration, case collaboration/outcomes or correction/retraction through clinician cards.

## All-scope gate matrix

Status counts are machine-backlog states, not estimates of percentage completion. Existing synthetic modules remain preserved. No acceptance criterion was rewritten.

| Package | Current states | Failed/unavailable full-scope acceptance |
| --- | --- | --- |
| P01: Execution foundation and preserved-capability baseline | {"in_progress":4,"verified":3} | Full original BASE/AUTH/PRES characterization; authorized combined runtime, browser startup/session and independent preservation acceptance. |
| P02: Remaining trust, retrieval and governed legacy admission | {"verified":10,"in_progress":2,"not_started":2} | Canonical patient/encounter/consent/object/service/job/export/session policy, evaluated model/tokenizer/index/source-use admission and historical reconciliation with real identity/outcome evidence. Derived/cache repair is bounded. |
| P03: Physical-world ontology, migrations and source corrections | {"in_progress":1,"not_started":4} | Full world graph/action contracts, immutable approved source/boundary/case bindings, spatial/source-uniqueness migrations, correction/retraction propagation, governed queries and integrated replay. |
| P04: Durable rights-aware ingestion and first live sources | {"not_started":6} | INGEST-01–06: rights-reviewed adapters and manifests, durable leases/checkpoints/cadence/rate budget/raw snapshots, actual live synchronizations, freshness/lag/coverage, drift/rejections/dead letters/independence/correction drills. |
| P05: Clinician Place briefing and complete navigation | {"not_started":5} | PLACE-01–05: complete source-backed clinician Place cards/evidence drill-through, comparisons/navigation/offline/revocation and integrated Place-to-case tasks. |
| P06: Rare/difficult-case evidence integrated with place and lifetime history | {"not_started":9} | RARE-01–09: lifetime/phenotype/family/travel/occupation/exposure capsule, licensed terminology and source spans, hybrid retrieval/calibration, first-presentation/location-neutral inherited/imported rare-disease evaluation and reviewed case journey. |
| P07: Governed AI tools, cross-case patterns, collaboration and outcomes | {"not_started":6} | AI-01/02, NET-01–04: authorized ontology tools, claim-span entailment and injection containment, independent cross-case signals, collaboration/actions/outcomes/reanalysis and governed learning. |
| P08: Population/environment forecasts and Earth/vector models | {"not_started":6} | FORE-01–06: target/geography-matched operational forecasts, publication-delay/revision-aware rolling origins, holdouts/WIS or CRPS/coverage/baselines and weather/Earth/vector challenger admission. |
| P09: Environmental, vector, envenomation, industrial and trauma intelligence | {"not_started":8} | ENV-01–05, IND-01–03: operational weather/air/water/vector/wildlife/envenomation/industrial/power/data-center/trauma evidence, exposure pathways, measured-versus-permit/habitat semantics and clinical reviews. |
| P10: Preserved enterprise, longitudinal and operational breadth | {"not_started":7} | ENTER-01–07: preserved synthetic longitudinal/enterprise modules require real clinical/capacity/outcome/connectors, partners, federation/research/writeback/denial and operational acceptance. |
| P11: Trajectory research and independent Copilot boundary | {"not_started":5} | PT-01–05 and original PT-0–8: complete trajectory research/replay/fault paths and independent Copilot boundary; separate intended-use/clinical/regulatory authorization before any patient-specific activation. |
| P12: Production assurance, pilot, release and full-scope acceptance | {"not_started":8} | REL-01–08: approved staging/security services, full API/browser, security/privacy/accessibility, representative load/backup/restore/rollback, prospective clinician pilot, named approvals, canary and full-scope acceptance. REL-09 packaging is not full startup/runtime certification. |

REL-01–08 remain unavailable/unaccepted; REL-09 migration packaging is bounded evidence, not full startup certification. OWN-001–012 owner-gate records are not verified approvals. Separate blockers:
- Writer: remaining canonical resource/use policy, declaration-locked normalization, world migrations/corrections, rights-admitted durable ingestion and integrated Place/case implementation.
- Runtime/security owner: approved staging, real identity/service credentials, combined-runtime/browser, security/load/backup/restore and operational evidence.
- Source/legal stewards: immutable approved versions, rights/license/intended-use/retention/rate limits, real coverage and independence evidence; source-specific approved adapters.
- Clinical/partner reviewers and owner: intended-use/evidence review, prospective pilot, independent reviews and explicit production authorization. Unknown named assignee/turnaround is not an approval.

## Capacity and handoff

The counter is13 bounded verified capabilities; this audit adds0. Required five-capability review at10 was freshly read and all five underlying exact-head runs independently checked (see JSON). Next review at15 is **not yet due**. No measured full-package throughput or external gate turnaround supports a completion date. The subjective 47–85 full-time engineer-week range and approximately November2027 aggressive scenario remain conditional on one experienced full-time engineer using AI, working staging and timely external decisions. Four spaced sessions do not establish that capacity; no automation-only date or continuous background delivery is promised.

Next ready objective: **BASE-01.source_normalization_policy_baseline**. Deterministic declaration/version-locked fixture normalization and rejection preview must bind exact declaration event/hash/parser, external record/version, event/publication/ingestion times, units, geography and requested use; reject missing/mismatched semantics and schema drift. Preserve original dependencies/acceptance and keep unreviewed declarations unable to fetch/publish. Do not repeat completed ledger/reference/trust slices for new credit.

Daily substantial-progress objective: confirmed for four bounded capabilities; full-scope acceptance remains incomplete. Continue engineering and independent verification. Both stored Atlas automations remain enabled: full completion and recorded production authorization prerequisites are absent.

## Durable audit checkpoint

This report, machine-readable evidence and standalone reproduction belong only on `audit/atlas-verification-20261127-night`, based on tested application head. The source-backed app, backlog, original gap ledger and active integration PR remain untouched by the verifier. See `2026-11-27-verification-results.json` for every original backlog ID and actual command/run mapping.
