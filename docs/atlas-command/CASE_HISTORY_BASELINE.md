# Structured case-history technical baseline — December 3, 2026

This extends the existing canonical CaseCapsule; it is not a second patient record or completed RARE-01 acceptance. All writes remain through the existing synthetic canonical case API/event/outbox/projector and existing gates. The administration inspector admits only synthetic, deidentified, non-patient-linked cases in the current tenant/organization/environment. No clinical or production use is activated.

## Data and compatibility

The optional capsule.structuredHistory contains version case_history_v1, onsetAge, findings, episodes and investigations. Findings retain present, absent and unknown. Episodes retain reported lifetime residence, travel, occupation, exposure, family history, medication and intervention context. Investigations distinguish measured, unknown and not_performed; zero values and supplied units survive. Units are retained text, not a claim of reviewed UCUM mapping.

Time values keep exact timestamp text, day, month, year or explicit unknown/null. Internal comparison bounds reject certainly reversed windows without inventing a date for imprecise or unknown history. Onset age distinguishes exact, approximate and unknown, preserving zero. Original report text/source references remain visible; conflicting reports can coexist under distinct IDs. No clinical confirmation, independent-source assertion or diagnosis follows from these labels.

Old capsules without this field remain unchanged; it is not default-injected. Generic connector capsules historically accepted opaque JSON: unknown historical versions/fields are retained unchanged and uninterpreted, not silently admitted as typed history. The new case-command intake accepts v1 only. Malformed recognized v1 fails before projector SQL. Unknown legacy histories are withheld as unsupported; missing history is not_recorded, never an assessed negative.

## API and UI

POST /api/v1/command/cases accepts the optional field under its existing case-write policy, synthetic runtime and canonical-write flag. It appends case.opened.v1; HTTP202 means an accepted immutable event with projection pending. It does not claim an immediately available projection.

GET /api/v1/command/case-history?caseId=SYN-... is an administration-gated, case-read-checked inspector. A single scoped query binds the canonical projection to its exact immutable source event/stream/sequence and nested history. Missing source, projection drift, malformed known history or invalid binding fails closed. Patient-linked/foreign/missing cases return no available record. Only structured history and projection pins are returned; private titles/story/other capsule fields are excluded. Responses are no-store.

The synthetic administration panel can append an explicit fixed deidentified fixture through the existing POST and inspect it. Failed uncertain creation retries preserve the same case ID/body/idempotency key. Projection lag remains visible; reload after projection. Changing case selection hides prior content. Busy, failure or access revocation suppresses cached/late responses. Actual browser execution remains an external runtime gate if the executable is unavailable.

A reported historical place reference is context, not established exposure or an automatic join to environmental evidence. Present location cannot exclude inherited or imported rare disease. No retrieval/model/clinical action uses this extension automatically.

## Storage, replay and rollback

Existing canonical_cases.capsule JSONB and immutable case.opened.v1 events carry the optional versioned data. No DDL/backfill/checksum rewrite or second journal is needed. Existing event/outbox idempotency and projector version guards are preserved. Metadata outbox must not contain capsule history.

Rollback disables inspector and new field writes, retaining known decoder, immutable events, legacy opaque fields and existing case/clinical safety gates. An older strict case-command writer cannot accept the new optional input without its compatibility decoder; do not silently strip it. No production migration or activation is authorized.

## Verification and remaining scope

Behavioral/API/UI tests: scripts/verify-case-history.mjs. Disposable PostgreSQL/API/projector test: scripts/verify-case-history-postgres.mjs with ATLAS_CASE_HISTORY_TEST_DATABASE=true and loopback atlas_wave2 only. Current exact SHA/commands/results are in the dated engineering JSON; pending checks are not passed.

The SQL fixture exercises actual registered case POST, event/outbox append, pending-before-projection GET, actual dispatcher/projector rollback/replay, exact history readback, legacy absent/opaque preservation, malformed known schema denial, read-only counts, pooled non-bypass RLS and owner/organization/patient exclusion. These are synthetic cases, not public imports or real patients.

Full RARE-01 still requires its original complete capsule/data/clinical acceptance; terminology/HPO/MONDO/ORDO, Phenopackets, rights-eligible evidence spans, retrieval/ablation/evaluation, Place-to-patient integration, confirmed outcomes and prospective review remain distinct work. Public metadata correction publication also needs a typed association/admitted normalization contract; identifier-only joins are not authorized. December3fullscope NO-GO remains.

## Versioned corrections — December 3 evening

POST /api/v1/command/case-history/revisions accepts a strict typed replacement history, reason, idempotency key and exact prior sequence/event/history SHA-256. It remains synthetic administration plus case-write gated. Preparation uses the canonical global append lock and the existing transactional event/outbox writer. Changed request/actor/scope reuse conflicts; exact retry returns the original event even after subsequent corrections. A competing request based on a still-current projection fails if its stream head already advanced. A no-op is rejected. HTTP202 explicitly means projection pending.

The new atlas.command.case.history_revised.v1 event preserves its actor/scope/request hash, exact prior pins, replacement history and history hash. There is no backdated effective-time field. The existing projector checks contiguous prior sequence/event/hash under a scoped row lock, replaces only capsule.structuredHistory and advances projection metadata. It preserves title, narrative and all unrelated capsule fields. Repeat application of the same current event is idempotent; stale/out-of-order application fails rather than overwriting a later version. The installed rebuild dispatches through case-history-reducer.ts using the same validation; the original reducer/offline proofs remain dependency-free. The wrapper preserves capsule contents. Current GET binds to either the original opening or the exact correction event and exposes a history hash only for valid typed history.

The administration correction editor accepts synthetic typed JSON plus reason, pins the displayed prior version, freezes an uncertain retry body/key and suppresses late responses after selection/access changes. Accepted corrections show projection pending; reload the history after the projector advances. It is not clinical patient intake or confirmation.

No DDL/backfill or original event/hash rewrite is needed. Rollback disables correction writes/editor but retains the new decoder/projector. Do not let an older projector/rebuild binary consume streams containing the new event type. Exact recorded-version inspection is now a separately bounded read-only endpoint; see CASE_HISTORY_RECORDED_VERSIONS.md. True information-time/as-of availability remains open; the current read and recorded-version view must never be labeled an information-time reconstruction. Original full RARE-01 dependencies and acceptance remain unchanged.

Tests extend scripts/verify-case-history-postgres.mjs through actual registered correction POST, canonical event/outbox append, projection rollback/replay/order/CAS, actor conflicts, reducer parity, current read, RLS and immutable original-byte preservation. scripts/verify-case-history-revisions.mjs covers strict contracts, hash/event binding, denied-before-SQL and real UI callbacks. Exact dated evidence records actual execution; fixture counts are not public imports.
