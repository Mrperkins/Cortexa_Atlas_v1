# Cortexa Atlas independent verification and ingestion audit — November 24, 2026 night

Run: `atlas-verification-20261124-night`. Tested application SHA: **`4fc8e1adfe180bd0f2005c8053819c5e6989a390`**, branch `agent/atlas-delivery-20261107`, [draft PR #7](https://github.com/Mrperkins/Cortexa_Atlas_v1/pull/7). Technical execution occurred November 25 UTC. Verification/audit role only: no application code, backlog or original gap-ledger edits.

## Verdict

**Qualified confirmation of the evening objective.** The bounded read-only historical reputation report is implemented and its stated preservation/scope/availability behavior passes available independent tests and exact-head CI. It preserves unverified legacy totals and zero values, refuses guessed identity/replacement links, displays current synthetic evidence separately and propagates source errors rather than healthy empty data. It does not reconstruct missing historical lineage or establish real clinical expertise.

All five existing exact-head CI jobs/every reported step passed. Local typecheck, existing safety/behavior/handler/SSR/replay/source fixtures and loader-based build/migration-package checks passed. **A separate adversarial audit reproduction is red:** existing TRUST-02 character slicing silently drops a synthetic negative-history suffix and splits a Unicode character at the boundary. This is a reproduced pre-existing queued gap, not a regression attributed to the reconciliation change.

Public jobs/probes executed **0**, public records imported **0**, live model calls **0**; no public lease/checkpoint advanced. Source freshness/lag/rights/coverage/reject/dead-letter/version/independence evidence remains unmeasured. Local normal npm build is blocked by IPC EPERM; browser executable is missing. Full production readiness is not established.

## Fresh baseline, records and writer separation

- Atlas main: `9642dbbeb7831a04f685e253a9df99e001485f42`.
- Integration/tested head: `4fc8e1adfe180bd0f2005c8053819c5e6989a390`; implementation commit `26a96909f3806277f021e1cb2ae98f2814d3db34`.
- Copilot main: `3742cb862f636a8818e386775de4bd58c581447d`; current trajectory roadmap read, no changes made.
- Sole open PR #7 is draft, zero submitted reviews; writer lease null. Application head stayed unchanged at pre-publication checks.
- Backlog: **86 items / 12 execution packages; 13 verified, 5 in progress, 68 not started, zero accepted**. Next ready item TRUST-02, with TRUST-01 verified. Real admission remains explicitly not authorized.
- Full-scope production authorization is absent; neither completion nor automation stop condition is met.

Read the current complete Library master plan `libfile_57e61d1d40d881918007e20e22d1b619`, fresh runbook/backlog, directive/ontology/implementation plan, original ledger, capability contract, filter specification, full execution/capacity addendum, INTEGRATION_TODO, current Copilot research roadmap and latest [evening engineering checkpoint](https://github.com/Mrperkins/Cortexa_Atlas_v1/blob/4fc8e1adfe180bd0f2005c8053819c5e6989a390/docs/atlas-command/runs/2026-11-24-evening-engineering-reputation-reconciliation.md). No tracked or workspace-ancestor AGENTS instruction applies. The historical INTEGRATION_TODO Atlas typecheck-failure claim is contradicted by actual current passes; its live integration/de-identification/vendor prerequisites are not thereby verified.

Built a separate source/test snapshot from fresh remote Git blob hashes, fetching missing current files. **294 text/code files matched, zero mismatches**; binary/reference assets omitted. This is not a full authenticated shell checkout or production replica. The durable audit branch contains only this report and its reproduction artifact, based on the tested application SHA. No competing implementation PR is opened.

## Planned objective versus delivered capability

The writer recorded the objective, tests, done criteria, rollback and next ready item before editing in lease commit `916d77b304967b2fb27f3a5c52141ca6f41d90df`.

| Recorded objective | Independent finding |
| --- | --- |
| Scoped read-only administration report | Confirmed in reader/registered GET tests and real-Drizzle CI; synthetic administrator/operations/environment admission occurs before reads. No write endpoint. |
| Preserve legacy totals, zero and unknown | Confirmed; raw stored totals remain unverified, zero remains zero, invalid values unavailable, replacement remains null and no guessed mapping is established even for identical IDs. |
| Current attributable synthetic evidence | Qualified: reuses existing `explainClinicianMatches` and its source/verification/time checks; the canonical section is fixture-backed expertise evidence (`atlas.fixture.expertise_evidence.recorded.v1`). It does not reconcile the separately derived usefulness scores into legacy history or create expertise rows. |
| Failures/partial results visible | Confirmed in available tests: source outages/inconsistent snapshots fail the request; failed UI hides cached totals. Each section shows at most 200 records and an explicit partial marker; no complete-history claim is justified above that cap. |
| API/UI and cache controls | GET uses Cache-Control no-store; component uses per-mounted-instance query key, zero retention and hides data while fetching/on error. Actual handler and SSR checks pass. Full authenticated browser/session/cache-isolation acceptance remains unavailable. |
| No historical or clinical activation | Confirmed within source/test scope: no schema/backfill or score write; identity mapping/real credit/routing remain off. Real credentials, confirming evidence, historical mappings and clinical acceptance remain open. |
| Next useful work rather than repeating trust layers | Backlog now points to TRUST-02. Its silent-truncation failure is independently reproduced below. No additional regional/ingestion/Place capability was claimed by this checkpoint. |

The bounded report objective is met within recorded test coverage. Full TRUST-06 is correctly still in progress. Do not report this as recovered historical identity/source history, verified real expertise, full release acceptance or a completed Place-to-patient journey.

## Reproduced finding V-24N-01 — TRUST-02 silent input loss and Unicode split

**Classification:** pre-existing implementation gap already queued as TRUST-02, with a new concrete adversarial reproduction; not a newly introduced reconciliation regression. Relevant surfaces: `server/embedding-client.ts:47–55` (`embedText`, `.slice(0,32000)` at line 54), and the corpus batch character slice in `server/embeddings.ts`. Model availability/limits/tokenizer and any replacement remain TRUST-08/RARE-04 admission concerns.

Reproduction: [2026-11-24-night-verification-chunking-repro.mjs](2026-11-24-night-verification-chunking-repro.mjs). From repository root:

`node --experimental-strip-types docs/atlas-command/runs/2026-11-24-night-verification-chunking-repro.mjs`

Actual exit: **1**, assertion `TRUST-02: query context was silently discarded`. Actual fixture results:

| Field | Observed |
| --- | --- |
| Synthetic original input | 31,999 ASCII code units, then a DNA emoji, a space and “No prior snakebite.” |
| Original UTF-16 code units | 32,021 |
| Sent UTF-16 code units | 32,000 |
| Negative context retained | false |
| Ends with unpaired high surrogate | true |
| Mocked provider requests | 1 |
| Actual network requests / DB writes | 0 / 0 |

The actual database-free embedding transport was called with a fake fetch response; no API key, provider, model quality or clinical harm was tested. This demonstrates transmitted-input loss and a broken Unicode boundary. It does not prove a live provider rejects the request or a patient received an incorrect diagnosis. Existing CI does not run this newly saved audit reproduction; its green status does not negate the red adversarial case.

Next engineering acceptance: verified model-specific token/input limits, section-aware handling with source offsets, Unicode-safe boundaries, negation/timeline/unit preservation and multilingual/oversized fixtures. Queries that cannot be represented safely must fail explicitly rather than silently losing clinical context. Changing only to another character limit is not a token-aware repair. Preserve the admitted model/index pair or use evaluated additive/parallel migration and rollback when changing it. Convert this reproduction into an appropriate maintained regression for the chosen behavior; do not change application code in the audit.

## Actual independent local execution

Local Node **24.22.3**, npm **11.19.1**; exact-head CI supplies required Node 22/npm 10.9.4.

| Command/action | Actual result and scope |
| --- | --- |
| `npm ci --ignore-scripts --no-audit --no-fund` | Exit 0; locked dependencies installed. |
| `npm run check && npm run test:safety` | Exit 0: embeddings/schema, truth/security/governance/uploads, Command/Wave 2/3/replay/UI source contracts and 54-capability/34-file preservation proof. |
| `node --import tsx scripts/verify-reputation-reconciliation.mjs` | Exit 0: actual reader/registered GET/SSR with fake DB/services; preserved totals/zero/invalid values, identical-ID nonmapping, repeat/no-write SQL, admission denial, malformed-source/outage/partial/no-store behavior. No full HTTP middleware/browser pass. |
| `node --import tsx scripts/verify-contribution-usefulness.mjs && node --import tsx scripts/verify-clinician-actor-links.mjs && node --import tsx scripts/verify-outcome-attribution.mjs && node --experimental-strip-types scripts/verify-reputation-time.mjs` | Exit 0: source-linked synthetic scoring/replay/correction/withdrawal/revocation, author/reveal lineage, role/purpose/scope failures, malformed-latest handling and fractional occurrence/expiry semantics. |
| `npm run test:ddx-embedding-handlers && npm run test:retrieval-ui && node --experimental-strip-types scripts/verify-ddx-stream-lifecycle.mjs && node --experimental-strip-types scripts/verify-audited-trust.mjs` | Exit 0: DDx/archive/rare-catalog failure vs empty, grounding notices/SSR, nine stream lifecycle fixtures and legacy alert/specialist/responder safeguards. No real provider/model/DB requests. |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-startup-repro.mjs && node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-retrieval-repro.mjs && node --check scripts/verify-reputation-postgres.mjs` | Exit 0: startup/fallback source-function reproductions with fake transports (no actual DDL/network), plus syntax only for DB test. |
| New V-24N-01 reproduction above | Exit 1; unsafe silent truncation reproduced. This is not a passed release gate. |
| `npm run build` | Exit 1 locally: tsx CLI IPC `listen EPERM`. Not passed. |
| `node --import tsx script/build.ts && node --experimental-strip-types scripts/verify-packaged-migrations.mjs` | Exit 0: same build module through loader; frontend/server and moved/missing/tampered/history/rollback SQL package fixtures. Existing PostCSS/bundle-size warnings remain; normal npm build passes independently in CI. |
| `node --experimental-strip-types server/seed/verify.seed.ts && node --experimental-strip-types server/seed/sources/verify.ddxplusLoader.ts && node --experimental-strip-types server/seed/sources/verify.demoCases.ts && node --experimental-strip-types scripts/seed-demo.mjs --dry-run` | Exit 0: license/normalization/source/demo fixtures; **10 prepared, 0 imported**, one dry-run batch. Fixture labels do not approve actual publisher rights. |
| `GIT_TERMINAL_PROMPT=0 git ls-remote https://github.com/Mrperkins/Cortexa_Atlas_v1.git HEAD` | Exit 128: no shell GitHub credentials. Authenticated repository reads/docs-only publication available. |
| Local executable/configuration probe | No psql/postgres/initdb/Docker, DATABASE_URL, ATLAS_BASE_URL, ATLAS_TEST_BASE_URL or federation test key. No configured disposable running application target. |
| `chromium --headless --no-sandbox --disable-gpu --user-data-dir=/tmp/atlas-n24-browser --dump-dom about:blank` | Exit **127**: /usr/lib/chromium/chromium missing. No browser pass claimed. |

Existing `scripts/e2e-smoke.mjs` requires a running authorized disposable application and writes synthetic trajectory/outcome/federation fixtures (optional model step); it was not run against an unknown/production target. Local DB/browser/runtime checks remain BASE-02/04 and REL-01/02 gates.

## Exact-head CI inspected

[Run 45531847700](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45531847700) at **4fc8e1adfe180bd0f2005c8053819c5e6989a390**: five completed-success jobs, every reported step successful, no skipped steps. Existing CI was inspected rather than redispatched. Decoded typed-contract/pgvector/Wave 2/Wave 3 logs confirm actual execution.

| Job | Result and scope |
| --- | --- |
| [proofs](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45531847700/job/138928822867) | Success: offline/synthetic proofs and syntax. |
| [typed-contracts](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45531847700/job/138928905239) | Success: new reconciliation and preserved handler/SSR/behavior fixtures, typecheck, normal npm build and packaged migration/rollback. |
| [embedding-postgres](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45531847700/job/138928905245) | Success: real pgvector typmod/index/data preservation, repeat startup and mismatch/nonvector/unbounded rollback. |
| [wave2-postgis](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45531847700/job/138928905295) | Success: migration/GiST/forced-RLS denial, alert review/replay/rollback, actual Drizzle reconciliation/reputation/attribution and real writer/outbox usefulness lifecycle. |
| [wave3-postgres](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45531847700/job/138928905254) | Success: idempotent migration, 21 forced-RLS tables, cross-tenant denial and synthetic-production/model gates. |

The report test uses minimal disposable tables and actual extracted canonical match code through Drizzle. Separate RLS tests use a pooled client with NOSUPERUSER/NOBYPASSRLS role. This is useful bounded isolation evidence, not full application HTTP/session/cache/SSE/pooled reuse, multi-process failure or PHI-security acceptance. Review correction tests move disposable source projection pointers and deliberately corrupt/restore fixture metadata; they do not demonstrate a complete public-source retraction service or clinical projector rebuild. No local database execution is claimed.

## Ingestion and source-health evidence

| Area | Actual action/state | Remaining requirement |
| --- | --- | --- |
| Public jobs/probes/records | **0 executed / 0 imported; no lease/checkpoint/cursor advanced** | INGEST-01/02; no implemented rights-approved operational public interface established from current repo/environment |
| Canonical source admission | Manifest still requires syntheticTestAdapter, synthetic service identity, synthetic/development uses and syntheticOnly license; connector guard rejects staging/production | Separate rights/endpoint/coverage real-source admission; preserve synthetic boundary |
| Legacy schedules/import | Schedules at server/index.ts:625–629 remain off; administration manual import exists and was not invoked | Do not infer static corpus; publisher-cadence durable jobs still needed |
| Rights | Legacy manual import at server/routes.ts:1774 still uses opt-in ATLAS_STRICT_LICENSE | Known CONN-006 / INGEST-01; seed rights fixtures do not establish fail-closed rights across ingest/query/export/train |
| Recorded fixtures | Seed 10 prepared/0 imported; Wave 2 three sources/five facilities/42 encounters with duplicate/fingerprint/conflict tests | Synthetic fixture behavior, not real source freshness or coverage |
| Raw versions, snapshots and source independence | No real-run raw/hash/parser/upstream-lineage sample available | INGEST-03; derivative reports cannot become independent cases |
| Freshness, publication lag, rejects/dead letters, drift, coverage | **Unmeasured**, not zero/healthy | INGEST-02/04 actual attempt/success, versions/checkpoints/recovery/rejection/schema and geography evidence |
| Corrections/retractions/rights withdrawal | Synthetic source/link/reputation invalidation covered; full public source-to-card-to-case chain absent | WORLD-03 / INGEST-03/04 / RARE-03 |
| Weather/health/vector/air/water/industrial/injury/envenomation feeds | No supported live worker-to-card chain sampled; no absent-source live call | INGEST-05/06 and domain backlog; proximity is not dose, habitat/movement is not pathogen presence |

No ad-hoc importer, external model call, source-rights approval or legacy schedule activation occurred. The application's durable workers, once implemented/admitted, must own publisher-cadence refresh; verification runs are not the operational scheduler.

## Rare-case evidence and Place-to-patient fit

Current rare-catalog, DDx/archive, source attribution, synthetic collaboration/outcomes and evidence failure semantics are preserved. They do not establish per-claim clinical entailment, source rights, rare-disease diagnostic accuracy or first-presentation benchmark performance. V-24N-01 specifically shows a long input losing a synthetic negative-history statement before embedding; this matters to the case-evidence path even though no live diagnostic consequence was tested.

Existing travelRegions (`shared/command.ts:165`), exposureAndFamilyContext (`server/command/contracts.ts:146`) and confirmingEvidenceIds (`shared/continuous-workflow.ts:547`) are not full lifetime exposure joins, clinical confirming-evidence entitlement or observed exposure pathways. WORLD-01–05, INGEST-01–06, PLACE-01–05 and RARE-01–09 remain unstarted as integrated delivery items; existing canonical/legacy pieces are preserved, not erased from the assessment.

No implemented Place card → patient/case evidence journey was available for clinical claim sampling. **Entailment and geographic/time-fit acceptance are unavailable, not passed.** Required evidence: rights-eligible versioned spans, subject/negation/population/units, event/publication/ingestion/as-of/expiry windows, spatial support and upstream independence, plus correction/retraction propagation into both workflows. Current regional prevalence cannot exclude inherited/imported alternatives or past exposures.

## Full-scope gates, throughput and next priorities

| Gate group | Current verdict |
| --- | --- |
| Existing exact-head CI and bounded legacy report | Passed within stated scope; report objective qualified-confirmed |
| Oversized embedding context/Unicode safety | **Failed in V-24N-01**, TRUST-02 queued |
| Live public source rights/workers/versions/health/coverage | Unavailable, INGEST/WORLD unfinished |
| Integrated Place/rare-case entailment, lifetime/time/geography and corrections | Unavailable, PLACE/RARE unfinished |
| Full authenticated runtime/browser/session/cache/privacy | Unavailable; no DB/app target and Chromium missing |
| Real credentials/clinical evidence, partner/source/legal decisions | Unverified/not authorized, including OWN-009/011 and REL-06 |
| Load/restore/rebuild/recovery, accessibility, clinical/toxicology pilot acceptance | Not established by these checks; REL-03–06 remain open |
| Full-scope acceptance and production activation | Not met; PR draft, zero reviews, zero accepted tasks, no authorization |

One verified bounded capability is recorded since the capacity-control change, below the five-capability reassessment threshold. The audit supports counting that report once, not counting repeated tests/planning or the same synthetic score again. It does not establish full-time engineering capacity, validate the subjective 47–85 engineer-week range or demonstrate that the pace supports November 2027. No evidence-based automation-only completion date is available. A complete December 3 launch remains unsupported; no scope or validation reduction is authorized.

Next engineering priorities:
1. **TRUST-02 / V-24N-01:** adopt the saved reproduction; verify the admitted model/tokenizer limits, preserve source spans/Unicode/negation/time/units and explicit oversized/failure semantics. Maintain additive evaluated index changes if needed.
2. **BASE-01–04 / TRUST-07/08:** close precise preservation, runtime, policy and model-admission prerequisites using actual tests; do not repeatedly rebuild the completed synthetic score/reconciliation report. Runtime owner needs a disposable target and working browser.
3. **WORLD/INGEST → PLACE/RARE critical path:** implement rights-aware source persistence/jobs/versioning/correction and the connected clinician journey without claiming live health or dose/infection from context alone.
4. **Clinical/credential/source/partner/release owners:** retain actual independent review and explicit authorization gates. Do not turn unavailable external decisions into fabricated acceptance.

This checkpoint changes only separate audit artifacts, not application/backlog/ledger state. No real PHI, paid resource, production write, agreement, external notification, cohort export, merge or clinical activation occurred. Copilot remains independent and patient trajectories research-only. Both existing Atlas tasks remain active because verified full completion and production authorization are absent.
