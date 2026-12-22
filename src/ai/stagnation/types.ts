/** Round-local, observation-only tactical stagnation state. Times are simulated milliseconds. */
export type StagnationKind = 'normal' | 'suspected' | 'static' | 'dynamic' | 'strategic';
export interface StagnationSample {
  now: number; x: number; y: number; enemyX: number; enemyY: number;
  health: number; enemyHealth?: number; ownThreat: boolean; enemyThreat: boolean;
  distance: number; waiting: boolean;
}
export interface StagnationMemory {
  last: StagnationSample;
  lastContactAt: number;
  lastProgressAt: number;
  bestDistance: number;
  motionAt: number;
  motionX: number; motionY: number; enemyMotionX: number; enemyMotionY: number;
  ownThreatAt: number; enemyThreatAt: number;
  ageMs: number; kind: StagnationKind;
  count: number; totalMs: number; staticMs: number; dynamicMs: number; strategicMs: number;
  longestMs: number; episodeMs: number;
  attempts: number; resolved: number;
  /** Applied inputs are measured separately from selected intentions. */
  appliedAttempts?: number;
  appliedResolved?: number;
  appliedAt?: number;
  pendingAttempt?: { selectedAt: number; movement: [boolean, boolean, boolean, boolean] };
  proposals?: number;
  pressure?: number;
  attemptAt?: number;
  target?: { x: number; y: number };
  targetUntil?: number;
  targetAttempted?: boolean;
  retryAt?: number;
}
export const SUSPECT_MS = 1500;
export const CONFIRM_MS = 3000;
export const DEEP_MS = 5000;
export const SAMPLE_MS = 200;
export const ATTEMPT_MS = 1200;
