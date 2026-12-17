# December 1, 2026 afternoon — retained synthetic claim content

Status: exact-head verified; independent/security review pending. PR7 draft/unmerged; no source/patient/clinical activation.

## Authority and prework objective

Main `9642dbbeb7831a04f685e253a9df99e001485f42`; integration `dc9f5f266d2eb92b97176732dc4655a2ddf8e054`; Copilot `922ddf4ce45793bb6eb3c45e758436715c75ff52` independently advanced and untouched. Initial owned lease `702d22b98f202b46564ba9732e34e894f9c69654`, security-objective amendment `a83e8d442e7594941119e14188bb40e1974b4087`. Current master Library plan, runbook/backlog/directive/target ontology/implementation/original gap/capability/full86item execution plan, latest night audit and noon durable evidence read. Baseline exactCI46712801365 all5jobs/every step success.438remote-matching source blobs, noAGENTS; binary/reference assets excluded. Shellgit auth exit128 username unavailable; authenticated CAS mutations used.

IDs: BASE-01.source_content_retention_baseline, INGEST-03, WORLD-04, PLACE-02, RARE-03, RARE-05, RARE-06, BASE-02.ws_dependency_patch, REL-02, REL-03, ENG-20261201-WS-01.

Expected behavior: Capture supported server-authored synthetic claim documents/spans with exact Place/source/version/hash binding in immutable event/outbox storage. Expose metadata-only history and independently revalidated current content; source correction/retraction/use/declaration/Place/case/boundary invalidation and operator withdrawal hide content while retaining receipts. No caller text/URL or real publisher retention/rights/clinical/patient admission. Idempotency/CAS/rollback/expiry and lock ordering preserved.

Required tests: Capture/read/restart/replay/CAS and exact document/span hashes; wrong actor/pin/source, tampered payload/latest, nonclinical/production/permission denial. Actual write/receipt-outbox atomicity, rollback/expiry/concurrent writers/row locks; RLS/reused sessions/owner isolation; current source corrections/use revocation/patient-case invalidation; metadata history without text. Registered authenticatedHTTP and UI save/withdraw/frozen-retry/loading/error/currentness suppression. Preserve Placev1/v2 and claim preview behavior. Node22/npm10.9.4 locked install, broad behavioral/check/safety/build/package/audit and exact-head5jobCI including PostGIS. Browser/localSQL only if available; otherwise explicit failure.

Definition of done: Reviewable durable retained-content capability with real workflow/API/UI and behavioral/PostGIS failure evidence. Preserve all86original statuses/dependencies/acceptance and12packages. Exact-head CI, dated artifact and originalgap/backlog; CAS lease release; credit once after verification.

## Functional delta

Immutable exact synthetic claim-document capture/withdrawal in existing event/outbox; metadata-only history, independently current source/Place/use/case/boundary/expiry-gated body, hash/grammar poison denial, replay/CAS/atomic rollback and guarded API/UI. Actual publisher text/object-store deletion/rights/source independence/patient/rare clinical/full-parent acceptance remain open.

New capture/withdraw operations seal tenant/environment/organization/actor, exact Place/source version, request/content/document/span hashes and minimum source expiry in existing immutable event/outbox records. Capture accepts only the server-known structured synthetic document grammar, not caller text/URLs or relabeled publisher text. Global append lock precedes sorted source/region/case row locks; capture re-reads current bindings after locks. Wrong pins, source permission/currentness, expired data and unsupported/malformed content fail before publication. Same-key replay is actor/request bound and returns only a receipt, including after dependencies disappear; CAS/concurrent writes and post-append rollback remain atomic.

History/head return metadata only. Current text requires exact source/Place/use/case/region/boundary bindings and an independently checked source-derived expiry. Correction/retraction/withdrawal/use change hides bodies while history remains available. Retraction/operator withdrawal do not rewrite original events or confer legal regrants. Malformed latest history cannot fall back. Unknown source independence stays unassessed; duplicate document hashes never imply independent cases.

