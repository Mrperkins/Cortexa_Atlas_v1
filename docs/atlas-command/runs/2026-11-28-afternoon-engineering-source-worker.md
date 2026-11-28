# November28 afternoon — durable fixture worker and receipt checkpoints

Run atlas-engineering-20261128-afternoon; single application writer; owner Ashanti Perkins.

## Fresh baseline and prework

Main9642dbbeb7831a04f685e253a9df99e001485f42; integration9f9f2877d7791a86f575f1fc4a6631227faaf65c; baseline CI46175418759all5jobs/every step success; sole draftPR7; initial null lease. Current master plan/governing runbook/backlog/directive/ontology/implementation/gap/capability/full execution plan refreshed. Newest audit branch remains3802de6; report refreshed. Latest15-capability review remains authoritative.366materialized original text blobs match fresh Git hashes; unnecessary binary/historical assets not materialized. No applicable AGENTS found. Leasece263fb6a15fc77b6f85fa933f86cab2eff47104 acquired byCAS; no competing writer/force push.

Recorded before app work:
```json
{
  "run_id": "atlas-engineering-20261128-afternoon",
  "role": "single_application_writer",
  "started_at": "2026-11-28T22:06:12.009Z",
  "expires_at": "2026-11-28T23:36:12.009Z",
  "base_sha": "9f9f2877d7791a86f575f1fc4a6631227faaf65c",
  "objective_ids": [
    "BASE-01.source_worker_checkpoint_baseline"
  ],
  "prerequisite_evidence": [
    "9f9f287 exact-head CI46175418759 five jobs/every step success; null lease, sole draftPR7",
    "Current governing/master plans/backlog/newest audit and15-capability reassessment refreshed",
    "Inspected existing connector_instances/sync_runs/inbox: clinical synthetic adapter lacks source fixture lease/fencing transitions; checked canonical event/outbox can represent durable bounded job state without new DDL"
  ],
  "expected_behavior": "Durable per-source fixture job enqueue/claim/run using checked event/outbox CAS. Database-clock expiring actor/token/fence ownership, restart/reclaim, bounded retry/dead-letter, immutable state hashes/history, actual receipt/checkpoint append atomic with completion; stale owners/expired leases/source changes cannot publish. Relevant admin API/UI, no arbitrary transport/raw/URLs or live fetch.",
  "surfaces": [
    "shared/source-worker.ts",
    "server/command/source-worker.ts",
    "server/command/wave2-routes.ts",
    "client/src/components/command/source-worker.tsx",
    "source manifest admin integration",
    "behavioral/API/SSR and actual checked PostgreSQL worker fixtures",
    ".github/workflows/ci.yml",
    "backlog/gap/ontology/contract/run evidence"
  ],
  "required_tests": [
    "Strict state/operation, owner/token/fence, retry/dead-letter/checkpoint/replay/currentness/hash/expiry negatives",
    "Actual registered auth/permission HTTP and no-stale SSR",
    "Actual checked PostgreSQL enqueue/claim contention, concurrent same-key replay, expiry/reclaim fencing, transient retry/restart, receipt+checkpoint/outbox transaction rollback, declaration withdrawal, RLS/reused/owner scope and poisoned-latest",
    "Full typecheck/safety/build/package/preservation and exact-head CI",
    "Approved supported public staging interfaces only if available; otherwise0 publisher jobs/fetches/imports with explicit missing approval/adapter/runtime gates"
  ],
  "rollback": "Reuse existing append-only source event/outbox DDL; no destructive migration/backfill. Disable canonical writes/remove fixture worker routes/UI/driver; retain job/receipt histories and all clinical/source admission blocks.",
  "definition_of_done": "One new coherent durable fixture worker capability passes actual domain/API/UI/checked SQL and exact-head CI. Preserve all86 original parent ID/status/dependency/acceptance and12packages; no live-source/clinical/full release acceptance. Count16once incltests/UI; next rolling review20. CAS checkpoint and release lease; draftPR7 remains unmerged.",
  "next_ready_if_complete": "Source worker scheduled polling/conditional-fetch/raw/inbox transport foundation under original INGEST dependencies and rights dispatch gates, then integrated Place/case evidence."
}
```

## Functional delta

