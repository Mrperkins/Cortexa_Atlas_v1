# November30 afternoon engineering — immutable synthetic boundary capture

Status: functional delta implemented and locally verified; exact-head CI pending, no release/source/patient/clinical activation. PR7draft/unmerged. Original86items/12packages retained; counter21until required CI/independent evidence passes.

## Recorded dependency-ready objective

```json
{
  "objective_ids": [
    "BASE-01.region_boundary_capture_baseline",
    "WORLD-02",
    "PLACE-02"
  ],
  "prerequisite_evidence": [
    "Fresh89d4177/main9642dbb/sole draftPR7/lease null; governing docs/master/newest audit read.",
    "Pending Place geometry diagnostic and actual local SQL foundation exist; current exactCI retry fails before steps, causeunknown, external gate retained.",
    "Fresh remote source materialized; disposable rootless PostgreSQL/PostGIS bootstrap permitted with no PHI/prod resources."
  ],
  "expected_behavior": "Capture server-read bounded valid synthetic region EWKB and source/region metadata in immutable versioned event/outbox; exact fingerprint/CAS/idempotency, replay after correction/deletion; current-vs-history read diagnostics and admin UI. No user geometry, authority approval, patient/containment or clinical admission; existing Place cards unchanged.",
  "changed_surfaces": [
    "typed region boundary contract",
    "read/capture server and actual event/outbox workflow",
    "guarded admin API and relevant Place evidence UI",
    "behavioral/API/SSR/PostGIS concurrency/replay/rollback/isolation tests",
    "backlog/originalgap/ontology/run evidence"
  ],
  "required_tests": [
    "Actual bounded PostGIS valid/empty/invalid/oversize/future/same-timestamp correction and current binding hash.",
    "Exact same-key replay/CAS, row lock/concurrent correction and atomic event/outbox/expiry rollback, RLS/org/owner/tenant/environment exclusion/poisoned history.",
    "Registered auth HTTP, failed/loading UI hides stale history/raw geometry; typecheck/safety/build/preservation; required exact-headCI separate."
  ],
  "rollback": "Reuse existing checked immutable event/outbox DDL; no physical migration/backfill. Disable new capture/read route/panel while retaining immutable events and existing Place/source capabilities.",
  "definition_of_done": "New bounded capture/read behavior and negative paths actually pass available tests; exactCI blocked/unavailable neverpassed; all86originaltuples/12packages/gates preserved; no capability credit until requiredCI; CAS checkpoint and release lease.",
  "next_ready": "Bind subsequent Place captures to exact immutable boundary pins, preserve historical compatibility/invalidate corrections; then licensed source claim spans and integrated Place/case/rare work."
}
```

## Fresh baseline and ownership

Main9642dbbeb7831a04f685e253a9df99e001485f42; integration89d4177230d51dd495f014218e4b6816c545678d; sole draftPR7; prior lease null. CAS writer lease9d710a61cf80b98e57c44ed5e3fae793b84d663a before application edits. Fresh Library master/runbook/directive/ontology/implementation/originalgap/backlog/capability/fullscope and newest audit1dbe744e read; noAGENTS in remote tree or accessible inherited paths. Copilot3742cb862f636a8818e386775de4bd58c581447d unchanged. Reviews/rulesets empty; main protection403 inaccessible/not waived. Shell git ls-remote128 auth unavailable; connector expected-head CAS used, no force push.

420nonbinary/reference source paths materialized from fresh Git authority (237hash-verified copies+183fresh current reads); first inspection416baseline matches/4expected edits/no missing or unexpected mismatch. Other binary/reference assets not claimed as authenticated complete checkout. Node22.23.5; initial broad npm scripts used host npm11.19.1. Final locked npmci475packages/check/safety/normalbuild/package/target behavior explicitly Node22/npm10.9.4. Rootless owned PostgreSQL17.12/PostGIS3.5.2/pgvector0.8 package extraction from configured Debian snapshot20261130T180000Z; UTF8 disposable loopback atlas_wave2. No root/system install/paid resources/production credentials. CI PG16/PostGIS3.4 remains separately unverified. Server stopped after SQL tests.

## Functional delta and preserved boundary