The opt-in administration UI freezes capture/withdraw retry bodies, verifies receipt readback, rejects wrong-scope state, hides errors/loading/changed parent pins, retains metadata/withdraw controls without a current source, and escapes quotes. Local expiry hides text independently of cached server success; a deadline timer and30second active-panel read refresh current DB metadata. These UI reads are not publisher polling or the operational ingestion scheduler. Real browser, immediate production revocation and staged source/patient flows remain unaccepted.

Changed paths:

- `.github/workflows/ci.yml`
- `client/src/components/command/place-evidence.tsx`
- `docs/atlas-command/ATLAS_CAPABILITY_CONTRACT.json`
- `docs/atlas-command/ATLAS_COMMAND_TARGET_ONTOLOGY.md`
- `package-lock.json`
- `package.json`
- `scripts/verify-dependency-security.mjs`
- `scripts/verify-place-evidence-postgres.mjs`
- `scripts/verify-place-evidence.mjs`
- `server/command/place-claims.ts`
- `server/command/wave2-routes.ts`
- `server/command/workflow.ts`
- `shared/place-claim-content.ts`
- `server/command/place-claim-content.ts`
- `client/src/components/command/place-claim-content.tsx`
- `scripts/verify-place-claim-content.mjs`

No physicalDDL/backfill/event rewrite. Original Placev1/v2, previews, source worker/replay and clinical/enterprise/research behavior preserved. Preservation contract72capabilities/106files (original71retained). Rollback: Reuse checked append-only event/outbox DDL; no physical migration/backfill/event rewrite. Disable new capture/withdraw/read UI/routes while retaining immutable metadata/events and decoder; never deploy a rollback that exposes invalidated content. Real publisher storage/deletion/use grants remain separate. Keep ws8.23.1 and security gates when disabling the feature; do not deploy a known vulnerable graph.

## Fresh security blocker and actual failures

