import {validateCaseHistoryRevisionEvent} from "./case-history-revisions.ts";
import {manifestFingerprint} from "./source-manifests.ts";
import type {
  EventProvenance,
  VerificationState,
} from "../../shared/schema.ts";
import type { DataEnvironment } from "../../shared/runtime.ts";
import type {
  ActionStatus,
  InvestigationState,
  SignalLifecycleState,
} from "../../shared/command.ts";
import { signalTransitionAllowed } from "../../shared/workflow-transitions.ts";
import {
  assertActionTransition,
  assertInvestigationTransition,
  isActionStatus,
  isInvestigationState,
} from "./transitions.ts";

export interface CanonicalProjectionEvent {
  eventId: string;
  tenantId: string;
  organizationId: string;
  dataEnvironment: DataEnvironment;
  streamId: string;
  streamSequence: number;
  eventType: string;
  actorId: string;
  occurredAt: Date;
  recordedAt: Date;
  provenance: EventProvenance;
  verification: VerificationState;
  confidence: number | null;
  payload: Record<string, unknown>;
}

export interface CanonicalProjectionState {
  facilities: Record<string, Record<string, unknown>>;
  patients: Record<string, Record<string, unknown>>;
  encounters: Record<string, Record<string, unknown>>;
  observations: Record<string, Record<string, unknown>>;
  diagnosisAssertions: Record<string, Record<string, unknown>>;
  cases: Record<string, Record<string, unknown>>;
  signals: Record<string, Record<string, unknown>>;
  investigations: Record<string, Record<string, unknown>>;
  hypotheses: Record<string, Record<string, unknown>>;
  contributions: Record<string, Record<string, unknown>>;
  decisions: Record<string, Record<string, unknown>>;
  outcomes: Record<string, Record<string, unknown>>;
  reanalysisRuns: Record<string, Record<string, unknown>>;
  actions: Record<string, Record<string, unknown>>;
  savedViews: Record<string, Record<string, unknown>>;
  subscriptions: Record<string, Record<string, unknown>>;
}

export function emptyCanonicalProjectionState(): CanonicalProjectionState {
  return {
    facilities: {},
    patients: {},
    encounters: {},
    observations: {},
    diagnosisAssertions: {},
    cases: {},
    signals: {},
    investigations: {},
    hypotheses: {},
    contributions: {},
    decisions: {},
    outcomes: {},
    reanalysisRuns: {},
    actions: {},
    savedViews: {},
    subscriptions: {},
  };
}

function requiredString(
  payload: Record<string, unknown>,
  key: string,
): string {
  const value = payload[key];
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`projection_payload_${key}_required`);
  }
  return value;
}

function assertSyntheticPayload(event: CanonicalProjectionEvent): void {
  if (event.payload.synthetic !== true) {
    throw new Error("canonical_v1_projection_requires_synthetic_event");
  }
  if (
    event.dataEnvironment === "production" ||
    event.dataEnvironment === "staging"
  ) {
    throw new Error("synthetic_projection_forbidden_in_production_like_environment");
  }
}

function assertStream(
  event: CanonicalProjectionEvent,
  aggregateType: string,
  idKey: string,
): string {
  const aggregateId = requiredString(event.payload, idKey);
  if (event.streamId !== `${aggregateType}:${aggregateId}`) {
    throw new Error("projection_stream_identity_mismatch");
  }
  return aggregateId;
}

function assertCreateEvent(
  event: CanonicalProjectionEvent,
  aggregateType: string,
  idKey: string,
): string {
  const aggregateId = assertStream(event, aggregateType, idKey);
  if (event.streamSequence !== 1) {
    throw new Error("projection_create_event_sequence_invalid");
  }
  return aggregateId;
}

function investigationState(value: unknown): InvestigationState {
  if (isInvestigationState(value)) return value;
  throw new Error("projection_investigation_state_invalid");
}

function actionStatus(value: unknown): ActionStatus {
  if (isActionStatus(value)) return value;
  throw new Error("projection_action_status_invalid");
}

function signalState(value: unknown): SignalLifecycleState {
  if (
    typeof value === "string" &&
    [
      "detected",
      "under_review",
      "watch",
      "probable_cluster",
      "verified_event",
      "active_response",
      "monitoring",
      "closed",
      "false_signal",
      "inconclusive",
    ].includes(value)
  ) {
    return value as SignalLifecycleState;
  }
  throw new Error("projection_signal_state_invalid");
}

