# Reported lifetime-history episode and Place fit — December 4, 2026

BASE-01 / WORLD-01 / RARE-01 / PLACE-05 technical prerequisite. This is a present, read-only comparison of reported history and pinned synthetic Place metadata. It is not exposure, clinical relevance/diagnosis, publisher entailment, geographic containment, arbitrary information-time/asOf reconstruction or original-parent acceptance. All original dependencies and acceptance criteria remain unchanged.

## Integrated path

The existing Place evidence panel can load an authorized synthetic deidentified case's current structured history, select a lifetime-history episode, and compare it with that Place version. GET /api/v1/command/case-place-context requires regionId/use/eventId/sequence/resultHash plus caseId/episodeId/caseSequence/caseEventId/caseHistoryHash. Strict scalar query parsing rejects arrays, unknown/asOf fields and malformed pins. The route owns a read-only repeatable-read transaction and no-store response; the reader also verifies those transaction settings and samples a database clock for evaluation metadata only.

The existing current case-history reader binds history to the immutable current source event and excludes patient-linked/foreign cases. Missing/unsupported history, changed case sequence/event/hash or missing episode withholds the comparison. Existing Place/source/registry/evidence readers must resolve the exact latest Place pin and current dependencies. A Place draft explicitly bound to a different case is refused. Source correction/retraction, stale Place pins or unavailable dependencies cannot retain prior comparison output. No unrelated narrative/title/capsule fields are returned. The response includes precise pins and preserves original episode source/report wording, time precision, unknowns, units/zero, evidence kind, unverified state and unavailable publisher entailment.

## Interval and reference semantics

Date precision is preserved, not silently sharpened. Each stated start and end has an internal comparison range: exact instant, calendar day, month or year. These ranges never replace the reported values in storage or UI. Any unknown endpoint or unknown/invalid observation interval yields unknown_metadata_interval; an unknown end is not assumed ongoing.

For start bounds[Smin,Smax], end bounds[Emin,Emax] and observation interval[A,B], disjoint_metadata_intervals requires Emax<A or Smin>B. certain_metadata_overlap requires Smax<=B and Emin>=A; otherwise an intersecting possible envelope is possible_metadata_overlap. These are conservative relationships between recorded intervals, not confirmation that an exposure occurred. The history schema's calendar and certainly reversed-window checks remain unchanged.

Reported geographic reference equality returns reported_reference_equal_only. Different and missing references remain distinct. Equality establishes no geometry, residence, travel, contact route, dose, source independence or clinical relevance; difference cannot exclude an inherited/imported disease or a geographically unusual explanation. Current source permissions, rights, review and clinical gates remain unchanged. Every comparison returns geographicContainmentEstablished=false, exposureEstablished=false, clinicalRelevanceEstablished=false, sourceAuthorityEstablished=false, clinicalUseAllowed=false and patientLinkAllowed=false.

UI state is cleared on case/episode/Place selection changes, errors, busy state and access revocation. Mismatched or late responses are hidden. It performs GET requests only and offers no clinical write/correction action.

## Storage, tests and rollback

No DDL, migration, backfill, source import or event/hash rewrite is introduced: existing typed history and immutable source/Place versions are read in one transaction. Existing migrations through0011 and packaged migration checks remain required. Rollback removes/disables the new route/panel and retains existing case, Place, source and correction guards.

Behavior/API/UI: scripts/verify-case-place-context.mjs. The existing scripts/verify-place-evidence-postgres.mjs source→inbox→world→Place pipeline now seeds a valid typed opening at its real sequence1 rather than the former intentionally metadata-only projection4. Original concurrency/staleness controls are retained as1→2 changes, not removed. New checks use the actual current-history and Place readers under non-BYPASSRLS: initial zero/year-precision comparison, exact pin refusal, patient/org/reused tenant/environment denial, no read-created events, corrected source value1 with fresh pins, retraction withholding, and a real appended/projected case correction invalidating old history pins. Existing source/Place/content tests remain intact. Pending SQL/CI is not passed; actual commands/results/counts and rollback evidence are in the dated afternoon JSON.

Broader information-time availability and historical evidence/Place joins remain open. Corrected-history metadata-reference and fresh case-bound Place recovery are now implemented with exact event/hash and capture-time checks; see CASE_HISTORY_REFERENCE_RECOVERY.md. Older captures remain withheld rather than gaining retrospective eligibility. No production, clinical, Copilot, trajectory, external notification or cohort-export activation follows.