Initial45command matrix passed43; both actual npm scans reported1high ws advisory GHSA-37g9-w4hg-h9qr at locked8.21.1. Verified the upstream advisory/patch; pinned8.23.1. Only resolved package change:ws. A bounded3tiny-ping/corked-loopback probe before patch stayed open with no pending limit and15buffered bytes; after patch closed at configured2pending limit with0buffered. New actual dependency test also verifies healthy ping/pong recovery. No flood, OOM or application exploit claimed. Full/production final scans report0advisories at scan time; not a permanent security or threat-model certification. Primary sources: [advisory](https://github.com/advisories/GHSA-37g9-w4hg-h9qr), [upstream fix](https://github.com/websockets/ws/commit/ace7248f685b10a87eff882e66c5b37fbee03d63). No extra product-capability credit for this blocker repair.

Two new test-fixture issues corrected without weakening acceptance: a broad text regex matched case_context, so checks now assert exact JSON text/quote-field absence; an expiry case mixed wall time and controlled seed time, so its token now expires before the controlled clock and still must fail before SQL. Extra-text poisoning recomputes all hashes and still fails the exact known fixture grammar.

## Actual execution

Clean Node22.23.5/npm10.9.4 install470packages passed. Final45/45 commands on frozen source bytes passed. Adjacent JSON records initial/final exits/durations and sanitized proof-line log hashes. New actualPostGIS assertions (duplicate/concurrent/CAS/locks/rollback/expiry/RLS/reused-session/owner/use-revocation/patient/correction/retraction/withdraw-after-source-removal/poison) await exact-headCI; no localSQL executed because binaries/Docker absent. Current Playwright launch exit1: headless-shell executable missing. No browser pass or new download attempt claimed. No approved staging/IdP/full runtime.

| Actual command | Exit | Seconds |
|---|---:|---:|
| `npm run test:dependency-compatibility` | 0 | 1.09 |
| `npm run test:dependency-security` | 0 | 1.31 |
| `npm run test:place-claims` | 0 | 1.81 |
| `npm run test:place-claim-content` | 0 | 1.55 |
| `npm run test:ddx-embedding-handlers` | 0 | 0.9 |
| `npm run test:retrieval-ui` | 0 | 0.25 |
| `node --experimental-strip-types scripts/verify-ddx-stream-lifecycle.mjs` | 0 | 0.51 |
| `node --experimental-strip-types scripts/verify-audited-trust.mjs` | 0 | 1.38 |
| `node --experimental-strip-types scripts/verify-reputation-time.mjs` | 0 | 0.67 |
| `node --import tsx scripts/verify-outcome-attribution.mjs` | 0 | 1.46 |
| `node --import tsx scripts/verify-clinician-actor-links.mjs` | 0 | 1.39 |
| `node --import tsx scripts/verify-contribution-usefulness.mjs` | 0 | 1.53 |
| `node --import tsx scripts/verify-reputation-reconciliation.mjs` | 0 | 1.52 |
| `node --experimental-strip-types scripts/verify-embedding-corpus.mjs` | 0 | 0.73 |
| `node --import tsx scripts/verify-world-evidence.mjs` | 0 | 1.06 |
| `node --import tsx scripts/verify-world-drafts.mjs` | 0 | 1.61 |
| `node --import tsx scripts/verify-world-references.mjs` | 0 | 1.57 |
| `node --import tsx scripts/verify-source-manifests.mjs` | 0 | 1.6 |
| `node --import tsx scripts/verify-source-normalization.mjs` | 0 | 1.53 |
| `node --import tsx scripts/verify-source-normalization-receipts.mjs` | 0 | 1.47 |
| `node --import tsx scripts/verify-source-worker.mjs` | 0 | 1.71 |
| `node --import tsx scripts/verify-source-world-snapshots.mjs` | 0 | 1.92 |
| `node --import tsx scripts/verify-place-drafts.mjs` | 0 | 1.93 |
| `node --import tsx scripts/verify-place-evidence.mjs` | 0 | 2.11 |
| `node --import tsx scripts/verify-region-boundaries.mjs` | 0 | 1.66 |
| `node --import tsx scripts/verify-place-boundaries.mjs` | 0 | 1.81 |
| `node --import tsx scripts/verify-source-import.mjs` | 0 | 0.95 |
| `node --import tsx scripts/verify-source-provenance.mjs` | 0 | 1 |
| `node --import tsx scripts/verify-model-policy.mjs` | 0 | 1.1 |
| `node --import tsx scripts/verify-realtime-policy.mjs` | 0 | 1.13 |
| `node --import tsx scripts/verify-realtime-http.mjs` | 0 | 3.08 |
| `node --import tsx scripts/verify-legacy-archive.mjs` | 0 | 1.9 |
| `node --import tsx scripts/verify-legacy-derived.mjs` | 0 | 1.85 |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-startup-repro.mjs` | 0 | 0.52 |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-retrieval-repro.mjs` | 0 | 0.5 |
| `npm run test:command:contracts` | 0 | 0.3 |
| `npm run test:wave2` | 0 | 0.31 |
| `npm run test:wave3` | 0 | 0.28 |
| `node scripts/verify-capability-contract.mjs` | 0 | 0.13 |
| `npm run check` | 0 | 12.31 |
| `npm run test:safety` | 0 | 2.94 |
| `npm run build` | 0 | 5.74 |
| `node --experimental-strip-types scripts/verify-packaged-migrations.mjs` | 0 | 0.15 |
| `npm audit --audit-level=moderate` | 0 | 6.49 |
| `npm audit --omit=dev --audit-level=moderate` | 0 | 6.82 |

## Ingestion, review and capacity boundaries

Publisher calls/imports0; model calls0; publisher documents retained0. Stored text is our synthetic fixture derivative, not a permitted raw publisher archive. ActualSQL retention counts await exactCI; fake service/UI assessment calls are not source/case imports. Operational freshness/lag/rejection/dead-letter/schema-drift rates, raw retention/deletion, coverage/license/source authority/independence and live correction propagation remain unknown/unaccepted. Clinical entailment, geographic containment, lifetime exposure/patient/rare evidence and pilot gates remain open.

Original86status/dependency/acceptance tuples and12packages preserved:13verified/7in_progress/66not_started/0accepted,0full packages complete. Counter25held pending this capability's exactCI; latest required review25,next30. WS patch gets no additional feature credit. No new calendar forecast:47–85fulltime engineer-weeks/approximatelyNovember2027 remain previous subjective conditional planning, not demonstrated automation capacity. December3full-scope launch remains infeasible; no scope/validation/pilot reduced.

Independent/security reviewers own code/advisory review (none recorded; branch-protection403not waived). Runtime/security/identity owner owns staging/IdP/browser/accessibility/load/restore. Source/legal/clinical/partner reviewers own terms/retention/authority/entailment/patient/rare/pilot; owner separately authorizes production. Copilot remains independent, trajectory research-only; no PHI, paid resources, production data writes, external messages/agreements/exports/activation. Both automations stay enabled; full-scope stop condition not met.

Next ready action: INGEST-01/03 technical admission subtask under BASE-01: implement versioned source rights/retention admission and a supported bounded public-adapter transport/job interface; integrate eligible retained content pins into Place/case evidence. Verify exact publisher terms/versions/allowlist/rate budget before any development live probe; no ad-hoc importer or unimplemented live source call.


## Required PostGIS failure and repair — replaced by passing exact-head CI

Initial code `8d5c61a5b6fb02bb752202fdf7981d98d5098240`, [CI46759466129](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46759466129):4jobs success/1PostGIS failure, not a passing checkpoint. ENG-20261201-RETENTION-CLOCK-01 reproduced two capture contenders against expectedSequence1. The waiting contender validated a newer committed event using its older request-start clock and returned history_not_ready rather than the required CAS sequence_conflict. The original assertion remains unchanged.

Writes now obtain DB clock time after the global append lock and refresh it after mutable row-lock waits; default reads anchor their repeatable snapshot with a database clock statement. Genuine future/poisoned history and missing clocks remain denied. A deterministic newer-head regression, missing-clock denial and source expiry during mutable-lock wait pass, together with6targeted HTTP/UI/typecheck/safety/build/package commands. Replacement exact-head CI46760792967 passed on c12fa992271be7f22c1fd68a605dd71f03cc866d, including the unchanged two-connection CAS assertion; no required pass is claimed from the failed head.


## Exact-head acceptance and handoff

Functional repaired commit `c12fa992271be7f22c1fd68a605dd71f03cc866d`; [CI46760792967](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46760792967) completed success:all5jobs/every returned step success, none pending/skipped. Initial8d5c61a/CI46759466129 remains a failed head; no acceptance inferred from it. New actualPG16/PostGIS3.4 proof confirms4valid capture versions/2unique synthetic document hashes/1operator withdrawal plus1deliberately poisoned fixture, with real event/outbox duplicate/CAS/concurrency/rollback/expiry/row-lock/source-use/correction/retraction/patient/RLS/reused-session/owner and receipt-only replay cases. Two hashes are not independent source/case counts. Separate worker fixture still produces8receipt/inbox batches, public imports0. Typed logs confirm retained UI/callback/HTTP tests and bounded WebSocket security/healthy recovery; advisory gate found0vulnerabilities.

All16changed source/ontology/capability hashes match locally verified bytes;45local commands before the clock repair and6targeted after it passed. No application changes after the repaired code commit. Current localSQL/browser/staging gaps remain unpassed. Backlog/original gap/datedJSON record failure and repair, exact source counts, rollback and owner gates. The docs-only handoff releases the CAS lease; its own exact-headCI is checked after push and linked in PR metadata without recursive evidence commits.

Capability26credit once, pending independent review; WS and clock repairs no additional product-capability credits. Latest required throughput review25remains recorded,next30. Original86status/dependency/acceptance tuples and12packages remain13verified/7in_progress/66not_started/0accepted,0full packages complete. No production authorization, clinical admission or launch-date promise. Next ready action remains public-source rights/retention admission and supported bounded adapter/job transport before any live probe, plus eligible retained-pin Place/case integration.
