# November30 noon engineering — actual disposable database verification

**Material blocker removed:** local PostGIS/pgvector execution now available and final21database commands passed. **No new application functional delta.** One reproducible timezone-dependent test fixture repaired; no app behavior or assertion weakened. Exact-head GitHub CI remains blocked before steps. PR7draft/unmerged, no deployment/source/patient/clinical activation or new capability credit.

## Objective and fresh baseline

```json
{
  "objective_ids": [
    "BASE-02.disposable_postgis_verification",
    "BASE-01.place_claim_boundary_contract_baseline"
  ],
  "prerequisite_evidence": [
    "Fresh integration89408b8/main9642dbb/sole draftPR7; lease null; all governing docs/master/newest audit read.",
    "Morning evidence implemented39794f2 with39localchecks but noSQL; current Actions retry still proofs failure before steps/all4dependent skipped.",
    "Rootless distro package index download succeeded; no production credentials/resources touched."
  ],
  "expected_behavior": "Bootstrap disposable nonproduction PostGIS locally; execute existing pending Place evidence SQL suite, diagnose and fix any actual regressions under the same parent before further scope. Do not substitute local SQL for exact-head required CI.",
  "changed_surfaces": [
    "disposable local runtime only unless actual SQL/code defect discovered",
    "existing Place evidence/API/UI/test surfaces if a defect is reproduced",
    "backlog/original gap/run evidence"
  ],
  "required_tests": [
    "actual PostGIS valid/invalid/empty geometry fingerprints/repeatable reads and source/Place correction/replay/rollback/isolation suite",
    "targeted behavioral/API/SSR/typecheck/build/safety if code repair needed",
    "required exact-headCI remains blocking until actual job steps run"
  ],
  "rollback": "Delete disposable DB/runtime after testing; no production migration. Any reproduced code repair gets explicit rollback with evidence.",
  "definition_of_done": "Actual disposable PostGIS suite passes with observed counts or precise actionable failure. Record any code repair/test evidence; preserve86original tuples/12packages; no capability credit without requiredCI; CAS checkpoint and release lease.",
  "next_ready": "After pending exact-head checks restore/pass, immutable boundary/authority versions then licensed source spans and integrated Place/case/rare work."
}
```

Fresh main9642dbbeb7831a04f685e253a9df99e001485f42; integration89408b8389e618fad979e92dcd98bd60f28b2f9c; sole open draftPR7, lease null before CASdd82c01063a8b0e545a5d0e14124b929cfa074d4. Current Library master, runbook/directive/ontology/implementation/original gap/capability/backlog/fullscope plan and newest audit1dbe744e read. NoAGENTS in remote tree/accessibly inherited paths.418materialized Git blobs matched fresh remote before modification (237verified copies/181fresh reads), zero mismatch; other binary/reference assets not needed by executed tests were not represented as a full authenticated Git checkout. Copilot3742cb862f636a8818e386775de4bd58c581447d untouched. Reviews/rulesets empty, main protection403 unavailable/not waived.

## Reproduction, repair and actual working environment

Original reputation SQL suite on Node22: PGOPTIONS='-c timezone=UTC' exit0; PGOPTIONS='-c timezone=America/Chicago' exit1 at original line97 (score6 vs expectednull). Bare expires_at='2026-02-01' meant local midnight, not the asOf UTC instant. This is a test-fixture defect, not demonstrated product expiry failure. All fixture occurrence/event/expiry instants now explicit UTC; existing fractional .124/.125/.500/.749/.750/.751 checks run through actual pg Date and Drizzle text under UTC, America/Chicago and Asia/Tokyo. Patched test Git blobe2e1cf4bd812218c5f0791afc166e41231581642. No application/API/UI behavior changed. Original full acceptance preserved; no repeat trust capability credit.

Rootless distro package setup used configured signed Debian snapshot20261123T173250Z metadata and downloaded PostgreSQL17.12, client17, PostGIS3.5.2/scripts, libprotobuf-c1.5.1 and pgvector0.8.0 into /tmp/atlas-noon-dbprobe; dpkg-deb extraction only, no system install/root/new paid service. initdb owned disposable cluster; Unix sockets failed host EPERM, so loopback TCP127.0.0.1:55432 with unix_socket_directories='' used. Debian postgis.control alternative linked locally to packaged postgis-3.control. Databases atlas_wave2/atlas_wave3/atlas_embedding_test created fresh UTF8/template0 with respective postgis/vector extensions. Server stopped after tests; no production credentials/data used. Node22.23.5/npm10.9.4 obtained via normal package registry; locked npmci --ignore-scripts --no-audit --no-fund exit0/475packages. **CI uses PostgreSQL16/PostGIS3.4: local17/3.5 is additional verification, never a substituted required check.**

