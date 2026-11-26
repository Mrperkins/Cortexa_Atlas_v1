# Atlas morning engineering — November26,2026 (America/Chicago)

Run: `atlas-engineering-20261126-morning`. Role: single application-code writer. PR#7 / `agent/atlas-delivery-20261107`.

## Objective recorded before implementation

Starting head2948c91baf6a29b48e1db6d9d9df434f0a2f3c56; Atlas main9642dbbeb7831a04f685e253a9df99e001485f42; Copilot main3742cb862f636a8818e386775de4bd58c581447d, untouched. Sole open PR#7 remained draft. No active lease. Baseline CI45740905957 was freshly checked: five jobs/every step success on that exact head. No tracked AGENTS or ancestor AGENTS found.

Read the current360-line master plan, current runbook/backlog/directive/ontology/implementation plan/gap ledger/capability contract/November24 execution plan; newest audit from `audit/atlas-verification-20261125-night` at f5d102085afd22514aa19fd745b0f534248ffd6f and last durable engineering handoff. Source snapshot reconstructed from fresh remote hashes; all328 text blobs were restored and verified except one transient notice read retried successfully; binary assets were not required for the local source checks. This is connector-based source access, not a claim of authenticated shell checkout.

Lease CAS checkpoint18e97a206f03173387dd7a709a6ad99154485bca started2026-11-26T14:00:11Z with two-hour expiry, before application edits. Ready IDs: BASE-01.manual_source_provenance, BASE-03/04, PRES-006/010 and audit AUDIT-20261125-PROV-01. BASE-01 has no parent dependency; this is an explicit source/policy preservation prerequisite split, not acceptance of WORLD-02/INGEST-01 or removal of broader dependency/acceptance requirements.

Expected working behavior and done criteria: new imports never invent PubMed/publication dates; record a typed unverified source declaration, preserve reported precision/unknown/conflict/future/unparsed values and keep case/publication/server-import time separate. Persist/retrieve the same declaration on case and study, expose honest API counts and UI failure/legacy states. Existing license/environment/malformed rejection, actual insert counts, duplicate/conflict skip and batch transaction behavior remain. Required behavioral/callback/SSR, migration/repeat/rollback/readback, restricted-role RLS/atomic/replay, startup/typecheck/build/safety/package and exact-head CI must pass before verification credit. No public feed, rights, historical or clinical promotion is included.

Rollback planned before work: nullable additive source_provenance columns, no historical backfill/default provenance. Retain0009/0008 columns, timestamps and IDs on application rollback. Old writers tolerate null metadata. Do not re-enable an older importing path that invents metadata: retain this truth guard, disable the old import route before rollback, or roll forward with a corrective patch. No destructive down migration or production action is authorized.

## Functional delta

Audit source/callback evidence at unchanged2948c91 showed unknown source -> PubMed, unknown publication -> completed Published/Imported, and case date2026-11-25 displayed as publication despite sourcePubDate2014-01-01. This run repaired that actual path, including its upstream extraction fallback.

- `shared/source-provenance.ts`: strict version1 manual declaration, unverified attribution/not_verified rights, supplied source references, source/publication fields, reported case date and server ISO ingestion timestamp. Explicit YYYY/YYYY-MM/YYYY-MM-DD calendar precision is retained; unsupported/invalid date wording stays unparsed with raw bounded fields; conflicting aliases and future dates do not become known publication events. Caller-supplied verification/provenance/import time is ignored. No network source identity or rights is inferred from a PMID/URL/license string.
- Extraction overwrites model source/date/license metadata from supplied article fields, leaves missing source unknown and cannot create an invented second publication date. Manual import builds its metadata on the server, no PubMed/current-date fallback. Timeline labels are reported publication (Unknown/not completed unless a usable reported date exists) and separate server import time. Teaching-study date is Unknown when publication is unknown/conflicting/future/unparsed; reported case date is preserved independently.
- Checked migration0009 adds nullable JSONB metadata to existing cases/case_studies, with fixed declaration-origin/unverified/not_verified markers. No source/date/identity/rights/backfill of old records. Existing table RLS remains; typed migration failure stops startup in every environment. Existing imported_at column records new case server import time.
- Shared storage writers/actual DTO readers retain case/study metadata; malformed legacy import timestamps become unknown. The whole admitted manual batch still commits/rolls back together. Actual insert/duplicate/conflict counts remain. New response provenance counters count committed unique new records only and are validated before Case Sourcer displays them.
- Case detail and teaching-study detail render declared source, supplied reference, reported publication precision/state, reported case date, import time and unverified-rights limitations. Unknown/legacy/malformed metadata yields a truthful unavailable state. Untrusted strings render escaped; URLs are plain supplied reference text. The teaching paragraph no longer turns a recorded author/location/date into an attested publisher/submission event.

## Verification executed locally

- Fresh locked npm ci: exit0,475packages. Local Node24.22.3/npm11.19.1; required CI remains Node22/npm10.9.4.
- `node --import tsx scripts/verify-source-provenance.mjs`: exit0, calendar/leap/partial/unparsed/future/conflict, spoofed metadata/time, unknown source/date, actual DTO functions and view bindings/escaped/legacy/malformed SSR.
- `node --import tsx scripts/verify-source-import.mjs`: exit0, actual registered import/extraction and sourcer callbacks, declaration/count/unknown/date conflict/forgery plus preserved license/shape/environment/transaction/duplicate fixtures using fake services.
- Actual startup repro: exit0, migration failure propagation/client release and original non-destructive vector guard remain.
- npm run check and npm run test:safety: exit0. Source preservation contract retains56 capability IDs (additional source files are not new feature credits).
- npm run build: exit1, local tsx Unix-socket IPC EPERM. Loader-based `node --import tsx script/build.ts`: exit0; bundle-size warning retained. Packaged-migration test: exit0 including0009.
- DB scripts syntax checks pass. No disposable DATABASE_URL/flags, psql/Docker or authorized staging URL exists here; no local real DB/API/browser acceptance is claimed. Chromium wrapper exits127 because its binary is absent. Database execution awaits exact-head CI.

## Source, review and activation state

Public source jobs/requests/records imported0; live model calls0. Only fictional fixture data; no new publisher cadence/rights/coverage/checkpoint/health is invented. Existing synthetic connector production denial and disabled legacy schedules remain; do not call an unimplemented source live. Source versions, licensed raw snapshots, correction/retraction propagation, real local case mix and source independence remain open.

No real PHI, paid resources, external clinical messages, agreements, cohort export, production migration, merge, deployment or clinical activation. Copilot independent, patient trajectories research-only. Existing provenance-unavailable rows are not rewritten, guessed or retroactively confirmed. This source declaration is not full clinical evidence/rights admission or a completed Place/rare-case workflow.

## Checkpoint and next action

Implementation awaits exact-head CI and independent review; no parent item accepted and capacity counter remains5 until the complete bounded capability passes. All86 original IDs/dependencies/acceptance criteria and12packages remain. Last five-capability reassessment remains authoritative: no measured automation-only delivery date; December3 full-scope launch unsupported; November2027 only the prior conditional scenario.

Next ready work: BASE-01 policy/model/preservation prerequisites toward TRUST-07/08 and rights/versioned world persistence, durable source jobs and integrated Place-to-case evidence. Source/data stewards own actual access/rights/coverage; runtime owner owns authorized staging/IdP/DB/browser; independent/security/clinical reviewers own their acceptance and pilot evidence; owner owns eventual production authorization. Continue engineering independently while those gates wait.
