# Atlas independent verification — December 9, 2026

**Full scope: NO-GO. Writer claim: qualified.** Tested integration head `58b1f7a32f4c1f1fb56d6ee0fffa64653543d574`, application `62510049e31fe20f4722400f9953dfac67c19d03`, draft [PR7](https://github.com/Mrperkins/Cortexa_Atlas_v1/pull/7). [Exact-head CI](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/48457292603): all five jobs and every reported step completed/success, freshly checked. This does not cover the new deadline failure below. No application/backlog changes were made.

## New finding: AUDIT-20261209-WORKER-DEADLINE-01

The existing one-shot worker supplies a15second fetch signal, but a stalled JSON POST response body did not settle in this managed Node22.23.5 runtime. Two unmodified-worker repetitions ended only at independent35second watchdogs (35001/35000ms). Redirects were refused; redirect target requests0. Retaining the signal did not fix it. An instrumented reader received the first chunk at39ms, then its second read stayed pending even after abort signals fired at15009/15033ms.

A native GET control aborted its body read at15011ms. A matching native POST control received an abort signal at15012ms but remained in body-read at the25002ms watchdog. This establishes runtime/transport sensitivity. It does **not** prove every CI/production runtime is affected or a new application-specific fetch regression. No deployed impact, real credential access, source duplicate, patient leak or clinical effect was demonstrated. Every request was a controlled local response.

Backlog targets: **BASE-01.public_source_due_dispatch, INGEST-02, INGEST-04, REL-02, REL-03**. Owner: engineering/runtime reviewer. The recorded daily objective explicitly included worker timeout. Core dispatch/service/SQL/UI claims are supported; the complete bounded-worker done criterion cannot be independently confirmed while this case fails. Counter51 is writer-recorded, not auditor acceptance of all criteria. Do not rewrite original acceptance or count this audit as a new capability.

Reproduce from repository root:

```bash
node --import tsx docs/atlas-command/runs/2026-12-09-audit-worker-transport.mjs
node --import tsx docs/atlas-command/runs/2026-12-09-audit-worker-transport.mjs --retain-signal
node docs/atlas-command/runs/2026-12-09-audit-fetch-control.mjs
node docs/atlas-command/runs/2026-12-09-audit-fetch-control.mjs --get
```

Use Node22.23.5/npm10.9.4 and disposable loopback. Default worker/POST reproductions observed exit2 watchdog failures; GET control exits0 with TimeoutError caught as expected. EnvHttpProxyAgent was present. Audit instrumentation changes no app code, admission, real identity or source access. The scripts are probes, not importers.

**Next engineering action:** one whole-operation deadline across fetch, streamed reads and bounded cleanup, independent of native POST body-abort propagation. Preserve source/service admission and committed job lease/budget/checkpoint semantics. Add native stalled-header/body/slow-body regression tests to exact-head CI and exercise them on the approved runner before operational activation. Do not merely add another signal or turn a timeout into healthy completion.

## Independently checked behavior and evidence

- Eight existing source suites passed locally: due decisions, default-off service/rights, public probe behavior/cadence, health100/overflow101, sender/identifier/original-sent identity, lineage and revision preview. Twelve integrated suites passed: structured claim/content spans, paired opening/comparison, reported presentations, Investigation→case/Place, temporal/precision fit, witnessed observations, corrected references, dispositions, actual loopback authenticated SSE and historical reputation reconciliation. Runtime Node22.23.5/npm10.9.4. Commands and outputs are in the JSON companion.
- Exact-head real PostgreSQL/PostGIS CI confirms due renewal, conditional304, exclusive claims, queued restart, Retry-After, three-attempt dead-letter/manual retirement, receipt rollback, actual verified-service JWT receipt, changed identity decisions, midflight revocation and forced tenant/org/environment RLS. One exact-head suite recorded13fixturetransports/11immutable receipts across synthetic and service scenarios, with2failed finishes. These are not live imports or independently rerun local SQL.
- Exact-head Chrome158.0.8127.88 confirms actual React comparison→paired Investigation and due-panel mismatch/failure withholding. Both link projections remain unconfirmed by opening acceptance; source independence stays unassessed. Current SQL also proves patient-linked/foreign/stale/unprojected/poisoned histories are withheld, current source retractions suppress Place context, and do not erase original reported case histories.
- Local SQL attempt failed ECONNREFUSED127.0.0.1:5432; local Chrome attempt failed ATLAS_BROWSER_UNAVAILABLE. Neither is passed locally. Full signed-in staging, privacy/accessibility/load/restore and clinical E2E remain unavailable. Snapshot535tracked blobs matched current remote,0mismatches;144historical/assets absent. No tracked/ancestor AGENTS found.
- December6 disposition finding is resolved in current source and existing passing regression: changed/withdrawn/withheld references hide cached dispositions. Its historical standalone text-rewrite reproducer is stale and exits1 with duplicate uiReference declaration; that is an audit-harness syntax failure, not a product regression or a passing repro.

## Source ingestion audit

Supported interfaces at2026-12-10T04:59:38.360Z: NWS Texas metadata-v3 manifest `f222c53d766d4fc030ea83a234fa60bb24ed1e0a85669e54e102bbe13b3a4d8e`; source admission disabled/unconfigured,0SQL,0publishercalls,0publicimports. Manual run refused public_probe_not_enabled; due pass admission_unavailable/no attempted run/no receipt; worker disabled0network.

Actual source version, operational checkpoint, freshness, lag, rejected/dead-letter counts, drift, coverage, independence and live raw snapshot/hash are **unknown**, not zero or current. Source manifest terms links/config references are not legal approval. Metadata-only raw-body retention is not a retained clinical evidence excerpt. No unimplemented source was called, no ad-hoc importer created, and no live correction/retraction propagation asserted. Durable app workers, not this audit, must supply operational refresh frequency; no runner was configured. The existing100receipt history bound remains another INGEST-02/04 operational gate.

Claim support checks cover exact hash/Unicode spans/source versions plus value/unit/evidence kind/time/geography, contradictory/unavailable/withdrawn/retention boundaries. Object IDs alone are insufficient. Case/Place interval/reference fits are metadata context, not patient exposure or inherited/imported rare-disease exclusion. Literal case overlap establishes neither clinical terminology mapping, independent-source corroboration, diagnosis, common cause nor cluster.

## Full-scope and capacity assessment

All86items/12packages remain in scope. Current original statuses:13verified,7in_progress,66not_started,0accepted;0full packages accepted. The JSON appendix preserves every original ID/status/dependency/acceptance/blocker/next action and groups all12packages. No scope or criterion was changed. The historical reconciliation/world/trust/Place groundwork is preservation evidence, not new daily implementation.

Today's bounded case opening48, literal comparison49 and paired Investigation50 are supported by current behavior/CI; due dispatcher51 is supported with the deadline qualification above. Fresh independent rechecks of all five46–50 application heads found all5jobs/every step passed and correct commit times. Recomputed medians: commit→observed verification272.639seconds; lease→observed verification936.159seconds. Capability47 interruption/resumption remains explicit. Next recorded reassessment55; no audit implementation credit. These intervals include tests/CI/polling, not active engineer-hours, sustained full-time capacity, accepted package velocity or gate closure time. The prior47–85engineer-weeks/approximatelyNovember2027 scenario remains subjective/conditional, not a measured automation forecast or promise.

Unmet gates remain separate:

| Owner | Required evidence/action |
|---|---|
| Engineering/runtime reviewer | Whole-operation worker deadline and approved-runner test; journal/health/lineage growth beyond100receipts |
| Source/legal stewards | Rights/admission, actual source versions, coverage/lag/retention, terminology/literature and independence evidence |
| Runtime/security owner | Approved DB/staging/IdP/real identity and separate source/service decisions, durable runner, full privacy/accessibility/load/restore/operations validation |
| Clinical/partner owners | Intended use/credentials, evidence entailment and temporal/geographic review, independent clinical validation, agreements and full pilot |
| Repository owner/reviewers | Independent review0; protection403 inaccessible/unknown/not waived; draftPR7; explicit canary/clinical/production authorization absent |

Regional briefings, integrated rare/difficult cases, industrial/environmental/vector intelligence, forecasts, enterprise/Command breadth and trajectory scope remain unfinished. Copilot head unchanged; trajectory research-only. No merge, production write, external notification, agreement, paid resource, PHI, cohort export or clinical activation. Neither task is paused because full completion/production authorization is absent and independent work remains.

Next priority is the deadline gate, then journal/history foundation and approved-source/runtime evidence, while continuing dependency-ready rights-eligible terminology/literature/source-independence and Place-to-case work. This audit appends only new evidence/reproduction files with a head-checked CAS; application and backlog remain untouched.
