# Atlas engineering checkpoint — November 8, 2026

Run: `atlas-engineering-20261108-trust09-fallback`; PR #7; branch `agent/atlas-delivery-20261107`.

## Starting evidence

- Main: `9642dbbeb7831a04f685e253a9df99e001485f42`.
- Starting branch head: `b8b7e87a64b7addbf1d017c6a78194808e15c550`; exact-head CI run `42418617517` completed successfully.
- No competing implementation PR or writer lease found. Writer lease claimed by commit `131d60ba95d57877a8373694637e182a4b87ba5f`, then released in this checkpoint.
- Current persistent master plan and the governing repository/runbook/backlog/ontology/implementation/gap/capability documents were read, together with the independent November 7 audit. No AGENTS.md existed in the current repository tree.
- 224 tracked text/code/configuration files were copied only after matching current remote Git blob hashes. Historical binary assets were not materialized. Authenticated GitHub is the read/publication path; no Git shell credential was used.

## Implemented slice

### TRUST-09 — preserve embeddings at startup

- Extracted `ensureCaseEmbeddingSchema` into `server/db/embedding-schema.ts`; `server/db.ts` calls this real guard rather than inspecting dimensions with a four-byte subtraction.
- Checks both actual vector type and pgvector's direct dimension metadata. An existing correct vector column is never dropped, converted, cleared or re-embedded. Existing index/data are retained; a missing column is added with null values for existing rows.
- A transaction and table lock serialize schema inspection/index creation. Incompatible dimensions, nonvector or unbounded types raise `ATLAS_EMBEDDING_SCHEMA_MIGRATION_REQUIRED`; rollback preserves state. This specific mismatch fails startup even in development rather than being swallowed.
- Added database-free guard tests and a separate real pgvector CI service/test. The real test checks direct typmod, vector contents and index OID across repeated starts; absent-column row preservation; and mismatch/nonvector/unbounded rollback.
- BASE-06 records this narrow runnable database-verification prerequisite. It does not falsely close the broader BASE-02 environment/identity/browser work.

### TRUST-10 / verification V-02 — independent fallback and truthful UI

- Both DDx handlers isolate vector/provider failure from text lookup; available text retrieval is attempted independently. Duplicate text results are deduplicated while preserving existing match limits and trajectory handling.
- Generation responses include additive `grounding` metadata. Streaming emits a separate grounding event before model text. It reports case-count and vector/text availability, not diagnostic confidence or clinical verification.
- Added a DDx status notice for limited/unavailable/empty case grounding, with an accessible live status role. Empty case matches explicitly do not exclude a diagnosis. The notice resets for a new request or mode.
- Both callbacks retain existing permission middleware and use the same scoped storage services. No authorization, consent or source-eligibility rule was loosened. Full HTTP/auth/browser and broader source eligibility remain separate gates.
- Failure matrix now covers embedding failure, vector-store failure, text failure with retained vector results, both stores unavailable, empty results, successful/trajectory queries, vector-not-ready behavior and invalid input. SSR tests cover notice states and accessible markup; they are not browser E2E.

## Tests actually run locally

Local runtime Node 24.22.1/npm 11.9.0. CI uses Node 22/npm 10.9.4.

| Command | Local result |
|---|---|
| `npm ci --ignore-scripts --no-audit --no-fund` | Passed in the separate engineering directory |
| `npm run test:embedding-schema` | Passed; correct/absent/repeated/mismatch/unbounded/nonvector and injected-index-failure rollback fixtures |
| `npm run test:ddx-embedding-handlers` | Passed; actual production callback AST with fake services, expanded failure/empty/degraded matrix |
| `npm run test:retrieval-ui` | Passed; React SSR status notice markup, not browser interaction |
| `npm run check` | Passed after application and new test changes |
| `npm run test:safety` | Passed; includes new guard tests plus existing truth/security/governance/uploads/Command/Wave2/Wave3/contracts/capabilities |
| `node --import tsx script/build.ts` | Passed; existing large-chunk/PostCSS/CJS-import.meta warnings remain |
| November 7 startup reproduction | Passed now: zero destructive statements captured; explicit assertions ensure actual inspection/guard executed |
| November 7 retrieval reproduction | Passed now: one text search and fallback evidence included for each DDx handler |

Both historical reproductions are now explicit CI checks so these known failures cannot be hidden behind the old green matrix. The database test requires an explicitly disposable `ATLAS_EMBEDDING_TEST_DATABASE=true` target and cleans up only its uniquely named synthetic schemas.

Local Docker/psql are unavailable. **Real pgvector behavior is pending exact-head CI at publication**, not locally passed. No live HTTP/browser stack or production DB was used. Existing CJS import.meta build warning is not relabeled a verified startup failure or waived.

## Data and activation

- Public-source records imported: **0**; no new adapter, public feed job or source health state was claimed live.
- Real provider/model calls: **0**. Fake transports and synthetic case records only.
- No patient data, paid resources, external messages, cohort export, federation activation, model promotion, clinical forecast activation or production deployment.
- Source cadence, checkpoints and actual feed freshness remain blocked on INGEST-01–06. This repair does not replace that work with an ad-hoc importer.

## Migration and rollback

No schema-version migration, vector conversion or index rebuild is introduced for a compatible existing database. Missing-column bootstrap remains explicit; incompatible schemas now stop and require a reviewed additive migration. Rollback of a failed guard transaction leaves the original table/rows intact. Do not restore the prior destructive startup code to production as a rollback strategy; keep activation blocked and use reviewed schema remediation. UI/grounding metadata are additive and can be disabled/reverted separately without changing case records.

## Handoff

Inspect the new five-job exact-head CI matrix, especially `embedding-postgres`. Fix failures before considering these paths database-verified. Keep PR draft until applicable review/wave gates pass. Broader baseline characterization, score semantics, real timestamps, specialist availability/reputation, source ingestion, clinical/model evaluation and the integrated regional/rare-case roadmap remain open. No partial repair authorizes production.

## Published code-head verification

Code head `7f87d1a2300b05d0901199f503cc63ac6f8a17be` passed all five exact-head CI jobs: proofs, typed-contracts, embedding-postgres, wave2-postgis and wave3-postgres.

https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/42489375595

The real pgvector job completed its preservation/metadata/index/mismatch tests on an isolated PostgreSQL 16 service. Node 22 typecheck, normal production build, UI SSR tests and the two promoted independent reproductions also passed. BASE-06, TRUST-09 and TRUST-10 are now engineering-verified; they are not production-activated or clinically validated. This metadata-only follow-up records that code-head evidence. Its own exact-head CI must still be checked, and PR #7 remains draft.

## Final-review SSE follow-up

Adding an early grounding event makes the SSE error path more visible. Final review found that the existing client parser caught and ignored valid error events along with malformed JSON frames. The client now ignores only malformed frames and propagates valid stream errors to the existing visible error handler, with generic error text rather than provider details. Added parser regression cases for grounding/delta/done/error/malformed frames. The latest follow-up requires fresh exact-head CI; the earlier green code-head result is not substituted for it. Next prerequisite work is BASE-03 characterization before the remaining score/status trust repairs.

## Final code-head result

Final application head `4e0c9ab41e6ff17888854c91c3a51e3e949dcf92` also passed all five required CI jobs after the SSE parser follow-up.

https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/42489868154

The earlier pending statements above are chronological publication checkpoints, superseded by this result. No application change follows in this evidence-only commit. PR remains draft and production authorization unchanged.