Initial exploratory Node24 SQL run14/15pass exposed the timezone fixture defect. First Node22 rerun on reused public test data had Wave2/Wave3 duplicate-key setup failures; these existing migration suites expect fresh disposable databases. Fresh resets corrected harness preconditions without modifying migrations/assertions, then all21commands passed. This record does not hide either failed attempt.

## Final actual tests

Tested application39794f21ae1cffcf58458701de50fc7a755bc107, branch baseline89408b8389e618fad979e92dcd98bd60f28b2f9c plus the one test patch above. Candidate commit/checkpoint follows this recorded local execution; exact GitHub results recorded separately. Local PG17.12/PostGIS3.5.2/pgvector0.8.0, Node22.23.5/npm10.9.4. All SQL URLs explicit owned disposable loopback names; each suite required its ATLAS_*_TEST_DATABASE=true guard, preserved in [machine evidence](2026-11-30-noon-engineering-postgis-verification.json).

| Actual command | DB | Exit | Seconds |
|---|---|---:|---:|
| `npm run test:wave2:postgis` | atlas_wave2 | 0 | 0.3 |
| `node --import tsx scripts/verify-generated-alerts-postgres.mjs` | atlas_wave2 | 0 | 1.79 |
| `node --experimental-strip-types scripts/verify-reputation-postgres.mjs` | atlas_wave2 | 0 | 0.88 |
| `node --experimental-strip-types scripts/verify-outcome-attribution-postgres.mjs` | atlas_wave2 | 0 | 0.97 |
| `node --experimental-strip-types scripts/verify-clinician-actor-links-postgres.mjs` | atlas_wave2 | 0 | 1.32 |
| `node --experimental-strip-types scripts/verify-world-drafts-postgres.mjs` | atlas_wave2 | 0 | 1.47 |
| `node --experimental-strip-types scripts/verify-source-manifests-postgres.mjs` | atlas_wave2 | 0 | 1.2 |
| `node --experimental-strip-types scripts/verify-source-normalization-receipts-postgres.mjs` | atlas_wave2 | 0 | 1.5 |
| `node --experimental-strip-types scripts/verify-source-worker-postgres.mjs` | atlas_wave2 | 0 | 13.04 |
| `node --experimental-strip-types scripts/verify-source-world-snapshots-postgres.mjs` | atlas_wave2 | 0 | 1.62 |
| `node --experimental-strip-types scripts/verify-place-drafts-postgres.mjs` | atlas_wave2 | 0 | 2.76 |
| `node --experimental-strip-types scripts/verify-place-evidence-postgres.mjs` | atlas_wave2 | 0 | 2.86 |
| `npm run test:wave3:postgis` | atlas_wave3 | 0 | 0.25 |
| `node --import tsx scripts/verify-model-readiness-postgres.mjs` | atlas_wave3 | 0 | 1.36 |
| `node --import tsx scripts/verify-realtime-postgres.mjs` | atlas_wave3 | 0 | 1.71 |
| `npm run test:embedding:postgres` | atlas_embedding_test | 0 | 0.26 |
| `node --import tsx scripts/verify-source-import-postgres.mjs` | atlas_embedding_test | 0 | 1.53 |
| `node --import tsx scripts/verify-source-import-atomic-postgres.mjs` | atlas_embedding_test | 0 | 1.42 |
| `node --import tsx scripts/verify-source-provenance-postgres.mjs` | atlas_embedding_test | 0 | 0.6 |
| `node --import tsx scripts/verify-legacy-archive-postgres.mjs` | atlas_embedding_test | 0 | 2 |
| `node --import tsx scripts/verify-legacy-derived-postgres.mjs` | atlas_embedding_test | 0 | 1.54 |

| Actual command | Environment | Exit | Seconds |
|---|---|---:|---:|
| `node --import tsx scripts/verify-place-evidence.mjs` | local | 0 | 2.48 |
| `node --experimental-strip-types scripts/verify-reputation-time.mjs` | local | 0 | 0.65 |
| `npm run check` | local | 0 | 3.02 |
| `npm run test:safety` | local | 0 | 3.11 |
| `npm run build` | local | 1 | 0.2 |
| `node --import tsx script/build.ts` | local | 0 | 5.68 |
| `node --experimental-strip-types scripts/verify-packaged-migrations.mjs` | local | 0 | 0.17 |

Standard build still fails local tsx Unix IPC EPERM; same build via node --import tsx passes and packaged migration relocation passes. No passed standard build/CI/browser claim. Target Place actual registered HTTP/SSR negative paths passed, not browser acceptance. Preservation/safety suite passed; physical additive migration/idempotence/RLS and pgvector typmod/index/data/rollback suites actually ran.

## Actual ingestion fixture and evidence results

