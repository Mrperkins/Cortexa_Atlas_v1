# November30 morning engineering — Place evidence support and history repair

Status: implemented and locally verified; CI failed before steps, checked PostGIS not executed. Administration/synthetic only, PR7draft/unmerged; no source/patient/clinical/release authorization.

## Recorded prework objective

```json
{
  "objective_ids": [
    "AUDIT-20261129-PLACE-HISTORY-01",
    "BASE-01.place_claim_boundary_contract_baseline"
  ],
  "prerequisite_evidence": [
    "Fresh4afcaf4 exact CI46339284204 all5jobs/every step success; no prior writer lease; sole draftPR7.",
    "Current master/runbook/directive/ontology/implementation/backlog/gap/capability/fullscope and newest audit1dbe744e read. Audit reproduction confirms parent hides Place history when source rows empty; no app/backlog changes by audit.",
    "386local blobs match fresh remote Git tree; noAGENTS. Existing source-world/Place draft capture/API/SQL prerequisites retained; mandatory review20 complete,next25."
  ],
  "expected_behavior": "Fix parent history/reload visibility after correction/empty current source while keeping saving disabled and stale values hidden. Add exact saved-Place-version evidence inspection deriving typed measurement metadata pointers, publication/ingestion/window diagnostics and bounded current PostGIS region-geometry fingerprint/CRS/validity diagnostics. Clearly distinguish structured fixture match from unavailable publisher spans/entailment and mutable boundary from immutable approved boundary. No source/patient/clinical admission.",
  "changed_surfaces": [
    "Place/source-snapshot UI parent and regression tests",
    "shared/server Place evidence contracts and read-only guarded API",
    "evidence inspection UI",
    "actual existing worker/snapshot/Place behavioral/API/SSR and checked PostGIS tests",
    "backlog/original gap/ontology/run evidence"
  ],
  "required_tests": [
    "Audit before/after parent reproduction with current/empty/corrected/withdrawn/error/loading states; disabled composer and retained history/reload.",
    "Exact draft event/sequence/hash conflicts before geometry query; invalidated drafts no current evidence; malformed input/payload/SQL outage no stale fallback.",
    "Structured paths/zero/unknown/evidence-kind/time fit; publisher spans unavailable; valid/empty/invalid/unsupported CRS/oversize/changed mutable geometry cannot authorize clinical or exposure use.",
    "Actual registered auth HTTP/no-store/UI hidden error/loading; PostgreSQL scoped repeatable read geometry/case/source corrections, patient/tenant/environment/org/owner isolation.",
    "Full typecheck/safety/build/package/preservation and exact-headCI; no localSQL/browser if infrastructure absent."
  ],
  "rollback": "Read-only evidence integration; no DDL/backfill or source writes. Disable new evidence route/panel/modules while retaining Place history-panel repair, immutable source/Place history and stricter validation.",
  "definition_of_done": "Audit repair and one bounded evidence-inspection capability pass behavioral/API/SSR/checked SQL and exact-headCI. Preserve86original tuples/12packages, all rights/entailment/boundary/patient/release gates; actual fixture/source counts and blockers recorded; CAS checkpoint/lease released. Repair earns no new capability credit; evidence slice22once if verified,next review25.",
  "next_ready": "Persist immutable service-area boundary/authority versions and bind new Place captures to exact boundary hashes with correction invalidation, then licensed source-content spans/claim validation and integrated Place/case/rare workflows under original prerequisites."
}
```

## Fresh baseline and ownership

Main9642dbbeb7831a04f685e253a9df99e001485f42; integration4afcaf49811f3dbc6902c2d04e627d9fdc11ea6b; sole draftPR7. ExactbaselineCI46339284204 all5jobs/every step success. Prior lease null; writer leaseb3f8dd8064ddb90431ae4bf22de664bb8f3b7e1a acquired via expected-head CAS before edits. Current master Library file/current runbook/backlog/directive/ontology/implementation/gap/capability/full-scope plan, newest audit1dbe744e06e130a4e9b252b6e9c43130f3b7025b and its actual reproduction read. NoAGENTS in tree/accessibly inherited paths.386local materialized source blobs match current GitSHA (235verified copies+151fresh downloads), no mismatch. Copilot3742cb862f636a8818e386775de4bd58c581447d untouched. Reviews/rulesets empty; branch protection403 unavailable, not waived.

## Functional changes

