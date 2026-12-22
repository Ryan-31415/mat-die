import type { KeyboardState } from '@/engine/input';
import { CONFIRM_MS, SAMPLE_MS, SUSPECT_MS, ATTEMPT_MS, type StagnationMemory, type StagnationSample } from './types';

const distance = (x: number, y: number, a: number, b: number) => Math.hypot(x - a, y - b);
const confirmed = (kind: StagnationMemory['kind']) => kind === 'static' || kind === 'dynamic';

export function createStagnation(sample: StagnationSample): StagnationMemory {
  return {
    last: sample, lastContactAt: sample.now, lastProgressAt: sample.now, bestDistance: sample.distance,
    motionAt: sample.now, motionX: sample.x, motionY: sample.y,
    enemyMotionX: sample.enemyX, enemyMotionY: sample.enemyY,
    ownThreatAt: sample.ownThreat ? sample.now : -Infinity,
    enemyThreatAt: sample.enemyThreat ? sample.now : -Infinity,
    ageMs: 0, kind: 'normal', count: 0, totalMs: 0, staticMs: 0, dynamicMs: 0,
    strategicMs: 0, longestMs: 0, episodeMs: 0, attempts: 0, resolved: 0, appliedAttempts: 0, appliedResolved: 0,
  };
}

/** Pure transition. HP change with recent observed offensive activity is a
 * contact proxy, not authoritative damage attribution. Environment-only HP
 * changes without offensive evidence do not reset it. No raw engine state. */
export function trackStagnation(previous: StagnationMemory | undefined, sample: StagnationSample): StagnationMemory {
  if (!previous || sample.now < previous.last.now) return createStagnation(sample);
  if (sample.now === previous.last.now) return previous;
  const next = { ...previous, last: sample };
  const dt = sample.now - previous.last.now;
  if (sample.ownThreat) next.ownThreatAt = sample.now;
  if (sample.enemyThreat) next.enemyThreatAt = sample.now;
  const dealt = sample.enemyHealth !== undefined && previous.last.enemyHealth !== undefined &&
    sample.enemyHealth < previous.last.enemyHealth && sample.now - next.ownThreatAt < 1500;
  const received = sample.health < previous.last.health && sample.now - next.enemyThreatAt < 1500;
  if (dealt || received) {
    if (next.attemptAt !== undefined && sample.now >= next.attemptAt && sample.now - next.attemptAt <= ATTEMPT_MS) next.resolved++;
    next.attemptAt = undefined;
    next.pendingAttempt = undefined;
    if (next.appliedAt !== undefined && sample.now >= next.appliedAt) {
      if (sample.now - next.appliedAt <= ATTEMPT_MS) next.appliedResolved = (next.appliedResolved ?? 0) + 1;
      next.appliedAt = undefined;
    }
    next.target = undefined; next.targetUntil = undefined; next.targetAttempted = undefined; next.retryAt = undefined;
    next.lastContactAt = sample.now; next.lastProgressAt = sample.now;
    next.bestDistance = sample.distance;
  } else if (sample.distance < next.bestDistance - 45) {
    // Credit unique approach progress only; oscillating or continuously
    // changing navigation goals cannot indefinitely reset the contact clock.
    next.bestDistance = sample.distance;
    next.lastProgressAt = Math.min(sample.now, next.lastContactAt + 1500);
  }
  const motion = distance(sample.x, sample.y, next.motionX, next.motionY) >= 12 ||
    distance(sample.enemyX, sample.enemyY, next.enemyMotionX, next.enemyMotionY) >= 12;
  if (motion) {
    next.motionAt = sample.now; next.motionX = sample.x; next.motionY = sample.y;
    next.enemyMotionX = sample.enemyX; next.enemyMotionY = sample.enemyY;
  }
  if (next.attemptAt !== undefined && sample.now - next.attemptAt > ATTEMPT_MS) next.attemptAt = undefined;
  if (next.appliedAt !== undefined && sample.now - next.appliedAt > ATTEMPT_MS) next.appliedAt = undefined;
  next.ageMs = sample.now - Math.max(next.lastContactAt, next.lastProgressAt);
  next.kind = next.ageMs < SUSPECT_MS ? 'normal' : sample.waiting ? 'strategic'
    : next.ageMs < CONFIRM_MS ? 'suspected' : sample.now - next.motionAt >= SAMPLE_MS * 3 ? 'static' : 'dynamic';
  if (next.kind === 'strategic') next.strategicMs += dt;
  if (confirmed(next.kind)) {
    if (!confirmed(previous.kind)) { next.count++; next.episodeMs = 0; }
    const active = Math.min(dt, Math.max(0, next.ageMs - CONFIRM_MS));
    next.episodeMs += active; next.totalMs += active;
    if (next.kind === 'static') next.staticMs += active; else next.dynamicMs += active;
    next.longestMs = Math.max(next.longestMs, next.episodeMs);
  } else next.episodeMs = 0;
  return next;
}

/** Observe the movement keys actually emitted by the difficulty controller.
 * This is input application, not proof of physical displacement or causation. */
export function movementKeys(keys: KeyboardState, side: 1 | 2): [boolean, boolean, boolean, boolean] {
  return side === 1 ? [keys.a, keys.d, keys.w, keys.s] : [keys.arrowLeft, keys.arrowRight, keys.arrowUp, keys.arrowDown];
}
export function confirmStagnationInput(memory: StagnationMemory, keys: KeyboardState, side: 1 | 2, now: number): StagnationMemory {
  const pending = memory.pendingAttempt;
  if (!pending || now < pending.selectedAt) return memory;
  if (now - pending.selectedAt > ATTEMPT_MS) return { ...memory, pendingAttempt: undefined };
  if (!movementKeys(keys, side).every((key, i) => key === pending.movement[i])) return memory;
  return { ...memory, pendingAttempt: undefined, appliedAt: now, appliedAttempts: (memory.appliedAttempts ?? 0) + 1 };
}
