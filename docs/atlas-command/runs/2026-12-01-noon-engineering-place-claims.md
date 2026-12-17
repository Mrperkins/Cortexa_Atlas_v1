# December 1, 2026 noon — structured Place claim support

Status: exact-head verified; independent review pending. PR7 remains draft/unmerged. No clinical/source/patient activation.

## Authority, objective and prerequisite evidence

Main `9642dbbeb7831a04f685e253a9df99e001485f42`; starting integration `4b9f9df66d49dc13d1c60cabe5d95352f44f927d`; owned CAS lease `1a26fa1f8c52855b7333e0b46e425c7c31c12829`. Copilot `3742cb862f636a8818e386775de4bd58c581447d` unchanged. Master Library plan and current runbook/backlog/directive/target ontology/implementation/gap/capability/full execution plan plus newest night audit and morning checkpoint read. No applicable AGENTS. Baseline CI46668140081 all5jobs/every step success. Fresh431matching source blobs; binary/reference assets excluded. Shell Git auth actually failed exit128; authenticated GitHub mutations used.

IDs: BASE-01.place_claim_span_policy_baseline, WORLD-04, PLACE-02, RARE-03, RARE-05, RARE-06. This is a dependency-ready BASE-01 technical split, not acceptance of downstream WORLD/PLACE/RARE parents.

Expected behavior: Implement typed bounded claim-document/span assessment over exact saved Place/source pins. Exact document hash/offset quote binding, structured measurement value/unit/kind/time/geographic/use comparison, missing/contradictory/retracted/metadata-only/retention-disallowed cases remain distinct. Server-generated fixture document previews explicitly synthetic; never convert to actual publisher entailment, source rights or patient/rare diagnosis admission. Integrate guarded read-only API/UI and actual failures.

Required checks: Baseline Node22/npm10.9.4 locked install and targeted existing Place/source tests. Exact Unicode offset/hash/quote binding; missing, forged/tampered, metadata-only, rights/retention, numeric zero/unit/evidence-state contradiction, time/publication/region/use mismatch and prompt-text/nonclinical isolation. Actual registered authenticated route 200/400/409/no-store/denials; UI failed/loading/stale suppression; correction/retraction/withdrawal invalidation. Typecheck/build/safety/capability/dependency suites and exact-head5job database CI; localSQL/browser if available or explicit unavailable.

Definition of done: Reviewable tested shared/server/API/UI slice; all original86 statuses/dependencies/acceptance remain. Record actual counts/errors/gates; exact-headCI, CAS push and lease release; count once only if verified. Trigger required21–25throughput reassessment if this becomes capability25.

## Functional change

New typed read-only claim support uses exact saved Place and source-version pins, a separately hashed fixture document, UTF-16 code-unit offsets and exact quotes. The structured observation grammar also compares parameter/value/unit/evidence kind/event time/administrative region. Equal IDs/hashes/quotes alone cannot establish support. Supported-fixture, contradicted, unavailable and ineligible states remain distinct. Null measurement/unit/time remains unknown. Metadata-only, prose/instructions, forged versions/hash/quote, future publication and denied retention/use/retraction cannot grant support. Retention/retraction redaction precedes missing-data/span paths, so denied content never leaks in a fallback.

The administration API rejects caller text/URLs/extra fields and wrong Place pins, uses existing read-only repeatable snapshot/auth/currentness, and returns no-store. Source correction/withdrawal and case/region invalidation remove current preview rows. The UI is opt-in, hides failed/loading/stale results, resets scenario state and rejects responses for another pin/scenario. It escapes displayed quote text and labels generated fixture support separately from actual publisher entailment (always unavailable). Clinical, source and patient admission remain false. No automated diagnosis, spatial containment/exposure or rare-disease exclusion is inferred.

Changed paths:

- `.github/workflows/ci.yml`
- `client/src/components/command/place-evidence.tsx`
- `docs/atlas-command/ATLAS_CAPABILITY_CONTRACT.json`
- `docs/atlas-command/ATLAS_COMMAND_TARGET_ONTOLOGY.md`
- `package.json`
- `scripts/verify-place-evidence-postgres.mjs`
- `scripts/verify-place-evidence.mjs`
- `server/command/wave2-routes.ts`
- `shared/place-claims.ts`
- `server/command/place-claims.ts`
- `client/src/components/command/place-claims.tsx`
- `scripts/verify-place-claims.mjs`

No physical DDL, backfill or event/hash rewrite; legacy Place v1/v2 history and the original publisherSpan:null response remain compatible. The original70 preservation capabilities remain; one new contract makes71 across103source files.