AUDIT-20261129-PLACE-HISTORY-01 repair keeps the Place draft history/reload panel mounted for a loaded source response with zero current rows or no source snapshot; zero selected pins disables saving. Snapshot/current-fit key changes trigger fresh child read, while parent error/loading hides old values. The new parent-level regression renders actual parent and Place panel JSX using existing worker/snapshot/Place fixture state, not just child markup. Historical audit's absence assertion no longer holds after repair; the committed positive regression asserts retained API/UI history, disabled composer and hidden stale values through correction/withdrawal/empty/error/loading. No separate capability credit.

New GET /api/v1/command/place-drafts/evidence requires exact saved draft region/use/event/sequence/result hash before additional geometry lookup. It derives typed measurement/evidence-kind/verification and normalized metadata pointers from actual current persisted cards, reports publication/ingestion/event/window/capture fit, and refuses supplied claims or geometry. Normalized JSON pointers are explicitly not publisher text spans: publisherSpan null, publisherEntailment unavailable, source/patient/clinical flagsfalse.

Bounded region lookup uses real PostGIS ST_AsEWKB/ST_SRID/ST_GeometryType/ST_IsValid/ST_IsEmpty under tenant/environment/organization/synthetic review filters and read-only repeatable read. Maximum65536bytes of internal EWKB; raw bytes/coordinates are not returned. Current geometry+metadata fingerprint is explicitly mutable/unversioned, immutableBoundaryPin null, spatialContainmentEstablishedfalse. Invalid/empty/unsupported/oversized geometry remains unusable; no historical geometry, source authority, containment, dose, rare relevance or patient exposure is inferred. Same-timestamp geometry corrections change the diagnostic hash without pretending to establish an immutable boundary. Stale/invalidated Place dependencies produce no evidence rows/geometry; malformed rows/outage propagate unavailable, no fallback. Administration UI hides failed/loading evidence details.

No DDL/backfill/write path added for this read-only slice. Existing checked source/Place storage and regions geometry reused. Rollback removes new evidence modules/route/panel, retaining history-panel repair, existing strict validations and immutable histories. Original WORLD/PLACE/RARE dependencies and full acceptance remain intact; actual immutable authority/boundary versions and licensed publisher spans still required.

Changed paths:
- .github/workflows/ci.yml
- shared/place-evidence.ts
- server/command/place-evidence.ts
- server/command/wave2-routes.ts
- client/src/components/command/place-evidence.tsx
- client/src/components/command/place-drafts.tsx
- client/src/components/command/source-world-snapshots.tsx
- scripts/verify-place-evidence.mjs
- scripts/verify-place-evidence-postgres.mjs
- docs/atlas-command/ATLAS_CAPABILITY_CONTRACT.json

## Actual tests/environment

npm ci --ignore-scripts --no-audit --no-fund exit0,475packages. Node24.22.3local vs CI22. No psql/Docker/DATABASE_URL; SQL not run locally. NoChromium/ATLAS_STAGING_BASE_URL; no real browser/staging acceptance. Shellgit ls-remote exit128 username/auth unavailable; authenticated connectorCAS used. No publisher/model/live source calls.

All37commands below actually ran:36passed. npm run build standard launcher still IPCpipe EPERM; same build through node --import tsx script/build.ts passed. Newserver/SQLtest syntax exit0, capability contract68capabilities/96sourcefiles exit0. Targeted behavior passed after test-only duplicate-import and fixture-parameter expectation fixes; no guard weakened. The audit historical reproduction was not claimed as a fresh pre-fix local pass: its expected absence assertion fails after repair, and the positive actual-parent regression is in CI.

