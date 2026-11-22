# Cortexa Atlas verification and ingestion audit — November 22, 2026

Run: `atlas-verification-20261122`. Role: verification and ingestion audit only. Tested application SHA: **`9472ecd3f326aa3efc59d75489ede953ae452687`** on `agent/atlas-delivery-20261107`, [draft PR #7](https://github.com/Mrperkins/Cortexa_Atlas_v1/pull/7). No application code, delivery backlog or original gap ledger was edited by this audit.

## Verdict

All five exact-head CI jobs succeeded with no skipped steps, and the available local typecheck, safety, behavior/handler/SSR, replay, source and packaged-build fixtures passed. No new application regression was reproduced within that coverage. The new synthetic clinician-account link/revocation slice has evidence of durable event/outbox writes, repeat-request handling, version conflicts, scope denial and revocation after original contribution removal. It does not verify real identity, clinical usefulness, expertise credit or production readiness. Public ingestion remains unavailable through an admitted durable public worker; **0 public jobs/probes executed, 0 public records imported**, and freshness/rights/coverage/correction evidence is unmeasured.

## Fresh baseline and scope

- Atlas main: `9642dbbeb7831a04f685e253a9df99e001485f42`.
- Integration/tested head: `9472ecd3f326aa3efc59d75489ede953ae452687`.
- Complete latest implementation: `1e153b4d9589654ebe8498b998474819797a8f19`; final tested head changes only backlog, ledger and engineering evidence.
- Copilot main: `80c47b6cc8ee047353aa4b8555cbd5ea6c71c991`; unmodified by this audit.
- Sole open Atlas PR: #7, draft, zero submitted reviews. Writer lease is null. No accepted production checkpoint supersedes it.
- Backlog: 86 items; 13 verified, 5 in progress, 68 not started, zero accepted. `next_item` is TRUST-06. Production activation is not authorized.

Read the current full master delivery plan `libfile_57e61d1d40d881918007e20e22d1b619` and freshly fetched runbook, backlog, master directive, target ontology, implementation plan, original gap ledger and capability contract at the tested SHA. Read the [latest engineering checkpoint](https://github.com/Mrperkins/Cortexa_Atlas_v1/blob/9472ecd3f326aa3efc59d75489ede953ae452687/docs/atlas-command/runs/2026-11-22-engineering-clinician-actor-links.md) and current Copilot predictive-trajectory roadmap. The remote recursive tree is complete and contains no AGENTS.md; no ancestor AGENTS.md exists in this workspace.

Prepared a separate verification directory. Reused bytes only after comparing each Git blob hash against the fresh exact-head remote tree: **281 text/code files matched; zero mismatches**. Binary/reference assets were omitted. This is a verified source/test snapshot, not an authenticated full shell checkout or deployed runtime. A final remote-head check preceded saving this audit; the integration branch remained at the tested SHA. The audit is a separate documentation-only checkpoint based on that SHA, without changing the engineering branch or opening a competing implementation PR.

## Actual local execution

Local runtime: Node **24.22.3**, npm **11.19.1**. CI logs show Node **22.23.5** and the successful npm 10.9.4 installation step before locked dependency installation. The Node 24 warning for GitHub action internals is distinct from the selected Node 22 application runtime.

| Command / action | Actual result and scope |
| --- | --- |
| `npm ci --ignore-scripts --no-audit --no-fund` | Exit 0, 475 packages installed in the verification directory. An initial setup invocation in the parent directory failed for lack of its package/lockfile; corrected before tests. |
| `npm run check && npm run test:safety` | Exit 0. Full typecheck; embedding/schema, truth, security, governance/outbox, upload, Command/Wave 2/3, deterministic replay, UI source contracts and 54-capability/34-file preservation contract. Source-token contracts are not runtime feature acceptance. |
| `npm run test:ddx-embedding-handlers && npm run test:retrieval-ui && node --experimental-strip-types scripts/verify-ddx-stream-lifecycle.mjs` | Exit 0. Actual extracted DDx callback/fake-transport behavior, archive healthy-empty/partial/dual-outage states, grounding SSR and nine stream lifecycle fixtures. No live model calls or HTTP authentication. |
| `node --experimental-strip-types scripts/verify-audited-trust.mjs && node --experimental-strip-types scripts/verify-reputation-time.mjs` | Exit 0. Rare-catalog publisher failure/empty semantics, alert and specialist/responder regressions, Date/text/offset/fractional reputation-time and expiry/replay fixtures. |
| `node --import tsx scripts/verify-outcome-attribution.mjs && node --import tsx scripts/verify-clinician-actor-links.mjs` | Exit 0. Real resolver/preparation/read functions with fake DB/services; actual extracted service/UI callbacks and registered handlers, validation/status/envelope behavior, role/purpose/environment denial, malformed-latest suppression, reducer separation and SSR. Authentication middleware, real network routes and browser interaction are not executed by these fixtures. |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-startup-repro.mjs && node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-retrieval-repro.mjs` | Exit 0. Existing startup guard captures no destructive DDL; both DDx paths retain independent text fallback. Reported model requests are mocked downstream calls, with actual network requests 0. |
| `npm run build` | Exit 1 locally: tsx CLI IPC `listen EPERM`. Not counted as passed. |
| `node --import tsx script/build.ts && node --experimental-strip-types scripts/verify-packaged-migrations.mjs` | Exit 0 through the same build module via loader; frontend/server bundle and moved-bundle/missing/tampered/history/rollback fixtures passed. Existing PostCSS and bundle-size warnings remain. Normal `npm run build` passed separately in exact-head CI. |
| `node --experimental-strip-types server/seed/verify.seed.ts && node --experimental-strip-types server/seed/sources/verify.ddxplusLoader.ts && node --experimental-strip-types server/seed/sources/verify.demoCases.ts && node --experimental-strip-types scripts/seed-demo.mjs --dry-run` | Exit 0. License/normalization/demo fixtures; **10 prepared, 0 imported**, one dry-run batch. License labels in fixtures do not approve a real publisher. |
| `git ls-remote https://github.com/Mrperkins/Cortexa_Atlas_v1.git HEAD` | Exit 128: shell credentials unavailable. Authenticated repository reads and docs-only mutations are available. |
| Executable/configuration probe | No psql, postgres, initdb or Docker; no configured DATABASE_URL. No local PostgreSQL job was executed or claimed. |
| `chromium --headless --no-sandbox --disable-gpu --user-data-dir=/tmp/atlas-v22-browser --dump-dom about:blank` | Exit -6: singleton socket EPERM. No browser acceptance or screenshot evidence. |

The existing `scripts/e2e-smoke.mjs` was inspected but not executed: it requires a running Atlas, writes trajectory/outcome fixtures, exercises federated export and attempts optional DDx. No authenticated disposable application/database runtime was supplied. Its absence is a BASE-02/04 and REL-01/02 acceptance gap; the fake-service tests and CI database jobs do not replace it. No production/remote application target was probed.

## Exact-head CI independently inspected

[CI run 45036464010](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45036464010), application head `9472ecd3f326aa3efc59d75489ede953ae452687`: **all five jobs completed successfully; no skipped steps**. These are inspected existing CI results for the exact tested head, not newly dispatched tests or old-head substitutes. Decoded logs were inspected for typed-contracts and each database job.

| Job | Result | Evidence and boundary |
| --- | --- | --- |
| [proofs](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45036464010/job/137251213270) | Success | Offline proofs, seed dry run and syntax checks. |
| [typed-contracts](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45036464010/job/137251269804) | Success | DDx/stream, trust, reputation, outcome attribution, actor-link handlers/SSR, typecheck, production build and packaged migration/rollback. |
| [embedding-postgres](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45036464010/job/137251269821) | Success | Real pgvector typmod, repeat startup, stable data/index, absent column, mismatch/nonvector/unbounded rollback. |
| [wave2-postgis](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45036464010/job/137251269816) | Success | PostGIS/GiST/idempotent migration/forced-RLS cross-tenant denial; generated-alert revision/replay/rollback; reputation text/Date precision; actual Drizzle attribution and actor-link lifecycle fixtures. |
| [wave3-postgres](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45036464010/job/137251269961) | Success | Idempotent migration, 21 forced-RLS tables, cross-tenant denial, synthetic-production and model-activation gates. |

The new actor-link PostgreSQL fixture extracts the actual existing command wrapper, workflow writer and event-append implementation and executes them through real Drizzle in an isolated loopback atlas_wave2 schema. It applies authoritative event-table/index DDL from migrations 0001–0003, plus minimal clinician/contribution fixtures. It tests write-disabled denial, source lineage, append/outbox, identical replay, changed-payload idempotency conflict, stale stream version, tenant/environment scope, non-synthetic target rejection, contribution removal followed by revocation, repeat revocation, and malformed latest payload suppression. Its asserted final counts are one synthetic origin plus three link versions (including the deliberate malformed fixture), four pending metadata outbox entries, and no duplicate events from replay/conflicts. These are disposable test records, not imported publisher or clinical data.

The tests demonstrate sequential replay/version conflicts, not a complete multi-process concurrency, crash-recovery or full authenticated HTTP/UI lifecycle. The minimal actor-link schema is not full application-schema/RLS acceptance; the separate existing RLS jobs retain their own scope. Outcome-attribution snapshots identify selected author/source records; they do not establish clinical usefulness or outcome-submission/correction/notification idempotency end to end.

## Latest-slice source audit

At the tested SHA:

- `server/command/wave2-routes.ts:187–203`: GET/POST use administrator permission and operations purposes; POST strictly parses the browser-safe input.
- `server/command/workflow.ts:29–34`: canonical-write guard precedes preparation and the existing append path; real identity, credentials and clinical-routing flags are false.
- `server/command/clinician-actor-links.ts:13–22,47–80`: non-production synthetic principal required; scoped contribution/source-author checks and eligible synthetic target required for linking.
- `server/command/clinician-actor-links.ts:33–46`: revocation can use prior immutable link lineage when the original contribution projection is absent.
- `server/command/clinician-actor-links.ts:102–149`: choose latest before validation/target admission; malformed latest payload does not expose an older mapping. Milliseconds are preserved.
- `client/src/components/command/clinician-actor-links.tsx:18–30,50–62`: synthetic limitation, recorded time, distinct link/original source events, version, revocation and unavailable/error states; invalidation occurs after mutation success/failure. Actual browser focus, interaction, cache transitions and session-change isolation remain untested here.

No automatic real identity/credential verification, clinical usefulness decision or reputation award is introduced by this slice. Real credential workflow and correction/retraction-aware eligibility remain open under TRUST-06, EXP-001/002, OUT-001, PRES-009/012 and OWN-009/011. A revoked account link is not proof that every historical expertise derivative was withdrawn; that wider propagation is not yet implemented/accepted.

## Ingestion, freshness and source-health audit

| Area | Actual state/action | Required backlog/evidence |
| --- | --- | --- |
| Supported public jobs/probes | **0 executed; 0 public records imported; no public connector lease/cursor/checkpoint advanced** | INGEST-01/02: no rights-admitted durable public interface exists to run. Do not build an ad-hoc importer in this audit. |
| Current connector admission | `shared/continuous-workflow.ts:34–63` requires syntheticTestAdapter, synthetic service identity, synthetic/development permitted uses and syntheticOnly license; `server/command/connectors.ts:42–52,239–248` enforces synthetic flags/health and staging/production denial | Separate rights/endpoint/coverage admission, INGEST-01. Synthetic health is not public connectivity. |
| Legacy ingestion | Startup schedules remain commented out at `server/index.ts:625–629`; manual sourcer import still exists and was not invoked | Not proof that the stored corpus is static. Operational cadence requires durable workers, INGEST-02. |
| License enforcement | `server/routes.ts:1774–1804` retains opt-in ATLAS_STRICT_LICENSE at the legacy manual-import route; metadata-only/synthetic guards are separate | Existing CONN-006 / INGEST-01 gap. Seed-license tests do not prove fail-closed ingest/query/export/train policy across the app. No non-admitted source was fetched. |
| Recorded source fixtures | Existing Wave 2 builds 3 synthetic source batches, 5 facilities and 42 patient/encounter/observation records; source-ID uniqueness, duplicate/fingerprint/conflict and future-recorded-time checks pass | In-memory synthetic scenario counts, not 42 live clinical or public imports. |
| Raw snapshots/source versions/independence | No public-run raw hash/parser/version archive or upstream event reconciliation to sample | INGEST-03. Several reports of one ministry release must not count as independent cases. |
| Freshness, lag, rejects, dead letters, schema drift | **Unmeasured for public data**, not zero rejects/lag or a healthy source state | INGEST-02/04; need actual attempts, checkpoints, failure/recovery and coverage evidence. |
| Corrections/retractions/rights withdrawal | Reputation and synthetic event correction/replay fixtures pass within their scope; no full public-source-to-card invalidation trace exists | WORLD-03 / INGEST-03/04 / RARE-03; preserve superseded truth and hide withdrawn derivatives. |
| Weather/respiratory/wastewater/outbreak feeds | No permitted live NWS/ECMWF/CDC/local/WHO/BEACON job executed | INGEST-05/06 and domain prerequisites remain not started. Publisher cadence was not probed through an unimplemented adapter. |
| Industry/air/water/vectors/envenomation | No supported live worker/card chain to exercise | WORLD-01–05 and domain adapters; permit/proximity is not dose, habitat/migration is not infection. |

Public publisher versions, geographic coverage, raw snapshots, rejection/dead-letter counts and lag therefore remain unknown. No source terms were newly approved and no live model called. The audit did not retry absent feeds or fabricate import/health evidence.

## Rare-case evidence and place-to-patient fit

Rare-catalog/JSON/SSE failure-state tests passed. They verify truthful availability and transport behavior, not rare-disease diagnostic accuracy, per-article entitlement, claim entailment, terminology release correctness or benchmark contamination. Metadata-only exclusion and seed-license fixtures remain useful bounded guards; title/catalog metadata is not patient evidence.

WORLD-01–05, PLACE-01–05, INGEST-01–06 and RARE-01–09 remain not started in the delivery backlog. The canonical synthetic collaboration/outcome substrate already exists, so RARE-08's broader integrated journey must not be confused with absence of all collaboration code. No completed Place briefing/card API or regional/historical patient-context join was available for claim sampling. Card entailment and geographic/time-fit tests are **unavailable, not passed**.

Required next evidence for PLACE-02/05 and RARE-03/05/06: resolve each clinical assertion to a rights-eligible versioned span, then verify subject, negation, population, units, source collection/publication/ingestion/as-of times, expiry, spatial support and upstream independence. Test source correction/retraction invalidation through both briefing and case investigation. Preserve location-neutral retrieval and inherited/imported alternatives; a patient's current county is not lifetime exposure. Outcome attribution or two agreeing models cannot substitute for this evidence.

## Blockers and next engineering priorities

1. **TRUST-06 / EXP-001/002 / OUT-001 / PRES-009/012:** no new bounded regression reproduced. Implement explicit certainty/usefulness and correction/retraction eligibility before expertise credit; real identity/credential verification and historical score reconciliation remain separate gates.
2. **BASE-02/04 / REL-01/02:** local socket restrictions, absent PostgreSQL tooling and no authenticated disposable application target prevent full local API/browser acceptance. Existing exact-head database CI is passing with the narrower scope above. Engineering/runtime owner must provide or establish the disposable stack before those gates can pass.
3. **WORLD / INGEST-01–04 / CONN-006:** implement rights-aware admission, durable leases/checkpoints/retry/dead-letter workers, snapshots, independence and measured health. Do not enable legacy manual import as a substitute for the approved public pathway.
4. **PLACE-02/05 / RARE-03/05/06:** implement and test the complete evidence-to-briefing-to-case journey, entitlement/entailment, temporal/geographic fit and correction propagation.
5. **Independent reviewers and release owners:** draft PR has zero submitted reviews and no full-scope production authorization. Security/privacy, accessibility, load/recovery/rollback, clinician pilot and source/legal/clinical acceptance remain open. Green build/CI alone cannot close them.

The artifact adds documentation only on a separate audit branch. No application/backlog/ledger mutation, real PHI, paid resource, agreement, production data write, cohort export, external notification, clinical message or clinical activation occurred. Copilot remains independent; patient trajectories stay research-only. Both existing automations remain active because accepted full scope and recorded production authorization are absent. No application-CI claim is made for this documentation commit.
