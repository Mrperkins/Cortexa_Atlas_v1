# Atlas November27 morning — derived archive authorization and freshness

Run atlas-engineering-20261127-morning; single application writer. Owner Ashanti Perkins. Full regional/rare/cross-case/Command/enterprise/trajectory scope retained.

## Prework objective and fresh baseline

Starting integration c410813f159709ff4afd3c9533a18d2df9b26a5f; main9642dbbeb7831a04f685e253a9df99e001485f42; Copilot main3742cb862f636a8818e386775de4bd58c581447d, untouched. Sole draft PR7. Fresh baseline CI45929972982 five jobs/every step success. Lease null; acquired by CAS b9832bb70d904362f3df93fba472ab7f2e4ad28d at2026-11-27T13:59:29Z with two-hour expiry. No force push or other writer.

Read current master plan by supplied persistent identity and fresh runbook/backlog/master directive/ontology/implementation/gap ledger/capability/Nov24 execution docs, latest evening handoff and independent audit c681002c5bb9ee161eba3600dc5c76a5bc868046. No AGENTS in current tree/workspace ancestors.390tracked blobs:360text reconstructed and verified against fresh remote blob hashes,30binary PNG/DOCX not materialized locally and preserved remotely. Reused older bytes only after current remote hash verification; no stale snapshot treated as authority. Fresh shell git ls-remote exit128 username unavailable; authenticated connector CAS and exact-head CI available.

Ready objective BASE-01.derived_cache_policy_baseline, BASE-03/04, technical TRUST-07.legacy_derived_boundary and AUDIT-20261126-CACHE-01. The prework lease records prerequisite evidence, expected behavior, paths, tests, rollback and done criteria. This tested split preserves full original parent acceptance/dependencies; TRUST-07 is not accepted by the split. Scope includes alternate derived count/accuracy paths and UI zero/currentness so the cache repair is coherent.

Before changes, executed the audit's actual callback/storage/QueryClient reproduction against c410813 with real signed auth/permissions and real loopback HTTP plus explicit fake identity/consent/audit/KV/DB. All four constrained patient/facility/region/investigation requests received403 for case map but200 for one unsuppressed fictional diagnosis count; shared aggregate_stats_v3 was accepted with future24-hour timestamp; failed aggregate refresh retained prior payload. SQL reads0/real writes0/public requests0/model calls0. This is an unresolved legacy derivation/currentness reproduction, not evidence of actual cross-patient/cross-tenant production disclosure. Aggregate-only access can differ from member access but needs an admitted policy/derivation/privacy boundary.

## Functional change

