# Cortexa Atlas verification and ingestion audit — November 24, 2026

Run ID: `atlas-verification-20261124`. Verification/ingestion-audit role only. Tested application head **`1490a1f9053b0b382d442dd4f8c4bb2ef07bc063`**, branch `agent/atlas-delivery-20261107`, [draft PR #7](https://github.com/Mrperkins/Cortexa_Atlas_v1/pull/7). This report is a separate docs-only checkpoint; application code, backlog and original gap ledger are unchanged by the audit.

## Verdict and change from the previous audit

All five exact-head CI jobs and every reported step passed. Independent local typecheck, safety/preservation, actual-function/registered-handler/SSR, replay, source fixtures and loader-based build/migration-package checks passed. **No new application regression was reproduced within this coverage.**

The November 23 audit's missing positive synthetic score path is now implemented and verified in its bounded scope: a current useful contribution to a confirmed synthetic outcome gives six test points, repeated reads/replay or multiple contributions to that same clinician/outcome do not inflate it, and correction/withdrawal/source change/revoked identity link remove eligibility. Distinct synthetic outcomes can produce twelve points. This is a current-investigation, read-only calculation with lineage, not a real reputation award, clinical validation or consultation-routing change.

Public ingestion remains unavailable through an established rights-approved durable public worker/interface: **0 public jobs/probes executed, 0 public records imported, 0 live model calls**. Public source health, freshness, lag, reject/dead-letter counts, versions and coverage remain unmeasured. Browser startup and the normal local build launcher remain blocked by host permissions. Full platform scope and release acceptance remain unfinished; green CI does not establish production readiness.

## Fresh baseline and writer isolation

| Item | Observed state |
| --- | --- |
| Atlas main | `9642dbbeb7831a04f685e253a9df99e001485f42` |
| Integration/tested head | `1490a1f9053b0b382d442dd4f8c4bb2ef07bc063` |
| Latest application implementation | `8ac1c5b2d17d5a54d5696d33ba6b44096f046ff6`; final head records evidence and releases the lease |
| Copilot main | `80c47b6cc8ee047353aa4b8555cbd5ea6c71c991`; untouched |
| Open PRs/review | Sole open PR #7, draft, zero submitted reviews |
| Writer lease | Null; application branch remained at tested head during verification and pre-publication check |
| Backlog | 86 items: 13 verified, 5 in progress, 68 not started, zero accepted; next item TRUST-06 |
| Activation | `not_authorized_by_this_plan`; no recorded full-scope production authorization |

Freshly read the complete master plan `libfile_57e61d1d40d881918007e20e22d1b619`, current runbook/backlog, governing directive, target ontology, phased implementation plan, original gap ledger, capability contract, disease/signal filter specification, INTEGRATION_TODO, current Copilot trajectory roadmap, [November 24 engineering checkpoint](https://github.com/Mrperkins/Cortexa_Atlas_v1/blob/1490a1f9053b0b382d442dd4f8c4bb2ef07bc063/docs/atlas-command/runs/2026-11-24-engineering-synthetic-expertise.md), and November 23 separate audit at `fa71864a687b9ba5a5c8f59c3fb36f292338c596`. No tracked or workspace-ancestor AGENTS.md applies. INTEGRATION_TODO's old Atlas typecheck-failure claim is contradicted by today's local/CI passes; its live integration/de-identification/vendor decisions remain unverified.

Prepared a separate verification directory. Reused source files only after comparing Git blob hashes to the freshly fetched remote tree; fetched missing current files through authenticated repository reads. Final check: **288 text/code files matched, zero mismatches**. Binary/reference assets were omitted. This is a verified test-source snapshot, not a complete authenticated shell checkout, production replica or live application. The docs-only audit branch is based on the tested head and does not move the engineering branch or open a competing implementation PR.

## Actual independent local execution

Local runtime: Node **24.22.3**, npm **11.19.1**. Exact-head CI supplies the required Node 22/npm 10.9.4 environment. Tests below use synthetic records, mocks or existing offline fixtures; no PHI or live provider call.

| Exact command/action | Actual result and scope |
| --- | --- |
| `npm ci --ignore-scripts --no-audit --no-fund` | Exit 0; 475 locked packages installed. |
| `npm run check && npm run test:safety` | Exit 0: typecheck, embeddings/schema, truth/security/governance/uploads, Command/Wave 2/3, replay, UI source contracts and 54-capability/34-file preservation proof. Source-token proofs alone do not establish feature acceptance. |
| `node --import tsx scripts/verify-contribution-usefulness.mjs` | Exit 0: current-source read/preparation, six-point synthetic result, duplicate/replay/multiple-contribution deduplication, twelve-point distinct-outcome case, conflicting source versions, future review/link time, source/link/withdrawal invalidation, access/self-review denial, malformed latest/outage behavior, actual registered GET/POST callbacks and SSR. Fake DB/services; no middleware or browser session. |
| `node --import tsx scripts/verify-clinician-actor-links.mjs && node --import tsx scripts/verify-outcome-attribution.mjs` | Exit 0: independent actor-link and outcome author/source/reveal lineage, scope/role/purpose/environment checks, withdrawal/revocation-related source handling, actual handlers/callbacks and SSR. |
| `node --experimental-strip-types scripts/verify-reputation-time.mjs` | Exit 0: pg Date/text/ISO/offset/fractional occurrence/expiry boundaries, replay and no-expiry fixture. No local DB. |
| `npm run test:ddx-embedding-handlers && npm run test:retrieval-ui` | Exit 0: actual extracted DDx callbacks, query/document transport, archive healthy-empty/partial/dual-outage states, grounding notices and SSR. |
| `node --experimental-strip-types scripts/verify-ddx-stream-lifecycle.mjs && node --experimental-strip-types scripts/verify-audited-trust.mjs` | Exit 0: nine stream fixtures; rare-catalog failure/empty semantics, alert/specialist/responder safeguards, unknown-vs-zero behavior. External requests/real DB writes: zero. |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-startup-repro.mjs && node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-retrieval-repro.mjs` | Exit 0: actual source-function startup/fallback reproduction with fake transport, no captured destructive DDL, text fallback in both DDx routes. Downstream model-request counters describe mocks; actual network/DB DDL: zero. |
| `npm run build` | Exit 1 locally: tsx IPC pipe `listen EPERM`. Not a passed command. |
| `node --import tsx script/build.ts && node --experimental-strip-types scripts/verify-packaged-migrations.mjs` | Exit 0: same build module via loader, frontend/server bundles and moved/missing/tampered/history/rollback package fixtures. Existing PostCSS/chunk-size warnings remain. Normal npm build passes separately in CI. |
| `node --experimental-strip-types server/seed/verify.seed.ts && node --experimental-strip-types server/seed/sources/verify.ddxplusLoader.ts && node --experimental-strip-types server/seed/sources/verify.demoCases.ts && node --experimental-strip-types scripts/seed-demo.mjs --dry-run` | Exit 0: license/normalization/DDxPlus/demo fixtures; **10 prepared, 0 imported**, one dry-run batch. Fixture rights labels do not approve real publisher terms. |
| `node --check scripts/verify-clinician-actor-links-postgres.mjs && node --check scripts/verify-outcome-attribution-postgres.mjs` | Exit 0, syntax only locally. Real database evidence is separately observed CI below. |
| `GIT_TERMINAL_PROMPT=0 git ls-remote https://github.com/Mrperkins/Cortexa_Atlas_v1.git HEAD` | Exit 128: shell GitHub credentials unavailable; authenticated repository reads/docs publication available. |
| DB/runtime capability probe | No psql/postgres/initdb/Docker, DATABASE_URL, ATLAS_BASE_URL, ATLAS_TEST_BASE_URL or federation test key. No local DB or configured running synthetic application target. |
| `chromium --headless --no-sandbox --disable-gpu --user-data-dir=/tmp/atlas-v24-browser --dump-dom about:blank` | Exit **134**: process singleton socket EPERM, followed by crashpad ptrace EPERM. Current failure differs from November 23's missing executable/exit 127; no browser pass claimed. |

Existing `scripts/e2e-smoke.mjs` was inspected but not executed: it requires a running disposable Atlas and writes trajectory/outcome/federation fixtures, with optional DDx. No unknown or production target was used. BASE-02/04 and REL-01/02 retain authenticated full-HTTP/browser/session/cache acceptance. Local host access failures do not imply application defects; they also do not count as test passes.

## Exact-head CI independently inspected

[Run 45419901183](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45419901183), head **1490a1f9053b0b382d442dd4f8c4bb2ef07bc063**: **five completed-success jobs, every reported step completed successfully, no skipped steps**. Existing CI was inspected, not newly dispatched by this audit. Decoded typed-contract, pgvector, Wave 2 and Wave 3 logs were read for actual results.

| Job at tested SHA | Result and limit |
| --- | --- |
| [proofs](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45419901183/job/138536252049) | Success: offline proofs, seed dry run and syntax. |
| [typed-contracts](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45419901183/job/138536386092) | Success: source-derived synthetic expertise/actual handlers/SSR and preserved DDx/trust/link/attribution/reputation fixtures, full typecheck, normal npm build and packaged migration/rollback. |
| [embedding-postgres](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45419901183/job/138536386148) | Success: actual pgvector typmod, repeat startup, preserved data/index, absent-column/mismatch/nonvector/unbounded rollback. |
| [wave2-postgis](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45419901183/job/138536386143) | Success: idempotent PostGIS migration/GiST/forced-RLS denial, generated alert review/replay/rollback, reputation precision, attribution and extended real writer/outbox usefulness/scoring lifecycle. |
| [wave3-postgres](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45419901183/job/138536386112) | Success: idempotent migration, 21 forced-RLS tables, cross-tenant denial and synthetic-production/model-activation gates. |

The new PostgreSQL fixture runs actual extracted workflow/command/event-writer functions through real Drizzle in an isolated loopback schema. It verifies six points on eligible sources, stable replay/refresh, correction to not useful, restoration, withdrawal while current source/link still exist, restoration again, independent link revocation of positive evidence, and withdrawal after contribution removal. **Exactly six review versions and six corresponding outbox records** are asserted despite replays/conflicts. Malformed latest identity state cannot resurrect old mappings and makes the calculation unavailable.

Separate Wave 2/3 migration tests use a pooled client and explicitly switch to a NOSUPERUSER/NOBYPASSRLS test role. That is useful bounded isolation evidence, not a full authenticated application pool-reuse, cache/SSE, concurrency or PHI-security acceptance suite. The review test's minimal schema is not the full app schema. Source correction tests append versions and move disposable projection pointers; wrong-stream testing deliberately corrupts/restores fixture metadata. These do not prove the full supported clinical correction/retraction service, clinical projector rebuild, crash/multi-process recovery or privileged-DB tamper resistance. No local database execution is claimed.

## Latest-slice source audit and remaining evidence gates

- `shared/synthetic-contribution-expertise.ts`: calculation is scoped by its caller to one investigation; stable per-clinician/outcome identities, unique event lineage, recorded review time and the existing six-point outcome-case weight. It never writes expertise rows/counters or changes routing. A confirmed synthetic case label supports only a test calculation, not a demonstrated diagnostic pivot or causal benefit.
- `server/command/contribution-usefulness.ts`: administration/synthetic/purpose/investigation guards; canonical outcome stream, payload IDs, current source/certainty/attribution/reveal checks; latest review/link validation; future link exclusion; current-link event included in output. Infrastructure failures propagate, and malformed latest ledgers suppress totals rather than exposing partial scores.
- `client/src/components/command/contribution-usefulness.tsx`: shows investigation-only synthetic points and lineage with null/unavailable states. Real reputation credit and clinical-use/routing flags remain false. Actual browser/session/cache behavior is not established by SSR.
- `server/command/workflow.ts:408` and `shared/continuous-workflow.ts:547`: confirmingEvidenceIds exist in the outcome contract, but a confirmed label and linked ID do not establish entitlement to the confirming evidence or entail the clinical conclusion. Real clinical evidence admission remains a gate.
- Independent review here means a different synthetic actor ID, not verified independent humans/organizations. Real identity/credentials, conflicts/collusion, bias/gaming and historical reconciliation remain TRUST-06 / EXP-001/002/003 / OUT-001 / PRES-009/012 and owner gates.

The positive synthetic score missing from the prior audit is now verified. Do not continue reporting that bounded path as absent. Historical reconciliation and general correction/retraction of all derivatives remain open. No new application failure was reproduced; unimplemented release gates below are not mislabeled as newly introduced regressions.

## Ingestion and source-health audit

| Domain | Actual observation/action | Backlog/gap and next evidence |
| --- | --- | --- |
| Operational public jobs | **0 jobs/probes executed; 0 public records imported; no public lease/checkpoint/cursor advanced** | No implemented rights-approved operational interface established from this repo/environment. INGEST-01/02 before supported live exercise. |
| Canonical admission | `shared/continuous-workflow.ts:34–62` requires synthetic adapter, synthetic service identity, synthetic/development uses and syntheticOnly license. `server/command/connectors.ts:42–52` rejects staging/production | Build separate real-source rights/endpoint/coverage admission; do not weaken synthetic guards. INGEST-01. |
| Legacy refresh/manual import | Schedules remain commented at `server/index.ts:625–629`; manual administration import exists at `server/routes.ts:1774` and was not invoked | Corpus is not proven static. Durable publisher-cadence workers remain INGEST-02. |
| Rights | Legacy `ATLAS_STRICT_LICENSE` enforcement remains opt-in at `server/routes.ts:1780–1804`; metadata-only/synthetic rejection is separate | Known CONN-006 / INGEST-01; fixture license acceptance does not establish fail-closed rights across ingest/query/export/train. |
| Recorded fixtures | Wave 2 synthetic scenario: 3 sources, 5 facilities, 42 encounters; source-ID uniqueness/fingerprint/duplicate/conflict checks pass. Seed dry run: **10 prepared, 0 imported** | Synthetic scenario counts, not publisher or clinical imports; not live coverage or freshness evidence. |
| Raw versions/snapshots and independence | No permitted public-run raw archive/hash/parser version/upstream lineage sample available | INGEST-03; multiple derivative reports of one statement cannot count as independent cases. |
| Freshness, lag, rejects, dead letters, drift | **Unmeasured for public sources**, not zero/healthy | INGEST-02/04: actual attempt/success, checkpoint, recovery, rejection, schema-drift and coverage evidence required. |
| Source correction/retraction/rights withdrawal | Synthetic review/link/reputation invalidation passes; no complete public source-to-card-to-case invalidation chain available | WORLD-03 / INGEST-03/04 / RARE-03 remain open. |
| Weather/respiratory/wastewater/outbreak feeds | No permitted NWS/ECMWF/CDC/local/WHO/BEACON worker/probe run | INGEST-05/06 not started. No publisher cadence/rate-limit claim inferred from an absent adapter. |
| Air/water/vector/industrial/trauma/envenomation | No supported live worker-to-card chain sampled | WORLD/domain-adapter backlog. Asset proximity/permit is not exposure or dose; habitat/movement is not infection. |

No ad-hoc importer, legacy schedule activation or unimplemented live source call was made. No source rights were newly approved. Source access/cadence, publication lag, rejected/dead-letter counts, raw versions, independence and coverage cannot be inferred from green synthetic tests.

## Rare-case evidence, clinical entailment and Place-to-patient fit

Rare-catalog, archive, DDx JSON/SSE, attribution, metadata-only/license and synthetic collaboration/outcome fixtures pass within their stated scope. They verify transport/truth/lineage semantics, not diagnostic accuracy, rights to each clinical span, first-presentation retrieval quality or clinical entailment.

Existing `shared/command.ts:165` travelRegions and exposure references, and `server/command/contracts.ts:146` exposureAndFamilyContext, are preserved. These fields alone are not a versioned lifetime exposure timeline, source-attested exposure pathway or an implemented regional/historical patient-context join. WORLD-01–05, PLACE-01–05, INGEST-01–06 and RARE-01–09 remain not started as integrated delivery items. Existing legacy/canonical pieces are not described as absent merely because these full items remain unfinished.

No implemented Place briefing/card → patient/case evidence flow was available for claim sampling. **Clinical entailment and temporal/geographic fit acceptance are unavailable, not passed.** PLACE-02/05 and RARE-03/05/06 need claim-to-rights-eligible-span mapping, source version and subject/negation/population/unit checks, collection/publication/ingestion/as-of/expiry times, geographic support, upstream independence, and correction/retraction propagation across both workflows. Current regional rarity cannot exclude inherited/imported alternatives or lifetime exposures. Source IDs, model agreement and usefulness reviews are insufficient substitutes.

## Blockers and next engineering priorities

1. **TRUST-06:** implement the queued dry-run source-linked historical reputation reconciliation report, distinguishing reconstructible reviewed evidence from unsupported legacy totals. Do not overwrite history or invent retrospective scores. Positive current synthetic scoring/replay/invalidation is now covered; real credentials/evidence entitlement and wider expertise acceptance remain open.
2. **BASE-02/04, REL-01/02:** runtime owner needs a disposable configured synthetic application/database and working browser socket permissions for authenticated API/UI/session/cache and pooled-connection testing. Current local normal-build/browser failures are reproduced above; exact-head CI database success is narrower.
3. **WORLD-01–05, INGEST-01–04, CONN-006:** implement rights-aware public admission/workers, raw versions/snapshots/independence, publisher cadence/leases/checkpoints/retries/dead letters and measured health before any live public exercise.
4. **PLACE-02/05 and RARE-03/05/06:** implement the integrated source-evidence → briefing → case/outcome path and its entailment, time/geographic fit, lifetime context and invalidation tests.
5. **Review/release owners:** PR remains draft with zero submitted reviews and no full-scope production authorization. Clinical/toxicology/privacy/legal/source review, accessibility, load/recovery/restore, crew pilot and intended-use evidence remain required.

This audit changes documentation only on its separate audit branch. It does not edit the application branch, backlog or original ledger, approve/merge PR #7, or claim application CI for the audit commit. No real PHI, paid resource, production write, agreement, cohort export, external notification/message or clinical activation occurred. Copilot remains independently authoritative; patient trajectories remain research-only. Both Atlas tasks remain active because full scope and production authorization are unfinished.
