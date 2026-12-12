import type { HackerSwapDecision } from '@/hooks/ai/combat';

/** Evaluation-only sidecar; none of these counters are supplied to AI. */
export function createHackerSwapTrace() {
  return { observations: 0, guardReached: 0, legacyGuardReached: 0, overlapChanged: 0,
    guardDecisionChanged: 0, releasedRejection: 0, addedRejection: 0,
    contacts: {} as Record<string, number>, penetratingFirstContacts: 0,
    actual: { observedAttacks: 0, swapMissiles: 0, confirmedSwaps: 0, swapOutcomeUnknown: 0,
      measuredDamage: 0, damageUnknown: 0, measuredHazardContacts: 0, hazardOutcomeUnknown: 0 } };
}
export type HackerSwapTrace = ReturnType<typeof createHackerSwapTrace>;
export function recordHackerSwapDecision(trace: HackerSwapTrace, decision: HackerSwapDecision) {
  trace.observations++;
  trace.guardReached += Number(decision.guardReached);
  trace.legacyGuardReached += Number(decision.legacyGuardReached);
  trace.overlapChanged += Number(decision.swapBeforeMovement !== decision.swapAtLaunch);
  trace.guardDecisionChanged += Number(decision.legacyAttack !== decision.attackAfterGuard);
  trace.releasedRejection += Number(!decision.legacyAttack && decision.attackAfterGuard);
  trace.addedRejection += Number(decision.legacyAttack && !decision.attackAfterGuard);
  const kind = decision.contact?.kind ?? 'unmeasured';
  trace.contacts[kind] = (trace.contacts[kind] ?? 0) + 1;
  trace.penetratingFirstContacts += Number(decision.contact?.piercing ?? false);
}
/** Call only with an externally observed attack outcome; missing data stays unknown.
 * The future combat runner must correlate action/projectile IDs before calling.
 */
export function recordHackerSwapOutcome(trace: HackerSwapTrace, outcome: {
  swapMissile: boolean; swapped?: boolean; damage?: number; hazardContact?: boolean;
}) {
  trace.actual.observedAttacks++;
  trace.actual.swapMissiles += Number(outcome.swapMissile);
  if (outcome.swapped === undefined) trace.actual.swapOutcomeUnknown++;
  else trace.actual.confirmedSwaps += Number(outcome.swapped);
  if (outcome.damage === undefined) trace.actual.damageUnknown++;
  else trace.actual.measuredDamage += outcome.damage;
  if (outcome.hazardContact === undefined) trace.actual.hazardOutcomeUnknown++;
  else trace.actual.measuredHazardContacts += Number(outcome.hazardContact);
}
