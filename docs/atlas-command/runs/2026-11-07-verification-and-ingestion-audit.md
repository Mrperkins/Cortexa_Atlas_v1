# Atlas independent verification and ingestion audit — 2026-11-07

## Verdict

The current query/document embedding repair passes the existing tests and exact-head CI. Independent verification found two still-failing safety/degradation cases outside that CI coverage: startup treats an already-correct vector dimension as a mismatch and issues destructive DDL; and an embedding-provider failure prevents available text retrieval in both DDx handlers. Public regional-source ingestion is not yet operationally verifiable through an admitted durable job. The platform is not production ready.

This checkpoint adds documentation and reproducible verification artifacts only. It changes no application code, backlog, migration, feature flag, model registry, clinical state or ingestion configuration.

## Audited versions and access

- Atlas main: `9642dbbeb7831a04f685e253a9df99e001485f42`.
- PR #7 audited head: `9f4e99c26be26c1e27c121b6aba6bfd828341078`.
- Application-code checkpoint beneath it: `c3d7090355afcbdefc00a46505a4e1955d858675`.
- PR was open/draft; no active writer lease; no competing implementation PR observed at bootstrap.
- Exact audited-head CI: https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/42382385635 . All four jobs completed with success: proofs, typed-contracts, wave2-postgis, wave3-postgres.
- Read the current persistent master plan and repository runbook/backlog/directive/ontology/implementation plan/gap ledger/capability contract and latest engineering record. No AGENTS.md was present in the repository tree.
- Verification used a separate disposable source directory. **221 tracked code/document/configuration files matched Git blob hashes** against the audited head before testing and still matched afterward. Historical attached assets and binary media were not materialized; this is not a complete visual/browser artifact audit.
- A local stale runbook copy had a byte mismatch; it was replaced in the verification directory from the authenticated current repository source and its hash verified. The engineering workspace was not edited.
- Local runtime: Node 24.22.1/npm 11.9.0. Exact-head CI provides separate Node 22/npm 10.9.4 build/contract/database evidence. No local database or production instance was contacted.

## Commands and outcomes

| Executed check | Outcome and scope |
|---|---|
| `npm ci --ignore-scripts --no-audit --no-fund` | Pass; 475 lockfile dependencies installed in the separate verification directory |
| `npm run test:safety` | Pass; embedding transport; truth/security/governance/uploads; deterministic Command/Wave2/Wave3 proofs; static UI contracts; command/capability contracts |
| `npm run test:ddx-embedding-handlers` | Pass; actual callback AST execution with fake services covers query modes, trajectory context, streaming, input rejection, vector-not-ready text retrieval |
| `npm run check` | Pass |
| `node --import tsx script/build.ts` | Pass; checked-in production build script; existing PostCSS/large-chunk/CJS-import.meta warnings retained |
| `node --experimental-strip-types server/seed/verify.seed.ts` | Pass; fixture normalization, deterministic IDs, batching and code-level license admission |
| `node --experimental-strip-types server/seed/sources/verify.ddxplusLoader.ts` | Pass; fixture parsing/adapter normalization |
| `node --experimental-strip-types server/seed/sources/verify.demoCases.ts` | Pass; synthetic fixture corpus |
| `node --experimental-strip-types server/denial/verify.denial.ts` | Pass; preserved rule-engine fixtures, not real payer/clinical effectiveness |
| `node --experimental-strip-types server/denial/verify.denialAnalytics.ts` | Pass; summary/package fixtures |
| `node scripts/seed-demo.mjs --dry-run` | Pass; prepared 10 synthetic cases, **imported 0** |
| `node docs/atlas-command/runs/2026-11-07-verification-startup-repro.mjs` | **Fail as a safety regression detector**: correct vector metadata causes 3 destructive statements to be issued to a fake client |
| `node docs/atlas-command/runs/2026-11-07-verification-retrieval-repro.mjs` | **Fail as a degradation regression detector**: both DDx callbacks skip available text evidence after embedding failure |

The two failing reproductions execute existing production functions with fake dependencies; they are not a new application implementation and are not evidence of observed production data loss. They intentionally assert the desired safe behavior and exit nonzero on the audited code. They are not currently included in required CI, which explains how the existing matrix can remain green.

No live HTTP/authentication/browser E2E run was performed: there was no configured disposable running Atlas instance with test identities/database services. `test:wave3:ui` is a static contract check, not browser interaction. Database-job results were inspected from CI; they were not rerun locally. Existing database tests cover their documented migrations/RLS/synthetic/model gates, not the whole startup path or every legacy route.

## Finding V-01 — correct pgvector dimensions trigger destructive startup DDL

**Priority:** high; production activation blocker. **Backlog:** TRUST-09, BASE-02/04, REL-02/04.

At `server/db.ts:67–91`, the startup path reads `pg_attribute.atttypmod`, subtracts four, and drops the embedding column/indexes when the result differs from 1024. Official pgvector source returns the specified dimension directly from `vector_typmod_in`; it is not a varlena length that needs a four-byte subtraction.

Primary source inspected on 2026-11-07, pinned for reproducibility:
https://github.com/pgvector/pgvector/blob/724588a5504b0e9c462e3126563370e8d50a01eb/src/vector.c

The isolated reproduction executes the actual `runStartupMigrations` AST with a fake client reporting an existing `vector(1024)` column (`atttypmod=1024`). It captures:

