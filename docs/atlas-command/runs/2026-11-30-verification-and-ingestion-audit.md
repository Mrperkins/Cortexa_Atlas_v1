# Cortexa Atlas verification and ingestion audit — November 30, 2026

**Current full-scope readiness: NO-GO.** December 3 full-scope launch remains infeasible under the current scope, source, runtime, clinical, pilot and authorization evidence. Green CI does not establish production readiness. This is an independent verification checkpoint; application code, delivery backlog, gap ledger, integration branch and PR are unchanged by this audit.

Observed 2026-12-01T05:01:59.608731+00:00; local date November 30. Tested integration **69a53859343e06ef27d4080465f65b51d4a0520e**; main 9642dbbeb7831a04f685e253a9df99e001485f42; Copilot 3742cb862f636a8818e386775de4bd58c581447d, independent and unchanged. Sole open PR #7 is draft/unmerged; writer lease is null.

## Exact-head and source evidence

[CI 46560641606](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46560641606) is successful at the tested head: all five jobs and **every step** passed; no old-head, pending or skipped checks count as passed. PR merge 6bf5d98e72c35c2d7f97e42cd136e09c7fbdd993 and head share tree ca5f45d6a37f0cde9d83eb72629f4a01cf54921f. Actual typed and PostGIS job logs were inspected, including execution of the new boundary-pinned Place suites.

- [proofs, job 142346922186](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46560641606/job/142346922186): all 8 steps successful.
- [typed-contracts, job 142347249297](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46560641606/job/142347249297): all 12 steps successful.
- [wave3-postgres, job 142347249346](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46560641606/job/142347249346): all 11 steps successful.
- [embedding-postgres, job 142347249372](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46560641606/job/142347249372): all 12 steps successful.
- [wave2-postgis, job 142347249452](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46560641606/job/142347249452): all 17 steps successful.

Freshly read the full current master plan (Library file libfile_57e61d1d40d881918007e20e22d1b619, 360 lines), runbook, backlog, directive, ontology, implementation plan, original gap ledger, capability contract, November 24 full-scope execution plan, latest engineering report/JSON and previous audit 1dbe744e. No AGENTS in the remote tree or accessible ancestors. Fresh reviews/rulesets are empty; branch-protection read returns403 and is not waived.

Materialized **432 fresh-remote-hash-matching text/source blobs** (236 matching cached bytes, 196 fresh reads); zero mismatches before and after tests. Binary/reference assets excluded; no authenticated complete-git-checkout claim. Locked npm installation passed (475 packages). Node22.23.5/npm10.9.4, America/Chicago timezone. Capability contract passes70capabilities/100sourcefiles. Existing source is preserved; repeated proofs are verification, not new product implementation.

## Actual independent tests

**39/39 existing behavioral/API/SSR/callback/isolation/replay/typecheck/safety/build/package commands passed.** The normal npm build now works in this host, independently confirming the portable-launcher repair. Actual registered HTTP/auth handlers were exercised over loopback by existing suites; fake SQL in those suites is separate from actual database execution below. SSR/callback tests are not browser acceptance.

