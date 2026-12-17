# Atlas verification and ingestion audit — November 8, 2026

## Verdict

The current embedding-preservation and independent-text-fallback repairs remain verified by the existing checks. This audit found two additional uncovered cases: CommonJS bundling breaks the checked-migration loader before its first database query, and a truncated DDx response stream leaves partial text visible without reporting incompleteness. Public-source ingestion, source freshness, integrated regional cards and Place-to-patient evidence joins remain unverified or unimplemented. Do not declare production readiness from the current green CI matrix.

This is a verification-only checkpoint. Application code, migrations, backlog, model admission and runtime configuration are unchanged. The new files are this report and two isolated reproduction scripts under the run-evidence directory.

## Audited checkpoint

- Atlas main: `9642dbbeb7831a04f685e253a9df99e001485f42`.
- Audited PR #7 head: `9579853c578e658fd7b2f9db0b645419ebf6e3fc`.
- Latest application-code commit beneath that checkpoint: `4e0c9ab41e6ff17888854c91c3a51e3e949dcf92`.
- Exact-head CI: https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/42490045442 . All five jobs completed with success: proofs, embedding-postgres, wave3-postgres, typed-contracts and wave2-postgis.
- PR was open/draft. No active writer lease or competing implementation PR was observed at bootstrap. Production authorization remains `not_authorized_by_this_plan`.
- Current persistent master plan, runbook, backlog, directive, ontology, implementation plan, gap ledger, capability contract and latest engineering evidence were read from authoritative sources. No AGENTS.md was found in the current repository tree.
- A separate verification directory was populated only from **232 tracked text/code/configuration files whose Git blob hashes matched the current remote head**. All 232 still matched after testing. No application/backlog file was edited. Historical attached binary media was not materialized, so this is not a complete visual-asset audit.
- Local runtime: Node 24.22.1/npm 11.9.0. Exact-head CI supplies separate Node 22/npm 10.9.4 and real PostGIS/pgvector evidence. Local Docker/psql and an authenticated disposable HTTP/browser stack were unavailable.

## Checks actually performed

| Check | Outcome and scope |
|---|---|
| `npm ci --ignore-scripts --no-audit --no-fund` | Passed; 475 dependencies installed from the lockfile in the verification directory |
| `npm run test:safety` | Passed; embedding/schema guard, truth/security/governance/upload, deterministic Command/Wave2/Wave3, static UI and capability contracts |
| `npm run test:ddx-embedding-handlers` | Passed; actual callback AST with fake external services, successful/trajectory and expanded retrieval-degradation cases |
| `npm run test:retrieval-ui` | Passed; notice SSR and event-parser cases; not browser E2E |
| `npm run check` | Passed |
| `node --import tsx script/build.ts` | Passed; existing `empty-import-meta`, PostCSS and bundle-size warnings remain |
| November 7 startup reproduction | Passed; actual startup function/guard issued no destructive embedding statements to the fake client |
| November 7 text-fallback reproduction | Passed; both handlers attempted text lookup and included the available synthetic fallback evidence |
| Seed normalizer, DDXPlus-loader and demo-case verification scripts | Passed against supplied synthetic fixtures; not validation of an external dataset's contents or current reuse rights |
| `node scripts/seed-demo.mjs --dry-run` | Passed; 10 synthetic cases prepared, **0 imported** |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-08-verification-cjs-migration-repro.mjs` | **Failed safety expectation**: native migration source succeeds, production-format CJS bundle throws `ERR_INVALID_ARG_TYPE` before DB queries |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-08-verification-stream-eof-repro.mjs` | **Failed lifecycle expectation**: successful/error controls pass, but EOF without terminal event leaves partial text and no error |

The two new reproductions intentionally assert safe expected behavior and exit nonzero on the audited head. They are not currently CI gates. They do not modify or import a production application instance, contact a database, or invoke a model. Existing green CI does not cover these failure modes.

No database integration suite was rerun locally; its current exact-head CI results were inspected. No full browser test or clinical/diagnostic evaluation was performed. Static UI contracts, SSR markup, fake callback execution and synthetic replay are useful, but do not establish production user-flow or clinical performance.

## V-03 — checked migrations fail in the production CommonJS format

**Priority:** high; packaging/startup release blocker. **Map to:** BASE-02, BASE-04, REL-01, REL-02 and REL-04.

`script/build.ts` bundles the server with esbuild `platform: node`, `bundle: true`, `format: cjs`, minification and production NODE_ENV. `server/db/migrations.ts:13–14` unconditionally evaluates `fileURLToPath(import.meta.url)` before constructing migration-file candidates. CommonJS output has no usable import.meta URL, even when the SQL files exist in the working directory or dist/migrations.

The isolated reproduction uses the actual checked-migration module, actual checked SQL file and checksum, with a fake client claiming the migration is already applied:

- **Native-source positive control:** returns `already_applied`; four calls to a fake query function; zero real database connections or DDL.
- **Same module bundled in the production CJS format:** throws TypeError `ERR_INVALID_ARG_TYPE`, reporting an undefined path; **zero calls even to the fake query function**.
- esbuild reports `empty-import-meta`, matching the normal production build's warning.