```text
ALTER TABLE cases DROP COLUMN embedding
DROP INDEX IF EXISTS idx_cases_embedding_ivfflat
DROP INDEX IF EXISTS idx_cases_embedding_hnsw
```

The function's captured log says `dim=1020`. The safety assertion requires zero destructive statements and fails (`3 !== 0`). Actual DB connections: 0. Actual DDL applied: 0. The startup file's blob is identical on current main and the audited PR, so this is an existing defect, not introduced by the embedding-mode repair.

**Engineering acceptance:** verify metadata in a disposable real pgvector database; preserve embeddings/indexes across repeated startup on a correct dimension; fail with an actionable migration state on incompatible schemas; use explicit additive parallel-index migration rather than automatic column deletion; test rollback and interrupted startup. Do not simply fix the arithmetic while retaining destructive automatic mismatch handling.

## Finding V-02 — provider failure bypasses available text grounding

**Priority:** high for retrieval reliability; blocks claims of dependable degraded case grounding. **Backlog:** BASE-03, RARE-04, TRUST-08 and retrieval-failure coverage under REL-02.

In `/api/ddx/generate` and `/api/ddx/stream`, vector embedding/search and the subsequent text lookup share one `try` block. When vector readiness is positive but `embedText` throws, execution jumps past the text lookup to an empty catch. This differs from the already-tested vector-not-ready condition, which does reach text search.

The independent reproduction executes each actual route callback with `getEmbeddingStatus().done=1`, a deliberately unavailable fake embedding provider, and a fake text store holding available synthetic evidence. Both callbacks return status 200 and make one downstream fake-model request, but record **0 text searches** and include none of the available fallback evidence. Network/model/DB calls: 0.

**Engineering acceptance:** isolate vector failure from independently available authorized text retrieval; expose a truthful retrieval-degradation state instead of silently implying grounding succeeded; test provider timeout/429/invalid-model/malformed-response, vector-store failure and empty corpus; preserve tenant/environment/license/eligibility policy on all fallback paths. Do not treat successful model prose as evidence that retrieval succeeded.

## Ingestion and source-health audit

| Property | Verified state at this checkpoint |
|---|---|
| Admitted real public-source durable job executed | None available through the inspected Command framework/configuration |
| Command connector framework | Synthetic test adapter admission; synthetic-production denial remains enforced |
| Legacy background schedules | Automatic bulk/cycle/outbreak/WHO starts remain commented out in `server/index.ts:631–635` |
| Manual literature/source features | Existing manual/import paths remain; disabled schedules do not prove a static corpus |
| Real public-source records imported in this verification | **0** |
| Synthetic seed dry run | 10 prepared, 0 imported |
| Production/staging stored record totals | **Unknown**; no live storage queried |
| Actual source lag/freshness/checkpoint/dead-letter counts | **Unknown**, not zero or healthy; no admitted job health store queried |
| Raw source snapshots/revision propagation | No new real-source evidence available to verify; synthetic/provenance contracts are not a real operational history |
| License/coverage/schema drift of live sources | Not established by static source definitions or fixture license tests |

No ad-hoc importer was written or used. No disabled schedule was enabled. No public dataset, clinical record, paid model, restricted cohort, external notification or production mutation was used. Candidate endpoints were not called merely to make an unimplemented adapter appear live.

Next ingestion work is INGEST-01–04: separate real-adapter admission, durable per-source jobs/leases/checkpoints, raw/revision/source-independence lineage, and truthful coverage/health. Then INGEST-05/06 can validate actual permitted weather/public-health source runs. The presence of synthetic `cursor`, license and health fields does not prove real source completeness or rights.

## Rare-case, regional and claim-support audit

- The repaired embedding-handler tests verify query mode, trajectory context and that synthetic grounding reaches the model request. They do not establish diagnostic accuracy, calibration, rare-disease recall or provider/model availability.
- Seed fixture tests verify code-level parsing, normalization, deterministic IDs and license gates. They do not verify the current rights or contents of an external corpus. Records remain subject to per-source/per-record admission and sufficient clinical content.
- Wave 2 fixtures/proofs exercise independent opinions, outcome confirmation/reanalysis and synthetic signal workflows. They do not establish a live expert network, real receiving-facility outcomes or clinical benefit.
- WORLD-01, PLACE-02 and RARE-05 remain not_started in the audited backlog. Therefore no complete regional evidence-card/Place-to-patient exposure join is available for an end-to-end entailment, timing/geography or clinical usefulness test.
- Regional/industrial/vector forecasts and observed measurements must still remain distinct. No source-backed briefing card was newly accepted, and no location-based disease exclusion was validated by this run.

## Handoff priorities and readiness

1. Escalate TRUST-09 from a source suspicion to a reproduced destructive-path defect, with a real pgvector preservation test before any production startup or schema activation.
2. Add and fix the V-02 retrieval degradation case in the proper behavioral suite; keep the successful query-mode repair intact.
3. Continue the remaining trust work: score semantics, actual timestamps, verified specialist availability and idempotent reputation, plus legacy route/cache/SSE authorization characterization.
4. Build admitted durable source jobs before reporting live ingestion, and implement the shared world/case/briefing objects before claiming integrated regional rare-disease intelligence.
5. Preserve all original roadmap gates. Current green CI is useful but insufficient for release; runtime/browser, privacy/security, licensed clinical data, clinical evaluation, source health and production authorization remain open.

The application backlog and writer files were deliberately left unchanged. The two reproductions and this report are the engineering handoff. PR #7 remains draft; no merge, deployment or clinical activation is authorized or performed by this audit.
