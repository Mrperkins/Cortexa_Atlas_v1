# Atlas verification and ingestion audit — November 16, 2026

## Checkpoint

- Tested exact PR head `8d19309c3c42c375a1ccd61ffebc360921e55c34`. Atlas main `9642dbbeb7831a04f685e253a9df99e001485f42`, Copilot main `80c47b6cc8ee047353aa4b8555cbd5ea6c71c991`. [PR #7](https://github.com/Mrperkins/Cortexa_Atlas_v1/pull/7) was the only open Atlas PR and remained draft with no submitted reviews. The delivery backlog showed no active writer lease or production authorization.
- Read the current master plan, Atlas runbook, backlog, master directive, ontology, implementation plan, gap ledger, capability contract, [engineering checkpoint](https://github.com/Mrperkins/Cortexa_Atlas_v1/blob/8d19309c3c42c375a1ccd61ffebc360921e55c34/docs/atlas-command/runs/2026-11-16-engineering-ddx-trajectory-history.md), prior audit and Copilot trajectory roadmap. The exact Atlas tree contained no AGENTS.md. Workspace-level instructions could not be inspected without an executor.

## Exact-head evidence

[Hosted CI run 43894118580](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/43894118580) reported success for all five jobs on the tested SHA. Job logs confirmed the following execution.

| CI job | Commands or behavior observed in logs |
| --- | --- |
| [proofs](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/43894118580/job/133392906967) | Embedding, seed normalization, safety, governance, quarantine, deterministic Command replay, Wave 3 UI contract and 54-capability checks. Seed dry run prepared ten synthetic rows, imported zero. |
| [typed-contracts](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/43894118580/job/133393140289) | `npm run test:ddx-embedding-handlers`, `npm run test:retrieval-ui`, stream lifecycle and trust fixtures, TypeScript, production build, packaged migration replay and rollback. Wave 2 synthetic proof used three sources, five facilities and 42 encounters. |
| [embedding-postgres](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/43894118580/job/133393140191) | Disposable real pgvector fixture passed preservation, repeat startup, mismatch and rollback checks. |
| [wave2-postgis](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/43894118580/job/133393140303) | PostGIS migration and forced-RLS tenant isolation passed. Generated-alert review revision, replay, empty fallback, and index rollback passed. |
| [wave3-postgres](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/43894118580/job/133393140262) | Disposable PostgreSQL migration, 21 forced-RLS tables, cross-tenant denial, synthetic-production separation and model gate checks. |

The executor was unavailable. No independent shell suite, database, authenticated browser, live API request, or full application smoke test ran during this audit. The hosted checks above were independently inspected by reading their logs. The additional synthetic source-level check below ran in JavaScript without a checkout or external requests.

## V-17 trajectory repair

The existing CI regression exercised the actual route callback for ordinary, matched and unrelated histories with fake providers. Separately, I executed the archive response projection extracted from the exact [Atlas route](https://github.com/Mrperkins/Cortexa_Atlas_v1/blob/8d19309c3c42c375a1ccd61ffebc360921e55c34/server/routes.ts#L1388-L1406), removing only its TypeScript predicate annotation. A synthetic archive with blank, null, non-string and seven valid actions returned the first six valid historical actions, `alignmentStatus: not_assessed`, and an empty `nextActions` array; a second case with an empty trajectory was omitted. Evaluating the exact [Copilot panel predicate](https://github.com/Mrperkins/CortexaV3/blob/80c47b6cc8ee047353aa4b8555cbd5ea6c71c991/components/shared/AtlasGroundingPanel.tsx#L80-L90) against that response returned false for its legacy action block. This check covers the response projection and UI predicate. It provides no browser, API authorization, clinical validation, or deployed Copilot integration evidence.

Reproduce with an archived case containing `[{action:"Archive A"},null,{action:0},{action:" "},{action:"Archive B"},...,{action:"Archive G"}]` and one empty archive. Execute the mapped assignment in `server/routes.ts` with fake grounding cases, then check that `recordedActions` is A–F, `nextActions.length` is zero, and the panel's nonempty-array condition is false. No new regression was established in this slice. Preserve BASE-03 / PRES-003 coverage and keep RARE-06 and PT-01 open.

## Evidence and public ingestion

- Zero live publisher requests, public imports, or lease/checkpoint changes. The supported connector requires an authenticated, healthy synthetic adapter, and the legacy schedules are disabled. No approved durable public feed or authorized staging interface was found in the inspected configuration. Freshness, lag, rejects/dead letters, schema drift, licensing and geographic coverage evidence, raw snapshots, source independence and correction/retraction propagation remain unmeasured on live feeds. INGEST-01–04 remain prerequisites for INGEST-05/06. Synthetic fixture counts above describe CI only.
- Rare-catalog availability and archive transport checks cover synthetic failures and empty results. Retrieved case actions remain historical evidence. No integrated Place briefing or place-to-patient claim path is available on this head, so source entailment, time-window and geographic applicability, explicit exposure linkage and independent origin remain unverified under PLACE-02/05 and RARE-03/05/06.
- Next engineering priority remains TRUST-05/06, covering synthetic specialist availability and replay-inflated reputation. Browser, authenticated API, independent review and clinical/production release gates remain open. This report adds one documentation file on a separate audit branch. Application code, the integration branch, delivery backlog and automation state were not changed. No activation occurred.