New shared/region-boundaries.ts, server/command/region-boundaries.ts and recordRegionBoundary workflow capture only server-read bounded≤64KiB valid nonempty EPSG4326 Polygon/MultiPolygon EWKB plus exact current region/source metadata. Strict request accepts region/fingerprint/expectedSequence/idempotency key only; client-supplied geometry/authority claims rejected. Existing canonical event/outbox transaction stores immutable shape bytes, actor/scope/request/boundary seals and unreviewed authority state. Global append lock then region FOR SHARE; exact same-key replay returns original snapshot after registry correction/deletion, concurrent same-key replay/CAS and atomic outbox/expiry rollback preserved. Replays validate complete event metadata as well as payload. No physicalDDL/backfill/new mutable table.

GET/POST /api/v1/command/region-boundaries requires actual administration permission/purpose/default-off synthetic scope, no-store; read uses repeatable read and explicit tenant/environment/organization WHERE. History metadata only (no rawEWKB response), max20/21lookahead; latest/current geometry comparison detects same-timestamp corrections. Invalid/empty/oversize/missing registry retains history with no current fingerprint; malformed/future/history/SQL outage fails unavailable without older fallback. New panel in Place evidence shows history, current drift and identical-key retry/reset. Error/loading hides old data. Existing Place captures are explicitly NOT retroactively bound; next subtask must bind new Place versions before these snapshots become Place boundary evidence. Source authority remains unreviewed, containment/patient/clinical false. Regional context cannot exclude rare disease.

Additional BASE-02 build blocker repair: package.json build now node --import tsx script/build.ts instead of tsx CLI launching a Unix IPC listener rejected by this host. Same build program, bundler, output and packaged-migration checks run; no validation skipped. Normal npm run build now passes. This is not a second product capability credit.

## Actual failures and repairs

Initial normal build failed Unix IPC EPERM, not an inferred application compiler error. Final standard build passed after launcher change. New complete replay-header validation initially compared a concurrent event's recorded time with the request's pre-lock clock; actual same-key concurrent SQL produced region_boundary_history_not_ready. Replay validation now uses actual post-wait clock; future headers remain denied. The concurrency/CAS/rollback suite passed afterwards. No schema/assertion weakened. Source imports remain0.

## Actual tests

Initial broad commands:39executed/38passed/1build launcher failure before repair. Includes all current typed behavioral/API/SSR/replay/policy/legacy tests,69capability/99file preservation, typecheck/safety/loaderbuild/packaged migrations. These are not browser/clinical acceptance.

