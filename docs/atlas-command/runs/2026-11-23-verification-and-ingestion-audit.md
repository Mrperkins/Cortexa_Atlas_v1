# Cortexa Atlas verification and ingestion audit — November 23, 2026

Run `atlas-verification-20261123`. Verification/ingestion-audit role only. Tested application SHA: **`51110d2044efb97a243d90a281b57439fcfe1acb`**, branch `agent/atlas-delivery-20261107`, [draft PR #7](https://github.com/Mrperkins/Cortexa_Atlas_v1/pull/7). This audit does not edit application code, the delivery backlog or original gap ledger.

## Verdict

All five exact-head CI jobs completed successfully with no skipped steps. Available local typecheck, safety, replay, behavioral/registered-handler/SSR, source fixtures and loader-based build/packaged-migration checks passed. No new application regression was reproduced within that coverage. The new usefulness workflow verifies a bounded synthetic review and current-source prerequisite state; it does not award reputation, verify real credentials or establish clinical usefulness. Public ingestion remains unavailable through a rights-admitted durable public worker: **0 public jobs/probes executed, 0 public records imported**, with public freshness/lag/reject/coverage evidence unmeasured. Production readiness remains unproven.

## Fresh baseline, documents and writer isolation

- Atlas main: `9642dbbeb7831a04f685e253a9df99e001485f42`.
- Current integration/tested head: `51110d2044efb97a243d90a281b57439fcfe1acb`.
- Complete latest implementation: `d5799b0b31fea0a418af6cfb32c507ebfc845c6f`; the final tested head changes documentation/backlog/ontology only.
- Copilot main: `80c47b6cc8ee047353aa4b8555cbd5ea6c71c991`; unmodified.
- Sole open Atlas PR: #7, draft, zero submitted reviews. Writer lease is null.
- Delivery backlog: 86 items, 13 verified, 5 in progress, 68 not started, zero accepted. Next item TRUST-06; no recorded full-scope production authorization or newer accepted checkpoint.

Read the current full master delivery plan `libfile_57e61d1d40d881918007e20e22d1b619`, freshly fetched runbook/backlog, governing directive, ontology, implementation plan, original gap ledger, capability contract, latest [engineering checkpoint](https://github.com/Mrperkins/Cortexa_Atlas_v1/blob/51110d2044efb97a243d90a281b57439fcfe1acb/docs/atlas-command/runs/2026-11-23-engineering-contribution-usefulness.md) and current Copilot trajectory roadmap. No tracked or workspace-ancestor AGENTS.md applies.

Prepared a separate verification directory. Every reused text/code blob was checked against the freshly fetched exact-head remote tree: **286 matched, zero mismatches**; binary/reference assets omitted. This is a hash-verified source/test snapshot, not an authenticated full shell checkout or deployed application. Application branch/main/PR state was freshly inspected, and the application head remained unchanged before saving. The dated report is committed on a separate docs-only audit branch based on the tested SHA, without changing the engineering branch or creating a competing implementation PR.

## Actual local execution

Local runtime: Node **24.22.3**, npm **11.19.1**. CI logs show Node **22.23.5** and the successful explicit npm 10.9.4 installation step before locked installation. No CI action-runtime warning is treated as an application Node-version failure.

| Command / action | Actual result and limit |
| --- | --- |
| `npm ci --ignore-scripts --no-audit --no-fund` | Exit 0, 475 locked packages installed. |
| `npm run check && npm run test:safety` | Exit 0. Typecheck, embedding/schema, truth, security/governance/outbox, upload, Command/Wave 2/3, deterministic replay, UI source contracts and 54-capability/34-file preservation contract. Source-token checks alone are not full feature acceptance. |
| `npm run test:ddx-embedding-handlers && npm run test:retrieval-ui && node --experimental-strip-types scripts/verify-ddx-stream-lifecycle.mjs` | Exit 0. Real extracted callback/fake-transport behavior, archive healthy-empty/partial/dual-outage states, grounding SSR and nine stream lifecycle fixtures; no live model or authenticated HTTP/browser session. |
| `node --experimental-strip-types scripts/verify-audited-trust.mjs && node --experimental-strip-types scripts/verify-reputation-time.mjs` | Exit 0. Rare-catalog failure/empty semantics, alert/specialist/responder regressions and reputation Date/text/offset/fractional expiry/replay fixtures. |
| `node --import tsx scripts/verify-outcome-attribution.mjs && node --import tsx scripts/verify-clinician-actor-links.mjs && node --import tsx scripts/verify-contribution-usefulness.mjs` | Exit 0. Actual source/preparation/read functions with fake DB/services, extracted writer/UI callbacks and registered handlers, strict input/status/envelope behavior, role/purpose/environment/investigation/self-review denial, source/link changes, withdrawal after source loss, malformed-latest/outage behavior, clinical-reducer separation and SSR. Authentication middleware, live network and real browser are not executed. |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-startup-repro.mjs && node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-retrieval-repro.mjs` | Exit 0. No captured destructive startup DDL; both DDx paths preserve text fallback. Actual network requests 0; downstream model-request counts refer to mocked calls. |
| `npm run build` | Exit 1 locally: tsx CLI IPC pipe `listen EPERM`. Not counted as passed. |
| `node --import tsx script/build.ts && node --experimental-strip-types scripts/verify-packaged-migrations.mjs` | Exit 0 via the same build module through the loader. Frontend/server bundle and moved/missing/tampered/history/rollback migration fixtures passed. Existing PostCSS/bundle-size warnings remain. Normal npm build passed separately in exact-head CI. |
| `node --experimental-strip-types server/seed/verify.seed.ts && node --experimental-strip-types server/seed/sources/verify.ddxplusLoader.ts && node --experimental-strip-types server/seed/sources/verify.demoCases.ts && node --experimental-strip-types scripts/seed-demo.mjs --dry-run` | Exit 0, license/normalization/source/demo fixtures. **10 prepared, 0 imported**, one dry-run batch. Fixture license labels do not approve real publisher terms. |
| `git ls-remote https://github.com/Mrperkins/Cortexa_Atlas_v1.git HEAD` | Exit 128: shell credentials unavailable. Authenticated repository reads/docs-only publication are available. |
| Executable/configuration probe | No psql/postgres/initdb/Docker; no configured DATABASE_URL or ATLAS_BASE_URL. No local database test or running application target was used. |
| `chromium --headless --no-sandbox --disable-gpu --user-data-dir=/tmp/atlas-a23-browser --dump-dom about:blank` | Exit **127**: `/usr/lib/chromium/chromium` not found. The wrapper exists but its browser executable does not. This run's observed failure differs from the earlier socket-EPERM probe; no browser test is claimed. |

BASE-02/04 and REL-01/02 retain the full runtime/browser gate. Existing `scripts/e2e-smoke.mjs` requires a running application and writes synthetic trajectory/outcome/federation fixtures, with optional DDx. It was not executed against an unknown or remote application. No production target, real PHI, model key or paid service was used. Database evidence below is independently inspected exact-head CI, not local database execution.

## Exact-head CI inspected

[Run 45199856940](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45199856940), head `51110d2044efb97a243d90a281b57439fcfe1acb`: **five completed-success jobs, no skipped steps**. Existing CI was inspected rather than newly dispatched. Decoded typed-contract and database-job logs were checked for the actual new and preserved fixture results. No old-head/pending/skipped result substitutes for this evidence.

| Job | Actual result and scope |
| --- | --- |
| [proofs](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45199856940/job/137780118433) | Success: offline proofs, seed dry run and syntax. |
| [typed-contracts](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45199856940/job/137780355189) | Success: DDx/stream/trust/reputation, attribution/account-link/usefulness handler/SSR fixtures, typecheck, normal npm build and packaged migration/rollback. |
| [embedding-postgres](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45199856940/job/137780355013) | Success: actual pgvector typmod, repeat startup, preserved data/index, absent-column, mismatch/nonvector/unbounded rollback. |
| [wave2-postgis](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45199856940/job/137780354999) | Success: PostGIS/GiST/idempotent migration/forced-RLS cross-tenant denial; generated-alert revision/replay/rollback; reputation precision; actual Drizzle attribution, account-link and usefulness lifecycle. |
| [wave3-postgres](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45199856940/job/137780354955) | Success: idempotent migration, 21 forced-RLS tables, cross-tenant denial, synthetic-production and model-activation gates. |

The extended `scripts/verify-clinician-actor-links-postgres.mjs` uses actual extracted event writer, command wrapper and workflow functions through real Drizzle in an isolated loopback atlas_wave2 schema. It verifies usefulness append/outbox, identical replay, changed-payload idempotency conflict, stale version conflict, different-actor review, tenant/environment scope, a positive synthetic prerequisite state with credit still false, missing/changed/wrong-stream outcome source, confirmed vs possible/probable/inconclusive/false-signal certainty, not-useful correction, link revocation and withdrawal after contribution removal. Three usefulness versions and three corresponding outbox records are asserted; replays/conflicts do not add duplicates.

Correction tests append source versions and alter disposable projection pointers. The wrong-stream negative test deliberately corrupts/restores fixture metadata. They do not demonstrate a complete supported outcome-correction/retraction service, clinical projector replay, privileged-database tamper resistance, multi-process/crash recovery, or authenticated end-to-end UI lifecycle. Minimal fixture tables are not full application-schema/RLS acceptance; the existing separate RLS jobs retain their own scope. Positive `syntheticPrerequisitesMet` is not a nonzero expertise award.

## Source audit of the latest review slice

- `server/command/contribution-usefulness.ts:15–20`: synthetic administrator/operations guard plus investigation-scope policy.
- `server/command/contribution-usefulness.ts:31–66`: scoped outcome/source join with canonical outcome stream, payload IDs, confirming actor, review actor/time, certainty and occurrence/recording boundaries; contribution author/source/reveal admission is re-resolved.
- `server/command/contribution-usefulness.ts:69–101`: strict input, deterministic stream, server-bound source/reviewer, existing version/idempotency path; withdrawal retains prior lineage and self-review is denied.
- `server/command/contribution-usefulness.ts:104–148`: validate latest record before readback, re-evaluate source IDs/author/certainty and current actor link, suppress malformed latest, propagate infrastructure errors and return credit/real-identity/clinical-use flags false.
- `shared/contribution-usefulness.ts:33–44`: useful verdict, current source, confirmed certainty class and available synthetic clinician link are necessary prerequisites. Uncertain/not-useful/withdrawn cannot become positive.
- `server/command/wave2-routes.ts:208–219` and `client/src/pages/command.tsx:1033`: administration routes and synthetic-admin panel gate. The investigation panel preserves the existing outcome UI; full browser/session/cache behavior remains untested.

"Independent" here means a different synthetic actor ID, not verified independent humans or organizations. A confirmed outcome label and source linkage do not validate the underlying clinical confirming evidence. `syntheticPrerequisitesMet` is query-time advisory state, not an atomic authorization for a future score write. No reviewed-usefulness-to-score positive/nonzero propagation or general withdrawal of all historical expertise derivatives is established by this slice. These remain TRUST-06 / EXP-001/002 / OUT-001 / PRES-009/012 and OWN-009/011 gates, not newly reproduced application failures.

## Ingestion and source-health audit

| Area | Actual action/state | Required work/evidence |
| --- | --- | --- |
| Supported public jobs/probes | **0 executed, 0 public records imported**; no public connector lease/cursor/checkpoint advanced | INGEST-01/02: rights-approved durable public interface absent. No ad-hoc importer or unimplemented live call was made. |
| Admission | `shared/continuous-workflow.ts:34–62` requires syntheticTestAdapter, synthetic service identity, synthetic/development uses and syntheticOnly license; connector guard at `server/command/connectors.ts:42–52` denies staging/production | Separate real-source rights/endpoint/coverage admission, INGEST-01. Existing synthetic health is not public connectivity. |
| Legacy refresh/import | Startup schedules remain commented out at `server/index.ts:625–629`; manual `/api/sourcer/import` still exists and was not invoked | Do not infer that the corpus is static. Durable publisher-cadence workers remain INGEST-02. |
| License | `server/routes.ts:1774–1804` retains opt-in ATLAS_STRICT_LICENSE for legacy manual import; metadata-only/synthetic guards are distinct | Known CONN-006 / INGEST-01 gap. Passing seed-license fixtures do not establish fail-closed app-wide ingest/query/export/train rights. |
| Source fixtures | 3 synthetic batches, 5 facilities, 42 patient/encounter/observation records; source-ID uniqueness, duplicate/fingerprint/conflict and future-recorded-time checks passed | In-memory scenario counts, not persistent public or clinical imports. Seed dry run: 10 prepared, 0 imported. |
| Raw snapshots, versions, independence | No public-run raw hash/parser/version archive or upstream-report reconciliation to sample | INGEST-03; reports derived from one statement are not independent case evidence. |
| Freshness/lag/rejects/dead letters/schema drift | **Unmeasured for public sources**, not zero or healthy | INGEST-02/04: actual attempts, checkpoints, failure/recovery, drift and geographic/time coverage evidence needed. |
| Correction/retraction/rights withdrawal | Synthetic review/account-link/reputation correction tests pass within their scope; no full public source-to-card invalidation chain | WORLD-03 / INGEST-03/04 / RARE-03 remain open. |
| Weather/respiratory/wastewater/outbreak feeds | No permitted NWS/ECMWF/CDC/local/WHO/BEACON worker/probe executed | INGEST-05/06 not started; publisher cadence not probed via an absent adapter. |
| Air/water/vector/industrial/trauma/envenomation | No supported live worker-to-card chain available | WORLD-01–05 and domain adapters. Proximity/permit is not exposure/dose; habitat/migration is not pathogen presence. |

Public versions/raw snapshots, rejected/dead-letter counts, lag, geographic coverage, source independence and correction propagation are unknown. No source rights were newly approved and no live model called. A missing worker was not bypassed by re-enabling legacy import or inventing an endpoint.

## Rare-case evidence and Place-to-patient fit

Rare-catalog, archive, JSON/SSE and metadata-only/license fixtures passed within their stated scope. They establish availability and transport semantics, not rare-disease diagnostic accuracy, per-record evidence entitlement/entailment, terminology release validation or first-presentation retrieval performance. A catalog/title/source ID is not clinical evidence.

WORLD-01–05, PLACE-01–05, INGEST-01–06 and RARE-01–09 remain not started in the delivery backlog. Existing canonical synthetic collaboration/outcomes are present; this is not absence of all rare-case collaboration code. The integrated Place briefing/card API and regional/historical patient-context join are unavailable for claim sampling. Entailment and spatial/temporal fit acceptance are therefore **unavailable, not passed**.

Required next evidence for PLACE-02/05 and RARE-03/05/06: map each clinical claim to a rights-eligible versioned span; validate subject/negation/population/units, collection/publication/ingestion/as-of/expiry times, spatial support and upstream independence; propagate corrections/retractions into both briefing and case evidence. Test location-neutral retrieval and lifetime geography/exposure so current regional prevalence cannot exclude inherited/imported alternatives. Two agreeing models or a usefulness review cannot substitute for that validation.

## Blockers and next engineering priorities

1. **TRUST-06 / EXP-001/002 / OUT-001 / PRES-009/012:** no new bounded regression reproduced. Connect admitted reviewed evidence to replay-safe synthetic expertise, proving positive/nonzero replay and correction/withdrawal propagation; keep real credential, confirming-evidence and historical reconciliation gates explicit.
2. **BASE-02/04 / REL-01/02:** local DB tooling and a configured disposable application target remain absent. The current Chromium wrapper cannot find its executable (exit 127). Runtime owner must establish the synthetic stack before full API/browser/session/cache acceptance; exact-head CI database success is narrower evidence.
3. **WORLD / INGEST-01–04 / CONN-006:** implement rights-aware public admission and durable source workers with actual leases/checkpoints, retries/dead letters, versions/snapshots/independence and measured health before live permitted exercises.
4. **PLACE-02/05 / RARE-03/05/06:** implement and test the full evidence-to-briefing-to-case/outcome journey, entailment, temporal/geographic fit and invalidation.
5. **Independent reviewers and release owners:** draft PR has zero submitted reviews and no full-scope production authorization. Security/privacy, accessibility, load/recovery/rollback, crew pilot and source/legal/clinical acceptance remain open. Passing build/CI alone is insufficient.

This audit adds documentation only on a separate branch. No application/backlog/ledger change, real PHI, paid resource, production data write, agreement, cohort export, external notification/message or clinical activation occurred. Copilot remains independently authoritative and patient trajectories research-only. Both existing automations remain active because accepted full scope and production authorization are absent. No application-CI claim is made for the documentation commit.
