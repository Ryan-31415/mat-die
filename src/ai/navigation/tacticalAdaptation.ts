import type { Observation } from '@/ai/difficulty/learning';
import type { AIParameters } from '@/types/ai';

export interface TacticalAdaptation {
  sampledAt: number;
  selfHealth: number;
  enemyHealth: number;
  holdUntil: number;
  retryAt: number;
  mode?: 'hold-height' | 'reposition';
  position?: { x: number; y: number; platformId: string };
}

export const advancedTactics = (p: AIParameters) =>
  p.character >= 100 && p.prediction >= 100 && p.learning >= 75;

/** Uses only matured, continuous opponent observations. Small changes and
 * disabled/teleported samples must not count as deliberate oscillation. */
export function verticalReversals(samples: readonly Observation[], now: number): number {
  let anchor: Observation | undefined, last: Observation | undefined;
  let direction = 0, reversals = 0;
  let first = samples.length;
  while (first > 0 && samples[first - 1].time >= now - 1600) first--;
  for (let i = first; i < samples.length; i++) {
    const sample = samples[i];
    if (sample.time > now) continue;
    if (sample.disabled || last && (sample.time - last.time > 250 || sample.time <= last.time ||
      Math.abs(sample.y - last.y) > 100)) {
      anchor = undefined; direction = 0; reversals = 0; last = undefined;
      if (sample.disabled) continue;
    }
    last = sample;
    if (!anchor) { anchor = sample; continue; }
    const dy = sample.y - anchor.y;
    if (Math.abs(dy) < 16) continue;
    const next = Math.sign(dy);
    if (direction && next !== direction) reversals++;
    direction = next;
    anchor = sample;
  }
  return reversals;
}

/** Short, bounded changes of position; never indefinitely wait for a pattern.
 * Health is a net-health proxy, not attributed damage. Only the caller may
 * enable it on maps where environmental damage cannot contaminate it. */
export function updateTacticalAdaptation(previous: TacticalAdaptation | undefined,
  now: number, selfHealth: number, enemyHealth: number, repetitive: boolean,
  allowHealthSignal: boolean, eligible: boolean): TacticalAdaptation {
  const initial = { sampledAt: now, selfHealth, enemyHealth, holdUntil: 0, retryAt: 0 };
  if (!eligible || !previous || now < previous.sampledAt) return initial;
  let next = { ...previous };
  const losing = allowHealthSignal && now - previous.sampledAt >= 1500 &&
    previous.selfHealth - selfHealth - (previous.enemyHealth - enemyHealth) >= 5;
  if (now - previous.sampledAt >= 1500)
    next = { ...next, sampledAt: now, selfHealth, enemyHealth };
  if (now >= next.holdUntil) { delete next.mode; delete next.position; }
  if (now >= next.retryAt && (losing || repetitive)) {
    next.mode = losing ? 'reposition' : 'hold-height';
    delete next.position;
    next.holdUntil = now + 500;
    next.retryAt = now + 1400;
  }
  return next;
}

export function uncertainShotWeight(reversals: number, timeMs: number): number {
  return 1 - Math.min(0.45, Math.max(0, reversals - 1) * 0.09 * Math.min(1, Math.max(0, timeMs) / 500));
}

/** Facing is derived from the predicted physical action, not a free aim input. */
export function saferFacingCandidate<T extends { risk: number; score: number }>(
  current: T, candidates: readonly T[], facesTarget: (candidate: T) => boolean,
): T {
  if (facesTarget(current)) return current;
  return candidates.reduce((best, candidate) =>
    facesTarget(candidate) && candidate.risk <= current.risk + 1e-6 &&
      (!facesTarget(best) || candidate.score < best.score) ? candidate : best, current);
}