| Actual initial command | Exit | Seconds |
|---|---:|---:|
| `npm run test:ddx-embedding-handlers` | 0 | 1.21 |
| `npm run test:retrieval-ui` | 0 | 0.36 |
| `node --experimental-strip-types scripts/verify-ddx-stream-lifecycle.mjs` | 0 | 0.61 |
| `node --experimental-strip-types scripts/verify-audited-trust.mjs` | 0 | 1.43 |
| `node --experimental-strip-types scripts/verify-reputation-time.mjs` | 0 | 0.59 |
| `node --import tsx scripts/verify-outcome-attribution.mjs` | 0 | 1.23 |
| `node --import tsx scripts/verify-clinician-actor-links.mjs` | 0 | 1.24 |
| `node --import tsx scripts/verify-contribution-usefulness.mjs` | 0 | 1.41 |
| `node --import tsx scripts/verify-reputation-reconciliation.mjs` | 0 | 1.27 |
| `node --experimental-strip-types scripts/verify-embedding-corpus.mjs` | 0 | 0.69 |
| `node --import tsx scripts/verify-world-evidence.mjs` | 0 | 0.97 |
| `node --import tsx scripts/verify-world-drafts.mjs` | 0 | 1.63 |
| `node --import tsx scripts/verify-world-references.mjs` | 0 | 1.66 |
| `node --import tsx scripts/verify-source-manifests.mjs` | 0 | 1.64 |
| `node --import tsx scripts/verify-source-normalization.mjs` | 0 | 1.41 |
| `node --import tsx scripts/verify-source-normalization-receipts.mjs` | 0 | 1.49 |
| `node --import tsx scripts/verify-source-worker.mjs` | 0 | 1.56 |
| `node --import tsx scripts/verify-source-world-snapshots.mjs` | 0 | 1.72 |
| `node --import tsx scripts/verify-place-drafts.mjs` | 0 | 1.72 |
| `node --import tsx scripts/verify-place-evidence.mjs` | 0 | 1.68 |
| `node --import tsx scripts/verify-region-boundaries.mjs` | 0 | 1.6 |
| `node --import tsx scripts/verify-source-import.mjs` | 0 | 1.09 |
| `node --import tsx scripts/verify-source-provenance.mjs` | 0 | 0.93 |
| `node --import tsx scripts/verify-model-policy.mjs` | 0 | 1.17 |
| `node --import tsx scripts/verify-realtime-policy.mjs` | 0 | 1.14 |
| `node --import tsx scripts/verify-realtime-http.mjs` | 0 | 2.72 |
| `node --import tsx scripts/verify-legacy-archive.mjs` | 0 | 1.94 |
| `node --import tsx scripts/verify-legacy-derived.mjs` | 0 | 1.76 |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-startup-repro.mjs` | 0 | 0.53 |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-retrieval-repro.mjs` | 0 | 0.57 |
| `npm run test:command:contracts` | 0 | 0.24 |
| `npm run test:wave2` | 0 | 0.24 |
| `npm run test:wave3` | 0 | 0.22 |
| `node scripts/verify-capability-contract.mjs` | 0 | 0.12 |
| `npm run check` | 0 | 14.62 |
| `npm run test:safety` | 0 | 3.06 |
| `npm run build` | 1 | 0.18 |
| `node --import tsx script/build.ts` | 0 | 5.39 |
| `node --experimental-strip-types scripts/verify-packaged-migrations.mjs` | 0 | 0.14 |

Final Node22/npm10.9.4 commands after launcher repair:

| Actual final command | Exit | Seconds |
|---|---:|---:|
| `npm ci --ignore-scripts --no-audit --no-fund` | 0 | 6.71 |
| `npm run check` | 0 | 13.31 |
| `npm run test:safety` | 0 | 3.02 |
| `npm run build` | 0 | 5.12 |
| `node --experimental-strip-types scripts/verify-packaged-migrations.mjs` | 0 | 0.11 |
| `node --import tsx scripts/verify-region-boundaries.mjs` | 0 | 1.61 |

