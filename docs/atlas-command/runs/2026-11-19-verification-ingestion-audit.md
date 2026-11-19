# Atlas verification and ingestion audit — November 19, 2026

Run ID: `atlas-verification-20261119-reputation-boundary`. Role: independent verification and ingestion audit. This checkpoint changes only audit documentation and a synthetic reproduction; no application code, backlog, original gap ledger, integration branch, production data or activation state was changed.

## Result

Five exact-head CI jobs and the local existing targeted suites passed. A new, narrow temporal-boundary defect was independently reproduced in the reputation API projection: PostgreSQL Date values lose milliseconds when converted through String(Date), so still-valid evidence can be discarded before its actual expiry. Track this as audit finding **V-19-01**, under **TRUST-06 / BASE-04**. This is a fail-closed false negative lasting less than one second at the expiry boundary, not evidence of reputation inflation or a clinical event. Existing green checks do not cover this boundary.

No live public-source job was run: the required real-adapter admission, durable workers, source versioning and health layers are unimplemented. No production readiness, independent review approval, source health or integrated regional/rare-case acceptance is claimed.

## Current remote and governing records

| Item | Observed state |
| --- | --- |
| Atlas main | `9642dbbeb7831a04f685e253a9df99e001485f42` |
| Active integration branch | `agent/atlas-delivery-20261107` |
| Tested and rechecked PR head | `858c54a534a1b26269d84fedaaf41bd849551f21` |
| Active PR | [#7](https://github.com/Mrperkins/Cortexa_Atlas_v1/pull/7), open/draft; sole open PR at inspection; zero submitted reviews |
| Copilot main | `80c47b6cc8ee047353aa4b8555cbd5ea6c71c991` |
| Last engineering run | `atlas-engineering-20261119-reputation-projection`, [checkpoint](https://github.com/Mrperkins/Cortexa_Atlas_v1/blob/858c54a534a1b26269d84fedaaf41bd849551f21/docs/atlas-command/runs/2026-11-19-engineering-reputation-projection.md) |
| Engineering implementation commit | `a871b97b69a1de81e380fbb28d34ee506a3035fa`; followed by the tested documentation/lease-release head above |
| Backlog | 86 items: 13 verified, 5 in progress, 68 not started; zero accepted |
| Writer lease | Null at inspection; application branch was not written by this audit |
| Next engineering item | TRUST-06, in progress |
| Activation | Not authorized; unchanged |

Read the current master delivery plan (`libfile_57e61d1d40d881918007e20e22d1b619`), daily runbook, machine-readable backlog, master directive, ontology, phased implementation plan, original gap ledger, capability contract, latest engineering checkpoint and current Copilot predictive-trajectory roadmap. No applicable AGENTS.md was found in the remote tracked tree or workspace ancestors.

Repository rulesets returned an empty collection. Reading main branch protection returned HTTP 403, “Resource not accessible by integration”; this is an access limitation, not proof that protection is absent. No merge was attempted. Independent review and the project's own release gates remain applicable.

## Environment and source identity

A fresh working directory was populated from the current remote tree. All **267** materialized text/code blobs were checked against their Git blob SHAs, both before and after testing: 267 matched, zero missing, zero mismatched. Binary assets were omitted, so this is not a complete visual-asset or deployment checkout. Existing local material was reused only after matching the fresh remote manifest. The added audit reproduction is outside that manifest.

Locked install `npm ci --ignore-scripts --no-audit --no-fund` succeeded, adding 475 packages. Local runtime: Node 24.22.3 / npm 11.19.1. This differs from the project's Node 22 / npm 10.9.4 requirement; required-version results come from exact-head CI. Hosted logs show Node 22.23.4 and successful explicit npm 10.9.4 installation steps.

No local psql, postgres, initdb or Docker executable was available. Database integration evidence below comes from the inspected hosted exact-head run, not a local database execution. Shell Git authentication was unavailable; authenticated connector writes saved this audit on a separate documentation branch.

A headless Chromium startup probe exited 134 with `process_singleton_posix.cc:297`, `socket() failed: Operation not permitted (1)`. Browser E2E was **blocked**, not passed. No configured authenticated development/staging runtime was supplied or discovered in the inspected delivery checkpoint; authenticated application acceptance remains untested.

## Tests actually executed locally

All commands ran against the materialized tested head, with synthetic or stubbed inputs and no paid model calls.

| Command | Actual result and scope |
| --- | --- |
| `npm run check` | Exit 0; full TypeScript check |
| `npm run test:safety` | Exit 0; embeddings/schema, truth, security, governance/outbox, uploads, Command, Wave 2/3, UI source contracts, command contracts and capability contract |
| `node --experimental-strip-types scripts/verify-audited-trust.mjs` | Exit 0; actual extracted callbacks/storage methods and loopback HTTP with fake database/provider; Orphanet outage/empty/recovery and partial failure, scoped alert review, DDx parser and specialist/responder regressions; zero external requests or real DB writes |
| `npm run test:ddx-embedding-handlers` | Exit 0; generate/trajectory/stream, vector-not-ready text retrieval, validation, archive empty/partial/dual outage via fake services; not authenticated full-server HTTP |
| `npm run test:retrieval-ui` | Exit 0; server-rendered grounding notices for healthy/degraded/empty/unavailable states; not browser E2E |
| `node --experimental-strip-types scripts/verify-ddx-stream-lifecycle.mjs` | Exit 0; nine synthetic stream fixtures |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-startup-repro.mjs` | Exit 0; actual startup function with fake database, zero actual DDL and no captured destructive statement |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-retrieval-repro.mjs` | Exit 0; generate/stream text fallback retained evidence, with stubbed model requests and zero actual network requests |
| `node --import tsx script/build.ts` | Exit 0; client/server bundle built. Existing PostCSS `from` and oversized-chunk warnings remain |
| `node --experimental-strip-types scripts/verify-packaged-migrations.mjs` | Exit 0; relocated CommonJS bundle, missing/tampered SQL, history and rollback fixtures; not a production migration |
| `node --experimental-strip-types server/seed/verify.seed.ts` | Exit 0; commercial-use gate, normalization/provenance and batching fixtures |
| `node --experimental-strip-types server/seed/sources/verify.ddxplusLoader.ts` | Exit 0; parsing, coercion and adapter normalization fixtures |
| `node --experimental-strip-types server/seed/sources/verify.demoCases.ts` | Exit 0; synthetic demo corpus, deterministic IDs and provenance fixtures |
| `node --experimental-strip-types scripts/seed-demo.mjs --dry-run` | Exit 0; prepared 10 synthetic cases, imported 0, batches 1 |
| `node --check docs/atlas-command/runs/2026-11-19-verification-reputation-boundary-repro.mjs` | Exit 0; audit reproduction syntax |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-19-verification-reputation-boundary-repro.mjs` | **Exit 1**, expected invariant failed: actual null versus expected 6; V-19-01 below |

An initial fixture command mistakenly used `scripts/verify.ddxplusLoader.mjs`, which does not exist, and exited MODULE_NOT_FOUND after the seed checks passed. Its later chained commands did not run. The correct `server/seed/sources/*.ts` paths and dry run were then executed successfully as listed above. This was an audit invocation error, not an application regression.

## Exact-head CI evidence

[Run 44542398716](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/44542398716) was completed/success on `858c54a534a1b26269d84fedaaf41bd849551f21`. Inspected each job's steps and downloaded logs. No pending, skipped or earlier-head result is counted here.

| Job | Result | Evidence in logs |
| --- | --- | --- |
| [proofs](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/44542398716/job/135623927729) | Success | Offline proofs, seed/loader/demo dry run, truth/security/governance/upload checks, syntax and 54-capability source contract |
| [typed-contracts](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/44542398716/job/135624027698) | Success | DDx/stream/trust regressions, reputation pure projection, contracts, typecheck, build, packaged migration fixtures |
| [embedding-postgres](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/44542398716/job/135624027551) | Success | Real pgvector typmod/startup/index/data preservation and mismatch/nonvector/unbounded rollback cases |
| [wave2-postgis](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/44542398716/job/135624027702) | Success | PostGIS idempotent migration/GiST/forced-RLS cross-tenant denial; generated-alert replay/review/atomic rollback; reputation scoped query, event provenance, replay, withdrawal, expiry |
| [wave3-postgres](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/44542398716/job/135624027901) | Success | Idempotent migration, 21 forced-RLS tables, cross-tenant denial, synthetic-production and model-activation gates |

The reputation PostgreSQL test executes the extracted actual query against minimal disposable schema tables. It is useful query/integration evidence but does not exercise the authenticated endpoint, production schema end to end, or all timestamp boundaries. Expected constraint-rejection SQL errors in the Wave 2 container logs belong to passing negative tests; they were not treated as job failures.

## V-19-01 — Date conversion truncates reputation expiry milliseconds

**Backlog:** TRUST-06 / BASE-04. **Severity:** low, temporal correctness. **State:** reproducible, not fixed by this verifier. **Location:** [workflow.ts line 807](https://github.com/Mrperkins/Cortexa_Atlas_v1/blob/858c54a534a1b26269d84fedaaf41bd849551f21/server/command/workflow.ts#L807); the new occurrence conversion at line 806 uses the same lossy pattern.

Reproduction uses the actual extracted `explainClinicianMatches`, real pg timestamptz parser and real projection functions, with synthetic database-result rows. No actual database connection or SQL execution occurs in this additional reproduction; the existing CI integration execution is separately identified above.

- Request as-of: `2026-02-01T00:00:00.500Z`.
- PostgreSQL parser's expiry Date: `2026-02-01T00:00:00.750Z`; the SQL predicate `expires_at > asOf` should admit it.
- `new Date(String(expiry)).toISOString()` becomes `2026-02-01T00:00:00.000Z`.
- Direct lossless projection returns score **6**; the actual API projection with pg-shaped Date rows returns **null**.
- Reproduction prints these values and exits 1 with the failed invariant.

[Executable reproduction](./2026-11-19-verification-reputation-boundary-repro.mjs), first saved in audit commit `26acc01050d758dfba9666ba006bc6ec4762e6c3`.

**Engineering next action:** preserve Date precision when normalizing occurred/expiry values; handle Date instances directly and parse textual values without an intermediate Date string. Add a fractional-second case to the existing real PostgreSQL reputation test: score remains 6 before expiry and becomes unknown at/after expiry. Retain existing provenance/scope/withdrawal/replay coverage. Do not change clinical activation or mark all TRUST-06 accepted to close this small defect.

The snapshot's current provenance/withdrawal/replay checks otherwise passed. Unique source-event deduplication does not itself establish independent outcomes, real identity/credentials, reviewed contribution admission or historical reconciliation. Those remain the existing TRUST-06 completion work.

## Ingestion, provenance and integrated evidence audit

| Area | Actual observation | Backlog / limitation |
| --- | --- | --- |
| Public jobs/probes this run | **0 executed, 0 records imported**, no publisher requests, no public connector leases/checkpoints advanced | No implemented rights-approved public development/staging interface; not a failed publisher request and not healthy-empty data |
| Real adapter admission and workers | Current manifest requires `syntheticTestAdapter: true`, synthetic service identity/uses; connector guard rejects non-synthetic paths. Legacy scheduled ingestion lines remain commented out | INGEST-01/02 not started; legacy/manual import routes are not a substitute for admitted durable workers and were not invoked |
| Synthetic connector fixtures | Existing Wave 2 proof constructs 3 source batches, 5 facilities, 42 patients/encounters/observations; validates duplicate source IDs, fingerprint duplicate/conflict and future-recorded-time rejection | In-memory fixture counts, **not live imports** or persistent job checkpoint evidence |
| Demo seed | 10 prepared, 0 imported | Dry run only; no source access inferred |
| Source versions/raw snapshots/parser history | No public run artifact exists in this audit to inspect | INGEST-03 not started; raw hashes, upstream revisions and replay propagation unmeasured |
| Freshness/lag/coverage | Unknown for public feeds; no last-successful-fetch or sampling-denominator observation | INGEST-04 not started; missing coverage is not zero and never a healthy status |
| Rejects/dead letters/schema drift | No public job ran, so no measured public reject/dead-letter counts or drift result | Do not report zero rejects as evidence of quality; INGEST-02/04 |
| Rights/cadence/leases | Seed license-denial fixtures passed; no new source-specific endpoint or rights was approved or tested | Synthetic test licenses do not authorize arbitrary public-feed/literature ingestion; follow INGEST-01 and each adapter's cadence |
| Source independence/corrections/retractions | Fingerprint collision and canonical replay/withdrawal fixtures passed; cross-publisher upstream independence and public retraction propagation unverified | INGEST-03 and RARE-03 |
| Weather/public health | NWS/ECMWF and respiratory/wastewater/FluSight/outbreak adapters remain not started | INGEST-05/06; no ad-hoc importer or direct live call was created |
| Regional, vector, industrial and environmental evidence | World contracts/migrations/fixtures and deterministic briefing/card API remain not started | WORLD-01–05 / PLACE-02 and subsequent domain work; no measured dose, exposure, local case mix, antivenom stock or forecast asserted |
| Rare/difficult-case evidence | Outage vs empty, archive fallback and grounded response transport fixtures passed using synthetic/stubbed services | RARE-01–09 remain not started as full work items; current trust slices do not establish claim-span extraction, terminology migration or reviewed literature use |
| Place-to-patient evidence | No completed regional-context join or verified Place-to-case journey exists | RARE-05/06 / PLACE-05; source object IDs alone cannot prove entailment, geographic relevance or time fit |

A source-backed regional or case card still needs a licensed/versioned evidence span, measured or reported scope, event/publication/ingestion/as-of times, units/expiry and geographic support for the exact claim. This run cannot certify those future cards. Environmental proximity is not patient exposure; habitat is not pathogen detection; regional prevalence cannot exclude inherited/imported rare disease. Hypotheses, model forecasts and reviewed outcomes remain different states.

The preserved Command/enterprise functionality has synthetic/source-contract, replay and database isolation evidence as above. Patient trajectory remains research-only. Copilot was inspected, not modified or tested as a separate application, and its independence was not changed.

## Blockers and next engineering priorities

1. **TRUST-06:** fix V-19-01 with lossless timestamp conversion and an actual PostgreSQL fractional-second regression before extending real reviewed outcome admission; continue identity linkage and historical reconciliation. The verifier did not take over application work.
2. **BASE-02/04, REL-01/02:** provide a disposable authenticated runtime and usable browser execution. Local Chromium EPERM and missing local database tooling prevented local browser/database acceptance. Use hosted exact-head database CI in the meantime. BASE-04's next-action text still cites older head `7abbc937`; this audit supplies current head evidence without editing the writer's backlog.
3. **WORLD-01–05, TRUST-08, INGEST-01–04:** satisfy contract/rights dependencies, then build admitted durable workers with leases, checkpoints, snapshots and health. Only then exercise the weather/public-health adapters through their supported staging interfaces. Public cadence must be provided by those workers, not this daily audit.
4. **RARE-03/05/06, PLACE-02/05:** test evidence-span entailment, temporal/geographic fit, upstream independence and correction/retraction propagation through a real Place-to-investigation journey. Retain location-neutral inherited/imported alternatives.
5. **REL-03–08 / independent reviewers and owner:** security/privacy/accessibility, load/recovery/rollback, crew pilot and applicable clinical/source/legal activation gates remain open. Branch protection visibility is limited by the connector's permissions; no review was self-waived.

Both build automations remain active: the backlog is incomplete and contains no recorded full production authorization. No PHI, external clinical/public-health messages, cohort exports, agreements, new paid resources, destructive migration or clinical/production activation occurred.
