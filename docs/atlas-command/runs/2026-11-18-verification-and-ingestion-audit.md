# Atlas verification and ingestion audit — November 18, 2026

## Baseline

Tested integration head `07328d4942d50f4463373a21300cf08b022bc90e` on `agent/atlas-delivery-20261107`, rechecked after testing. Atlas main `9642dbbeb7831a04f685e253a9df99e001485f42`. Copilot main `80c47b6cc8ee047353aa4b8555cbd5ea6c71c991`. [PR #7](https://github.com/Mrperkins/Cortexa_Atlas_v1/pull/7) remained draft, was the sole open Atlas PR, and had no submitted reviews. The backlog showed no writer lease, TRUST-06 in progress and no production authorization. Read current master delivery plan, runbook, backlog, directive, ontology, phased plan, gap ledger, capability contract, Copilot trajectory roadmap, and [November 18 engineering evidence](https://github.com/Mrperkins/Cortexa_Atlas_v1/blob/07328d4942d50f4463373a21300cf08b022bc90e/docs/atlas-command/runs/2026-11-18-engineering-responder-evidence.md). No applicable AGENTS.md appeared in the tracked tree or workspace ancestors.

## Verification

[CI run 44324833031](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/44324833031) passed all five jobs on the tested SHA. Independently inspected job logs and confirmed responder and specialist regressions, archive transport checks, pgvector preservation, PostGIS migration/forced RLS, generated-alert review/replay and Wave 3 isolation/model gates.

| Local command | Result |
| --- | --- |
| `npm ci --ignore-scripts --no-audit --no-fund` | Passed; 475 locked packages. Node 24.22.3/npm 11.9.0. Used 265 Git-verified code/text blobs, omitting binary assets. |
| `npm run check && npm run test:safety` | Passed, including the 54-capability contract and synthetic governance/replay proofs. |
| `node --experimental-strip-types scripts/verify-audited-trust.mjs && npm run test:ddx-embedding-handlers && npm run test:retrieval-ui` | Passed. Responder fixture executes actual storage methods with mock SQL and server-renders stale cached data across responder/diagnostic/regional tabs. |
| `node --import tsx script/build.ts && node --experimental-strip-types scripts/verify-packaged-migrations.mjs` | Passed, including packaged SQL replay and rollback. |
| `node --experimental-strip-types server/seed/verify.seed.ts && node --experimental-strip-types server/seed/sources/verify.ddxplusLoader.ts && node --experimental-strip-types server/seed/sources/verify.demoCases.ts && node --experimental-strip-types scripts/seed-demo.mjs --dry-run` | Passed. Prepared ten synthetic cases, imported zero. |
| Chromium blank-page probe | Exit 134 at process-singleton socket creation. No authenticated browser/app smoke or disposable staging endpoint. Local Docker/psql unavailable. The real database checks referenced above ran in exact-head CI. |

**V-18:** The responder method returned an empty array without issuing its former legacy SQL. Profile average remained unknown and responder rank was absent. The responder view rendered an unavailable explanation and hid stale supplied rows. Diagnostic and regional render controls passed. **V-10:** Existing specialist fixture passed legacy field suppression, separate profile goal and refresh removal. No new regression established in these runs. The scope does not establish actual browser behavior, scoped authenticated profile access, verified clinician identity or clinical competence.

## Public ingestion and evidence audit

| Audit dimension | Actual evidence or gap |
| --- | --- |
| Source jobs/probes | Zero publisher calls, public imports, live model calls or source leases/checkpoints. Command connector remains synthetic-only; legacy automatic schedules are disabled. No approved durable public adapter or authenticated disposable staging interface was available. INGEST-01–04 gate INGEST-05/06. |
| Freshness, lag and rejected/dead-letter records | Unmeasured for live sources. No operational feed or source checkpoint was exercised. |
| Rights, coverage, raw versions and schema drift | No live manifest/coverage/raw-snapshot admission evidence. Dataset-specific licenses and versions still require adapter acceptance. |
| Source independence and corrections/retractions | No live duplicate-origin or downstream correction/retraction propagation was tested. Synthetic fixture collision checks are narrower. |
| Synthetic ingestion | Wave 2 proof used three fixture sources, five facilities and 42 encounters; duplicate IDs, fingerprint accept/duplicate/conflict, future-date rejection and deterministic replay passed. These are fixture counts. Seed dry run imported zero. |
| Rare-case and place linkage | Synthetic archive outage/healthy-empty, catalog failure/recovery and historical action output checks passed. No integrated Place card or patient exposure join exists on this head to assess end-to-end claim entailment, publication/valid dates, geographic support or nonlocal rare alternatives. PLACE-02/05 and RARE-03/05/06 remain open. |

## Next engineering and release state

Continue TRUST-06 with event-based reputation, unique reviewed contribution/outcome lineage and reconciliation of previously inflated scores. The responder repair suppresses one unverified ranking path; existing reputation and tier claims still need their own evidence work. Keep independent review, authenticated API/browser and clinical/production gates open.

This audit adds only this record on a separate audit branch. Application code, the integration branch, backlog and automation state were untouched. No PHI, external notification, production write or clinical activation.
