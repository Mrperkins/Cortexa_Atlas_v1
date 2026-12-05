# Investigation case and Place inspection

The existing investigation evidence board can inspect an actor-owned joint Place/case observation for a canonical `in_scope` case link. This is an additive read workflow under BASE-01, PLACE-05, RARE-01 and NET-02; original dependencies and acceptance remain unchanged.

`GET /api/v1/command/workspaces/investigations/:id/case-place-context` requires the existing synthetic administration/operations admission. Strict query fields are caseId, snapshotId, investigationEventId and investigationSequence; the path supplies investigationId. No arbitrary asOf, actor override, patient binding or source URL is admitted. The handler owns a read-only repeatable-read transaction and sets no-store.

The reader validates same-organization synthetic parent projection, exact current event/version and caught-up stream head, canonical opening scope, and the existing case link's opening source event. The opening scope must contain the case and no patient IDs, and must match the projected scope. Current event type/state/identity/synthetic envelope and times are checked. Missing/stale membership returns unavailable before the receipt is read; malformed provenance fails closed.

The existing joint observation reader retains its original actor, current deidentified-case/history and source/Place eligibility rules. Changed dependencies withhold content while preserving receipt identity/time. The investigation response labels the result context_only_unreviewed with evidenceAttached, hypothesisSupportEstablished, outcomeCreditAllowed, clinicalUseAllowed and patientLinkAllowed all false. IDs and matching metadata do not establish source rights, clinical entailment, containment or exposure.

The panel selects only existing linked cases and an explicit saved receipt. Loading, failed, mismatched, stale-prop and late responses hide prior content. It offers no automatic hypothesis support, contribution, attachment or outcome action.

No schema migration, new domain event, backfill or parallel Investigation model is introduced. Rollback disables this GET/panel while retaining existing investigation links, immutable receipts and previous history/Place APIs. The integrated disposable fixture uses checked Investigation/link DDL, real existing writer/outbox and projector, and verifies opening/transition/replay, stale head/pins, current source withholding, actor/patient/organization and reused non-BYPASSRLS boundaries. Real source rights, clinical review, browser/staging, pilot and release authorization remain separate gates.

Integrated verification also exposed a preserved projector bug: the closed_at CASE expression inferred text rather than timestamptz. The authoritative transitionedAt branch now carries an explicit timestamptz cast. The real fixture checks nonterminal NULL, terminal inconclusive exact timestamp, and reopened active NULL, without changing allowed transitions or creating confirmed outcome credit.
