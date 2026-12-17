# Atlas independent verification — December 16, 2026

**New dependency gate failure; full scope remains NO-GO.** Tested integration `2f503826e0f438d7cc574825619f6edc413f47c3`, main `9642dbbeb7831a04f685e253a9df99e001485f42`, [PR #7](https://github.com/Mrperkins/Cortexa_Atlas_v1/pull/7). Current master plan, governing repository documents, backlog and December15 audit read afresh. No new application/writer checkpoint landed. Only dated audit files change.

## New failed gate and exact reproduction

[Core CI49720019251](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/49720019251) is **failed**, not green. Proofs, Wave2 PostGIS, Wave3 PostgreSQL and embedding PostgreSQL pass every reported step. [typed-contracts153161228508](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/49720019251/job/153161228508) fails `npm audit --audit-level=moderate` with exit1:
- Locked `node_modules/semver` version6.3.1; reported affected range6.0.0–6.3.1.
- Moderate [GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6), node-semver regular-expression denial of service in range parsing.
- Lockfile marks this node dev:true. Parents `@babel/core@7.29.7` and `@babel/helper-compilation-targets@7.29.7` both require ^6.3.1. Sharp uses its separate7.8.6 node. No production exploitability/reachability is established by this audit.
- Today's pinnedNode22.23.5/npm10.9.4 `npm audit --package-lock-only --audit-level=moderate --json` independently exits1 and reports the same advisory, range>=6.0.0 <6.3.2, fixAvailable:true, one moderate/zero high/critical. This command is read-only; no audit fix/dependency install or waiver was applied.

Typecheck, production build, private-cache/core clinical/source browser suites, packaged migration relocation and typed-job Pages check were **skipped** after the advisory failure. Earlier green heads are historical evidence, not current passes. Earlier fixture/contract steps within this job did pass. No runner-start failure is inferred: jobs ran and the failure has a concrete advisory result.

Finding **AUDIT-20261216-DEPENDENCY-01**, backlog BASE-02/BASE-04/REL-01, owner **single application writer/security maintainer**. First engineering action: inspect this development dependency advisory, update the affected resolution through the normal lockfile workflow, preserve the full moderate advisory threshold and all existing tests, run locked install and complete all five jobs/every required step on the new code head. Do not invoke a blanket forced audit fix, remove dev dependencies from the gate or count skipped checks as passes. This audit does not become a second dependency/code writer.

## Current behavior and source evidence

[Wave2 SQL153161228173](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/49720019251/job/153161228173) passes actualSQL recovery of1,005synthetic prefix receipts over41verified pages, maximum25rows/page and32MiB transfer budget. Full suite1,008fixture transports/receipts,42immutable rebuild pages/two health snapshots. Restart/lost reply/concurrency, atomic failed-final-seed rollback, no partial totals, current admission/head/cursor/poison/RLS/API refusal and seed→incremental1,006 pass. Paired Investigation tests pass original evidence after corrections, replay/concurrency, patient relink locks, expiry rollback/reusedRLS. These are existing fixture proofs, not new capability or live ingestion.

Five fresh local existing scripts pass using `node --import tsx`:
- `scripts/verify-public-message-lineage.mjs`: issuer/id/time ancestry, repeats/omissions/conflict, partial/bounded/stale refusal.
- `scripts/verify-public-message-revisions.mjs`: complete/incomplete/forked components, late ancestor and deterministic repeat handling; corrections_applied:false.
- `scripts/verify-place-claims.mjs`:15structured claim scenarios, exact Unicode/source span/hash, value/unit/kind/time/geography and contradictory/retention/retraction/prompt denial.
- `scripts/verify-case-place-observations.mjs`: current-only sealed capture, exact replay/pins/scope/time, patient/access denial, API/no-store/uncertain retry/stale hiding.
- `scripts/verify-investigation-case-place.mjs`: canonical parent/link/scope/time, withheld dependencies, rejected parent before receipt lookup, auth/read-only API/offline/mismatched/late hiding.

These are synthetic controlled SQL/HTTP/component checks, not a fresh real browser or local database deployment. They establish no real publisher entailment, patient exposure, independently supported cluster, hypothesis support or clinical outcome. Rare inherited/imported disease cannot be excluded by regional fit. Real rare-disease terminology/literature/clinical evidence remains required.

Restored610files with exact current GitHub blob hashes;149historical/assets/docs blobs absent. Pinned runtime restored through npx; dependencies reused, no fresh local npmci/complete checkout claimed. No tracked or ancestor AGENTS found. No redundant full local build/typecheck or SQL/browser rerun today; current skipped core gates remain skipped. Existing preservation contract103capabilities/188files is separate from56delivery credits.

Three implemented supported development probes pass exit0:
- `docs/atlas-command/runs/2026-12-09-audit-source-probe.mjs` at2026-12-17T04:19:01.743Z: admission disabled/public_probe_not_enabled, source unconfigured, worker disabled.
- `2026-12-10-evening-audited-mode-probe.mjs` at04:19:02.858Z: audited/worker mode off.
- `2026-12-11-afternoon-health-mode-probe.mjs` at04:19:03.918Z: projection/rebuild mode off.

nws-alerts-tx-v1 / nws-cap-metadata-v3 metadata unchanged. **0SQL/workerHTTP/publishercalls/publicimports.** Actual source version/checkpoint null; freshness/lag/rejections/dead letters/live drift/raw snapshots/rights/retention/coverage/independence/live correction and retraction propagation unknown/unverified. Fixture revision previews explicitly do not apply live corrections. No source grant/mode/lease/checkpoint mutation, unimplemented live feed, ad-hoc importer or invented import count. Operational cadence belongs to durable in-app workers after approved admission.

## Readiness, ownership and daily assessment

[Pages49720013165](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/49720013165) also fails overall: separate build/browser job153161045602 passes; deploy153161248273 fails0steps. Prior directly observed environment protection rejection remains the latest cause evidence; no new annotation/live-site success/404 claim. Interface-preview browser evidence does not replace skipped clinical/source/core browser gates. Deployment/environment owner must resolve an allowed preview route under policy.

PR7 non-draft,0independent reviews; main protection read403 Resource not accessible by integration, policy unknown/notwaived. Writer lease null. Copilot main `dcc15c920d311d5b16e8672d67ca8f507e326322`; independent and unchanged, trajectory research-only. No merge or activation.

Writer record remains December11 BASE-01.public_source_resumable_health_rebuild under INGEST-02/04. Its historical missed runtime objective remains recorded. Current SQL recovery criterion now passes, and prior exact-head browser evidence exists, but the **current all-five-checks done criterion is again unmet because of the advisory and skips**. Its “runner startup/noSQL” description is stale and materially different from today's dependency failure. No candidate57credit or parent acceptance. Prior audit's recovery evidence is retained, not erased.

All86original ID/status/dependency/acceptance tuples and12package maps unchanged:13verified/7in_progress/66not_started/**0accepted items/packages**. JSON retains alloriginal acceptance. Entire regional/rare-case/pattern/collaboration/outcome/industrial/environmental/vector/forecast/Command/enterprise/trajectory scope remains required.

| Owner | Next gate/action |
|---|---|
| Single writer/security maintainer | Repair AUDIT-20261216-DEPENDENCY-01 first; complete skipped checks, reconcile stale handoff/issue8; then incremental lineage/governed immutable corruption repair and other dependency-ready retrieval/source/Place/case work. |
| Deployment/environment owner | Allowed preview publication route and actual live preview verification under protection. |
| Runtime/security/operations | Approved staging/DB/IdP/service identity/durable worker; signed-in privacy/accessibility/adversarial/load/restore/recovery/canary evidence. |
| Source/legal | Real rights, versions/checkpoints/lag/coverage/retention/raw snapshots/independence/corrections, terminology/literature admission. |
| Clinical/partner/release | Credential/intended use/clinical entailment/independent validation/agreements/fullpilot/full-scope review/production authorization. |

Latest51–55reassessment retained; officialcounter56,next60. No new five-capability window, activeFTEhours or accepted-package throughput.265second commit→observation/1,135second lease→observation medians do not support a launch promise.47–85FTEweeks/approximatelyNovember2027 remains subjective conditional planning; pace/gates cannot support committing it or any automation-only date. Today's new finding is a blocker, not verified blocker removal or product delivery.

Engineering remains observed paused, verification active; neither changed. Full completion/production authorization absent, stop condition unmet. Audit remains actionable through diagnostics/tests/source-readiness work. No new capability or functional delta; concrete cause: no writer implementation and disabled source runtime, now an additional dependency gate failure. Only two dated audit files are appended using expected-head CAS. Audit-only rollback removes them; no application/backlog/gap/lease/schema/data/settings mutation, PHI, paid resource, production write, agreement, external notification or clinical activation.