```json
[
  {
    "command": "npm run test:ddx-embedding-handlers",
    "exit": 0,
    "seconds": 1.52
  },
  {
    "command": "npm run test:retrieval-ui",
    "exit": 0,
    "seconds": 0.42
  },
  {
    "command": "node --experimental-strip-types scripts/verify-ddx-stream-lifecycle.mjs",
    "exit": 0,
    "seconds": 0.46
  },
  {
    "command": "node --experimental-strip-types scripts/verify-audited-trust.mjs",
    "exit": 0,
    "seconds": 1.78
  },
  {
    "command": "node --experimental-strip-types scripts/verify-reputation-time.mjs",
    "exit": 0,
    "seconds": 0.75
  },
  {
    "command": "node --import tsx scripts/verify-outcome-attribution.mjs",
    "exit": 0,
    "seconds": 1.34
  },
  {
    "command": "node --import tsx scripts/verify-clinician-actor-links.mjs",
    "exit": 0,
    "seconds": 1.55
  },
  {
    "command": "node --import tsx scripts/verify-contribution-usefulness.mjs",
    "exit": 0,
    "seconds": 1.61
  },
  {
    "command": "node --import tsx scripts/verify-reputation-reconciliation.mjs",
    "exit": 0,
    "seconds": 1.33
  },
  {
    "command": "node --experimental-strip-types scripts/verify-embedding-corpus.mjs",
    "exit": 0,
    "seconds": 0.73
  },
  {
    "command": "node --import tsx scripts/verify-world-evidence.mjs",
    "exit": 0,
    "seconds": 0.88
  },
  {
    "command": "node --import tsx scripts/verify-world-drafts.mjs",
    "exit": 0,
    "seconds": 1.6
  },
  {
    "command": "node --import tsx scripts/verify-world-references.mjs",
    "exit": 0,
    "seconds": 1.54
  },
  {
    "command": "node --import tsx scripts/verify-source-manifests.mjs",
    "exit": 0,
    "seconds": 1.51
  },
  {
    "command": "node --import tsx scripts/verify-source-normalization.mjs",
    "exit": 0,
    "seconds": 1.5
  },
  {
    "command": "node --import tsx scripts/verify-source-normalization-receipts.mjs",
    "exit": 0,
    "seconds": 1.51
  },
  {
    "command": "node --import tsx scripts/verify-source-worker.mjs",
    "exit": 0,
    "seconds": 1.81
  },
  {
    "command": "node --import tsx scripts/verify-source-world-snapshots.mjs",
    "exit": 0,
    "seconds": 1.58
  },
  {
    "command": "node --import tsx scripts/verify-place-drafts.mjs",
    "exit": 0,
    "seconds": 1.55
  },
  {
    "command": "node --import tsx scripts/verify-place-evidence.mjs",
    "exit": 0,
    "seconds": 1.73
  },
  {
    "command": "node --import tsx scripts/verify-source-import.mjs",
    "exit": 0,
    "seconds": 0.91
  },
  {
    "command": "node --import tsx scripts/verify-source-provenance.mjs",
    "exit": 0,
    "seconds": 0.78
  },
  {
    "command": "node --import tsx scripts/verify-model-policy.mjs",
    "exit": 0,
    "seconds": 0.88
  },
  {
    "command": "node --import tsx scripts/verify-realtime-policy.mjs",
    "exit": 0,
    "seconds": 0.98
  },
  {
    "command": "node --import tsx scripts/verify-realtime-http.mjs",
    "exit": 0,
    "seconds": 2.71
  },
  {
    "command": "node --import tsx scripts/verify-legacy-archive.mjs",
    "exit": 0,
    "seconds": 2.19
  },
  {
    "command": "node --import tsx scripts/verify-legacy-derived.mjs",
    "exit": 0,
    "seconds": 1.91
  },
  {
    "command": "node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-startup-repro.mjs",
    "exit": 0,
    "seconds": 0.4
  },
  {
    "command": "node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-retrieval-repro.mjs",
    "exit": 0,
    "seconds": 0.51
  },
  {
    "command": "npm run test:command:contracts",
    "exit": 0,
    "seconds": 0.27
  },
  {
    "command": "npm run test:wave2",
    "exit": 0,
    "seconds": 0.27
  },
  {
    "command": "npm run test:wave3",
    "exit": 0,
    "seconds": 0.25
  },
  {
    "command": "npm run check",
    "exit": 0,
    "seconds": 2.39
  },
  {
    "command": "npm run test:safety",
    "exit": 0,
    "seconds": 3.25
  },
  {
    "command": "npm run build",
    "exit": 1,
    "seconds": 0.21
  },
  {
    "command": "node --import tsx script/build.ts",
    "exit": 0,
    "seconds": 5.09
  },
  {
    "command": "node --experimental-strip-types scripts/verify-packaged-migrations.mjs",
    "exit": 0,
    "seconds": 0.14
  }
]
```

Target behavior/auth HTTP/SSR covers exact saved version conflict before geometry lookup, duplicate/raw request validation, saved pointers/zero/time support, publisher-span/entailment unavailable, mutable geometry hash/unsupported CRS/invalid/empty/oversize/future/malformed/outage, invalidated source and retained Place history/disabled composer/failed-loading clearing. New checked PostGIS suite adds actual valid/invalid/empty EWKB fingerprints, same-timestamp correction, read-only repeatable geometry during concurrent correction, organization/tenant/environment/reused-session/owner exclusion and no private case/raw geometry payload; prior source/Place concurrency/locks/replay/rollback/isolation/poison tests retained. SQL/exacthead pending; test code is not execution evidence yet.