function withProjectionMetadata(
  event: CanonicalProjectionEvent,
): Record<string, unknown> {
  return {
    ...event.payload,
    tenantId: event.tenantId,
    organizationId: event.organizationId,
    dataEnvironment: event.dataEnvironment,
    actorId: event.actorId,
    occurredAt: event.occurredAt.toISOString(),
    sourceEventId: event.eventId,
    projectionVersion: event.streamSequence,
    provenance: event.provenance,
    verification: event.verification,
    confidence: event.confidence,
  };
}

export function reduceCanonicalEvent(
  state: CanonicalProjectionState,
  event: CanonicalProjectionEvent,
): CanonicalProjectionState {
  if (!event.eventType.startsWith("atlas.command.")) return state;
  assertSyntheticPayload(event);
  const value = withProjectionMetadata(event);
  const next = {
    ...state,
    facilities: { ...state.facilities },
    patients: { ...state.patients },
    encounters: { ...state.encounters },
    observations: { ...state.observations },
    diagnosisAssertions: { ...state.diagnosisAssertions },
    cases: { ...state.cases },
    signals: { ...state.signals },
    investigations: { ...state.investigations },
    hypotheses: { ...state.hypotheses },
    contributions: { ...state.contributions },
    decisions: { ...state.decisions },
    outcomes: { ...state.outcomes },
    reanalysisRuns: { ...state.reanalysisRuns },
    actions: { ...state.actions },
    savedViews: { ...state.savedViews },
    subscriptions: { ...state.subscriptions },
  };
  switch (event.eventType) {
    case "atlas.command.facility.registered.v1": {
      const id = assertCreateEvent(event, "facility", "facilityId");
      if (next.facilities[id]) throw new Error("projection_facility_already_registered");
      next.facilities[id] = value;
      break;
    }
    case "atlas.command.patient.registered.v1": {
      const id = assertCreateEvent(event, "patient", "patientId");
      if (next.patients[id]) throw new Error("projection_patient_already_registered");
      next.patients[id] = value;
      break;
    }
    case "atlas.command.encounter.recorded.v1": {
      const id = assertCreateEvent(event, "encounter", "encounterId");
      if (next.encounters[id]) throw new Error("projection_encounter_already_recorded");
      next.encounters[id] = value;
      break;
    }
    case "atlas.command.observation.recorded.v1": {
      const id = assertCreateEvent(event, "observation", "observationId");
      if (next.observations[id]) throw new Error("projection_observation_already_recorded");
      next.observations[id] = value;
      break;
    }
    case "atlas.command.diagnosis.asserted.v1": {
      const id = assertCreateEvent(event, "diagnosis-assertion", "assertionId");
      if (next.diagnosisAssertions[id]) {
        throw new Error("projection_diagnosis_assertion_already_recorded");
      }
      next.diagnosisAssertions[id] = value;
      break;
    }
    case "atlas.command.case.history_revised.v1": {
      const p=validateCaseHistoryRevisionEvent(event),r=p.request,current=next.cases[r.caseId],capsule=current?.capsule as Record<string,unknown>|undefined;
      if(!current||current.subjectType!=="deidentified_subject"||current.patientId||current.sourceEventId!==r.prior.eventId||current.projectionVersion!==r.prior.sequence||manifestFingerprint(capsule?.structuredHistory)!==r.prior.historyHash)throw Error("case_history_revision_projection_conflict");
      next.cases[r.caseId]={...current,capsule:{...capsule,structuredHistory:r.history},sourceEventId:event.eventId,projectionVersion:event.streamSequence};
      break;
    }
    case "atlas.command.case.opened.v1": {
      const id = assertCreateEvent(event, "case", "caseId");
      if (next.cases[id]) throw new Error("projection_case_already_open");
      next.cases[id] = value;
      break;
    }
    case "atlas.command.signal.detected.v1": {
      const id = assertCreateEvent(event, "signal", "signalId");
      if (event.payload.lifecycleState !== "detected") {
        throw new Error("projection_signal_initial_state_invalid");
      }
      if (next.signals[id]) throw new Error("projection_signal_already_detected");
      next.signals[id] = value;
      break;
    }
    case "atlas.command.signal.transitioned.v1": {
      const id = assertStream(event, "signal", "signalId");
      const current = next.signals[id];
      if (!current) throw new Error("projection_signal_not_detected");
      if (event.streamSequence !== Number(current.projectionVersion) + 1) {
        throw new Error("projection_signal_sequence_invalid");
      }
      const currentState = signalState(current.lifecycleState);
      const previousState = signalState(event.payload.previousLifecycleState);
      const nextState = signalState(event.payload.lifecycleState);
      if (currentState !== previousState) {
        throw new Error("projection_signal_previous_state_mismatch");
      }
      if (!signalTransitionAllowed(currentState, nextState)) {
        throw new Error(
          `projection_invalid_signal_transition:${currentState}:${nextState}`,
        );
      }
      next.signals[id] = { ...current, ...value };
      break;
    }
    case "atlas.command.investigation.opened.v1": {
      const id = assertCreateEvent(event, "investigation", "investigationId");
      if (event.payload.state !== "open") {
        throw new Error("projection_investigation_initial_state_invalid");
      }
      if (next.investigations[id]) {
        throw new Error("projection_investigation_already_open");
      }
      next.investigations[id] = value;
      break;
    }
    case "atlas.command.investigation.transitioned.v1": {
      const id = assertStream(event, "investigation", "investigationId");
      const current = next.investigations[id];
      if (!current) {
        throw new Error("projection_investigation_not_open");
      }
      if (event.streamSequence !== Number(current.projectionVersion) + 1) {
        throw new Error("projection_investigation_sequence_invalid");
      }
      assertInvestigationTransition(
        investigationState(current.state),
        investigationState(event.payload.state),
      );
      next.investigations[id] = { ...current, ...value };
      break;
    }
    case "atlas.command.investigation.hypothesis.proposed.v1": {
      const id = assertCreateEvent(event, "hypothesis", "hypothesisId");
      if (next.hypotheses[id]) {
        throw new Error("projection_hypothesis_already_proposed");
      }
      next.hypotheses[id] = value;
      break;
    }
    case "atlas.command.investigation.contribution.added.v1": {
      const id = assertCreateEvent(event, "contribution", "contributionId");
      if (next.contributions[id]) {
        throw new Error("projection_contribution_already_added");
      }
      next.contributions[id] = {
        ...value,
        revealedAt: null,
      };
      break;
    }
    case "atlas.command.investigation.huddle.revealed.v1": {
      assertCreateEvent(event, "huddle-reveal", "revealGroupId");
      const investigationId = requiredString(
        event.payload,
        "investigationId",
      );
      const revealGroupId = requiredString(event.payload, "revealGroupId");
      let revealed = 0;
      for (const [id, contribution] of Object.entries(next.contributions)) {
        if (
          contribution.investigationId === investigationId &&
          contribution.revealGroupId === revealGroupId &&
          contribution.revealedAt === null
        ) {
          next.contributions[id] = {
            ...contribution,
            revealedAt: event.payload.revealedAt,
          };
          revealed += 1;
        }
      }
      if (revealed === 0) {
        throw new Error("projection_huddle_reveal_group_empty");
      }
      break;
    }
    case "atlas.command.investigation.decision.recorded.v1": {
      const id = assertCreateEvent(event, "decision", "decisionId");
      if (next.decisions[id]) {
        throw new Error("projection_decision_already_recorded");
      }
      next.decisions[id] = value;
      break;
    }
    case "atlas.command.investigation.outcome.confirmed.v1": {
      const id = assertCreateEvent(event, "outcome", "outcomeId");
      if (next.outcomes[id]) {
        throw new Error("projection_outcome_already_confirmed");
      }
      next.outcomes[id] = value;
      break;
    }
    case "atlas.command.cold_case_reanalysis.triggered.v1": {
      const id = assertCreateEvent(event, "reanalysis", "reanalysisId");
      if (next.reanalysisRuns[id]) {
        throw new Error("projection_reanalysis_already_triggered");
      }
      next.reanalysisRuns[id] = value;
      break;
    }
    case "atlas.command.action.assigned.v1": {
      const id = assertCreateEvent(event, "action", "actionId");
      if (next.actions[id]) throw new Error("projection_action_already_assigned");
      next.actions[id] = {
        ...value,
        status: "assigned",
      };
      break;
    }
    case "atlas.command.action.transitioned.v1": {
      const id = assertStream(event, "action", "actionId");
      const current = next.actions[id];
      if (!current) throw new Error("projection_action_not_assigned");
      if (event.streamSequence !== Number(current.projectionVersion) + 1) {
        throw new Error("projection_action_sequence_invalid");
      }
      assertActionTransition(
        actionStatus(current.status),
        actionStatus(event.payload.status),
      );
      next.actions[id] = { ...current, ...value };
      break;
    }
    case "atlas.command.saved_view.created.v1": {
      const id = assertCreateEvent(event, "saved-view", "savedViewId");
      if (next.savedViews[id]) throw new Error("projection_saved_view_already_created");
      next.savedViews[id] = value;
      break;
    }
    case "atlas.command.subscription.created.v1": {
      const id = assertCreateEvent(event, "subscription", "subscriptionId");
      if (next.subscriptions[id]) {
        throw new Error("projection_subscription_already_created");
      }
      next.subscriptions[id] = value;
      break;
    }
    default:
      throw new Error(`unsupported_command_event_type:${event.eventType}`);
  }
  return next;
}