- Actual per-source durable enqueue/claim/run state in checked immutable source event/outbox store. Inspected legacy connector instance/sync/inbox path: it handles clinical test batches and lacks suitable source worker lease/fencing states. Existing append-only storage safely represents this bounded job without new physical DDL or a parallel clinical importer.
- Global canonical position lock, stream CAS, actor/request/state hashes and historical exact retry. Trusted database clock controls due times, bounded1–120second leases, owner/token/fence, expiry/reclaim and three-attempt exhaustion. Old workers cannot finish after a successor claims the job.
- Fixture driver executes one durable step per supported request. Transient fail-once/fail-always simulations persist retry/dead-letter state and small exponential fixture backoff; no process-memory lease/timer or publisher request. This is not operational polling or publisher cadence admission.
- Successful normalization receipt and job checkpoint append atomically in one transaction, with received/normalized/rejected counts and receipt cursor. Failure or lease expiry after receipt append rolls everything back. Rejections checkpoint explicitly; source withdrawal/correction invalidates work rather than silently accepting it. Prior checkpoint stays intact on failure/dead-letter.
- Administration GET/POST/UI provides queue, claim/reclaim, run, frozen retry, reload, immutable history, expiry/retry reasons and truthful checkpoint state. Missing/loading/denied/failure hides old results. Only enumerated server fixture scenarios/transports accepted; arbitrary raw/patient/URL/live options denied. Global source/live/clinical flags remainfalse.

No migration/backfill needed for this state-machine slice: existing checked domain_events/stream-heads/data_sources/outbox DDL/RLS reused. Rollback disables canonical writes/removes worker route/UI/driver while preserving immutable nonclinical job/receipt history. Full raw source inbox/snapshot storage, retention/rights dispatch, real conditional fetching and continuous scheduling remain separate.

## Actual local commands and evidence

Locked npm ci succeeded. Typecheck/safety/all29typed-workflow commands, loader build and relocated checked SQL packaging pass. Normal npm build launcher exits1 due known tsx IPC EPERM; normal build remains required in CI. Capability inventory62tokens/78files is preservation evidence, not release approval. One initial HTTP fake used an old controlled DB clock behind a freshly issued request principal, causing the correct403 denial; fake HTTP clock now tracks actual time. No auth/expiry guard was relaxed. Final actual route enqueue/claim/run/read and schema/permission/SSR pass; domain tests retain an explicitly controlled clock for retry/expiry.

| Actual command | Exit | Seconds |
| --- | --- | --- |
| `npm run check` | 0 | 2.81 |
| `npm run test:safety` | 0 | 3.17 |
| `npm run test:ddx-embedding-handlers` | 0 | 1.17 |
| `npm run test:retrieval-ui` | 0 | 0.36 |
| `node --experimental-strip-types scripts/verify-ddx-stream-lifecycle.mjs` | 0 | 0.38 |
| `node --experimental-strip-types scripts/verify-audited-trust.mjs` | 0 | 1.29 |
| `node --experimental-strip-types scripts/verify-reputation-time.mjs` | 0 | 0.53 |
| `node --import tsx scripts/verify-outcome-attribution.mjs` | 0 | 1.01 |
| `node --import tsx scripts/verify-clinician-actor-links.mjs` | 0 | 1.18 |
| `node --import tsx scripts/verify-contribution-usefulness.mjs` | 0 | 1.12 |
| `node --import tsx scripts/verify-reputation-reconciliation.mjs` | 0 | 1.28 |
| `node --experimental-strip-types scripts/verify-embedding-corpus.mjs` | 0 | 0.6 |
| `node --import tsx scripts/verify-world-evidence.mjs` | 0 | 0.89 |
| `node --import tsx scripts/verify-world-drafts.mjs` | 0 | 1.5 |
| `node --import tsx scripts/verify-world-references.mjs` | 0 | 1.4 |
| `node --import tsx scripts/verify-source-manifests.mjs` | 0 | 1.46 |
| `node --import tsx scripts/verify-source-normalization.mjs` | 0 | 1.23 |
| `node --import tsx scripts/verify-source-normalization-receipts.mjs` | 0 | 1.25 |
| `node --import tsx scripts/verify-source-worker.mjs` | 0 | 1.39 |
| `node --import tsx scripts/verify-source-import.mjs` | 0 | 0.85 |
| `node --import tsx scripts/verify-source-provenance.mjs` | 0 | 0.91 |
| `node --import tsx scripts/verify-model-policy.mjs` | 0 | 0.87 |
| `node --import tsx scripts/verify-realtime-policy.mjs` | 0 | 1.06 |
| `node --import tsx scripts/verify-realtime-http.mjs` | 0 | 2.53 |
| `node --import tsx scripts/verify-legacy-archive.mjs` | 0 | 1.75 |
| `node --import tsx scripts/verify-legacy-derived.mjs` | 0 | 1.49 |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-startup-repro.mjs` | 0 | 0.32 |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-retrieval-repro.mjs` | 0 | 0.48 |
| `npm run test:command:contracts` | 0 | 0.24 |
| `npm run test:wave2` | 0 | 0.26 |
| `npm run test:wave3` | 0 | 0.22 |
| `npm run build` | 1 | 0.19 |
| `node --import tsx script/build.ts` | 0 | 4.66 |
| `node --experimental-strip-types scripts/verify-packaged-migrations.mjs` | 0 | 0.12 |

