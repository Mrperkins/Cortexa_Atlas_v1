import type {
  ActionStatus,
  InvestigationState,
} from "../../shared/command.ts";

const INVESTIGATION_TRANSITIONS: Record<
  InvestigationState,
  readonly InvestigationState[]
> = {
  open: ["triage", "active", "closed"],
  triage: ["active", "awaiting_information", "monitoring", "closed", "inconclusive"],
  active: ["awaiting_information", "monitoring", "resolved", "closed", "inconclusive"],
  awaiting_information: ["active", "monitoring", "closed", "inconclusive"],
  monitoring: ["active", "resolved", "closed", "inconclusive"],
  resolved: ["active", "closed"],
  closed: [],
  inconclusive: ["active", "closed"],
};

const ACTION_TRANSITIONS: Record<ActionStatus, readonly ActionStatus[]> = {
  draft: ["assigned", "cancelled"],
  assigned: ["in_progress", "blocked", "completed", "cancelled"],
  in_progress: ["blocked", "completed", "cancelled"],
  blocked: ["in_progress", "cancelled"],
  completed: [],
  cancelled: [],
};

export function investigationTransitionAllowed(
  current: InvestigationState,
  next: InvestigationState,
): boolean {
  return INVESTIGATION_TRANSITIONS[current].includes(next);
}

export function isInvestigationState(
  value: unknown,
): value is InvestigationState {
  return typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(INVESTIGATION_TRANSITIONS, value);
}

export function actionTransitionAllowed(
  current: ActionStatus,
  next: ActionStatus,
): boolean {
  return ACTION_TRANSITIONS[current].includes(next);
}

export function isActionStatus(value: unknown): value is ActionStatus {
  return typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(ACTION_TRANSITIONS, value);
}

export function assertInvestigationTransition(
  current: InvestigationState,
  next: InvestigationState,
): void {
  if (!investigationTransitionAllowed(current, next)) {
    throw new Error(`invalid_investigation_transition:${current}:${next}`);
  }
}

export function assertActionTransition(
  current: ActionStatus,
  next: ActionStatus,
): void {
  if (!actionTransitionAllowed(current, next)) {
    throw new Error(`invalid_action_transition:${current}:${next}`);
  }
}
