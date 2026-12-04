# Observed case-history receipts — December 4, 2026

BASE-01 / BASE-03 / RARE-01 technical prerequisite. This freezes the exact case-history chain visible to one database observer; it does not claim arbitrary information-time/asOf reconstruction, global availability, clinical acceptance or production authorization. Original dependencies and acceptance criteria remain unchanged.

## What is captured

A synthetic administrator first reads the existing current history and supplies exact sequence/event/history-hash pins. POST /api/v1/command/case-history/observations accepts caseId, snapshotId and prior pins. The server owns a repeatable-read read/write transaction, validates the complete bounded case chain and current projection, samples a database clock, and appends an immutable actor/scope/request-bound receipt. Its separate case_history_observation stream uses atlas.history.case_observation.captured.v1, outside the atlas.command projector/rebuild selection. The existing canonical event and metadata-only outbox transaction is reused. No second case projection or replacement history is created.

The receipt includes the observed chain/current structured history, observation time, actor, scope, exact request and content hashes. Only structured history/version metadata are copied; unrelated narrative/title/capsule contents are excluded. No new public-source input or real patient is authorized. Missing/unsupported legacy history remains explicit rather than fabricated negatives. No new physical migration, backfill or original event/hash rewrite is needed; existing checked migrations through0011 provide storage and immutable/RLS constraints.

GET on the same route requires caseId and snapshotId. Reopening checks the receipt's event/source/schema/actor/scope/hash and exact immutable prefix against the current chain. It rechecks current case eligibility; a later patient link, access revocation, poisoned chain or unavailable projection withholds the receipt. Complete chains remain bounded by100events; an overflowing current chain is conservatively unavailable even if an older receipt exists. Capture retry returns the original observation after later corrections without moving its clock or pins. Changed body/actor/scope, stale new-capture pins and malformed requests are refused. Concurrent conflicting captures may fail serialization/conflict; the UI retains the identical request for safe retry.

Both endpoints use no-store. Current-history UI can capture or retry the same receipt and reopen it by ID. Selection/loading/error/revocation hides stale details. Historical observation views are read-only and expose no correction action.

## Temporal interpretation

basis=observed_repeatable_read_transaction and arbitraryAsOfSupported=false. observedAt is a server database clock sampled while reading an already-established repeatable-read snapshot. An earlier-recorded event in an uncommitted transaction is excluded; a later commit may already be globally visible while remaining invisible to this observer. Therefore observedAt is **not** a global commit cutoff, a complete record of all knowledge available at that timestamp, or proof of source publication/ingestion/clinical availability. The nested recorded-history contract continues to say informationTimeEstablished=false.

This is durable evidence of a particular observed set, useful as an input to future reproducible evaluation. Arbitrary retrospective asOf remains rejected. Broader trusted information-time/cutoff semantics, historical source/Place joins, first-presentation benchmarks and full RARE acceptance remain open. SourceRef/placeRef and matching IDs alone do not establish entailment, source independence, geographic fit, exposure or diagnosis; present geography cannot exclude inherited/imported rare disease.

## Verification and rollback

Behavior/API/UI: scripts/verify-case-history-observations.mjs. Actual registered API, immutable event/outbox, repeatable-read concurrent late-commit exclusion, later correction/reopen/retry, patient/actor/session RLS and rollback extend scripts/verify-case-history-postgres.mjs in its explicit disposable loopback atlas_wave2 fixture. Counts are synthetic fixture records, never publisher imports. Exact executions/results are in the noon run JSON; pending CI is not passed.

Rollback disables the new capture/read routes and panel, retaining immutable receipt decoding/events and existing current/version/correction APIs. Existing projector explicitly ignores non-command receipt events and rebuild selects atlas.command only. Do not delete receipts, rewrite event hashes or restore the repaired parent-scope bug. No clinical, production, external notification or Copilot activation follows.