- Separate assertLegacyDerivedAccess/requireLegacyDerivedAccess entry points use existing RBAC/purpose evaluation and immutable request scope. Covered legacy derivatives require their own atlas:read, signal:read/review or administration:manage permission. No case:read permission is silently substituted. Unresolved four resource dimensions, disallowed role/purpose, expired credential and canonical deployment mismatch fail before derived rows/cache; checks repeat after awaits. Public-health/research/patient-access legacy clinical derivations remain unavailable until proper derivation/privacy/source admission; no broad atlas role or origin/license label grants it. Administration counts allow operations purposes but do not grant clinical payloads. Existing non-request nonproduction background compatibility remains unadmitted; implicit production-like jobs deny.
- Eight actual methods covered: getTagCountsSQL, getArchivePatternData, getSignalPatterns, getVectors, computeTrendingVectors, getCaseCount, getAggregateStats, getPlatformAccuracyStats. Raw count/tag/pattern/vector/accuracy queries and nested vector denominators explicitly bind canonical tenant/environment in addition to RLS. Member-case queries remain separate and their previous14-method tests are retained.
- Aggregate components execute in one read-only repeatable-read transaction. No aggregate_stats_v3 entry is read or overwritten, so malformed/future/stale legacy KV payloads cannot be authorities. Vector reads execute the existing archive-frequency/delta formula against scoped current cases, retaining code/name/count/delta/up DTO and thresholds. Old materialized vector rows are retained but not trusted. computeTrendingVectors remains a compatibility entry point to fresh computation without deleting/inserting shared vectors. No global stale cache can mask a new empty vector result.
- Signals are computed from current scoped archive rows on every successful request; process-global90-second cache and stale-success error fallback removed. Existing signal/outbreak aliases, warnings, refresh permission and event behavior remain. Accuracy query errors now propagate as unavailable, never fabricated zero. Its hits are counted within the same resolved/platform-suggested denominator; this is still an unvalidated legacy archive statistic, not clinical model evaluation.
- A successful source correction appears on the next successful aggregate/vector query, rather than waiting for cache expiry. This does not implement general source-correction/retraction propagation, streaming updates, full as-of reconstruction or canonical world snapshots.
- Actual QueryCache cleanup now includes covered signals/outbreaks/vector-list/aggregate/accuracy/ingestion queries, clears data/timestamps on failure, and keeps healthy empty/recovery distinct. The active-query notice covers archive-derived context. Archive/dashboard/home displays preserve real zero but show unavailable when data is missing; empty resolution is Not measured. Authorized case/stat invalidations also refresh aggregate/accuracy/vector queries. Full identity/login/logout/consent/session-wide private-cache revocation and real browser integration remain separate.

## Actual local tests

Locked npm ci exit0,475packages. Local Node24.22.3/npm11.19.1 versus CI Node22/npm10.9.4. Actual commands below passed before publication; relevant new helpers execute actual application code, not no-op guards.

| Command | Exit |
| --- | --- |
| `npm run check` | 0 |
| `npm run test:safety` | 0 |
| `npm run test:ddx-embedding-handlers` | 0 |
| `node --import tsx scripts/verify-legacy-derived.mjs` | 0 |
| `node --import tsx scripts/verify-legacy-archive.mjs` | 0 |
| `node --import tsx scripts/verify-realtime-policy.mjs` | 0 |
| `node --import tsx scripts/verify-realtime-http.mjs` | 0 |
| `node --import tsx scripts/verify-model-policy.mjs` | 0 |
| `node --import tsx scripts/verify-source-provenance.mjs` | 0 |
| `node --import tsx scripts/verify-source-import.mjs` | 0 |
| `node --import tsx scripts/verify-world-evidence.mjs` | 0 |
| `node --import tsx scripts/verify-audited-trust.mjs` | 0 |

New behavior suite covers8 actual methods, actual signed authentication/permission/registered handlers over loopback HTTP, all four scope restrictions and denied roles/purposes/expiry before SQL, mid-read expiry, explicit raw SQL predicates, transaction options, correct vector DTO and no cache authority, signal success→outage→recovery without stale success, warning alias and authorized/denied refresh events, administration-only source count compatibility, actual QueryClient/QueryObserver failure/empty/recovery and accessible notice/count/zero SSR. Identity/consent/audit/database are explicit fakes; this is not real IdP/browser/clinical validation.

Typecheck caught an incorrect transaction option name and a stray edited leaderboard predicate; both corrected using the installed Drizzle transaction type and comparison with exact baseline. The HTTP fixture initially used treatment purpose for the administration route, so its base permission denied before the derivative header; corrected to the allowed healthcare_operations fixture purpose, retaining403/before-query/no-store assertions. No skipped/weakened assertion or permission no-op.

Normal npm build exit1 due local tsx Unix-socket IPC EPERM. Loader build node --import tsx script/build.ts exit0; packaged relocated/missing/tampered/history/rollback test exit0. Bundle-size/PostCSS warnings remain. No local disposable DATABASE_URL/test flags/staging URL, psql/Docker or Chromium exists. New database suite refuses before DB access without explicit disposable configuration. Local DB/browser acceptance is not claimed.

