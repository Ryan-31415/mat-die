// Per-controller behavioral quality counters, derived from the difficulty
// runtime memory during headless matches. No engine changes are involved.

const ALL_KEYS_FALSE = keys => !keys.a && !keys.d && !keys.w && !keys.s && !keys.f && !keys.g && !keys.h
  && !keys.arrowLeft && !keys.arrowRight && !keys.arrowUp && !keys.arrowDown && !keys.enter && !keys.shift && !keys.backslash;

export function createBehaviorTracker() {
  return {
    ticks: 0, idleTicks: 0, longestIdleTicks: 0, currentIdleTicks: 0,
    decisions: 0, observations: 0,
    goalChanges: 0, strategyChanges: 0, goalRepeats: 0,
    maxProgressStallMs: 0, stalledDecisions: 0,
    failedJumps: 0,
    lastGoalSignature: null, lastStrategy: null, lastFailedJumps: 0, seenGoalSignatures: new Set(),
  };
}

/** Feed one controller tick: the difficulty runtime state after stepDifficulty. */
export function recordBehavior(tracker, state, keys, now) {
  if (!tracker) return;
  tracker.ticks++;
  if (keys && ALL_KEYS_FALSE(keys)) {
    tracker.idleTicks++;
    tracker.currentIdleTicks++;
    tracker.longestIdleTicks = Math.max(tracker.longestIdleTicks, tracker.currentIdleTicks);
  } else tracker.currentIdleTicks = 0;
  const madeDecision = state.decisionsMade > tracker.decisions;
  tracker.decisions = state.decisionsMade;
  tracker.observations = state.observationsTaken;
  const memory = state.memory;
  if (!memory) return;
  if (tracker.lastGoalSignature !== null) {
    if (memory.goalSignature !== tracker.lastGoalSignature) {
      tracker.goalChanges++;
      if (tracker.seenGoalSignatures.has(memory.goalSignature)) tracker.goalRepeats++;
      tracker.seenGoalSignatures.add(memory.goalSignature);
    }
    if (memory.strategy !== tracker.lastStrategy) tracker.strategyChanges++;
  }
  tracker.lastGoalSignature = memory.goalSignature;
  tracker.lastStrategy = memory.strategy;
  const stall = Math.max(0, now - (memory.progressAt ?? now));
  tracker.maxProgressStallMs = Math.max(tracker.maxProgressStallMs, stall);
  if (madeDecision && stall > 1500) tracker.stalledDecisions++;
  const failedJumps = memory.failedJumps ?? 0;
  tracker.failedJumps += Math.max(0, failedJumps - tracker.lastFailedJumps);
  tracker.lastFailedJumps = failedJumps;
}

export function behaviorSummary(tracker) {
  if (!tracker || !tracker.ticks) return null;
  return {
    ticks: tracker.ticks,
    idleTicks: tracker.idleTicks,
    idleRate: tracker.idleTicks / tracker.ticks,
    longestIdleTicks: tracker.longestIdleTicks,
    decisions: tracker.decisions,
    observations: tracker.observations,
    goalChanges: tracker.goalChanges,
    goalRepeats: tracker.goalRepeats,
    strategyChanges: tracker.strategyChanges,
    maxProgressStallMs: Math.round(tracker.maxProgressStallMs),
    stalledDecisions: tracker.stalledDecisions,
    failedJumps: tracker.failedJumps,
  };
}