| Actual command | Exit | Seconds |
|---|---:|---:|
| `npm run test:ddx-embedding-handlers` | 0 | 1.38 |
| `npm run test:retrieval-ui` | 0 | 0.38 |
| `node --experimental-strip-types scripts/verify-ddx-stream-lifecycle.mjs` | 0 | 0.56 |
| `node --experimental-strip-types scripts/verify-audited-trust.mjs` | 0 | 1.16 |
| `node --experimental-strip-types scripts/verify-reputation-time.mjs` | 0 | 0.57 |
| `node --import tsx scripts/verify-outcome-attribution.mjs` | 0 | 1.25 |
| `node --import tsx scripts/verify-clinician-actor-links.mjs` | 0 | 1.41 |
| `node --import tsx scripts/verify-contribution-usefulness.mjs` | 0 | 1.21 |
| `node --import tsx scripts/verify-reputation-reconciliation.mjs` | 0 | 1.24 |
| `node --experimental-strip-types scripts/verify-embedding-corpus.mjs` | 0 | 0.77 |
| `node --import tsx scripts/verify-world-evidence.mjs` | 0 | 1.01 |
| `node --import tsx scripts/verify-world-drafts.mjs` | 0 | 1.86 |
| `node --import tsx scripts/verify-world-references.mjs` | 0 | 1.76 |
| `node --import tsx scripts/verify-source-manifests.mjs` | 0 | 1.73 |
| `node --import tsx scripts/verify-source-normalization.mjs` | 0 | 1.44 |
| `node --import tsx scripts/verify-source-normalization-receipts.mjs` | 0 | 1.6 |
| `node --import tsx scripts/verify-source-worker.mjs` | 0 | 1.81 |
| `node --import tsx scripts/verify-source-world-snapshots.mjs` | 0 | 1.72 |
| `node --import tsx scripts/verify-place-drafts.mjs` | 0 | 1.74 |
| `node --import tsx scripts/verify-place-evidence.mjs` | 0 | 1.69 |
| `node --import tsx scripts/verify-region-boundaries.mjs` | 0 | 1.39 |
| `node --import tsx scripts/verify-place-boundaries.mjs` | 0 | 1.84 |
| `node --import tsx scripts/verify-source-import.mjs` | 0 | 1.11 |
| `node --import tsx scripts/verify-source-provenance.mjs` | 0 | 1 |
| `node --import tsx scripts/verify-model-policy.mjs` | 0 | 1.12 |
| `node --import tsx scripts/verify-realtime-policy.mjs` | 0 | 0.99 |
| `node --import tsx scripts/verify-realtime-http.mjs` | 0 | 3.06 |
| `node --import tsx scripts/verify-legacy-archive.mjs` | 0 | 1.83 |
| `node --import tsx scripts/verify-legacy-derived.mjs` | 0 | 1.72 |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-startup-repro.mjs` | 0 | 0.46 |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-retrieval-repro.mjs` | 0 | 0.53 |
| `npm run test:command:contracts` | 0 | 0.24 |
| `npm run test:wave2` | 0 | 0.26 |
| `npm run test:wave3` | 0 | 0.22 |
| `node scripts/verify-capability-contract.mjs` | 0 | 0.11 |
| `npm run check` | 0 | 13.09 |
| `npm run test:safety` | 0 | 2.8 |
| `npm run build` | 0 | 5.12 |
| `node --experimental-strip-types scripts/verify-packaged-migrations.mjs` | 0 | 0.11 |

**23/23 existing database commands passed** against three new disposable databases on loopback127.0.0.1:55432, never production. Rootless PostgreSQL17.12, PostGIS3.5.2 and pgvector0.8.0 were bootstrapped from six packages verified against the signed Debian20261130T180000Z index. This differs from CI's separately verified PG16/PostGIS3.4. Explicit disposable flags and database names for every command are retained in the JSON companion.

A first package download exited100 because it retained a stale per-call local proxy address. Refreshing that process proxy resolved it; all SQL then ran. This was a transient bootstrap failure, not an application regression or reason to disable verification. No new paid resource was created. The owned server is stopped and synthetic test schemas/roles were cleaned.