Rollback: Additive read-only contract/preview; no DDL/data backfill or event rewrite. Disable/remove preview route/UI while retaining saved Place v1/v2 decode/currentness/history and original source/clinical behavior.

## Actual tests and failures

Clean Node22.23.5/npm10.9.4 install470packages passed. Broad44commands passed after local setup repair. Initial40/44: omitted local script/build.ts caused Wave2/safety/build/package failures; fetched exact remote blob247a808 and reran all44, no assertion/gate weakened. After final response-binding and retention-before-missing refinements,6targeted behavioral/HTTP/UI/typecheck/build/package commands passed; final HTTP rerun after SQL-test-only additions passed. Tables and adjacent JSON preserve commands/durations/exits/log hashes. Both full and production npm audit report zero advisories at scan time.

New suite covers15scenario types, Unicode boundaries, every version/source pin, missing values/spans, contradictory measurements/time/geography, metadata/retention/retraction, unsupported instructions, escaped SSR and actual component selection/query/retry/failure callbacks. Existing registered authenticated Express/loopback HTTP tests add200/400/409/no-store/role/purpose/tenant checks and actual saved-chain correction/withdrawal/no-write assertions. These use explicit fake stores, not a real browser or live identity.

Local PostgreSQL unavailable (psql/docker/server absent), so no local SQL pass claimed. Existing PostGIS suite is extended with9claim-assessment scenarios, no-write event/outbox counts, RLS/reused-session/owner, source correction and patient-linked-case suppression; exact-head CI subsequently executed it successfully (see handoff). Browser launch failed missing executable; attempted supported Playwright headless-shell install exited1 with access denied. Staging/IdP remains unavailable. No browser or full runtime acceptance.

### atlas-noon-final-results.json

| Actual command | Exit | Seconds |
|---|---:|---:|
| `npm run test:dependency-compatibility` | 0 | 0.96 |
| `npm run test:dependency-security` | 0 | 1.15 |
| `npm run test:place-claims` | 0 | 0.9 |
| `npm run test:ddx-embedding-handlers` | 0 | 1.04 |
| `npm run test:retrieval-ui` | 0 | 0.27 |
| `node --experimental-strip-types scripts/verify-ddx-stream-lifecycle.mjs` | 0 | 0.5 |
| `node --experimental-strip-types scripts/verify-audited-trust.mjs` | 0 | 1.43 |
| `node --experimental-strip-types scripts/verify-reputation-time.mjs` | 0 | 0.66 |
| `node --import tsx scripts/verify-outcome-attribution.mjs` | 0 | 1.34 |
| `node --import tsx scripts/verify-clinician-actor-links.mjs` | 0 | 1.19 |
| `node --import tsx scripts/verify-contribution-usefulness.mjs` | 0 | 1.29 |
| `node --import tsx scripts/verify-reputation-reconciliation.mjs` | 0 | 1.33 |
| `node --experimental-strip-types scripts/verify-embedding-corpus.mjs` | 0 | 0.78 |
| `node --import tsx scripts/verify-world-evidence.mjs` | 0 | 1.04 |
| `node --import tsx scripts/verify-world-drafts.mjs` | 0 | 1.66 |
| `node --import tsx scripts/verify-world-references.mjs` | 0 | 1.49 |
| `node --import tsx scripts/verify-source-manifests.mjs` | 0 | 1.8 |
| `node --import tsx scripts/verify-source-normalization.mjs` | 0 | 1.7 |
| `node --import tsx scripts/verify-source-normalization-receipts.mjs` | 0 | 1.74 |
| `node --import tsx scripts/verify-source-worker.mjs` | 0 | 1.84 |
| `node --import tsx scripts/verify-source-world-snapshots.mjs` | 0 | 1.7 |
| `node --import tsx scripts/verify-place-drafts.mjs` | 0 | 1.81 |
| `node --import tsx scripts/verify-place-evidence.mjs` | 0 | 1.85 |
| `node --import tsx scripts/verify-region-boundaries.mjs` | 0 | 1.61 |
| `node --import tsx scripts/verify-place-boundaries.mjs` | 0 | 1.82 |
| `node --import tsx scripts/verify-source-import.mjs` | 0 | 1.02 |
| `node --import tsx scripts/verify-source-provenance.mjs` | 0 | 0.95 |
| `node --import tsx scripts/verify-model-policy.mjs` | 0 | 1.02 |
| `node --import tsx scripts/verify-realtime-policy.mjs` | 0 | 0.94 |
| `node --import tsx scripts/verify-realtime-http.mjs` | 0 | 2.57 |
| `node --import tsx scripts/verify-legacy-archive.mjs` | 0 | 1.91 |
| `node --import tsx scripts/verify-legacy-derived.mjs` | 0 | 1.87 |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-startup-repro.mjs` | 0 | 0.43 |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-retrieval-repro.mjs` | 0 | 0.56 |
| `npm run test:command:contracts` | 0 | 0.28 |
| `npm run test:wave2` | 0 | 0.28 |
| `npm run test:wave3` | 0 | 0.24 |
| `node scripts/verify-capability-contract.mjs` | 0 | 0.15 |
| `npm run check` | 0 | 12.35 |
| `npm run test:safety` | 0 | 2.84 |
| `npm run build` | 0 | 5.6 |
| `node --experimental-strip-types scripts/verify-packaged-migrations.mjs` | 0 | 0.12 |
| `npm audit --audit-level=moderate` | 0 | 4.93 |
| `npm audit --omit=dev --audit-level=moderate` | 0 | 3.96 |

