# Atlas engineering checkpoint — November 24, 2026

Run ID: `atlas-engineering-20261124`. Role: single application-code writer. UTC timestamps are used for technical evidence.

## Resumed state and authorization

- Main: `9642dbbeb7831a04f685e253a9df99e001485f42`.
- PR [#7](https://github.com/Mrperkins/Cortexa_Atlas_v1/pull/7), branch `agent/atlas-delivery-20261107`, starting head `51110d2044efb97a243d90a281b57439fcfe1acb`.
- Implementation head: `8ac1c5b2d17d5a54d5696d33ba6b44096f046ff6`.
- Copilot main: `80c47b6cc8ee047353aa4b8555cbd5ea6c71c991`; no Copilot changes.
- Starting-head [CI run 45199856940](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45199856940): all five jobs successful. This baseline pass is not evidence for today's changed code.
- Writer lease acquired by fast-forward compare-and-swap commit `35e85f3f6ccf38a7a068d8ba6743e38497683fbe`, expected prior head 51110d2; no other writer lease was present. Ref remained at that lease on the pre-push check.
- Freshly read the Library master plan, current runbook/backlog, directive, ontology, implementation plan, original gap ledger, capability contract, November 23 engineering checkpoint and separate audit, plus Copilot trajectory roadmap. Remote recursive tree had 365 entries; no tracked AGENTS instructions or ancestor AGENTS were found. Recovered 286 required text/code files only after matching each file's Git blob hash against the current remote tree; this is a text source snapshot, not an authenticated shell checkout or production replica.
- PR remains draft, zero submitted reviews. Rulesets read returned an empty collection; main-protection read returned HTTP 403 (integration permission limitation), not proof of absent protection. No review rule is waived.

## Selected slice and actual changes

TRUST-06 depends on verified TRUST-05 and is the next unblocked backlog item. BASE-03/04, EXP-002/003, OUT-001 and PRES-009/012 gain bounded evidence; their wider acceptance is not closed.

1. `shared/synthetic-contribution-expertise.ts` derives investigation-scoped synthetic outcome expertise from current independent usefulness reviews. The existing outcome-case weight is six points. One clinician/outcome counts once even when several reviewed contributions or repeated requests support it. Two distinct eligible outcomes yield twelve points in the synthetic calculation.
2. `shared/contribution-usefulness.ts` and `server/command/contribution-usefulness.ts` add the typed calculation and current clinician-link event reference to the existing administration-only investigation GET. Source/outcome/contribution admission remains server-derived. Future link time cannot qualify. Latest malformed review/link records suppress the calculation rather than returning a misleading partial total; infrastructure failures remain request failures.
3. `client/src/components/command/contribution-usefulness.tsx` shows synthetic points, investigation-only scope, calculation time and outcome/review/contribution/link lineage, with unavailable and no-admitted-evidence states. Null remains unknown rather than a measured zero. Real reputation and consultation routing are unchanged.
4. `scripts/verify-contribution-usefulness.mjs` exercises real preparation/read/registered handler functions with fake database services, plus SSR, positive/nonzero score, replay/volume deduplication, separate outcomes, conflicting outcome versions, future review/link time, withdrawal/source/link invalidation and failure handling.
5. `scripts/verify-clinician-actor-links-postgres.mjs` extends the existing disposable real-Drizzle/event-writer test. It asserts six points on a current source, stable refresh/replay, correction to not useful, restoration, withdrawal while source/link remain valid, restoration again, revocation of a positive link, and withdrawal after contribution removal. Six review versions must have exactly six event/outbox records; replays do not append. Existing CI already executes this script in the Wave 2 job.
6. The ontology, original gap ledger and machine-readable backlog are updated together with this report.

The score is a read-only synthetic calculation, not a persisted reputation award, clinical evidence verification, training label or routing decision. Temporary weight inputs are never inserted into `expertise_evidence`. It establishes no real identity or credential. Checks are query-time reads, not an atomic authorization or historical as-of replay.

## Local execution

Local runtime: Node 24.22.3/npm 11.19.1; CI uses the required Node 22/npm 10.9.4.

| Command/check actually executed | Result and limits |
| --- | --- |
| `npm ci --ignore-scripts --no-audit --no-fund` | Exit 0; 475 locked packages installed. |
| `npm run check` | Exit 0 after the final source/time refinements. |
| `npm run test:safety` | Exit 0: embeddings/schema, truth/security/governance/uploads, Command/Wave 2/3 and 54-capability preservation proof. |
| `node --import tsx scripts/verify-contribution-usefulness.mjs` | Exit 0: synthetic scoring, source/time/identity/replay/invalidation, actual GET/POST callbacks and React SSR; fake DB, not full HTTP middleware/browser. |
| `node --import tsx scripts/verify-outcome-attribution.mjs` and `node --import tsx scripts/verify-clinician-actor-links.mjs` | Exit 0; preserved outcome attribution and independent actor-link provenance/access fixtures. |
| `npm run test:ddx-embedding-handlers`, `npm run test:retrieval-ui`, `node --experimental-strip-types scripts/verify-ddx-stream-lifecycle.mjs`, `scripts/verify-audited-trust.mjs`, `scripts/verify-reputation-time.mjs` (same node flags) | Exit 0; DDx/archive/rare-catalog degraded states, alert/specialist/responder safeguards, fractional reputation times and stream lifecycle fixtures preserved. External requests and real database writes in these fixtures: zero. |
| `node --check scripts/verify-clinician-actor-links-postgres.mjs` | Exit 0; syntax only locally, not a local PostgreSQL pass. |
| `npm run build` | Exit 1 locally: tsx CLI IPC pipe listen EPERM. Not labeled passed. |
| `node --import tsx script/build.ts` then `node --experimental-strip-types scripts/verify-packaged-migrations.mjs` | Exit 0: same build module via loader, frontend/server bundles and relocated/missing/tampered/history/rollback fixtures. Existing PostCSS/chunk-size warnings remain. |
| Seed license/normalization/DDxPlus/demo fixture scripts and `scripts/seed-demo.mjs --dry-run` with strip-types | Exit 0; 10 synthetic cases prepared, zero imported, one batch. |
| Noninteractive `git ls-remote` for Atlas HEAD | Exit 128: shell credentials unavailable; authenticated GitHub connector used for mutations. |
| Database capability probe | No psql/postgres/initdb/Docker, DATABASE_URL or configured app test URL. No local database/runtime pass claimed. |
| `chromium --headless --no-sandbox --disable-gpu --user-data-dir=/tmp/atlas-e24-browser --dump-dom about:blank` | Exit 134: process singleton socket EPERM, then crashpad ptrace EPERM. Actual current failure; full browser gate remains open. |

## Exact-head CI

Exact implementation head `8ac1c5b2d17d5a54d5696d33ba6b44096f046ff6` passed all five jobs in [run 45419303671](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45419303671). Every reported job and step completed successfully; no pending, skipped or old-head check is counted as a pass. The decoded typed-contracts and Wave 2 logs explicitly confirm the new scoring and actual database lifecycle assertions passed.

| Job at exact implementation SHA | Actual result |
| --- | --- |
| [proofs](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45419303671/job/138534096025) | Success: offline preservation and syntax checks. |
| [typed-contracts](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45419303671/job/138534254402) | Success: source-derived scoring/handlers/SSR, full typecheck, normal npm build and packaged migrations/rollback. |
| [embedding-postgres](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45419303671/job/138534254407) | Success: pgvector preservation checks. |
| [wave2-postgis](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45419303671/job/138534254568) | Success: PostGIS migration/isolation, alerts, reputation/attribution, and extended real-Drizzle/writer/outbox scoring lifecycle. |
| [wave3-postgres](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45419303671/job/138534254285) | Success: enterprise migration/gates and isolation. |

The new real-writer test verifies exactly six usefulness review versions and six corresponding outbox records despite repeated requests, with positive six-point results, withdrawal while source/link still exist, re-restoration and independent link revocation. Its private schema and extracted actual workflow/command/event-writer functions are narrower than full authenticated HTTP/UI, multi-process concurrency, full clinical projection/retraction workflows or production acceptance. No local database execution is claimed. Final documentation-head CI is checked separately and linked from the PR.

Additional baseline reproduction scripts `2026-11-07-verification-startup-repro.mjs` and `2026-11-07-verification-retrieval-repro.mjs` also exited 0 locally using strip-types. They executed actual source functions with fake transport (zero actual database DDL/network requests), preserving non-destructive startup and text fallback in both DDx routes.

## Migration and rollback

No schema or production data migration is needed: the added projection reads the existing durable review/link/outcome/contribution ledger and writes no score or evidence rows. Event/outbox migrations and rollback packaging are unchanged and exercised by existing checks. Rollback is a reviewed revert of this slice's shared/server/UI/test changes; prior review history remains readable and prior API fields retain their meaning. No production migration or activation was attempted.

## Ingestion, source evidence and preserved scope

Public publisher records imported: **0**. Live model calls: **0**. No public connector lease/checkpoint advanced. Synthetic seed: **10 prepared, 0 imported**. Database test review events are synthetic fixture events, not public-source ingestion. Public version/checkpoint/rejection/dead-letter/lag/coverage/license-admission evidence is **unmeasured**, not zero or healthy.

Current connector admission still requires the synthetic test adapter and rejects staging/production. Legacy scheduled import hooks remain disabled at server/index.ts:625–629; the separate manual sourcer route still exists with opt-in license enforcement (CONN-006), so disabled schedules do not imply an immutable corpus. No approved operational public-feed worker is available to exercise here. INGEST-01–04 remain the required rights-aware worker/snapshot/independence/cadence/lease/checkpoint/retry/dead-letter and correction/freshness work. No ad-hoc importer or unimplemented source was called live.

This slice advances rare/difficult-case contribution → reviewed outcome → synthetic expertise lineage, while preserving current DDx, rare-catalog and collaboration fixtures. It does not implement Place-to-patient history joins or claim region-specific disease/exposure inference. WORLD/PLACE/RARE pipelines, source entailment and temporal/geographic fit remain on the backlog. Regional prevalence cannot exclude inherited/imported disease. Copilot remains independent and trajectory forecasting research-only.

## Review, remaining gates and next exact action

TRUST-06 remains in progress; no item is promoted to accepted. Next implement a dry-run, source-linked historical reputation reconciliation report distinguishing reconstructible evidence from unsupported legacy totals. Preserve historical rows; no invented retrospective scores. Real identity/credentials, confirming-evidence entitlement, general correction/retraction propagation, bias/gaming evaluation, authenticated browser/API, independent review and intended-use/release authorization remain separate gates.

No merge, real PHI, paid resource, agreement, external message/notification, cohort export or clinical/production activation occurred. Both existing Atlas automations remain active because full scope is unfinished and production authorization is absent. Writer lease is released in this documentation completion checkpoint after successful exact-head implementation CI. The final documentation head will receive its own CI check; its results do not replace implementation-head evidence.