Actual disposable SQL commands (Node22, DATABASE_URL=postgresql://atlas@127.0.0.1:55432/atlas_wave2, ATLAS_SOURCE_MANIFEST_TEST_DATABASE=true), each exit0:

- node --import tsx scripts/verify-region-boundaries-postgres.mjs
- node --import tsx scripts/verify-place-evidence-postgres.mjs
- node --import tsx scripts/verify-source-worker-postgres.mjs
- New suite also executed using exact CI invocation: node --experimental-strip-types scripts/verify-region-boundaries-postgres.mjs, exit0.

New checkedSQL actually creates4valid boundary captures plus deliberately malformed later event; proves original rawEWKB/hash retention, same-key concurrency/CAS, region row-lock exclusion of concurrent correction, atomic event/outbox and late-credential-expiry rollback, read-only repeatable concurrent shape correction, invalid/empty/oversized/future denial, RLS/reused tenant/environment sessions/owner WHERE and organization denial, immutable event trigger and poisoned latest refusal. Wrong CRS/Point/malformed length/extra fields tested in unit fake reader; actual column is constrained MultiPolygon4326. Registered actual GET/POST handlers run via loopback HTTP/auth harness and actual writer preflight (fake SQL there); checked SQL uses actual event writer. SSR checks raw geometry exclusion/failed-loading clearing. Real browser/staging not executed.

Three final SQL output summaries and exact source Git blob hashes are retained in the JSON companion. Final changed source paths: .github/workflows/ci.yml, client/src/components/command/place-evidence.tsx, client/src/components/command/region-boundaries.tsx, docs/atlas-command/ATLAS_CAPABILITY_CONTRACT.json, package.json, scripts/verify-region-boundaries-postgres.mjs, scripts/verify-region-boundaries.mjs, server/command/region-boundaries.ts, server/command/wave2-routes.ts, server/command/workflow.ts, shared/region-boundaries.ts.

## Actual source/ingestion evidence and release gates

Public jobs/fetches/imports0; live model0. No rights-admitted implemented live transport/approved source staging interface. No ad-hoc importer or unimplemented source called. New boundary fixture4captures is not a publisher ingestion. Separate preserved Place suite3drafts/4source-world snapshots/3receipt-inbox batches/1synthetic deidentified case-region; separate worker suite8receipt/inbox batches. Do not add invocations into public/import/independent-case counts. Worker lease/reclaim/fence/retry/backoff/deadletter and atomic checkpoint plus source→world→Place correction/retraction/withdrawal invalidation actually pass, but operational cadence/lag/drift/deadletters/raw retention/coverage/license/independence and real publisher propagation remain unknown. Source content entailment and place-to-patient temporal/geographic/exposure fit remain unavailable.

Fresh baseline [CI46481419804](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46481419804) retry attempt2 still proofs142217820241 failure with steps:null/logs_url:null,4downstream skipped. Root cause unknown; no quota/billing assertion, no workflow gate bypass/resources change. Candidate exact-code CI is pending at report creation and must be freshly checked. No old-head/skipped pass credit. Repository/runtime owner restores Actions/provides diagnostic; local SQL is not replacement for requiredPG16/3.4/CI/browser/staging.

## Daily result, rollback and next action

New bounded working behavior is implemented/tested locally. Full done criteria remain incomplete while exactCI and independent/browser/staging/review gates unavailable; no verified capability credit yet. All86originalID/status/dependency/acceptance tuples unchanged,12packages/13verified/7in_progress/66not_started/0accepted. Last rollingreview20,next25, counter21. No measured accepted-package/source/clinical throughput supports a promised approximatelyNovember2027 or automation-only date;47–85full-time engineer-weeks remains subjective conditional scenario. December3fullscope launch infeasible; publish honest fullscope go/no-go then and continue unchanged scope/validation/pilot.

Next: BASE-01.place_boundary_pin_integration: bind new Place captures to exact immutable boundary event/sequence/hash with capture-time currentness/row locking, preserve legacy draft compatibility and invalidate corrected/removed bindings; then licensed source spans and integrated Place/case/rare. Keep actual source authority/rights/patient/clinical/release gates. Repository/runtime owner ownsCI/staging/identity/browser/security/load/restore; source/legal stewards actual source/boundary authority/rights/versions/coverage/cadence/rate/retention/independence; clinical/partner/independent reviewers entailment/geometry/rare retrieval/intended use/pilot; owner explicit production authorization. No unnamed approval assumed. Copilot independent/trajectories research-only.

Rollback removes new route/panel/modules and capture writer while retaining immutable events, prior Place/source history and gates; no destructive physical migration/backfill. Revert package.json launcher if needed (restores known IPC limitation). Final evidence checkpoint will record actual codeSHA/CI and release writer lease; no merge/deploy/clinical activation or completion-based automation pause.


## Exact committed verification and lease-release checkpoint

Code `66b8737453240caed6609e1199cebeab40bc4ec0`; [exact-head CI](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46526047604) observed failure before steps/logs: proofs142227236992 has steps:null/logs_url:null; typed-contracts/wave2-postgis/wave3-postgres/embedding-postgres skipped. No executed/passed CI tests inferred; no retry loop or waiver. PR mergea7895f0e27ac894479fc5674ce8fa5f430b978a4 and code head share tree86bd7c0113cda94b54160e21935d53286bcf49f9. All11changed source Git blob SHAs match the bytes used for recorded local verification. Local standard build now passes; CI execution still externally unavailable. Actual exact CI SQL invocation also passed locally; owned disposable server confirmed stopped.

Final docs-only CAS followup records this code SHA/CI in backlog/original gap/JSON/report and sets writer_lease:null. Counter21unchanged; new boundary capability remains locally verified/pending requiredCI and independent review; build repair has no separate product capability credit. No fullscope acceptance/clinical/source/production activation. Scope/dependency/acceptance tuples remain original86/12. No automation-only date or December3launch promise. Next Place boundary pin integration remains the dependency-ready recovery scope while GitHub runtime owner resolves startup and reviewers/source owners supply external evidence.