| Actual command | Exit | Seconds |
|---|---:|---:|
| `node --experimental-strip-types scripts/verify-embedding-postgres.mjs` | 0 | 0.19 |
| `node --import tsx scripts/verify-source-import-postgres.mjs` | 0 | 1.74 |
| `node --import tsx scripts/verify-source-import-atomic-postgres.mjs` | 0 | 1.47 |
| `node --import tsx scripts/verify-source-provenance-postgres.mjs` | 0 | 0.49 |
| `node --import tsx scripts/verify-legacy-archive-postgres.mjs` | 0 | 1.35 |
| `node --import tsx scripts/verify-legacy-derived-postgres.mjs` | 0 | 1.52 |
| `npm run test:wave2:postgis` | 0 | 0.24 |
| `node --import tsx scripts/verify-generated-alerts-postgres.mjs` | 0 | 1.55 |
| `node --experimental-strip-types scripts/verify-reputation-postgres.mjs` | 0 | 0.88 |
| `node --experimental-strip-types scripts/verify-outcome-attribution-postgres.mjs` | 0 | 0.8 |
| `node --experimental-strip-types scripts/verify-clinician-actor-links-postgres.mjs` | 0 | 1.04 |
| `node --experimental-strip-types scripts/verify-world-drafts-postgres.mjs` | 0 | 1.42 |
| `node --experimental-strip-types scripts/verify-source-manifests-postgres.mjs` | 0 | 1.04 |
| `node --experimental-strip-types scripts/verify-source-normalization-receipts-postgres.mjs` | 0 | 1.37 |
| `node --experimental-strip-types scripts/verify-source-worker-postgres.mjs` | 0 | 12.65 |
| `node --experimental-strip-types scripts/verify-source-world-snapshots-postgres.mjs` | 0 | 1.59 |
| `node --experimental-strip-types scripts/verify-place-drafts-postgres.mjs` | 0 | 2.36 |
| `node --experimental-strip-types scripts/verify-place-evidence-postgres.mjs` | 0 | 2.66 |
| `node --experimental-strip-types scripts/verify-region-boundaries-postgres.mjs` | 0 | 1.2 |
| `node --experimental-strip-types scripts/verify-place-boundaries-postgres.mjs` | 0 | 1.55 |
| `npm run test:wave3:postgis` | 0 | 0.25 |
| `node --import tsx scripts/verify-model-readiness-postgres.mjs` | 0 | 1.22 |
| `node --import tsx scripts/verify-realtime-postgres.mjs` | 0 | 1.49 |

Coverage includes actual checked additive migrations and repeat execution, pgvector data/index preservation, signed/scoped legacy reads, non-BYPASSRLS/forced-RLS and pooled-session reuse, owner WHERE defenses, canonical event/outbox replay, concurrent idempotency/CAS, source/case/region row locks, post-append expiry rollback, read-only repeatable snapshots and concurrent corrections. Source worker tests actually exercise expiry/reclaim/fencing, retry/backoff, rejection checkpoints, dead-letter exhaustion, receipt/inbox/checkpoint atomicity and poisoned history. Reputation fractional boundary tests pass through plain pg Date and actual Drizzle results in UTC, Chicago and Tokyo.

No new functional regression was reproduced in those 62 existing commands. A separate dependency-security scan subsequently FAILED, as documented below. Passing functional tests do not establish dependency or production security.

## New finding: dependency security gate fails

**AUDIT-20261130-DEPENDENCY-01 — high-priority security triage; REL-03/REL-02/BASE-02/BASE-04.** The unchanged locked dependency graph is flagged by the current npm advisory service. The lockfile hash matches the previous audit; this is not attributed to the evening boundary change. This is a concrete scan failure, **not a demonstrated application exploit**.

| Actual command | Exit | Affected package totals |
|---|---:|---|
| `npm audit --json --audit-level=high` |1|15:1critical,11high,3moderate |
| `npm audit --omit=dev --json --audit-level=high` |1|13:1critical,10high,2moderate |

The JSON companion includes actual full/production reports, installed lockfile versions, dependency nodes, advisory URLs and suggested fixes. Package totals include transitive/meta advisories; do not interpret them as15 independently exploitable application bugs.

