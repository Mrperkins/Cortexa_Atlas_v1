import type { SignalLifecycleState } from "./command.ts";

const SIGNAL_TRANSITIONS: Record<
  SignalLifecycleState,
  readonly SignalLifecycleState[]
> = {
  detected: ["under_review", "false_signal", "inconclusive"],
  under_review: ["watch", "probable_cluster", "false_signal", "inconclusive"],
  watch: ["under_review", "probable_cluster", "monitoring", "closed", "false_signal"],
  probable_cluster: ["verified_event", "watch", "false_signal", "inconclusive"],
  verified_event: ["active_response", "monitoring", "closed"],
  active_response: ["monitoring", "closed"],
  monitoring: ["active_response", "closed"],
  closed: [],
  false_signal: [],
  inconclusive: ["under_review", "closed"],
};

export function signalTransitionAllowed(
  current: SignalLifecycleState,
  next: SignalLifecycleState,
): boolean {
  return SIGNAL_TRANSITIONS[current].includes(next);
}

export function signalOutcomeTransitionPath(
  current: SignalLifecycleState,
  certainty: string,
): SignalLifecycleState[] {
  const target: SignalLifecycleState =
    certainty === "false_signal"
      ? "false_signal"
      : certainty === "inconclusive"
        ? "inconclusive"
        : ["possible", "probable"].includes(certainty)
          ? "probable_cluster"
          : "verified_event";
  if (current === target) return [];
  if (
    target === "verified_event" &&
    ["active_response", "monitoring", "closed"].includes(current)
  ) {
    return [];
  }
  if (
    target === "probable_cluster" &&
    ["verified_event", "active_response", "monitoring", "closed"].includes(current)
  ) {
    return [];
  }
  const preferredPaths: Partial<
    Record<
      SignalLifecycleState,
      Partial<Record<SignalLifecycleState, SignalLifecycleState[]>>
    >
  > = {
    false_signal: {
      detected: ["false_signal"],
      under_review: ["false_signal"],
      watch: ["false_signal"],
      probable_cluster: ["false_signal"],
    },
    inconclusive: {
      detected: ["inconclusive"],
      under_review: ["inconclusive"],
      watch: ["under_review", "inconclusive"],
      probable_cluster: ["inconclusive"],
    },
    probable_cluster: {
      detected: ["under_review", "probable_cluster"],
      under_review: ["probable_cluster"],
      watch: ["probable_cluster"],
    },
    verified_event: {
      detected: ["under_review", "probable_cluster", "verified_event"],
      under_review: ["probable_cluster", "verified_event"],
      watch: ["probable_cluster", "verified_event"],
      probable_cluster: ["verified_event"],
    },
  };
  const path = preferredPaths[target]?.[current];
  if (!path) {
    throw new Error(`signal_outcome_transition_not_allowed:${current}:${target}`);
  }
  let previous = current;
  for (const next of path) {
    if (!signalTransitionAllowed(previous, next)) {
      throw new Error(`signal_outcome_transition_path_invalid:${previous}:${next}`);
    }
    previous = next;
  }
  return path;
}