Place evidence suite:3valid Place drafts,4source-world snapshots,3normalization receipts/inbox batches,1synthetic deidentified case/region. Exact pins/zero/paths/time, actual valid/invalid/empty/changed EWKB fingerprint, repeatable concurrent geometry correction, source/snapshot/case/region correction/retraction/withdrawal/removal/staleness, replay/CAS/locks/event-outbox/expiry rollback, RLS/reused session/owner/patient exclusion and poison denial passed. Current boundary remains unversioned/immutable pinnull; publisher span/entailment/containment/patient/clinical unavailable. IDs/hashes do not prove entailment.

Worker suite:8synthetic receipts/inbox batches; exclusive claims, DB-clock lease/reclaim/fencing, wrong owner, restart/backoff/rejections/dead letter/3attempt exhaustion, atomic receipt/inbox/checkpoint rollback, duplicates/correction/retraction/ancestor quarantine and RLS/owner/poison pass. Receipt suite:6valid receipts plus1deliberate poison row. Separate test invocations are not additive public imports or independent cases. Raw retention remains metadata_only; no publisher bytes/rights/independence established.

**Public jobs/fetches/imports0, live models0.** No rights-admitted implemented public transport/approved source staging interface; no unimplemented source called/ad-hoc importer. Operational freshness/lag/rejections/deadletter/drift/coverage/license/raw snapshots/independence/correction propagation remain unknown beyond fixtures. Rare-case and place-to-patient evidence remain unaccepted; no exposure or rare diagnosis inferred from metadata.

## Gates, daily result and handoff

[Morning exact-head CI46438516472](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46438516472) retry attempt2 again failed proofs142060865114 before steps/log URL; all4dependent jobs skipped. Lease-head [CI46479171978](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46479171978) proofs142061476960 likewise failed before steps;4skipped. Root cause unknown; no billing/quota conclusion or workflow/check/resource changes. Repository/GitHub runtime owner must restore runner execution/provide exact annotation (connector annotation endpoint unsupported; previous browser private-repo access unavailable). Code/checkpoint exact-headCI pending at this report creation, never old-head credit.

The dependency-ready objective achieved a verified material local database blocker removal and test-fixture repair. No new product functionality; broader done/release criteria remain unmet because required exact-head CI/browser/staging/source/review gates unavailable. All86original ID/status/dependency/acceptance tuples/12packages preserved:13verified/7in_progress/66not_started/0accepted. Counter21unchanged,last required review20,next25. No new capacity forecast: current accepted-package/source/clinical throughput cannot support approximatelyNovember2027 or automation-only date;47–85engineer-week scenario remains subjective/conditional. December3fullscope no-go remains; honest fullscope decision/evidence still required then.

Next: repository/runtime owner restores Actions, writer completes required exact-head PG16/3.4 checks and independent audit; then immutable service-area boundary/authority pins and licensed publisher spans plus integrated Place/case/rare under original dependencies. Runtime/identity/security owner supplies staging/IdP/browser/load/restore; source/legal actual rights/manifests/cadence/coverage/retention/independence; independent/clinical/partner reviewers intended-use/entailment/geometry/rare retrieval/pilot; owner explicit production authorization. Copilot independent/trajectory research-only.

Rollback: revert only scripts/verify-reputation-postgres.mjs to restore prior test; no physical migration/backfill or app activation. Stop owned disposable server/delete generated cluster if desired; histories/production untouched. Backlog/original gap/evidence checkpoint accompanies test repair; final followup records actual SHA/CI and releases writer lease. Automation remains usable because local independent verification was unblocked; full completion/production authorization absent.


## Final code/checkpoint evidence

Test/evidence commit `8d04cbbba9d1b73437ce561178850e4b022e7b59`; [exact-head CI](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46481199448) failed before steps: proofs142068670870 has steps:null/logs_url:null;4dependent jobs skipped. No CI pass, no additional rerun loop, no waiver. PR mergec436b6a620304b5f32a16e905fd35a2dd9d021aa and head share treea68d89bf8fd6b33cb0bc53020ace3817200e55e3. Remote test blob e2e1cf4bd812218c5f0791afc166e41231581642 matches the actual locally tested bytes; comparison against fresh starting tree confirms only the test file changed locally. Original application/source assets used by execution matched the remote tree. This associates the recorded local21SQL/7nonSQL command results with exact committed code, without converting local results into GitHub checks.

Final docs-only CAS followup releases lease (writer_lease:null), records this code SHA/CI and observed fixture counts in backlog/original gap/JSON/this report. No independent review, source approval or production activation added. New product functional delta0; verified local DB blocker removal achieved; capability count21 remains, next review25. Local suites available despite CI outage, so no assertion of fully blocked engineering or completed platform. Next action and external owners remain above.