## Sources, full scope, owners and next action

No implemented rights-admitted live source transport/approved staging credential/runtime. Public publisher calls/jobs/imports0; live models0. No ad-hoc importer or unimplemented source called. New SQL fixture reuses3valid Place drafts/4source-world snapshots/3synthetic normalization receipt-inbox batches plus1synthetic deidentified case/region; counts pending actualCI, separate test invocations not additive imports. Geometry mutations are disposable synthetic fixtures only. Operational source freshness/lag/rejections/dead letters/drift/raw retention/source independence/rights/coverage and actual retraction propagation remain unknown beyond fixture behavior.

Source/legal stewards own actual rights/manifests/versions/coverage/cadence/rate/retention/authority; runtime/identity/security owner approved staging/browser/credentials/restore/load/security; writer immutable boundary/source-content/remaining implementation; independent/clinical/partner reviewers entailment/geometry/rare retrieval/intended-use/pilot/agreements; owner explicit production activation. Unassigned owner or turnaround is not approval. No PHI/newpaidresources/notifications/agreements/exports/production mutation or clinical activation. Copilot independent; trajectories research-only.

All86original ID/status/dependency/acceptance tuples/12packages preserved:13verified,7in_progress,66not_started,0accepted/0packagesaccepted. Counter21until exactCI; new evidence slice22once ifverified, no audit-repair/test/helper/docs credit. Last required rollingreview20retained,next25. December3full-scope launch infeasible; November2027/47–85fulltime engineer-weeks remains subjective conditional planning, not measured automation throughput or supported delivery date. Next ready: Persist immutable service-area boundary/authority versions and bind new Place captures to exact boundary hashes with correction invalidation, then licensed source-content spans/claim validation and integrated Place/case/rare workflows under original prerequisites.


## Exact-code checkpoint and unresolved verification gate

Code commit `39794f21ae1cffcf58458701de50fc7a755bc107`, tree `096c157dfb56fdd8b768d8f7eaaa01e76b76c369`; PR7 draft/unmerged. [Exact-code CI](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46437418220) attempts1/2 completed failure before any job steps: proofs jobs141913021351 and141913622441 have steps:null/logs_url:null; wave2-postgis, typed-contracts, embedding-postgres, wave3-postgres skipped. A single failed-job retry was requested successfully without workflow/resource/billing changes. No executed/passed test inferred. Log retrieval404 BlobNotFound; direct annotation endpoints connector allowlist400. Browser job page logged-out/private-repository404; no authentication/account changes attempted. Runner root cause unknown, not proven billing/quota. Repository/GitHub Actions runtime owner must restore execution or provide exact diagnostic.

Additional local execution: exact workflow offline-proof block (bash -e) exit0/1.62s; exact workflow syntax block exit0/3.85s. Combined with37recorded commands:39commands/38pass/1normal-build launcher IPC EPERM; alternative loader build passed. npmci exit0/475packages separate. Capability contract68capabilities/96files. Local postgres/initdb/psql/Docker unavailable; noDATABASE_URL/stagingbaseURL. New PostGIS suite implemented/syntax-checked, NOT executed. Intended3Place/4snapshot/3receipt-inbox fixture counts are NOT observed this run; freshSQL counts null. No browser behavioral execution; SSR/component harness is not browser evidence. Public-source jobs/imports0/live-model0; operational source health remains unknown.

Daily done criteria missed: functional delta implemented and locally verified; required exact-head checkedSQL/CI unavailable. No new capability credit (counter21,next mandatory review25); panel repair earns no separate credit. Original86ID/status/dependency/acceptance tuples/12packages intact;13verified/7in_progress/66not_started/0accepted. Lastrollingreview20 authoritative; no new forecast. December3fullscope launch infeasible. No merge/clinical/production/source activation.

Recovery: Restore Actions runner execution, run all exact-head checks including PostGIS and independent history audit before credit. Then immutable service-area boundary/authority versions, licensed publisher spans and integrated Place/case/rare workflows under original dependencies. Source/legal owners provide rights/cadence/coverage/raw-retention/authority evidence; clinical/security/partner owners validation/runtime/pilot/release gates; owner explicit production authorization. Lease released in following docs-only CAS checkpoint. Tested application SHA above; docs-checkpoint CI is not claimed passed. Independent local tests were completed despite Actions failure; no further application scope added while checks red. Read-only rollback above retains history repair and immutable events; no DDL/backfill/source writes.