This converts the prior warning into a reproducible packaging defect. It is not a claim that a deployed production instance was contacted or observed failing. No real database was used, and the complete server process was not launched against a database.

**Engineering acceptance:** make checked-migration path resolution compatible with the supported packaged runtime while preserving checksum/history admission. Add a required test that exercises the compiled production-format migration path, including existing history, absent SQL, checksum mismatch and moved artifact directory. A successful build or a native TypeScript database test is insufficient. Preserve recovery/release gates; do not bypass checksums or silently ignore failed production migrations.

Reproduction artifact: `2026-11-08-verification-cjs-migration-repro.mjs`.

## V-04 — premature stream EOF is not reported as incomplete

**Priority:** medium; client reliability/truthfulness gap. **Map to:** BASE-03, TRUST-10 and REL-02.

The repaired parser correctly propagates an explicit SSE error event. However, `client/src/pages/ddx.tsx` breaks when the stream reader reports EOF without checking that the application-level completion event was received.

The reproduction extracts and executes the actual `handleGenerate` callback with fake state setters and a synthetic ReadableStream. It does not render a browser or call an HTTP server/model.

| Fixture | Observed result |
|---|---|
| Grounding + valid JSON delta + `done` event | Result populated; partial text cleared; no error |
| Grounding + explicit error event | Error populated; no result or partial text; the current parser repair works |
| Grounding + partial JSON delta + clean EOF, no `done` event | Loading becomes false; no result; **no error**; partial text remains |

The incomplete fixture does not create a completed structured diagnosis, but it silently leaves partial output on the preview surface. The safety expectation that incompleteness be reported fails.

**Engineering acceptance:** distinguish terminal completion from transport EOF; report truncated/metadata-only/empty streams as incomplete; clear or explicitly label partial output; preserve explicit-error behavior and retries. Add actual stream-consumer tests with split chunks, missing terminal events, cancellation and valid completion. Do not treat generic stream closure as evidence of model success.

Reproduction artifact: `2026-11-08-verification-stream-eof-repro.mjs`.

## Ingestion and operational source health

- **Actual public-source records imported by this audit: 0.** Real source endpoint probes, live model calls, clinical imports and production writes: 0.
- The existing Command connector code remains a synthetic test framework. It requires a synthetic test manifest and denies its ingest path in staging/production. Its recorded schema/cursor/license/health fields do not prove a real source is configured or fresh.
- Legacy bulk/cycle/outbreak/WHO automatic schedule starts remain commented out in `server/index.ts:631–635`. Manual literature/import features can still exist; this is not proof that every deployed corpus is static.
- No admitted durable real public-source staging job or authenticated job-control target was available through the inspected setup. No ad-hoc importer was created, no disabled schedule was enabled, and no candidate feed was called simply to make it appear operational.
- Runtime record totals, source lag/freshness, successful cursors, rejected/dead-letter counts and real raw snapshots remain **unknown**, not zero or healthy. No live connector database was queried.
- Current real-source schema drift, independent-source lineage, geographic coverage, per-record rights, and correction/retraction propagation cannot be marked passed from fixture tests. INGEST-01–04 remain the admission/job/provenance/health prerequisites; INGEST-05/06 implement the first actual weather/public-health adapters.

The seed dry-run prepared 10 synthetic cases and imported zero. Code-level license whitelist checks passed, but those are not a legal or operational attestation for current external corpora. No source terms were bypassed.

## Rare-case, Place and evidence-support coverage

- The current retrieval tests exercise query/document mode, preserved trajectory text, fallback/deduplication and delivery of synthetic case evidence to the model request. They do not establish rare-disease recall, diagnostic probability, clinical source quality or provider availability.
- Command/Wave2/Wave3 proofs retain deterministic synthetic replay, independent-opinion/outcome/reanalysis and authorization/model-gate coverage. They are not evidence of a live verified clinician network or real receiving-facility outcomes.
- WORLD-01, PLACE-02 and RARE-05 remain not_started. No complete regional card/Place-to-patient exposure join exists in this inspected checkpoint for end-to-end entailment, temporal/geographic-fit or clinical-usefulness testing. No briefing card or exposure inference was newly accepted.
- The five passing CI jobs include the real pgvector preservation test and existing database isolation gates. They do not substitute for the missing full startup/package path, authenticated browser workflow, licensed clinical corpus, source-health or intended-use validation.

## Handoff and activation

1. Fix V-03 and gate the production-format migration path before any production startup activation.
2. Fix V-04 while preserving the explicit-error and independent-retrieval repairs.
3. Continue BASE-03 route/consumer characterization and the remaining score/timestamp/specialist-status/reputation trust items.
4. Implement source admission and durable jobs before claiming live ingestion; then validate source-linked regional cards and integrated rare-case context against actual evidence and coverage.

The engineering backlog and all application files were deliberately left unchanged. These dated artifacts are the independent handoff. PR #7 remains draft; no merge, deployment, clinical authorization, external notification, cohort export or research/model promotion occurred. Full platform completion and production authorization are not satisfied, so the ongoing build/verification work remains necessary.
