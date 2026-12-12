# December11 paged source-health recovery — implemented, not verified

**No new verified capability or material blocker removal credited. Full scope NO-GO.** Application `11f35c841ba86aa7e6301a6db0476cab90c4b153`; initial `d7e97b9bad6ac58d52631c7e82108bfcfb459eac`; draft [PR7](https://github.com/Mrperkins/Cortexa_Atlas_v1/pull/7). Counter remains56, not57.

## Functional implementation and recorded objective

BASE-01.public_source_resumable_health_rebuild is a technical split under unchanged INGEST-02/04. The pre-code lease59a5ca8 recorded prerequisites, behavior, surfaces, tests, rollback and done criteria. Checked additive0013 adds immutable scoped paged checkpoints with constraints, body/hash, actor/time, source/prior-page foreign keys and forced tenant/org/environment RLS. Migration0012 stays immutable and unchanged.

The admin POST accepts expectedVersion and an optional server checkpoint ID/hash. It verifies at most25ascending receipts per request, preflights32MiB JSON transfer, validates current source/parser/result/scope/time/order, saves a prefix and requires the same canonical job/admission/head across requests. Old known cursors resume saved progress without double counting; unknown/foreign/stale-head cursors fail. Only final exhaustion writes the last checkpoint and0012root health snapshot atomically. New source receipts then use the existing atomic maintenance hook.

Operator start/resume/continue actions bind current source/version/head, label prefix counts incomplete, hide failed/mismatched/late results and instruct a current totals read after completion. A busy source can invalidate the pin and require restart; no worker is paused automatically. Lineage and dispatch bounds remain independent. No source calls or clinical authority are added.

## Actual executed checks

- Final pinned **Node22.23.5/npm10.9.4** check, new contracts/components/registered API, production build, packaged migration/checksum/relocation and full safety: exit0. Both versions printed in the actual final log. Earlier PATH-only npm recursion selected host11.21.3; the complete final pinned rerun passed. Shared dependencies reused; no fresh local npmci claimed.
- New local behavior: defaultoff0SQL, preSQL role/patient/environment denial, strict counts/cursors/pins, actual component incomplete/complete/failed/mismatched/late hiding. Registered loopback POST200disabled/no-store,400extra client count,401unauthenticated and403role denial before service all pass.
- Existing source job, incremental health, complete audit, audited dispatch, packaged/startup targets pass. Selected Place claim content, case Investigation start, reported comparison and paired Investigation preservation pass. These repeated proofs earn0credit.
- Preservation contract103capabilities across188sourcefiles is not57delivery credits.
- Local actualSQL exits1 **ECONNREFUSED127.0.0.1:5432**. Local browser exits1 **ATLAS_BROWSER_UNAVAILABLE**: Chromium launcher lacks its binary; official Playwright download fails with Site Unavailable/network restriction. No actualSQL or Chrome pass.
- New SQL1005retained-receipt/41page tests, second-connection resume/concurrent/idempotent cursor, corrupt hash/time/RLS/head/admission refusal, rollback of final checkpoint+snapshot and seed→incremental1006 are implemented but **have not executed**. No fixture counts from them are asserted as observed. The new actualChrome suite likewise has not executed.

## Exact CI and material blocker

[CI48886389560](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/48886389560), initial application d7e97b9, attempts1+2: proofs failed runner0/0steps; other4jobs skipped. Logs404BlobNotFound. [CI48886925421](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/48886925421), application11f35c8, attempts1+2: same runner0/0steps,4skipped. [Recovery-head CI48916903323](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/48916903323),94e55f7: same startup failure. Skipped/pending/old-head checks are not passes.

[Issue8](https://github.com/Mrperkins/Cortexa_Atlas_v1/issues/8), owner **repository/runtime administrator**: inspect the authenticated Actions annotation and runner/service/account availability, resolve the actual cause without spending or weakening checks, then run all5jobs/every step on the current integration head. Cause remains unknown: the connector rejects the annotation endpoint and signed-out browser has private404; billing/quota/code failure is not established.

The mandatory execution path is blocked. The recorded daily verified-capability objective is **missed**, not redefined by local tests or docs. Next recovery action is restore CI and execute the queuedSQL/Chrome suite, fix any actual failures, then verify the original criteria before credit57. No code is stacked on top while mandatory acceptance is unavailable.

## Actual source evidence and authorization

Three supported development readiness probes recorded source/worker/audited/health modes off; **0SQL,0workerHTTP,0publishercalls,0publicimports**. Current NWS manifest/parser metadata in the JSON is configuration, not source access or approval. Actual source versions, operational checkpoints, freshness/lag, dead letters/rejections, drift, raw retained snapshots, coverage/rights/independence and live correction propagation remain unknown. No ad-hoc importer, new source grant, identity, runner, PHI, paidresource, clinicalmessage, agreement, cohortexport or activation.

## Durable state, rollback and gates

Initial restoration586blobs matched current remote;147historical/assets/docs absent. Current application15changed code blobs freshly rechecked against11f35c8:0mismatches. No tracked or ancestor AGENTS found. Fresh shell checkout auth fails128; authenticated connector mutations use expected-head CAS/no force.

Original lease expired during interruption before final handoff. At2026-12-12T02:04:30Z the same unchanged application/lease was recovered by94e55f7, then completed as an honest unverified handoff. This intersession gap is not active engineer-hours or another capability. Lease is released by this checkpoint.

Rollback disables health projection mode, stops workers too for a hard stop and retains0012/0013, immutable pages/snapshots/receipts/checkpoints and committed budgets. No destructive down migration or automatic historical backfill. Poisoned immutable checkpoints/snapshots fail closed; governed corruption repair/versioning remains open. The old bounded audit seed and legacy100/audit1000/record/graph/64MiB stops stay unchanged.

Original86status/dependency/acceptance tuples and12packages preserved:13verified,7in_progress,66not_started,0accepted;0fullpackages accepted. Independent reviews0; fresh branchprotection403unknown/notwaived. No merge/deployment/clinical/production authorization. Copilot independent, trajectory research-only. Actual runtime/DB/IdP/source-service decisions, rights/version/coverage/retention/independence, clinical credentials/entailment/partners/fullpilot, security/privacy/accessibility/load/restore, independentreview/canary/productionauthorization remain owner gates.

Latest51–55capacityreview retained,next60. No new throughput row or calendar forecast;47–85FTEweeks/approximatelyNovember2027 remains prior subjective conditional planning. Engineering is paused pending CI recovery; independent verification is unchanged. Full-scope completion/production authorization is absent.
