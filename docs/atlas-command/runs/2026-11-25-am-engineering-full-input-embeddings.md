# November 25 morning engineering — complete embedding input
Run: atlas-engineering-20261125-am. Status: bounded slice verified on exact implementation head; independent review pending. PR #7 remains draft; no review/clinical/production authorization inferred.

## Objective recorded before edits
Parent TRUST-02; prerequisite TRUST-01 verified. Baseline main 9642dbbeb7831a04f685e253a9df99e001485f42, integration 4fc8e1adfe180bd0f2005c8053819c5e6989a390, Copilot main 3742cb862f636a8818e386775de4bd58c581447d. Sole open draft PR #7, no submitted reviews. Baseline five jobs/every step success: https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45531847700 . These are baseline checks, not implementation proof.

Fresh reads: master Library plan, daily runbook, all 86 backlog items and 12-package execution plan, master directive, ontology, implementation plan, original gap ledger, capability contract, integration TODO, Copilot trajectory roadmap, last engineering and newest independent audit. No tracked or ancestor AGENTS found. Older TODO typecheck claims are historical: current local typecheck passes. Newest audit branch audit/atlas-verification-20261124-night, commit 449ed9a48d646c617459568789d1445e8e754430.

Durable lease acquired at 641abcebf95a424526305b803ace3dc3f00cee36 (14:11Z–16:11Z), with objective, paths, tests and rollback recorded before edits. Expected behavior: fix V-24N-01 query/document/corpus silent input loss; preserve full Unicode/negation/timeline/units; fail explicitly rather than truncate; retain text-only DDx retrieval. Done criterion is bounded full-input transport verification, not full token-aware chunking acceptance.

## Functional change
- server/embedding-client.ts: remove 32,000-code-unit slice; explicitly request truncation=false for query/documents. Reject empty/invalid Unicode or excessive application payload before sending. Application caps (1 MiB text, 4 MiB batch, 1,000 items) are transport safeguards, not token/context allowances. Validate complete provider cardinality, index uniqueness/range, finite nonempty vectors and consistent dimensions before returning any row. Sanitize transport/JSON/provider failures.
- server/embeddings.ts: corpus batches pass complete doc_text, preserving original whitespace and language. No partial vector writes for provider rejection or invalid response, proved using actual job logic with fake DB. This does not promise atomicity for a subsequent DB write failure.
- Existing JSON/SSE route callbacks retain full case context and text lookup after vector rejection. Current grounding notice SSR is preserved; no new UI/clinical feature.
- Enhanced transport/handler tests; new scripts/verify-embedding-corpus.mjs executes actual corpus function and Drizzle SQL construction with fake services. CI runs it.

Legacy voyage-medical-2/1024 model/index pair unchanged; no tokenizer/limit/live availability inferred. Full TRUST-02 remains in progress: section-aware tokenization, source-span persistence/retrieval, index migration/rollback, historic prefix-vector handling and quality evaluation remain. TRUST-08/RARE-04 admission dependencies preserved.

## Actual local verification
Runtime Node24.22.3/npm11.19.1 (not prescribed CI Node22/npm10.9.4).
- npm ci --ignore-scripts --no-audit --no-fund: exit0.
- npm run test:embeddings; npm run check; npm run test:safety: exit0.
- Prior independent audit reproduction: original 32,021 UTF-16 units now sends32,021; negative context retained; no unpaired surrogate; one mocked request, zero network/DB. Before repair audit reproduced 32,000 units/lost suffix (independent audit baseline).
- npm run test:ddx-embedding-handlers; npm run test:retrieval-ui: exit0. Long query success and provider400, JSON/SSE, text fallback, malformed/partial response. SSR is not browser E2E.
- node --experimental-strip-types scripts/verify-embedding-corpus.mjs: exit0, actual job success/reordered mapping, HTTP400, missing/duplicate rows, invalidJSON; rejected/invalid batches write zero vectors.
- DDx lifecycle, audited trust, reputation reconciliation/usefulness/outcome/actor-link/time regressions: exit0.
- Seed license/normalization, DDXPlus loader and demo fixtures: exit0; seed-demo --dry-run prepared10, imported0, batches1.
- npm run build: exit1, tsx launcher socket IPC EPERM. node --import tsx script/build.ts: exit0 (existing bundle-size warning). verify-packaged-migrations.mjs: exit0, relocation/tampering/history/rollback fixtures.
- Shell Git ls-remote: exit128 credentials unavailable. DATABASE_URL absent; psql unavailable. No local DB tests claimed. Chromium wrapper exists but /usr/lib/chromium/chromium missing: exit127. No browser E2E or authenticated staging request claimed.

