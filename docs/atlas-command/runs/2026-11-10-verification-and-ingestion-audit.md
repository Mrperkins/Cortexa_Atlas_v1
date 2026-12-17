# Atlas verification and ingestion audit, November 10, 2026

## Tested checkpoint

- [Draft PR #7](https://github.com/Mrperkins/Cortexa_Atlas_v1/pull/7) was the sole open PR. Its branch `agent/atlas-delivery-20261107` was at `24aacb66991166b139e4771dbc1404137c0e4978`. Atlas main was `9642dbbeb7831a04f685e253a9df99e001485f42`. Copilot main was `80c47b6cc8ee047353aa4b8555cbd5ea6c71c991`.
- The [current engineering checkpoint](2026-11-10-engineering-audited-trust.md) records code commit `51ff022761de440d4bae756e52fc4abfdb8645d1`. No active writer lease or submitted review was present. BASE-03 remains next. The backlog has no recorded production authorization.
- Read the current Library plan, engineering runbook, backlog, governing directive, ontology, implementation plan, gap ledger, capability contract and preceding audit. No applicable AGENTS.md was present in the repository tree or workspace ancestors.
- The disposable test directory contained 243 text, code and documentation files verified against the tested Git tree. It excluded 45 visual assets and attachments. Node 24.22.1 and npm 11.9.0 ran the local tests. CI supplied the pinned Node 22/npm 10.9.4 and disposable database jobs.

## Executed verification

| Check | Observed result |
| --- | --- |
| [Exact-head CI](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/42833375339) | **Passed.** Run metadata matches `24aacb66991166b139e4771dbc1404137c0e4978`. All five jobs and their steps completed successfully. Covers offline proofs, TypeScript, production build, relocated SQL, pgvector, and Wave 2/3 PostGIS and row isolation. |
| `npm ci --ignore-scripts --no-audit --no-fund`, `npm run check`, `node --import tsx script/build.ts` | Passed locally. Installed 475 locked dependencies. The build emitted PostCSS and bundle-size warnings. |
| `npm run test:safety`, `npm run test:ddx-embedding-handlers`, `npm run test:retrieval-ui` | Passed locally. Covers deterministic Command and Wave 2/3 replay, guarded synthetic workflows, case retrieval fallback and grounding SSR. |
| `node --experimental-strip-types scripts/verify-audited-trust.mjs` | Passed independently. Seven stubbed publisher calls distinguish unavailable, genuine empty, recovery, partial and malformed responses. Scoped alert review emitted one event for the first update and zero for missing or repeat rows. Six score cases, five invalid DDx payloads and refinement preserved unknown and zero as distinct states. Confirms V-05 through V-07 at the loopback/SSR fixture boundary. |
| `node --experimental-strip-types scripts/verify-ddx-stream-lifecycle.mjs`, `scripts/verify-packaged-migrations.mjs` with the same Node flag | Passed. Nine stream cases and the checked SQL relocation, checksum, history and rollback fixtures passed. The migration fixture uses a fake client. |
| November 7 startup and retrieval reproduction scripts | Passed with `node --experimental-strip-types`. Confirms compatible vector preservation and text fallback on a synthetic vector failure. |
| `server/seed/verify.seed.ts`, `server/seed/sources/verify.ddxplusLoader.ts`, `server/seed/sources/verify.demoCases.ts`, `scripts/seed-demo.mjs --dry-run` with the same Node flag | Passed. Ten synthetic cases were prepared in one batch, zero imports. |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-10-verification-alert-and-specialist-repro.mjs` | **Four safety expectations failed.** Executes the current generator, dashboard ticker and specialist refresh against a controlled clock and in-memory rows. No network requests or real database writes. |
| Chromium and full application smoke | Chromium exited 134 after the environment denied its process-singleton socket. No full browser journey ran. Docker, Podman and PostgreSQL binaries were unavailable, and no authenticated disposable Atlas endpoint was configured. `scripts/e2e-smoke.mjs` was not run. The combined packaged server and both database extensions remain unverified as one stack. |

## Independent findings

| Finding | Reproduced behavior | Backlog and acceptance |
| --- | --- | --- |
| **V-08. Generated similarity is inflated and drives urgency.** | The indexed fixture supplied 76/100. The generator stored 91 and the real dashboard ticker marked it urgent. The independent fallback fixture rose from 70 to 85. The notification feed labels the same generated score as confidence. See `server/matching.ts:107,136`, `client/src/pages/dashboard.tsx:197`, `client/src/pages/notifications.tsx:258`. | **BASE-03, TRUST-03, PRES-011**. Remove both boosts. Display similarity as such. Assign urgency only from a separate evidence-backed field and verify both consumers. |
| **V-09. Regeneration loses the review, changes the age and reuses the alert ID.** | After marking the first in-memory pair confirmed, replaying identical evidence 16 seconds later replaced it with an unconfirmed row and changed its displayed age from 2m to 55m. Reordering the ranked pairs reused `SYN-A-001` for a different case pair. See `server/matching.ts:78–83,170–185`. | **BASE-03, TRUST-04, TRUST-07, PRES-011**. Use stable scoped identity and a durable review record across replay and reordering. Preserve verified time and keep unverifiable legacy dates unknown. Characterize stale notification IDs and ensure regeneration failure cannot discard review history. |
| **V-10. Specialist refresh writes unsupported operational state.** | With a synthetic clinician whose fixture says pending and response time unknown, the refresh persisted active and `~19m avg` without availability or response-time observations. `server/index.ts:589,637–641` calls the path on startup and on an interval. See `server/storage.ts:1019–1051`. | **BASE-03, TRUST-05**. Keep simulation in explicitly isolated demo behavior and leave real availability/latency unknown without evidence. Verify boot and periodic refresh. |
| **V-11. Repeating the same contribution inflates reputation.** | The same synthetic fixture with one contribution and one cracked case was read twice. The starting score 100 became 350 after the first refresh and 600 after the second. No new evidence was added. See `server/storage.ts:1036–1047`. | **BASE-03, TRUST-06**. Compute from uniquely identified reviewed contributions/outcomes or use an idempotent ledger. Verify replay, correction and concurrent refresh. |

The [reproduction](2026-11-10-verification-alert-and-specialist-repro.mjs) records exact observations and assertions. These are newly reproduced backlog issues on this head. The run did not establish their introduction date or observe a real clinician or patient impact. The new tests are a separate audit and are expected to fail on the tested head.

## Ingestion and evidence boundaries

| Gate | Observed evidence |
| --- | --- |
| Eligible live job and access | **0 public imports, 0 publisher requests and 0 live model calls.** There was no admitted durable public adapter or configured authenticated staging job-control endpoint. The current Command ingest path is synthetic-only and denies staging/production. Legacy public fetch schedule starts remain commented out. Orphanet regression calls were stubs and the lookup is not an admitted durable ingest job. |
| Checkpoint and source health | Wave 2 replay passed with three synthetic sources, five facilities and 42 synthetic encounters. Those counts are fixture results. A real job lease, cursor, lag/freshness measurement, rejection/dead-letter state, publisher schema and actual operating coverage remain unknown. |
| Rights, independence and correction | Synthetic checks exercise payload identity, duplicates/conflicts and permitted uses. No real publisher license, raw snapshot, independent origin relationship, supersession, retraction or downstream invalidation was observed. **INGEST-01–04** gate those claims before **INGEST-05/06** can admit weather and public-health sources. |
| Rare-case and regional evidence | The tested catalog, retrieval and grounding fixtures cover missingness and provenance boundaries. **RARE-02/05/06**, **PLACE-02/05**, and their WORLD prerequisites remain open. No integrated source-backed regional card or patient-exposure join was available. Entailment, temporal/geographic overlap, retention of nonlocal rare alternatives, and correction/retraction propagation still require explicit fixtures and permitted evidence. |

## Engineering handoff

1. Prioritize TRUST-03/04 with the indexed/fallback and reviewed-replay fixtures. Preserve TRUST-13's passing zero-row guard while making legacy identity and review state durable.
2. Use the specialist replay in TRUST-05/06. Verify the startup and interval paths in a disposable database with actual role isolation.
3. Keep independent review, full packaged startup, browser testing and source-specific release gates open. This checkpoint adds only the audit and synthetic repro. The application, backlog and release state are unchanged.