New SQL fixture runs existing actual checked writer/outbox with fresh disposable schema and non-superuser non-BYPASSRLS role. Tests require concurrent idempotent enqueue/exclusive claim, real DB-clock expiry/reclaim/fencing, rollback of receipt+checkpoint and expiry after receipt append, restarted transient retry/backoff, rejection checkpoint, source withdrawal dead-letter, three-failure and three-expired-lease exhaustion, reused tenant/environment sessions, owner WHERE excluding foreign-only job, immutable/poisoned history and nonclinical projector exclusion. Five synthetic receipts expected; actual execution pending candidate CI. Local HTTP uses explicit fake DB/governance/clock; SSR is not browser E2E.

Local Node24.22.3 vs CI22/npm10.9.4. Shell checkout auth128 (Username unavailable); authenticated mutations available. No psql/Docker/Chromium/DATABASE_URL/staging base. No local SQL/browser/full runtime/IdP/pilot acceptance claimed.

## Source health, scope and ownership

Publisher jobs/fetch attempts/public imports/live model calls0. Synthetic fixture jobs and receipt/checkpoint counts are not public-source imports or operational source health. No rights-approved supported public staging adapter/identity; publisher freshness/lag/dead letters/raw snapshot/correction/retraction/independence/license evidence unavailable, not fresh or zero. Durable application workers must own eventual operational refresh frequency.

Source/legal stewards own real manifests/rights/coverage/retention/cadence/rate budget; runtime/identity owner approved combined staging/browser/restore; writer raw/inbox/adapter/correction and Place/case integration; clinical/security reviewers entailment/rare retrieval/geospatial/intended-use/pilot; owner production authorization. No PHI/paid resource/agreement/external clinical message/cohort export/production write/deploy/clinical activation. Copilot independent, trajectories research-only.

Original86ID/status/dependency/acceptance tuples and12packages retained;0accepted. Counter15until exact-head success, then16once for entire worker/API/UI/tests. Latest required11–15review completed; next20. Small session intervals do not establish full-time effort/package throughput or external-gate delays. December3fullscope launch infeasible. November2027/47–85fulltime engineer-weeks remains conditional subjective planning, not a supported automation-only date; no scope/validation reduction.

Next ready: BASE-01.source_raw_inbox_policy_baseline: implement versioned raw/metadata-only source inbox and receipt lineage with external record/version dedup/revision/correction semantics, retention/rights policy and durable worker bindings. Keep arbitrary/live transports denied pending rights-approved adapters and runtime/source gates; progress integrated Place-to-case/rare evidence under unchanged original dependencies. No repeat credits for existing fixture leases/receipts.

## Exact-head acceptance

Implementation `07fc89810a115f2c82998981cb8840dda5732249`, corrected test head `762bdce481daa19306e85dcf80d39648f4925ae6`: [CI46195968157](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46195968157) all5jobs/every step success, observed 2026-11-28T22:21:15.194Z; matching merge/head trees. Decoded actual PostgreSQL confirms5synthetic receipts, concurrent idempotent enqueue/exclusive claim, DB-clock lease expiry/reclaim/fencing, receipt/checkpoint and late-expiry rollback, retry/restart/backoff, rejection checkpoint, withdrawal/three-attempt/lease-exhaustion dead letters, RLS/reused/owner WHERE, immutable/poisoned history and clinical namespace exclusion. Actual auth HTTP/SSR, typecheck/normal CI build/package/preservation pass. Counter16once; review15 completed, next20notdue. Lease released in evidence checkpoint; draftPR7unmerged and production unchanged. Final evidence head must pass separate exact-head CI; old passes are not credited to it.


### Initial CI failure retained

[Run46195790676](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46195790676) at `07fc89810a115f2c82998981cb8840dda5732249` failed the new worker SQL test: `source-worker-SYN-RUN` has only7suffix characters against the existing8minimum, so Zod rejected it before the expected lease conflict. Corrected fixture key to `source-worker-SYN-RUN-INITIAL` in `762bdce481daa19306e85dcf80d39648f4925ae6`; no application validation or ownership/expiry rule relaxed. Literal-key bounds/syntax checks passed; full replacement exact-head CI passed. This failure is not a passed check or a claimed production defect.

No unfinished application change is handed to the next session. Raw/versioned source inbox, retention/rights dispatch and integrated Place/case scope remain open and recorded above.