## Source, access and release evidence
Public-source jobs executed:0; public records/imports/rejections/checkpoints: none from live ingestion. Fixture seed imported0. External model calls:0. Transport/corpus requests are synthetic mocks, not source ingestion or live model validation. No ad-hoc importer or unimplemented feed called.
Primary documentation inspected Nov25: https://docs.voyageai.com/reference/embeddings-api-1 (truncation=false rejection contract) and https://docs.voyageai.com/docs/tokenization (model-specific tokenization). This establishes API documentation, not tested support/context limits for the configured legacy model.
No migration/backfill needed for this transport-only repair. Rollback: revert changed runtime/test/CI files; preserve model/dimension/index and stored data. No automatic re-embedding. Historical truncated vectors require separate governed repair.
No PHI, new paid resources, agreements, notifications, exports, production writes/activation or Copilot modifications. Independent review, exact runtime/provider admission, staged browser/API/ingestion evidence, clinical governance, source rights and release pilot remain gates with owner/operator/reviewer responsibilities.

## Daily delivery and next work
New behavior is bounded no-silent-input-loss, not full TRUST-02 completion. Exact-head CI and capability counter are completed in the follow-up checkpoint; no planning or repeated synthetic reputation proof is counted as new capability. All86 scope items/original acceptance remain. Next dependency-ready subtask: verify/admit exact tokenizer/limits and design section/source-offset indexing under TRUST-02, keeping TRUST-08/RARE-04 real access gates explicit. Do not substitute guessed token counts or silently switch models.
December3 full-scope launch remains unsupported; no date is promised. Recalibrate after five verified meaningful capabilities, not five commits; one prior historical-report capability exists before this slice.



## Exact-head acceptance and handoff
Implementation commit `40882333e025fb3beb1a38c80a5cb48acc7c34dc` passed all five jobs and every reported step in [CI 45632170639](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45632170639): [proofs](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45632170639/job/139267975893), [typed-contracts](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45632170639/job/139268108028), [embedding-postgres](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45632170639/job/139268107900), [wave2-postgis](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45632170639/job/139268108173), [wave3-postgres](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45632170639/job/139268107991). Decoded typed-contract logs confirm the new actual corpus-job fixture, DDx JSON/SSE rejection/fallback, SSR, existing command/enterprise proofs, full TypeScript check, normal production build and relocated packaged rollback proof. Decoded embedding logs confirm real pgvector preservation/mismatch/rollback. No job or reported step is pending/skipped/failed. These checks do not constitute browser E2E, a live legacy-model test or clinical validation.

This documentation checkpoint releases the writer lease, records the second bounded verified capability since capacity control and keeps TRUST-02 in progress. There are still zero accepted tasks/production authorization. Five-capability reassessment is not yet due; no automation-only completion date is supported. Actual remaining model/staging/reviewer/source/clinical gates prevent a full-scope launch claim. Branch-protection read currently fails403 (integration lacks administration permission); no missing-policy or self-waiver inference. PR remains draft and unmerged. Source jobs/imports/provider calls remain0. Next ready engineering action is the remaining admitted tokenizer/source-offset work under TRUST-02, or independent dependency-ready policy/world work if the specific model admission is externally blocked; do not repeat this transport slice.
