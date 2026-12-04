# Recorded case-history versions — December 4, 2026

This is a bounded BASE-01 / RARE-01 technical prerequisite in the existing synthetic case stream. It is not full RARE-01 acceptance, an information-time snapshot, source/clinical approval or production activation. All original dependencies and acceptance criteria remain unchanged.

## Prior-case scope repair

AUDIT-20261203-HISTORY-REBUILD-SCOPE-01 was reproduced on6edf0e3 before editing: an internally consistent organization-B correction could replace an organization-A prior case in the rebuild reducer, while the live SQL projector scoped its lookup to organizationB. No guarded HTTP bypass or actual data leak was demonstrated by that audit.

The reducer and live projector now use the same prior-case scope assertion: exact case ID, tenant, organization, environment, synthetic marker, deidentified subject and absent patient ID must agree with the revision. This runs before replacement or repeat-current acceptance; exact prior sequence/event/history hash checks remain. Wrong-parent history fails rather than being silently dropped, applied or rewritten. Current case/correction API policies remain intact.

The actual rebuild failure fixture seeds an inconsistent synthetic immutable stream using the fixture writer, not the guarded HTTP correction route. The real rebuild function and generation tables must record failed, produce zero generation rows/aliases, and deny activation. The success audit/count/checksum path is not claimed by this negative test; existing full rebuild tests remain required. No new physical DDL is needed.

## API and UI

GET /api/v1/command/case-history/versions?caseId=SYN-...&sequence=1 returns a complete bounded opening/correction chain plus the selected structured history. Omitting sequence selects current. Existing administration, case-read, deployment/expiry and synthetic deidentified/non-patient scope gates apply. The registered route owns a read-only repeatable-read transaction and no-store response.

The reader binds the current canonical history to its exact immutable event first. It then reads at most101same-stream rows and requires a complete contiguous chain of1–100events from the opening. It verifies source/schema/actor/scope, recorded ordering, no future recording, prior pins/hashes and final current projection binding. Unknown event types, missing/gapped/duplicate/poisoned/foreign/future/unprojected/overflow histories are unavailable; a partial chain is never returned as complete. A missing/foreign/patient case returns no record. Malformed query is400; unavailable/incomplete history is409; absent current case is404.

Original capsules without structured history remain not_recorded. Unknown legacy history versions remain unsupported and their contents withheld. Known v1 preserves unknown/absent/present, zero, time precision, units and original reported wording. Only structured history and bounded metadata/reasons are returned; title, narrative and unrelated capsule fields are excluded from the response.

The synthetic administration inspector can request an exact sequence and shows recording timestamps, actors, correction reasons and selected history. It is read-only and exposes no historical correction action. Busy, selection change, access revocation or failure hides cached/late details. The current-history editor remains the only correction entry point.

## Recording time is not information availability

The contract says basis=recorded_event_versions and informationTimeEstablished=false. Existing event recorded_at is not proof of the transaction's commit/availability time. The endpoint deliberately rejects asOf and other unsupported parameters rather than treating a recording timestamp filter as retrospective information availability. A trusted commit/availability contract and genuine information-time snapshot remain the next technical requirement, not silently accepted by this work.

Historical geography is reported context, not exposure. Retaining sourceRef/original wording is not entailment, source independence, terminology authority or confirmed clinical outcome. No source-world/Place-to-patient publication or trajectory activation follows.

## Storage, rollback and verification

This reads existing canonical JSONB/domain events and repairs validation. No schema migration, backfill, event/hash rewrite, raw publisher retention or production migration is introduced. Rollback can disable the new history route/panel while retaining decoders, existing APIs and the stronger replay guard. Do not restore the vulnerable prior-scope behavior or let an old decoder silently skip new event types.

Behavioral/API/UI: scripts/verify-case-history-scope.mjs and scripts/verify-case-history-versions.mjs. Real disposable PostgreSQL/API/history/rebuild failure coverage extends scripts/verify-case-history-postgres.mjs under its existing loopback atlas_wave2/explicit test flag. It retains existing case creation/correction/replay/RLS tests and uses checked existing projection-generation DDL. Exact execution, actual fixture counts, CI, source/browser limitations and review state are recorded in the dated engineering JSON; pending checks are not passed.
