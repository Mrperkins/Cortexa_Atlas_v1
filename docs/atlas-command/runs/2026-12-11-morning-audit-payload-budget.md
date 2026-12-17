# December 11 — receipt audit payload admission

Application `abe323c21f95d67b95802f84b666c6bcbb4c2bd9`; [exact-head CI](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/48800614079) passed all five jobs and every reported step. Existing draft [PR7](https://github.com/Mrperkins/Cortexa_Atlas_v1/pull/7). Main `9642dbbeb7831a04f685e253a9df99e001485f42`; independent Copilot main `922ddf4ce45793bb6eb3c45e758436715c75ff52`.

## Functional change and objective

BASE-01.public_source_audit_payload_budget is a bounded technical prerequisite under unchanged INGEST-02/04. Before code, lease `39b218f9d6ad273faff8eaf8ab62a0cef5ca0d47` recorded the objective, dependency evidence, expected behavior, surfaces, tests, rollback and done criteria. Its observed commit time was 2026-12-11T14:08:20Z; declared objective start was 2026-12-11T14:08:00Z. The previous head/audit were freshly inspected; all five exact-head jobs passed, no writer was active and572local blobs matched with0mismatches.144historical/assets were absent; no complete local checkout/deployment claim.

The previous complete-history audit capped receipts, records and graphs but could load large result JSON before reaching those limits. It now asks PostgreSQL for each scoped25row page's count and octet_length(result::text) total before loading the page. Same repeatable-read snapshot, scope, admission, canonical head and fence keyset apply to both queries. Malformed preflight or a mismatched row count fails closed.

The fixed aggregate page-transfer budget is **64MiB**. A page that would exceed it is not transferred. The API returns history_limit/payload_limit and withholds global health, lineage and revision preview; audited dispatch returns no dispatch decision/source attempt. The operator UI shows the refusal and actual payload bytes/preflight count, hides earlier healthy results and keeps network uncertainty explicit. New decoder accepts retained v2envelopes without resource metadata; older strict clients/workers may refuse updated envelopes until upgraded. Both audited modes remain off, and mixed versions must fail closed/reload canonical state after uncertainty.

This is a transfer-budget guard. Canonical head/checkpoint reads, other row columns, decoded object heap and PostgreSQL CPU/decompression are outside the counter. It does not prove a latency, total-memory or concurrency SLO. Durable incremental health/lineage projections and approved-runner load/recovery work remain open. Existing1000receipt/25000record/1000graph bounds and legacy v1/worker100receipt stop remain.

## Actual verification

- Final local **Node22.23.5/npm10.9.4** targeted history/audited/legacy dispatch, journal/jobs, claim/content, case/Place, Investigation and comparison tests passed; typecheck, production build and full safety passed. The preservation contract is101capabilities/180sourcefiles, separate from55bounded delivery credits. Earlier hostNode24checks after a missing cached runtime were preliminary; the recorded final gates reran on the required runtime.
- Controlled tests prove exact64MiB completion, over-budget refusal before the blocked JSON SELECT, malformed count/byte refusal, strict DTO/worker handling and cached-result withholding. Original receipt/record/graph bounds, poison/current-head/admission/scope and v1behavior still pass.
- **Actual restricted PostgreSQL:**101existing engine-created recorded-fixture receipts were temporarily given valid large synthetic metadata in the disposable schema. JSON text totaled **80,562,643bytes**. Audit loaded **59,823,752bytes across3pages**, refused the next page before transfer, exposed no partial global projection and added0read writes. Audited dispatch added0source transports or job/receipt mutations. Restoring the original fixture allowed a complete101receipt audit again.
- Preserved realSQL tests pass cross-page Update/Cancel ancestry, oldest poison refusal, current-admission retirement, second-connection repeatable snapshot, forced reused tenant/org/environment RLS and registered GET200/400/401/403/no-store. The unchanged audited-engine suite also passes107recorded fixture transports/107receipts, concurrency, budgets, verified test-service lost reply and legacy stop. These are **not live imports**.
- **ActualChrome158.0.8127.88:** four controlled GETs show wrong-head withholding, complete101counts, payload-limit reason/bytes and all health counts hidden, then failed-result hiding. Four audited POSTs preserve receipt qualification and incomplete/failed-response withholding. Existing case/privacy browser suites pass.
- Local SQL attempt exits1 ECONNREFUSED127.0.0.1:5432; local browser exits1 ATLAS_BROWSER_UNAVAILABLE. Neither is a local pass. Exact-head CI supplies actual SQL/Chrome. Dependency advisory gate reports0vulnerabilities. No candidate CI failure or review waiver.

## Ingestion, state and rollback

Supported probes at 2026-12-11T14:14:14.520Z and 2026-12-11T14:14:16.025Z: NWS Texas metadata-v3 manifest f222c53d766d4fc030ea83a234fa60bb24ed1e0a85669e54e102bbe13b3a4d8e; source admission disabled/unconfigured, audited mode/worker opt-in off.0SQL/workerHTTP/publishercalls/publicimports. Actual source version, operational checkpoint, freshness/lag, rejected/dead-letter counts, drift, raw snapshot, coverage/retention/rights and independence remain unknown/unverified. No grant, source, runner or identity activated.

NoDDL, backfill, new table/index, receipt/event/parser/hash, cadence, checkpoint or lease format changes. Existing0010/0011schema provides the individual1MiB result constraint and scoped storage. Rollback disables audited worker/dispatch, then reverts reader/DTO/UI changes while retaining immutable receipts, checkpoints, leases and committed budgets. No destructive migration.

Original86status/dependency/acceptance tuples and12packages remain unchanged:13verified,7in_progress,66not_started,0accepted;0full packages accepted. Clinical/production activation remains unauthorized. DraftPR7, independent reviews0 and protection403 inaccessible/unknown are not waived; no merge.

## Capacity and handoff

One bounded resource-admission capability55; runtime setup, prior deadline repair, documentation, repeated proofs and the [51–55reassessment](2026-12-11-fifty-five-capability-reassessment.md) receive0extra credit. Next review60.

The review explicitly preserves capability51's overnight audit/repair delay; its first green CI did not establish the whole deadline criterion. Recorded-first-observation medians are265seconds commit→observation and1135seconds committed lease→observation; using51's verified repair endpoint gives267/1135seconds and retains the43,665.937second original-lease-to-repair window. These are wall-clock observations including CI/polling/intersession delay, not active engineer-hours or full-time/accepted-package capacity.

Measured evidence still does not establish the full-time capacity or actual gate closure needed to support a committed approximatelyNovember2027 or automation-only launch.47–85engineer-weeks remains a subjective conditional scenario, not a measured forecast. No scope reduction or shortened pilot.

Next: durable incremental health/lineage projections, then approved-runner heap/CPU/concurrency/latency/recovery evidence. Runtime/security owners owe approved DB/staging/IdP/real source/service decisions/runner and privacy/accessibility/restore operations; source/legal owners owe rights/versions/coverage/retention/independence; clinical/partner owners owe intended use/credentials/entailment/independent validation/agreements/full pilot; repository/release owners owe policy visibility/independent review and explicit canary/production authorization. Keep rights-eligible retrieval and Place-to-case work advancing under original dependencies. Both automations continue; full completion/authorization is absent.