New SQL suite syntax passes and is wired to existing CI. It applies actual checked0001/0002 migrations, real governed signed identity/membership, eight actual methods, scoped counts/tags/patterns/vector formula/accuracy, a repeatable read-only snapshot, forced RLS under NOSUPERUSER/NOBYPASSRLS, wrong/reused/unknown/production sessions, owner-role query defense, immediate correction readback, ignored retained KV/vector artifacts and SQL permission outage/recovery. Execution is pending at this code checkpoint; fake/local assertions do not prove real SQL success.

## Migration, rollback, performance and remaining gates

No new schema/data migration is needed: current tenant/environment columns, checked RLS and existing query inputs suffice. No deletion/backfill/reclassification of old cache/vector/source records. Rollback disables affected unsafe routes or rolls forward while retaining guards/failure semantics; never restore shared/stale cache authority. Retain old records and all original IDs/DTOs. A future authoritative cache needs explicit derivation/use/subject/privacy keying, validation, source/correction/as-of/freshness metadata and measured invalidation behavior before admission.

Removing unadmitted caching increases computation on each request. No representative load/SLO/latency claim is made; measured optimization is a remaining REL-04 gate. A successful empty response under a wrong DB session proves no disclosure, not healthy runtime/source coverage or zero disease. General KV reads/writes, remaining leaderboard/profile/session/clinical-object/consent/exposure and service/export policies are not accepted by this slice. Request diagnostics/previous route audit are not a complete durable object-level denial audit. No generic public aggregate/privacy/small-cell/source rights is admitted here.

Public-source jobs/probes/imported records0; live model calls0. No supported rights-approved live development/staging interface available; no ad-hoc importer or unimplemented source called. Source version/checkpoint/freshness/lag/reject/dead-letter/raw/independence/correction evidence remains unknown where not implemented. Existing source admission/provenance and world/rare retrieval fixtures pass without becoming publisher/clinical evidence. Place-to-case lifetime exposure/rare workflows, persistence/forecasts/industrial/vector/environment/enterprise/trajectory and pilot/release gates remain unaccepted.

Original86 parent IDs/statuses/dependencies/acceptance and12 packages preserved. Counter9 until all required exact-head checks pass; this whole derived boundary/UI/SQL capability counts once. At10, record required rolling reassessment with observed cycle times and real gate delays; do not invent a completion date. December3 full-scope launch unsupported; November2027 remains conditional/unvalidated47–85engineer-week scenario, not automation throughput. No scope/pilot/validation reduction.

Next: fix any exact-head failures, record real SQL evidence/reassessment, then release lease by CAS. Next ready BASE-01.world_storage_policy_baseline: reconcile remaining AUTH/PRES preservation/policy inventory and establish narrow existing canonical/synthetic world-persistence prerequisites before progressing WORLD-02, retaining TRUST-07/WORLD original dependencies and full acceptance. Do not repeatedly count completed trust/cache/source repairs. Owner/runtime supplies approved staging/IdP/nonprivileged combined DB/browser; data/source stewards supply actual rights/access; independent/security/clinical reviewers own intended-use/pilot/release acceptance; owner alone authorizes eventual production activation.

No PHI, paid resources, agreements, external clinical messages, cohort exports, production writes/migration, merge, deployment or clinical activation. Copilot remains independent and patient trajectories research-only. PR7 remains draft pending actual policy/review evidence.


Initial implementation7733b9ac4f6fb4ccbb9329eed2cb45b9e1af4040 [CI46013618914](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46013618914): all three real database jobs and proofs passed, including the new8-method derivative SQL suite. Typed-contracts stopped in preserved verify-realtime-http before the new derivative test, because the next network chunk was an allowed SSE heartbeat rather than the expiry event. The test now accumulates arbitrary chunks/comments until terminal+EOF within4seconds and still requires session:expired, closure and no private payload. No app expiry/permission behavior was relaxed or assertion skipped. Replacement exact-head CI is required; counter remains9.