| Production dependency | Locked version | Scanner severity | Applicability evidence / reviewer action |
|---|---|---|---|
| proxy-addr |2.0.7|critical|[GHSA-jqcg-44mw-7w3h](https://github.com/advisories/GHSA-jqcg-44mw-7w3h), patched2.0.8. Requires unsafe trusted-proxy subnet configuration. No explicit trust-proxy configuration found; req.ip is part of rate-limit keys. Current deployed proxy configuration/untrusted-hop exploitability not established. |
| drizzle-orm |0.39.3|high|[GHSA-gpj5-g38j-94v9](https://github.com/advisories/GHSA-gpj5-g38j-94v9), patched0.45.2. Requires untrusted identifier/alias construction. No server sql.identifier calls found; raw/static identifier paths need review. No SQL injection demonstrated. |
| zod / zod-validation-error |3.25.76 /3.5.4|high|[GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5), Zod patched4.6.6. Oversized invalid collections can consume excessive validation resources; current JSON/body/source caps are partial mitigation, not blanket clearance. Suggested major updates require compatibility tests. |
| compression / body-parser / multer |1.8.1 /2.3.0 /2.2.0|high|Actual global compression, Express JSON/urlencoded and memory-upload paths exist. Review advisory-specific applicability/limits and update compatible locked versions; no denial-of-service payload was run. |
| d3-color / nanoid / sharp / source-map-js |2.0.0 /3.3.16 /0.34.5 /1.2.1|high|Transitive/browser/image/build exposure requires reachability/packaging review. Presence in production graph does not prove an exploitable production path. |
| postcss-selector-parser / qs |6.1.4 /6.15.3|moderate|Production graph classification; actual invocation and updated resolved versions need verification. |

Primary GitHub advisories were freshly opened to confirm affected/patched ranges and conditional applicability. No large payload, attack against a live app, destructive test, dependency mutation or audit-fix was performed. Existing five-job CI has no npm audit/advisory gate, so allgreen CI does not contradict this failure.

**Writer/security next action:** triage actual configuration and reachable input paths, remediate compatible locked versions with any required migration/rollback and behavioral/security regressions, and add a reviewed dependency gate under REL-02/03. Re-run actual functional/SQL/exact-headCI and both scans. Do not force an untested major upgrade or self-waive review. This takes priority over new claim-span capability work; the original full-scope acceptance remains intact.

## Compare the recorded daily objectives to actual behavior

| Recorded objective | Code | Independent assessment |
|---|---|---|
| morning: BASE-01.place_claim_boundary_contract_baseline | `39794f21ae1cffcf58458701de50fc7a755bc107` | Current actual Place evidence/parent-history API/SSR/SQL and exactCI pass. Missing publisher spans/entailment remain explicitly unavailable. Prior history finding no longer reproduced by current parent-state tests. Capability22 was delayed CI verification, not evening new implementation. |
| noon: BASE-02 disposable SQL/runtime and timezone proof | `8d04cbbba9d1b73437ce561178850e4b022e7b59` | Independent audit now runs all23SQL under Node22/Chicago, including reputation fractional boundaries in UTC/Chicago/Tokyo through pg Date and Drizzle; no production history repair or new functionality credit. |
| afternoon: BASE-01.region_boundary_capture_baseline | `66b8737453240caed6609e1199cebeab40bc4ec0` | Actual immutable EWKB/hash, replay/CAS/locks/rollback/expiry/current-drift SQL/API/SSR pass. Portable standard build passes; no extra capability credit for launcher repair. Capability23 delayed required-CI confirmation. |
| evening: BASE-01.place_boundary_pin_integration | `801e4434292b6b819517ccbdac0b423bc777dd99` | Actual strict exact boundary pin/v2 seals, v1 compatibility, correction/new-version/deletion invalidation with retained history, first-capture prerequisite/frozen retry/API/SQL failure paths pass. Capability24 once, pending repository/intended-use review. No full Place/rare-case/patient/clinical acceptance. |

The dependency finding qualifies release/security readiness; it does not invalidate the verified boundary behavior. The evening prework objective explicitly required strict boundary pins, capture-time/currentness validation, preserved legacy compatibility, history invalidation, first-capture UI, frozen retries, actual SQL/API/UI failure tests, exact CI, preserved scope and safe lease release. The current implementation satisfies that bounded done definition in available tests. It does not satisfy the broader WORLD-04/PLACE-02/RARE-05 release acceptance.

Key reproductions use the unchanged repository scripts:

- `node --import tsx scripts/verify-place-boundaries.mjs`: actual registered GET200/no-store, POST202, wrong pin409, extra claim400, purpose/role/tenant denial before SQL; actual wrapper/raw-panel first-capture, failed/loading/empty/drift hiding, frozen original retrybody/key/pin, v1 hash/replay and v2 missing-metadata denial. Fake SQL here.
- `ATLAS_SOURCE_MANIFEST_TEST_DATABASE=true DATABASE_URL=postgresql://atlas@127.0.0.1:55432/atlas_wave2 node --experimental-strip-types scripts/verify-place-boundaries-postgres.mjs`: actual canonical writer, exact pins/sealed metadata, same-key concurrent replay/CAS, locks, rollback, repeatable geometry correction, advanced/deleted/foreign boundary invalidation and poisoned latest denial. Run only against a newly created disposable database with PostGIS.
- `node --import tsx scripts/verify-place-evidence.mjs` and its actual PostgreSQL counterpart confirm typed saved values/time/source pointers and unavailable publisher entailment. Raw publisher text, patient payload or approved exposure is not inferred.

Prior AUDIT-20261129-PLACE-HISTORY-01 is repaired in the inspected parent conditional: history/reload can remain with no current source rows or snapshot while composition is disabled. Current parent-state and child/wrapper tests pass; real browser remains unavailable. Prior AUDIT-20261128-INBOX-SEQUENCE-01 malformed receipt/inbox row sequence denial and rollback is independently reverified by the actual worker SQL suite. Neither repair gets a new capability credit here.

Afternoon/morning capabilities22/23 received delayed exact-CI verification after baseline7ce6f2b [run46526258604 retry2](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46526258604) recovered. They are not two new evening implementations and earlier failed attempts remain failed. CI execution is currently available; a historical Actions startup failure is no longer a current blocker. Its earlier root cause remains unknown. The new evening bound-Place integration is capability24 once; build repair, timezone/SQL bootstrap and repeated history tests are not additional product capabilities.

## Actual ingestion counts, checkpoints and source health

**Public jobs, publisher fetches and imports run by this audit:0. Live model calls:0.** No live probe was attempted. [Worker target schema](https://github.com/Mrperkins/Cortexa_Atlas_v1/blob/69a53859343e06ef27d4080465f65b51d4a0520e/shared/source-worker.ts) permits fixture/fail_once/fail_always only; [advanceSourceWorker](https://github.com/Mrperkins/Cortexa_Atlas_v1/blob/69a53859343e06ef27d4080465f65b51d4a0520e/server/command/source-worker.ts) has no live transport callback or arbitrary URL. All source/live/clinical admission flags remain false. No approved staging URL/identity or rights-admitted implemented public interface was available. This is an implementation/runtime/rights absence, not a publisher outage. No ad-hoc importer or unimplemented source was called.

| Actual separate disposable invocation | Observed evidence |
|---|---|
| Worker SQL |8 normalization receipts/inbox batches. First successful checkpoint receiptSequence1. At duplicate stage:5receipts,3duplicate versions,2rejected records,1current record; checkpoint rejected2. Correction checkpoint receiptSequence6; value0→1. Atomic receipt/inbox/checkpoint rollback and owned/fenced lease tested. Withdrawal dead-letters as declaration_or_receipt_unavailable; forced transport exhausts3attempts. rawContentRetained=false. |
| New boundary-pinned Place SQL |4valid drafts:1legacy+3v2,3boundary captures,1source-world snapshot,1receipt/inbox batch, plus a deliberate malformed later event that is denied. |
| Existing Place/evidence SQL |3valid Place drafts,4source-world snapshots,3receipt/inbox batches and minimal synthetic deidentified-case/region metadata. |
| Independent region SQL |4valid immutable boundary captures; raw synthetic EWKB and exact hashes retained, metadata-only API. |
| Normalization receipt SQL |6valid receipts plus1deliberately poisoned event; source declaration/parser/result seals and withdrawal/currentness tests pass. |

Counts above are **separate test invocations** and must not be summed as public records, clinical cases or independent sources. Generated fixture event IDs/checkpoints were verified inside disposable schemas and cleaned; there is no persistent operational connector checkpoint to report.

| Health dimension | Actual state and missing backlog work |
|---|---|
| Cadence/rate budget/refresh | Durable fixture lease/checkpoint behavior passes. No live dispatch, operational refresh or source cadence exercised; INGEST-01–06 remain open. Durable application workers must own refresh. |
| Freshness/reporting lag | Live state unknown. Clock/expiry/stale rejection tests do not establish a healthy publisher feed. |
| Rejections/dead letters | Fixture counts above are observed. Real backlog/attempt/rejection/dead-letter counts are unavailable. |
| Schema drift | Fixture schema/parser/declaration mismatch and rejection paths pass. Actual publisher schema drift remains unknown. |
| Rights/coverage/license | Immutable source declarations are unreviewed metadata, not actual terms/authority, commercial rights or geographic coverage acceptance. |
| Raw snapshots | Publisher raw retention/recovery unavailable; fixture metadata_only/raw hash is not saved source text. Immutable synthetic boundary EWKB is a separate geometry artifact. |
| Source independence | Duplicate/version/ancestor-conflict quarantine passes. Independence across derivative publishers or clinical cases is unverified. |
| Correction/retraction | Synthetic worker/inbox→world→Place invalidation and retained history pass, including corrected/new/deleted boundaries. Real publisher→retrieval/case/clinical propagation unavailable. |

## Source entailment, rare-case evidence and place-to-patient fit

A boundary pin now establishes the exact stored synthetic geometry version and current match. It does **not** establish publisher geographic authority, containment, exposure route/dose, residence/travel/occupation/time fit or a clinical claim. New evidence reasons correctly acknowledge the saved pin while leaving authority and spatial support unreviewed.

Current cards contain saved synthetic measurement/source fields with evidence state and publication/event/ingestion windows. PublisherSpan remains null and publisherEntailment unavailable; hash/object identity is not clinical support. Even an overlapping requested window cannot establish patient exposure or clinical applicability. Missing, stale, zero and forecast remain separate.

Source-world references expose separately eligible synthetic deidentified canonical-case metadata only, with patient_id IS NULL and no patient title/capsule/diagnosis payload. Actual patient/org/tenant/environment/currentness exclusion passes. This confirms an access boundary, not a rare-disease investigation, patient authorization, geographic exposure or confirmed outcome.

RARE-01–09 still require lifetime onset/negative/family/travel/occupation/exposure capsule, licensed HPO/MONDO/ORDO/Phenopackets, article rights/content spans/retractions, frozen first-presentation/diagnosis-removed and duplicate/publication/patient-separated retrieval evaluation, common/rare/location-neutral comparisons, for/against/missing evidence, expert opinions/outcomes and gated MME/federation. Regional relevance cannot exclude inherited/imported or locally unusual disease. Complete Place→evidence→case→investigation→reviewed outcome remains unaccepted.

## Every full-scope package and release gate

All86 original ID/status/dependency/acceptance tuples match the previous audit baseline1dbe744e as structured tuples. The JSON companion preserves all86 acceptance statements/dependencies and package mapping. Current states: **13verified,7in_progress,66not_started,0accepted**. None of12packages is accepted. Bounded prerequisite evidence does not silently promote an original parent.

| Package | Machine states | Remaining full-scope gate |
|---|---|---|
| P01: Execution foundation and preserved-capability baseline | {"in_progress":4,"verified":3} | Complete preservation/gap inventory, authenticated combined staging/IdP/browser baseline and independent acceptance; local SQL availability is now independently demonstrated. |
| P02: Remaining trust, retrieval and governed legacy admission | {"verified":10,"in_progress":2,"not_started":2} | Full trust/retrieval/model-index policy, real credential/outcome/historical evidence and purpose/consent/session/vector/cache/SSE acceptance. Bounded historical reconciliation is not new delivery. |
| P03: Physical-world ontology, migrations and source corrections | {"in_progress":1,"not_started":4} | Full physical-world graph/Explorer/spatial/as-of support, source uniqueness/migrations and correction-aware real projections; synthetic boundary pin does not prove authority or containment. |
| P04: Durable rights-aware ingestion and first live sources | {"not_started":6} | INGEST-01–06 rights-admitted real adapters, operational cadence/rate budgets, raw retention, source independence, drift/health and live synchronization. |
| P05: Clinician Place briefing and complete navigation | {"not_started":5} | PLACE-01–05 actual source-backed entailed cards, authoritative catchments/roles, accessible map/list/comparison/offline/revocation and integrated Place-to-case journey. |
| P06: Rare/difficult-case evidence integrated with place and lifetime history | {"not_started":9} | RARE-01–09 lifetime/negation/family/travel/occupation/exposure capsule, licensed terminology/Phenopackets, literature spans/retractions and first-presentation common/rare/location-neutral retrieval evaluation. |
| P07: Governed AI tools, cross-case patterns, collaboration and outcomes | {"not_started":6} | AI-01/02 and NET-01–04 authorized tools, clinical entailment/time/geography/independence, injection containment and reviewed patterns/actions/outcomes/learning. |
| P08: Population/environment forecasts and Earth/vector models | {"not_started":6} | FORE-01–06 target-matched forecasts, available-at/revision rolling-origin baselines, WIS/CRPS/coverage, geographic/time holdouts and Earth/vector evaluation. |
| P09: Environmental, vector, envenomation, industrial and trauma intelligence | {"not_started":8} | ENV-01–05/IND-01–03 actual air/water/fire/vector/wildlife/envenomation/industrial/power/data-center/trauma evidence, documented pathways and clinical review. |
| P10: Preserved enterprise, longitudinal and operational breadth | {"not_started":7} | ENTER-01–07 real longitudinal/disease modules, expertise/clinical connectors/capacity/denominators/outcomes/enterprise/federation/research/write-back/denial parity and partner acceptance. |
| P11: Trajectory research and independent Copilot boundary | {"not_started":5} | PT-01–05 and preserved PT-0–8 research artifacts/replay/evaluation/corrections/Copilot absence/timeout boundaries and separate patient-prediction dossier. Research only. |
| P12: Production assurance, pilot, release and full-scope acceptance | {"not_started":8} | REL-01–08 staging/security/browser/mobile/accessibility/adversarial/load/restore/replay/rollback, actual two-week reviewed pilot, named agreements and explicit canary/production authorization. |

Required assurance remains incomplete:

- Browser/mobile/accessibility, approved staging/IdP/services and full journey: unavailable. No Chromium/Firefox or Playwright browser cache, approved staging URL or ambient database credentials. Disposable SQL is working; this does not configure staging. Registered auth-loopback/SSR tests do not substitute.
- Existing scripts/e2e-smoke.mjs requires a running configured Atlas/federation workflow and optionally live LLM keys. It was not run or activated against an unapproved runtime; no export or live inference enabled to make it pass. REL-02/PLACE-05/ENTER-04/PT-04 retain this gap.
- Complete security/privacy/adversarial, accessibility, SLO/load/latency, backup-restore/production recovery, reviewed clinical retrieval/forecast evaluation, two-week clinician pilot and named acceptance remain unverified/unaccepted. Test-specific RLS/rollback proofs are narrower.
- OWN-001–012 identity, deployment/backup, de-identification, scanning, vendor/PHI handling, consent, terminology/payer rights, escalation partners, credentials, clinical connectors, outcomes and research governance remain actual owner/reviewer gates. REL-05/06/07/08 and PT-05 do not become accepted from a build.
- PR is draft; reviews are empty; inaccessible branch protection is not permission to merge. No production/clinical authorization is recorded.

## Capacity verification, owners and next engineering work

The required16–20review exists and was checked against its five exact historical heads/CI runs. Each recorded SHA matches the run head and allfivejobs/every step passed. These historical runs verify the reassessment record, not current-head acceptance.

| Capability | Exact historical CI | Recorded lease-to-verification seconds |
|---|---|---:|
| BASE-01.source_worker_checkpoint_baseline | [46195968157](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46195968157) | 903 |
| BASE-01.source_raw_inbox_policy_baseline | [46215270779](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46215270779) | 825 |
| BASE-01.source_world_correction_policy_baseline | [46271399128](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46271399128) | 850 |
| BASE-01.source_world_persistence_policy_baseline | [46294242191](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46294242191) | 676 |
| BASE-01.source_world_reference_integration_baseline | [46315760458](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46315760458) | 435 |

Counter24; latest mandatory review20; next25 is not yet due. Evening recorded1225seconds and prior session intervals exclude inspection/setup/independent review and external delays;22/23 were delayed CI confirmations. They do not measure sustained full-time engineering or accepted-package velocity. Zero accepted full-scope items/packages and no real-source/clinical release throughput do not support a promised approximatelyNovember2027 or any automation-only completion date.47–85full-time engineer-weeks remains a subjective conditional scenario, unvalidated by small synthetic prerequisites. December3fullscope launch remains infeasible; publish formal go/no-go on that date and continue all scope/pilot/validation afterwards.

| Responsible owner | IDs | Required next evidence/action |
|---|---|---|
| Application writer and security reviewer | REL-03,REL-02,BASE-02,BASE-04 | First triage/remediate AUDIT-20261130-DEPENDENCY-01:13production-graph affected packages(1critical/10high/2moderate), compatible locked updates/negative tests and dependency gate; no exploitability/approval assumed. |
| Application writer | BASE-01, WORLD-04, PLACE-02, RARE-03, RARE-05, RARE-06, PLACE-05 | Rights-aware synthetic claim-span/evidence-kind and contradictory/unavailable temporal/geographic support contract under documented original parents, then integrated Place-to-case/rare journey; keep broad dependencies/acceptance. |
| Source/legal stewards | INGEST-01, INGEST-02, INGEST-03, INGEST-04, INGEST-05, INGEST-06, OWN-007 | Actual rights/terms/authority/coverage/cadence/rate/retention/upstream independence evidence and implemented approved transport before live probe. |
| Runtime/security/identity owner | OWN-001, OWN-002, OWN-003, OWN-004, REL-01, REL-02, REL-03, REL-04 | Approved staging/IdP/non-owner services/secrets/browser/scanning/load/backup/restore. LocalSQL working and Actions execution recovered; these are not current missing capabilities. |
| Independent,clinical,partner reviewers and owner | OWN-005, OWN-006, OWN-008, OWN-009, OWN-010, OWN-011, OWN-012, REL-05, REL-06, REL-07, REL-08, PT-05 | Independent review, intended-use/source entailment/rare retrieval/patient fit/clinical content/partner outcomes and prospective pilot; named legal/research/clinical decisions and explicit production authorization. |

First address the dependency-security finding above. Subsequent technical work is a **documented smaller prerequisite under the original parents**, not a waiver of still-unaccepted WORLD/INGEST/Place/rare dependencies: rights-aware synthetic source claim/evidence spans, explicit unavailable/contradictory temporal/geographic support and relevant tests, then integrated Place-to-case/rare workflow. Actual publisher transport remains blocked until admission/rights/runtime exist. Historical reputation reconciliation and completed fixture layers must not be rebuilt as new progress.

No new application capability was implemented by this audit. Its contribution is independent exact-head behavior/SQL/source-health and readiness evidence. Both Atlas tasks remain enabled because useful verification/engineering is available and full accepted scope plus production authorization is absent. No PHI, new paid resources, production writes, external notifications, agreements, cohort exports or clinical activation occurred. Only this dated report and JSON are committed on a separate audit branch.
