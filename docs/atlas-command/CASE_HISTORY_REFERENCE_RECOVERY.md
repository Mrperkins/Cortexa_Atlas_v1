# Corrected-history reference and Place recovery — December 4, 2026

BASE-01 / WORLD-01 / RARE-01 / PLACE-05 technical prerequisite. The existing source-world reference API and case-bound Place builder can now use a validated corrected case head. This does not establish exposure, diagnosis, clinical relevance, publisher entailment/rights or arbitrary information-time availability. Original dependencies/acceptance and activation gates remain unchanged.

## Eligibility and compatibility

The existing metadata query continues to require scoped synthetic deidentified cases with no patient link, joined to the exact current source event. Existing opening/legacy reference outputs remain unchanged. The new revision branch additionally requires schema1, synthetic command source/actor, exact case stream/sequence/current event and request case ID. The existing readCaseHistory validator then checks current immutable-event/capsule equality, actor/scope/request/prior/history hashes and typed-history validity. Its event/sequence must equal the metadata query's pins. Failure withholds the reference; it never falls back to opening metadata.

Only a historyHash is added to the existing caseReference for validated revised histories. The optional field preserves older opening responses, immutable snapshot/Place payloads and their hash inputs. No case narrative, title, capsule, findings or report text is returned by the reference API. Existing current/legacy history readers and case correction APIs remain unchanged. The field does not change referencesFullyResolved=false, sourceAdmissionAllowed=false, clinicalUseAllowed=false or patientLinkAllowed=false.

## Correction and recapture

A case correction does not retroactively become eligible in an older source-world capture. Existing update/recording-time guards remain; a revised reference requires both recorded/update timestamps strictly earlier than the source capture's evaluatedAt, so equal timestamps are conservatively withheld. A new post-correction source-world capture and case-bound Place capture can bind the corrected event/sequence/history hash. This recaptures existing authorized synthetic source state; it does not refetch a publisher, rewrite old results or manufacture a source version.

The Place builder preserves its existing source-current, region, case-read, explicit case-binding, record-pin, request/result-hash and row-lock checks. A fresh case-bound Place draft can then feed the reported-episode comparison using the corrected current history pins. Subsequent source correction/retraction, case/body drift, revocation, scope/patient ineligibility or stale pins still withhold output.

These are recording/update metadata guards and a present validation, not proof of historical commit/source availability. Arbitrary asOf, historical evidence entitlement, semantic entailment, independent-source support, reviewed geometry/containment and actual patient exposure remain open requirements.

## API/UI and verification

The existing /api/v1/command/source-world/references GET retains its administration policy, read-only repeatable-read transaction and no-store response. Its view displays the corrected event/hash pin; opening/legacy metadata explicitly says history hash not pinned. The panel validates response/source/case pins and hides stale, busy, failed, mismatched or late results across pin changes/unmount.

Behavior/API/UI and opening compatibility: scripts/verify-corrected-case-references.mjs. Existing fixture metadata rows now include the newly selected eventType discriminator; their opening payload/hash behavior is unchanged. The actual source→inbox→world→Place→case SQL fixture extends scripts/verify-place-evidence-postgres.mjs: real case revision, old-capture refusal, post-correction source/Place recapture, validated history hash, current body-drift rejection, patient/organization exclusion, corrected episode comparison, read-only counts and subsequent retraction. Existing opening/content/correction/replay/isolation tests remain; source/Place capture totals increase only for the two new immutable recovery captures. Actual commands/results/counts are in the dated recovery JSON. Pending SQL/CI is not passed.

## Storage and rollback

No DDL, backfill, event/hash rewrite or destructive migration. Existing checked migrations through0011 and metadata-only event/outbox transactions provide storage. Disable the new revised-reference/capture path if needed while retaining the optional-field decoder and immutable revised source/Place snapshots. Never reinterpret a revised event as an opening or relax capture-time/current-patient guards to restore a view. No production, clinical, external message, export, Copilot or trajectory activation follows.
