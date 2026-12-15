# Atlas independent verification — December 14, 2026

**Full scope remains NO-GO. No new application capability or material blocker removal today.** Tested integration `d477dc8eafc4ed1bf940e182f3b23034ffcf369a`, main `9642dbbeb7831a04f685e253a9df99e001485f42`, [PR #7](https://github.com/Mrperkins/Cortexa_Atlas_v1/pull/7). Observation: December 14, 22:08 America/Chicago (December 15, 04:08 UTC). Application code, backlog, gap ledger, writer lease, review/deployment policy and automation settings are unchanged by this audit.

## Exact-head checks and delivery assessment

[Core CI 49216880833](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/49216880833) passed all five jobs and every reported step at the tested SHA. Current checks were read afresh; no skipped, pending or older-head check is counted as passed. The integration branch has not moved since the December 13 audit checkpoint. No new writer objective or completed capability was recorded today.

The pending BASE-01.public_source_resumable_health_rebuild slice under INGEST-02/04 has technical SQL/API/UI evidence, reconfirming the prior audit, rather than a new delivery. [SQL job 151409316465](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/49216880833/job/151409316465) records 1,005 untracked fixture receipts recovered over 41 verified pages, at most 25 receipts per page and a 32 MiB transfer budget. Full suite: 1,008 recorded fixture transports/receipts, 42 immutable rebuild pages and two health snapshots. Restart/lost reply/concurrent cursor idempotence, atomic final seed rollback, partial-total withholding, head/admission/foreign cursor/poison/RLS refusal, registered POST auth/no-store and seed→incremental 1,006 pass. Counts are synthetic fixtures, not publisher imports.

[Chrome job 151409316413](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/49216880833/job/151409316413) records real React DOM/Chrome 158.0.8127.88: prefix withholding, wrong-head refusal, pinned cursor POST and complete-then-failed hiding, four controlled POSTs. Preserved case history, authoring, case/paired Investigation, source, private-cache and migration gates pass.

**Writer claim qualified:** December 11's missed verification objective was accurate historically. Its CI-startup blocker no longer reproduces on the tested head, and the queued runtime criteria now pass. The current backlog/gap/next-action still describe that old failure and the writer handoff remains incomplete. Official counter remains 56; this audit does not increment it or accept INGEST-02/04. Issue #8 remains open. Single writer must reconcile this evidence, retain failed history, complete its handoff, then advance incremental lineage/governed immutable corruption repair and dependency-ready retrieval/source/Place/case work. Repeating proven recovery/trust fixtures is not new product progress.

## Independent checks and source readiness

Pinned Node 22.23.5/npm 10.9.4:
- `npm run check`: passed.
- `node --import tsx scripts/verify-public-source-health-rebuild.mjs`: passed default-off/pre-SQL denial, strict pins/cursors, actual component and registered API validation/auth/no-store.
- `verify-place-claim-content.mjs`, `verify-case-place-context.mjs`, `verify-case-pair-investigation.mjs` with the same loader: passed retained/withdrawn/expired content hiding, temporal/reference precision, current source/case/Place pins, scoped API denial, original literal/correction/replay semantics and uncertain/mismatched/late UI hiding.
- `npm run build`: passed, with bundle-size advisory; `node --import tsx scripts/verify-packaged-migrations.mjs`: passed relocation/missing/tamper/history/rollback fixtures.
- `npm run test:safety`: passed; preservation contract 103 capabilities/188 source files is separate from delivery credits.
- Local `verify-public-source-health-rebuild-browser.mjs`: exit 1, ATLAS_BROWSER_UNAVAILABLE.
- Local disposable-loopback `verify-public-source-health-rebuild-postgres.mjs` with explicit test guard and 127.0.0.1:5432 test URL: exit 1, ECONNREFUSED. These are unavailable local paths, not application test failures. Exact-head CI above provides actual SQL/Chrome evidence.

Fresh shell clone failed exit 128: SSL certificate problem, self-signed certificate in certificate chain. TLS verification was not disabled. Recovered 607 current remote hash-matching blobs, then fetched the three missing governing docs through the authenticated connector and verified their Git blob hashes. This is a partial checkout with reused dependencies, not fresh local npm ci or a deployed staging stack. Missing historical/assets/docs remain explicit. No tracked AGENTS found in the remote tree.

Ran existing supported development probes:
- `docs/atlas-command/runs/2026-12-09-audit-source-probe.mjs`: 2026-12-15T04:07:06.504Z, disabled admission, public_probe_not_enabled, unconfigured health, worker disabled.
- `2026-12-10-evening-audited-mode-probe.mjs`: 04:07:07.970Z, audited mode/worker opt-in off.
- `2026-12-11-afternoon-health-mode-probe.mjs`: 04:07:09.452Z, projection/rebuild mode off.

All use existing nws-alerts-tx-v1 / nws-cap-metadata-v3 metadata. **0 SQL/source worker HTTP/publisher calls/public imports**; no live checkpoint, upstream version or raw body observed. Freshness/lag, source rejections/dead letters, live schema drift, coverage/rights/retention, source independence and live correction/retraction propagation are unknown or unverified, not zero or healthy. No grants/modes were enabled and no unimplemented feed was called live. No ad-hoc importer, PHI or production write.

Literal spans, unit/time/geographic fit, withdrawal and case lifetime-reference tests are technical evidence. They do not establish clinical entailment, patient exposure, independently supported cases or a common-cause cluster. Regional fit cannot exclude inherited/imported rare disease. Real rare-disease literature/terminology, patient-linked and clinical benchmark/intended-use evidence remains required.

## Remaining gates, scope and capacity

[Pages run 49216874931](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/49216874931) is failed overall: build/browser artifact job 151409242606 passed; deploy 151409416156 failed with zero steps. The prior audit directly observed branch rejection by github-pages environment protection. Today's annotations endpoint is unsupported by the connector, so the exact rejection text is prior evidence, not a newly read annotation. No new live-site success or 404 is asserted. Deployment/environment owner must provide an allowed preview route under policy; audit does not change protection or rerun deployment.

PR #7 remains non-draft with zero independent reviews. Main protection read returns 403 Resource not accessible by integration; policy remains unknown, not waived. Encoded integration protection endpoint was rejected by the connector. No merge or clinical/production activation.

All 86 original ID/status/dependency/acceptance tuples and all 12 package mappings match the prior audit: 13 verified, seven in progress, 66 not started, **zero accepted items/packages**. The JSON retains the entire original acceptance and package map. Regional, rare-case, cross-case, outcomes/collaboration, industrial/environmental/vector, forecasts, enterprise and research-only trajectory scope is preserved. Copilot main remains `dcc15c920d311d5b16e8672d67ca8f507e326322`; no Copilot changes.

| Owner | Gate and next action |
|---|---|
| Single application writer | Reconcile current validated recovery head, stale gap/backlog/issue #8 and daily handoff before new credit. Then original INGEST-02/04 incremental lineage/repair and approved-runner recovery; advance other dependency-ready work. |
| Deployment/environment owner | Resolve allowed Pages preview publication under existing protection and verify the live result. |
| Runtime/security/operations owners | Approved staging/DB/IdP/service identity/durable runner; signed-in privacy/accessibility/adversarial/load/restore/recovery/canary evidence. |
| Source/legal owners | Actual rights, source versions/checkpoints/freshness/coverage/retention/independence, real correction propagation and terminology/literature admission. |
| Clinical/partner/release owners | Credential/intended-use/entailment and independent validation, agreements, full pilot, independent review and explicit full-scope production authorization. |

Latest five-capability reassessment remains 51–55, official counter 56, next review 60. Recorded medians 265 seconds commit→first observation and 1,135 seconds lease→first observation do not measure active full-time hours or accepted-package throughput. No new five-capability window or measured calendar reforecast. Approximately November 2027/47–85 engineer-weeks remains prior subjective conditional planning; observed capacity/gates do not support a commitment or automation-only completion date.

Engineering automation is observed paused; verification active. This audit changes neither setting. No verified full completion/production authorization exists, so the completion stop condition is unmet. Today's audit adds no functional delta and no capability credit: no new writer work landed; supported live-source runtime/admission remains unavailable. Safe recovery action is writer reconciliation of already available exact-head evidence, followed by dependency-ready engineering and separate owner gates.

Only these dated audit Markdown/JSON files are appended using expected-head CAS. Rollback, if necessary, removes the audit-only files; no data/schema/application rollback is involved.
