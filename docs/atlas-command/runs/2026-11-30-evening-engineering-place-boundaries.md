# November 30 evening engineering: exact boundary-pinned Place drafts

Local date November30, America/Chicago; execution/checkpoint UTC December1. Single writer run atlas-engineering-20261130-evening. Main9642dbbeb7831a04f685e253a9df99e001485f42; integration baseline 7ce6f2beb6c1a3b86769caf996c1873482919e08; lease 5228a138b4849b5c67c10317c7b2e92a7a8e1eb2; draft[PR7](https://github.com/Mrperkins/Cortexa_Atlas_v1/pull/7), no merge/activation. Fresh governing master Library plan360lines, runbook, backlog, directive, ontology, implementation, original gap ledger, capability contract, fullscope execution plan and latest audit1dbe744e read. No applicable AGENTS found. Copilot main3742cb862f636a8818e386775de4bd58c581447d independently rechecked, untouched.

## Prework objective and prerequisite evidence

{
  "objective_ids": [
    "BASE-01.place_boundary_pin_integration",
    "WORLD-04",
    "PLACE-02",
    "RARE-05"
  ],
  "prerequisite_evidence": [
    "Fresh7ce6f2b/main9642dbb/sole draftPR7/lease null; all governing docs/master/newest audit read.",
    "Current exact-headCI46526258604 attempt2 all5jobs/every step success, Node22/PG16/PostGIS3.4 including existing Place/boundary/API/UI tests; prior external runner failure recovered without gate/resource change.",
    "427local source blobs match fresh Git SHA; region boundary capture and Place source/case composition prerequisites present."
  ],
  "expected_behavior": "Versioned Place captures can bind an exact current immutable region boundary event/sequence/hash under canonical transaction/locks; reads invalidate corrected/removed/advanced boundary bindings while retaining history. Legacy v1 drafts/clients remain readable and explicitly unbound; new UI requires current boundary pin before save. No authority/containment/patient/clinical admission.",
  "changed_surfaces": [
    "shared Place input/payload/version contracts",
    "exact boundary pin validation/server compose/currentness with legacy compatibility",
    "Place/source UI boundary prerequisite and immutable pin display",
    "existing guarded Place API request handling",
    "behavioral/API/SSR/SQL/replay/lock/rollback/isolation tests",
    "backlog/originalgap/ontology/run evidence"
  ],
  "required_tests": [
    "Legacy v1 body/hash/replay unchanged; v2 no missing/mismatched/corrupt/cross-scope/future boundary pin; no stale card fallback.",
    "Actual boundary/source/case locks, concurrent same-key replay/CAS, correction/deletion/new-boundary invalidation, atomic outbox/expiry rollback, repeatable-read, owner/RLS/session exclusion.",
    "Actual registered auth HTTP, UI first-capture boundary prerequisite/retry/failed-loading; typecheck/build/safety/package/preservation and exact-headCI."
  ],
  "rollback": "Disable v2 write/UI path if needed while retaining v2-compatible history decoder, validation/currentness and replay plus v1 compatibility. Existing immutable event/outbox DDL reused; no physical migration/backfill/event deletion. Reverting to a v1-only reader after v2 events would deny history and is not a supported rollback.",
  "definition_of_done": "Coherent bound Place behavior and preserved legacy semantics pass available behavioral/API/SQL/UI and exact-headCI, no scope/gate reduction; update originalgap/backlog/evidence, release CAS lease. No production/rights/clinical acceptance.",
  "next_ready": "Rights-aware source content/claim spans with temporal/geographic entailment, then integrated Place/case/rare journey under unchanged original parents."
}

Recorded in durable CAS lease before code edits. All427 text source blobs matched fresh remote Git hashes before implementation; no old scratch authority. Baseline retry [CI46526258604 attempt2](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46526258604) passed all5jobs/every step at exact7ce6f2b, including actualPG16/PostGIS3.4 and normal build. Earlier startup failures remain historically failed; cause unknown. Fresh successful execution permits pending bounded Place evidence inspection22 and region capture23 verification, pending independent review. No extra credit for history repair/build launcher/database bootstrap; these are not new evening capabilities. New slice credit pending its own exact-headCI.

## Functional delta

BASE-01.place_boundary_pin_integration under original WORLD-04/PLACE-02/RARE-05 acceptance: optional strict event/sequence/boundary-hash pin adds synthetic_place_draft_v2. Server validates exact current immutable region version under existing canonical global append/source/region/case row locks, seals metadata in result hash and existing atomic event/outbox. Current reads require exact matching pinned metadata and available-at capture cut. Geometry correction, newer boundary, deletion or foreign scope removes current cards; history remains. Malformed/future/latest history or SQL failure refuses fallback. Old v1 inputs/hashes/replays remain unchanged and explicitly boundary-unbound, never retroactively promoted.

New BoundaryBoundPlacePanel exposes boundary capture before first Place draft; failed/loading/empty/drifted boundary disables new capture and hides old bound current cards. Exact original idempotency key/body/pin retained on retry even if current boundary changes. Place history and evidence show captured immutable metadata separately from mutable registry diagnostics. Source content/authority/containment/patient/clinical admission remains false; regional context cannot exclude rare disease. No new physicalDDL/backfill; additive stored payload version over existing checked event/outbox.

## Actual verification

39/39 local commands pass with Node22.23.5/npm10.9.4, including all current behavioral/API/SSR/legacy/isolation/replay fixtures, typecheck, safety, normal build, packaged migrations and preservation70capabilities/100sourcefiles. Registered HTTP handlers/auth run over loopback (fake SQL in behavioral harness); realSQL separately below. SSR/callback tests are not real browser acceptance. No approved staging/IdP/browser/load/restore available. Exact command/duration/exit list and all14changed source Git blob hashes in[JSON companion](2026-11-30-evening-engineering-place-boundaries.json).

| Local command | Exit | Seconds |
|---|---:|---:|
| `npm run test:ddx-embedding-handlers` | 0 | 1.52 |
| `npm run test:retrieval-ui` | 0 | 0.36 |
| `node --experimental-strip-types scripts/verify-ddx-stream-lifecycle.mjs` | 0 | 0.6 |
| `node --experimental-strip-types scripts/verify-audited-trust.mjs` | 0 | 1.65 |
| `node --experimental-strip-types scripts/verify-reputation-time.mjs` | 0 | 0.64 |
| `node --import tsx scripts/verify-outcome-attribution.mjs` | 0 | 1.42 |
| `node --import tsx scripts/verify-clinician-actor-links.mjs` | 0 | 1.36 |
| `node --import tsx scripts/verify-contribution-usefulness.mjs` | 0 | 1.19 |
| `node --import tsx scripts/verify-reputation-reconciliation.mjs` | 0 | 1.35 |
| `node --experimental-strip-types scripts/verify-embedding-corpus.mjs` | 0 | 0.72 |
| `node --import tsx scripts/verify-world-evidence.mjs` | 0 | 1.01 |
| `node --import tsx scripts/verify-world-drafts.mjs` | 0 | 1.76 |
| `node --import tsx scripts/verify-world-references.mjs` | 0 | 1.64 |
| `node --import tsx scripts/verify-source-manifests.mjs` | 0 | 1.51 |
| `node --import tsx scripts/verify-source-normalization.mjs` | 0 | 1.49 |
| `node --import tsx scripts/verify-source-normalization-receipts.mjs` | 0 | 1.52 |
| `node --import tsx scripts/verify-source-worker.mjs` | 0 | 1.8 |
| `node --import tsx scripts/verify-source-world-snapshots.mjs` | 0 | 1.76 |
| `node --import tsx scripts/verify-place-drafts.mjs` | 0 | 1.81 |
| `node --import tsx scripts/verify-place-evidence.mjs` | 0 | 1.76 |
| `node --import tsx scripts/verify-region-boundaries.mjs` | 0 | 1.55 |
| `node --import tsx scripts/verify-place-boundaries.mjs` | 0 | 1.77 |
| `node --import tsx scripts/verify-source-import.mjs` | 0 | 0.99 |
| `node --import tsx scripts/verify-source-provenance.mjs` | 0 | 1.02 |
| `node --import tsx scripts/verify-model-policy.mjs` | 0 | 1.02 |
| `node --import tsx scripts/verify-realtime-policy.mjs` | 0 | 1.15 |
| `node --import tsx scripts/verify-realtime-http.mjs` | 0 | 2.11 |
| `node --import tsx scripts/verify-legacy-archive.mjs` | 0 | 2.02 |
| `node --import tsx scripts/verify-legacy-derived.mjs` | 0 | 2.21 |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-startup-repro.mjs` | 0 | 0.46 |
| `node --experimental-strip-types docs/atlas-command/runs/2026-11-07-verification-retrieval-repro.mjs` | 0 | 0.57 |
| `npm run test:command:contracts` | 0 | 0.3 |
| `npm run test:wave2` | 0 | 0.26 |
| `npm run test:wave3` | 0 | 0.23 |
| `node scripts/verify-capability-contract.mjs` | 0 | 0.12 |
| `npm run check` | 0 | 14.58 |
| `npm run test:safety` | 0 | 2.74 |
| `npm run build` | 0 | 5.57 |
| `node --experimental-strip-types scripts/verify-packaged-migrations.mjs` | 0 | 0.14 |

Actual disposablePG17.12/PostGIS3.5.2 SQL commands, ATLAS_SOURCE_MANIFEST_TEST_DATABASE=true and DATABASE_URL pointing only to loopback atlas_wave2, each exit0:

- node --experimental-strip-types scripts/verify-place-boundaries-postgres.mjs
- node --experimental-strip-types scripts/verify-place-evidence-postgres.mjs
- node --experimental-strip-types scripts/verify-region-boundaries-postgres.mjs

New SQL fixture:4valid Place drafts(1legacy+3v2),3boundary captures,1source-world snapshot,1normalization receipt/inbox batch plus deliberate poisoned later Place. Actual canonical writer/two connections/forcedRLS/NOBYPASSROLE: exact pin conflicts, v2 seals and v1 unchanged hashes/replay; concurrent same-key replay/CAS, source/case/region locks, event/outbox and late-expiry rollback; repeatable-read concurrent geometry correction, newer/deleted/foreign boundary invalidation; scoped/reused sessions/owner WHERE and poisoned latest denial. Old Place suite3drafts/4snapshots/3receipt-inbox batches and separate region suite4captures remain preserved. Separate test invocations are not additive public imports or independent cases.

Actual new HTTP tests: GET200/no-store; v2 POST202; wrong pin409; extra authority claim400; purpose503/role403/tenant401 before SQL. Boundary unavailable/loading/no-capture and stale pin deny new UI save; first boundary capture reachable; original retrybody/key/pin frozen; publisher raw shape and private case payload excluded. One initial test harness ReferenceError(missing schema import) corrected; final broad39 and all3SQL pass. No application assertion relaxed.

## Source and release evidence

Public publisher calls/jobs/imports0, live model0; no approved implemented live transport exercised and no ad-hoc importer/unimplemented source called. Durable fixture workers/checkpoints/inbox/correction/retraction and dependent invalidation tested, not operationalrefresh. Real freshness/lag/rejected/deadletters/schema drift, publisher raw snapshot retention, coverage/license, source independence and correction/retraction propagation remain unknown. Exact immutableboundarypin is not authority, containment, content entailment or patient exposure. Rare case evidence, integrated Place-to-patient fit/retrieval and clinical outcomes remain original open requirements.

Fresh reviews/rulesets empty; branch-protection read403 (connector lacks administration access), not waived. PR remains draft/unmerged. Runtime/security/identity owner: approved staging/IdP/browser/load/restore. Source/legal stewards: rights/authority/coverage/cadence/rate/raw retention/real transport. Independent/clinical/partner reviewers: code review, claim entailment, spatial/rare-case/intended-use/pilot. Owner: explicit production authorization. NoPHI,productionwrites,paidresource,agreement,externalclinicalmessage,cohortexport or activation.

## Scope, rollback and next action

All86originalID/status/dependency/acceptance tuples and12packages retained:13verified-parent statuses/7in_progress/66not_started/0accepted;0completedfullscope packages. Historical bounded reputation reconciliation not rerun as new delivery. Counter23 from fresh delayed verification; new boundPlace pending exactCI; next required rollingreview25(last20). No measured fullscope throughput supports a committed approximatelyNovember2027 or automation-only date. Subjective47–85fulltimeengineerweeks remains conditional/unvalidated; December3fullscope infeasible. Preserve scope/pilot/validation and publish honest December3go/no-go.

Rollback: Disable v2 write/UI path if needed while retaining v2-compatible history decoder, validation/currentness and replay plus v1 compatibility. Existing immutable event/outbox DDL reused; no physical migration/backfill/event deletion. Reverting to a v1-only reader after v2 events would deny history and is not a supported rollback.

Next BASE-01.place_claim_span_policy_baseline: licensed publisher content/claim spans and explicit temporal/geographic/entailment evidence, integrated Place/case/rare journey under original dependencies. Record unsupported real adapters/rights/runtime/clinical gates; no live source calls until approved implemented transport. A coherent new behavior was delivered; complete done criteria still require exactnewheadCI and independent/browser/staging/source/clinical evidence. Final followup records actual codeSHA/CI and safely releases CAS lease. Automations remain enabled because fullscope/authorization incomplete.


## Final inspection refinement

Initialcode4d507d230070daa65be6c2a0703a06918ce6c307 [CI46559757506](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46559757506) passed all5jobs/every step. Final source inspection corrected one inherited evidence reason that still said no immutable boundary after a pin exists: now explicitly immutable_boundary_pin_present_authority_and_spatial_support_unreviewed, with actualSQL and behavioral assertions rejecting the old reason for v2. Legacy reason retained for v1. This strengthens metadata truthfulness; no authority/containment activation and no separate capability. Final bytes rerun locally; new exactCI still required after refinement.


## Exact refined-code verification and safe handoff

Final functional code `801e4434292b6b819517ccbdac0b423bc777dd99`; [exactCI46560182550](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46560182550) observed 2026-12-01 02:21:51 UTC: all5jobs/every step success; no pending/old/skipped check treated as passed. Actual logs confirm new behavioral/API/SSR and actualSQL suites ran. Code and PR merge tree both13dfbb5f88e2a6a4118fa78760f6a2fd6ab6e32b; all14sourceGitblobs match final local tested bytes. 39final local commands and3finalSQL suites pass after reason correction; owned disposable server stopped. NoChromium/Playwrightbrowser cache or approvedATLAS_STAGING_BASE_URL/ambientDATABASE_URL, so realbrowser/staging/load/restore not executed.

- [proofs (142345362066)](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46560182550/job/142345362066): all8steps passed.
- [wave3-postgres (142345468762)](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46560182550/job/142345468762): all11steps passed.
- [embedding-postgres (142345468866)](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46560182550/job/142345468866): all12steps passed.
- [typed-contracts (142345468869)](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46560182550/job/142345468869): all12steps passed.
- [wave2-postgis (142345468889)](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46560182550/job/142345468889): all17steps passed.

Bounded capability24 now verified pending independent review; original86ID/status/dependency/acceptance tuples/12packages unchanged,13verified-parent/7in_progress/66not_started/0accepted/fullpackages. Prior capabilities22/23 were delayed verification at baseline retry, not additional new evening implementation. Next rollingreview25,last20; lease-to-observed-refinedverification1225seconds excludes independent/externalgate delay and cannot forecast fullscope date. Current demonstrated fullscope acceptance throughput still does not support a promised November2027 or automation-only date. No scope/pilot/validation reduction.

This docs-only CAS handoff records exact codeSHA/CI and sets writer_lease:null; it does not merge/activate or pause automations. Its own exact-head checks must also be inspected before reporting final handoff. Sourceimports0; real publisher cadence/checkpoints/health/coverage/license/rawretention/independence/correction propagation remain unverified (INGEST-01–06). PLACE-01/05 and RARE-03/05/06 retain authority/fit/entailment/integratedjourney gates. Blocker owners listed above remain responsible; green CI does not authorize production.

Next ready: BASE-01.place_claim_span_policy_baseline: rights-aware synthetic publisher content/claim-span evidence contract and unavailable/contradictory temporal/geographic support tests under original WORLD-04/PLACE-02/RARE-03/05/06, then integrated PLACE-05 Place-to-case/rare journey. Real INGEST-01–06 transports/rights/runtime gates remain; no unimplemented live source call.