### atlas-noon-latest-results.json

| Actual command | Exit | Seconds |
|---|---:|---:|
| `npm run test:place-claims` | 0 | 2.12 |
| `node --import tsx scripts/verify-place-evidence.mjs` | 0 | 2.17 |
| `node --import tsx scripts/verify-place-boundaries.mjs` | 0 | 1.96 |
| `npm run check` | 0 | 13.17 |
| `npm run build` | 0 | 5.19 |
| `node --experimental-strip-types scripts/verify-packaged-migrations.mjs` | 0 | 0.14 |

## Ingestion evidence and remaining gates

Publisher calls/imports0; model calls0; new persisted source documents0. Documents are server-authored fixture previews, not retained raw publisher content.15scenario types are not15sources/cases/imports. Existing source/Place fixtures and current SQL counts remain bounded synthetic evidence; independent suites are not additive public imports. Rights-admitted live transport/staging interface is absent; no ad-hoc importer/unimplemented source called.

Operational freshness, lag, rejection/dead-letter rates, schema drift, raw publisher retention, independence, coverage/license/authority remain unknown or unaccepted. Exact structured support is not natural-language entailment, geographic containment, patient lifetime-exposure fit or rare-case clinical evidence. All original INGEST/RARE/pilot/partner/release gates remain.

All86 original IDs/status/dependency/acceptance tuples and12packages preserved:13verified/7in_progress/66not_started/0accepted,0full packages complete. Pre-verification counter24 was held until exactCI; the final handoff records25credit and the required21–25 reassessment. Morning security repair earns no duplicate product-capability credit. No measured accepted-package velocity supports November2027 or an automation-only date;47–85fulltime engineer-weeks remains subjective conditional planning. December3full-scope launch remains infeasible; scope/validation/pilot unchanged.

Independent/security reviewers own code/security review (none recorded; branch protection403 not waived). Runtime/identity owner owns staging/IdP/browser/load/restore. Source/legal and clinical/partner reviewers own actual rights/content/authority/evidence/clinical/pilot; owner must separately authorize production. Both automations remain enabled because complete verified authorized scope is not met.

Next ready action: BASE-01.source_content_retention_baseline: immutable permitted source-document retention and exact content/span/version pins with correction/retraction/use-revocation and source independence; admitted real parser/transport and Place-to-case/rare integration under original dependencies. Do not call unimplemented live sources.


## Exact-head verification and handoff

Functional commit `499bfd492618f63a2c7ae4a56e2e9de3cf5308a9`; [CI46711843560](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46711843560) completed success, all5jobs/every returned step success and none skipped/pending. Typed logs confirm15scenarios and registered HTTP/UI tests; actualPG16/PostGIS3.4 logs confirm9newSQL assessments/no writes/RLS/reused-session/owner/source-correction/patient-linked-case suppression. All12changed source/ontology/capability file hashes match locally tested bytes. Local44broad plus6final targeted commands and the additional finalHTTP rerun passed; localDB/browser remain unavailable, not passed. No application changes after the tested code commit.

This is the25thbounded capability, pending independent review. Required [21–25reassessment](2026-12-01-twenty-five-capability-reassessment.md) records observed times and exact gates; next30. Original86tuples/12packages,13/7/66/0parent states unchanged. Demonstrated capacity does not support committing November2027 or an automation-only date; December3fullscope infeasible. Lease released by CAS docs-only handoff; its own exact-headCI is checked after push and recorded in PR metadata without a recursive evidence commit. Review/activation remain separate.
