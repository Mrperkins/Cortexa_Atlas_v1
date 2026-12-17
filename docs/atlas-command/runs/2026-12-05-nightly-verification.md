# Atlas independent verification — December 5, 2026

Full-scope **NO-GO**. The saved-reference discovery capability is confirmed within its synthetic administration scope, but a separate generic service-worker cache invariant fails. No application code, backlog, feature flag, approval or activation was changed.

Tested integration head: `51c9275a6cded6bfca81c5c0f2861fe1392fe972`; application head: `18b7cbd9fe76cca5f0a299e7c946d6251cc15ec4`; main: `9642dbbeb7831a04f685e253a9df99e001485f42`. Sole [draft PR7](https://github.com/Mrperkins/Cortexa_Atlas_v1/pull/7), null writer lease, reviews0, protection403unknown/not waived. Copilot main `922ddf4ce45793bb6eb3c45e758436715c75ff52` remains independent; patient trajectories remain research-only.

## Material finding: private API offline cache

**AUDIT-20261205-CACHE-01 — TRUST-07 / PLACE-04 / REL-03.** The registered worker [client/public/sw.js](https://github.com/Mrperkins/Cortexa_Atlas_v1/blob/51c9275a6cded6bfca81c5c0f2861fe1392fe972/client/public/sw.js#L12) caches successful responses for seven API prefixes, including cases/alerts. Lines63–69 explicitly put responses into shared `syndex-v1` then return URL-matched cached data on transport failure, without inspecting private/no-store or session/scope identity. [main.tsx](https://github.com/Mrperkins/Cortexa_Atlas_v1/blob/51c9275a6cded6bfca81c5c0f2861fe1392fe972/client/src/main.tsx#L5) registers this worker; [legacy archive middleware](https://github.com/Mrperkins/Cortexa_Atlas_v1/blob/51c9275a6cded6bfca81c5c0f2861fe1392fe972/server/security/legacy-archive.ts#L54) sets private/no-store. The worker is identical on main: this is a newly reproduced pre-existing defect, not a regression introduced by capability42.

Actual worker code was executed in a Node22 VM with synthetic Fetch/Cache services. First request for /api/cases returned a synthetic private/no-store response; after authorization changed and transport went offline, the previous scope's marker was returned. The expected no-replay assertion exited1. Cached entries1; network attempts2; external calls0; real PHI0. This confirms worker policy behavior in the modeled Cache API case without a Vary header. **Real-browser exploitability, deployed sessions and production exposure remain unverified** because Chromium is missing. Do not report a proven production cross-tenant/PHI leak.

Highest-priority next engineering work: prevent private/clinical API persistence/fallback in generic worker caching, purge previously populated private API entries on upgrade/identity/revocation boundaries, and add worker/session/offline browser tests. Preserve separately governed authorized offline-snapshot requirements. The auditor did not implement a repair or waive the broader original criteria.

## Actual verification

- [Tested-head CI47596768071](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/47596768071): all5jobs/every reported step completed/success at the exact tested SHA.
- [Application-head CI47596429857](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/47596429857): all5jobs/every reported step success at exact application SHA. Old/pending/skipped checks are not credited.
- Fresh locked Node22.23.5/npm10.9.4 install:470packages. Independent typecheck, client/server build and safety chain passed;87preservation capabilities/144files. Existing bundle/annotation warnings remain.
- **21 existing targeted suites independently passed**: investigation reference discovery/save/replay/withdraw, case/Place inspection/observations/history/revisions, structured claims/content/boundaries, public jobs/cadence/lineage/revisions, source workers/manifests/normalization, authenticated realtime HTTP/policy, case-grounding SSR and audited rare/DDx trust behavior.
- Exact tested-head SQL logs show49synthetic events/outbox,2saved references,1withdrawal,2limit-one discovery pages; discovery0new events/outbox. Current/saved parent pins5/4, concurrent single save, rollback, source retraction and actor/patient/owner/reused non-BYPASSRLS refusals passed. These ran in disposable CI, not locally.
- The **new cache invariant failed**, outside the existing green suites. A green build is not cache/privacy or production certification.

A separate audit copy matched455available tracked files to fresh remote Git blobs with0mismatches; fresh worker text was additionally retrieved. Historical/binary assets were not fully materialized. No local PostgreSQL/Docker/DATABASE_URL or staging URL is available; Chromium exits127 because /usr/lib/chromium/chromium is missing. API/SSR/callback tests are not browser E2E.

The writer's recorded objective/done criteria for capability42 are confirmed for bounded current-parent/case/actor discovery, metadata-only state, API/UI pagination/failure controls and exact-head SQL. Original86status/dependency/acceptance tuples match the prior audit. Broader generic browser caching was outside that proof and now has a concrete failure. No audit/repair/docs/repeated-test capability credit is added; total42 remains.

## Source ingestion and semantic audit

At 2026-12-06T04:10:25.234Z, supported development `readPublicSourceJob/executePublicSourceJob` reported NWS `nws-alerts-tx-v1`, manifest `f222c53d766d4fc030ea83a234fa60bb24ed1e0a85669e54e102bbe13b3a4d8e`, parser `nws-cap-metadata-v3`, admission disabled, dispatch false, health unconfigured and `public_probe_not_enabled` before SQL/transport. **0queries,0publisher calls,0imports**; no lease/checkpoint obtained, actual source version/checkpoint null. Freshness/lag/rejections/deadletters/schema drift remain unknown. No rights decision, credentials or operational health was invented; no unimplemented source called live or ad-hoc importer created.

Recorded NWS fixtures exercised Alert/Update/Cancel, exact issuer/identifier/time lineage, duplicates/conflicts/partial rejection/schema drift, conditional304/rate budgets and fenced cooldown recovery. Public revision preview is not clinical correction propagation. Synthetic source→Place→case→Investigation correction/retraction withholding passed. Actual publisher rights/coverage, independent upstream evidence, permitted raw snapshots, versions and operational cadence remain INGEST-01–06 gates.

Claim support tests cover15synthetic structured grammar/value/unit/kind/time/region/hash/span/retention/retraction scenarios. The service explicitly marks publisher entailment unavailable. Administrative region equality and interval overlap do not establish geometry containment, patient exposure or causation. Rare-catalog outage/partial/invalid503 differ from valid empty200; recovery passed with fake provider and no external calls. Full-text rights/claim spans, HPO/MONDO/ORDO versions, first-presentation duplicate-split retrieval benchmarks, clinical fit and specialist evaluation remain RARE-02–07 gates. Context cannot become a confirmed patient fact or exclude inherited/imported disease.

## Full scope and capacity

All86original items remain:13verified,7in_progress,66not_started, **0accepted**;12packages,0complete. Full per-item original acceptance/dependencies and release gates are preserved in [the JSON audit](2026-12-05-nightly-verification.json).

| Package | Scope | Recorded statuses | Accepted |
| --- | --- | --- | ---: |
| P01 | Execution foundation and preserved-capability baseline | in_progress: 4; verified: 3 | 0 |
| P02 | Remaining trust, retrieval and governed legacy admission | verified: 10; in_progress: 2; not_started: 2 | 0 |
| P03 | Physical-world ontology, migrations and source corrections | in_progress: 1; not_started: 4 | 0 |
| P04 | Durable rights-aware ingestion and first live sources | not_started: 6 | 0 |
| P05 | Clinician Place briefing and complete navigation | not_started: 5 | 0 |
| P06 | Rare/difficult-case evidence integrated with place and lifetime history | not_started: 9 | 0 |
| P07 | Governed AI tools, cross-case patterns, collaboration and outcomes | not_started: 6 | 0 |
| P08 | Population/environment forecasts and Earth/vector models | not_started: 6 | 0 |
| P09 | Environmental, vector, envenomation, industrial and trauma intelligence | not_started: 8 | 0 |
| P10 | Preserved enterprise, longitudinal and operational breadth | not_started: 7 | 0 |
| P11 | Trajectory research and independent Copilot boundary | not_started: 5 | 0 |
| P12 | Production assurance, pilot, release and full-scope acceptance | not_started: 8 | 0 |

The required36–40reassessment exists, and this audit freshly verified all five historical own-head CI runs/every reported step.42bounded capabilities means2additional since that review; next review45, not overdue. Four bounded capabilities39–42 were recorded on December5; the organization/timestamp/queue repairs and repeated tests/docs add0extra. These are not four accepted full-scope items. Session/CI intervals do not measure full-time engineering or external-gate throughput. ApproximatelyNovember2027 and47–85engineer-weeks remain subjective conditional planning; no supported automation-only date is established.

## Owners and next actions

1. Single application writer: repair AUDIT-20261205-CACHE-01 first, preserve original TRUST-07/PLACE-04/REL-03 acceptance and prove the failing invariant plus real-browser/session boundaries when available.
2. Then continue governed contextual review/rights-eligible rare/source evidence, keeping unreviewed context separate from support/outcomes.
3. Runtime/security owner: approved staging/IdP/DB/browser and full privacy/accessibility/load/restore checks.
4. Source/legal stewards: actual admission/terms/coverage/versions/checkpoints/permitted retention. Clinical/partner owners: credentials/intended-use/entailment/agreements/full reviewed pilot. Repository reviewer/owner: independent review, policy visibility and explicit production/canary authorization.

Prior audit queue-pointer finding is closed by existing writer reconciliation; no repeat work requested. Neither build task is paused: full scope and production authorization remain incomplete, and useful independent work remains. No scope reduction, shortened pilot, paid resources, real PHI, external messages or clinical/production activation.

## Synthetic cache reproduction

Save the following as a temporary verification script under the repository root and run `npx --yes --package=node@22.23.5 --package=npm@10.9.4 node <script.mjs>`. It intentionally exits1 until the private-cache invariant is repaired. No external network is used.

```javascript
import assert from 'node:assert/strict';import vm from 'node:vm';import {readFileSync} from 'node:fs';
const listeners={},entries=new Map();let offline=false,fetches=0,puts=0;
const cache={put:async(request,response)=>{puts++;entries.set(request.url,response.clone())},addAll:async()=>{}};
const caches={open:async()=>cache,match:async request=>entries.get(typeof request==='string'?request:request.url)?.clone(),keys:async()=>['syndex-v1'],delete:async()=>true};
vm.runInNewContext(readFileSync('client/public/sw.js','utf8'),{self:{addEventListener:(name,fn)=>listeners[name]=fn,skipWaiting(){},clients:{claim(){}}},caches,URL,fetch:async()=>{fetches++;if(offline)throw Error('SYN-OFFLINE');return new Response(JSON.stringify({scope:'SYN-SCOPE-A',record:'SYN-PRIVATE-FIXTURE'}),{headers:{'content-type':'application/json','cache-control':'private, no-store'}})}});
async function request(token){let promise;const req=new Request('https://synthetic.invalid/api/cases',{headers:{authorization:'Bearer SYN-'+token}});listeners.fetch({request:req,respondWith:p=>promise=p});const response=await promise;await new Promise(r=>setImmediate(r));return response;}
const first=await request('ACTOR-A');assert.equal(first.status,200);offline=true;const second=await request('ACTOR-B');const body=await second?.json();const observed=body?.scope==='SYN-SCOPE-A';console.log(JSON.stringify({suite:'private_service_worker_cache_reproduction',tested_file:'client/public/sw.js',registered_by:'client/src/main.tsx',fixture_only:true,private_no_store_response_cached:puts===1,offline_other_authorization_received_prior_scope:observed,cached_entries:entries.size,network_attempts:fetches,external_network_calls:0,real_PHI:false,browser_runtime:'unavailable; actual worker code executed in Node VM with Cache API model; no claim of real-browser execution'}));assert.equal(observed,false,'Private no-store response must not survive scope change through generic offline cache');

```
