import type { contactSnapshot, DamageEvidence } from './contact';
import type { Point } from '@/ai/navigation/navigation';
import type { Strategy } from '@/ai/difficulty/state';
import { CONFIRM_MS, SAMPLE_MS, SUSPECT_MS } from './types';

export type FailureKind = 'static' | 'oscillation' | 'approach' | 'retreat' | 'attack' | 'missed-opportunity' | 'pressure' | 'repeated-hit' | 'losing-exchange';

export interface FailureSample extends Point {
  now: number;
  distance: number;
  platform?: string;
  health: number;
  enemyHealth?: number;
  mana: number;
  cooldown: number;
  strategy: Strategy;
  waiting: boolean;
  constrained: boolean;
  exposed: boolean;
  world?: ReturnType<typeof contactSnapshot>;
  damage?: DamageEvidence;
  ongoingDamage?: boolean;
  enemyDamage?: DamageEvidence;
  received?: number;
  dealt?: number;
  uncertainDealt?: number;
  value?: PositionValue;
  ownAttack: boolean;
  ownPayload: boolean;
  enemyControlled: boolean;
  opportunity: boolean;
  overdueJump: boolean;
  outOfRange: boolean;
  stationary: boolean;
  contactAt: number;
}

export interface PositionValue {
  risk: number;
  incoming: number;
  outgoing: number;
  attack: boolean;
}

export interface FailurePlan {
  mode: 'move' | 'recheck';
  goal: Point;
}

interface Trial extends FailurePlan {
  kind: FailureKind;
  strength: number;
  until: number;
  selectedAt: number;
  appliedAt?: number;
  movement: readonly boolean[];
  sample: FailureSample;
}

export interface FailureMemory {
  last: FailureSample;
  samples: readonly FailureSample[];
  hits: readonly number[];
  possibleHits?: readonly number[];
  pressureUntil?: number;
  misses: readonly number[];
  lastHit: number;
  readySince: number;
  attack?: { at: number; hp: number };
  kind?: FailureKind;
  strength: number;
  trial?: Trial;
  retryAt: number;
  rejected: readonly (FailurePlan & { until: number; applied: boolean })[];
  outcome?: 'improved' | 'expired' | 'interrupted' | 'unapplied';
}

const recent = (values: readonly number[], now: number) =>
  !values.length || now - values[0] <= 3600 ? values : values.filter(t => now - t <= 3600);
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export function rejectedPlan(state: FailureMemory, plan: FailurePlan, source: 'tactical' | 'legacy' = 'tactical') {
  // A vetoed forecast has not tested nearby, shorter routes. Only a failed
  // input already sent to the engine should exclude them from both policies.
  return state.rejected.some(entry => entry.mode === plan.mode && entry.until > state.last.now &&
    (source === 'tactical' || entry.applied) &&
    (plan.mode === 'recheck' || distance(entry.goal, plan.goal) < 45));
}

export function rejectPlan(rejected: FailureMemory['rejected'], plan: FailurePlan, until: number, applied: boolean) {
  return [...rejected, { mode: plan.mode, goal: plan.goal, until, applied }].slice(-3);
}

/** Only receives matured observations. Contact hints are deliberately conservative. */
export function trackFailure(previous: FailureMemory | undefined, s: FailureSample, cycleMs: number): FailureMemory {
  if (!previous || s.now < previous.last.now) {
    const { world: _world, ...sample } = s;
    return { last: s, samples: [sample], hits: [], misses: [], lastHit: -Infinity, readySince: s.now,
      strength: 0, retryAt: 0, rejected: [] };
  }
  const last = previous.last;
  if (s.now <= last.now) return previous;
  s = { ...s, received: (previous.last.received ?? 0) + (s.damage?.opponent ?? 0),
    dealt: (previous.last.dealt ?? 0) + (s.enemyDamage?.opponent ?? 0),
    uncertainDealt: (previous.last.uncertainDealt ?? 0) + (s.enemyDamage?.unknown ?? 0) };
  const { world: _world, ...sample } = s;
  const samples = s.now - previous.samples[previous.samples.length - 1].now >= SAMPLE_MS
    ? [...previous.samples.filter(p => s.now - p.now <= 6000), sample].slice(-30) : previous.samples;
  let hits = recent(previous.hits, s.now);
  let possibleHits = recent(previous.possibleHits ?? [], s.now);
  let misses = recent(previous.misses, s.now);
  let lastHit = previous.lastHit;
  const loss = s.health < last.health;
  if (s.damage && !s.damage.periodic && s.damage.opponent > 0) {
    if (s.now - lastHit >= 350) hits = [...hits, s.now];
    lastHit = s.now;
  }
  // Ambiguous impacts may trigger a safety comparison, never an exchange score.
  if (s.damage?.possibleOpponent && s.now - (possibleHits.at(-1) ?? -Infinity) >= 350) {
    possibleHits = [...possibleHits, s.now];
  }
  // A status ending doesn't erase recent damage. Anchor pressure to an
  // observed impact, never refresh it on each periodic tick.
  const pressureUntil = s.ongoingDamage && s.damage?.attack && s.damage.opponent > 0
    ? s.now + 3600 : previous.pressureUntil;
  const gain = !s.enemyDamage?.periodic && (s.enemyDamage?.opponent ?? 0) > 0;
  const effective = (gain || s.enemyControlled && !last.enemyControlled) && (s.ownPayload || last.ownPayload);
  const readySince = s.constrained || s.waiting || s.ownAttack || s.cooldown > 0 || s.now - last.now > 500
    ? s.now : previous.readySince;
  let attack = previous.attack;
  if (effective) {
    misses = [];
    attack = undefined;
  } else if (attack && s.now - attack.at >= Math.max(600, cycleMs) && !s.ownPayload) {
    if (!s.waiting && !s.exposed && s.enemyHealth !== undefined && s.enemyHealth === attack.hp) misses = [...misses, s.now];
    attack = undefined;
  } else if (attack && s.now - attack.at >= 2500) {
    attack = undefined;
  }
  if (!attack && s.ownAttack && s.cooldown > last.cooldown && !s.waiting && s.enemyHealth !== undefined && !effective) {
    attack = { at: s.now, hp: s.enemyHealth };
  }

  const span = Math.max(SUSPECT_MS, cycleMs * 2);
  const window = samples.filter(p => s.now - p.now <= span + 400);
  const anchor = window[0];
  const duration = s.now - anchor.now;
  let travel = 0, reversals = 0, direction = 0;
  let earlierPlatform: string | undefined, platform: string | undefined, platformReturns = 0;
  const continuous = !s.constrained && window.every((p, i) => !p.constrained &&
    (i === 0 || p.now - window[i - 1].now <= 500 && distance(p, window[i - 1]) < 160));
  if (continuous && duration >= span) {
    for (let i = 1; i < window.length; i++) {
      const landing = window[i].platform;
      if (landing && landing !== platform) {
        if (landing === earlierPlatform) platformReturns++;
        earlierPlatform = platform;
        platform = landing;
      }
      const dx = window[i].x - window[i - 1].x;
      travel += distance(window[i], window[i - 1]);
      if (Math.abs(dx) < 12) continue;
      if (direction && Math.sign(dx) !== direction) reversals++;
      direction = Math.sign(dx);
    }
  }
  const stalled = duration >= span && s.now - s.contactAt >= span && continuous;
  // A launch predicted somewhere on a path isn't an opportunity missed now.
  // Require consecutive ready observations, including after a protected wait.
  const ready = s.now - readySince >= 2 * SAMPLE_MS;
  const idle = stalled && ready && s.now - s.contactAt >= CONFIRM_MS;
  const latest = samples[samples.length - 1];
  const preceding = samples[samples.length - 2];
  const positionalProgress = preceding !== undefined && distance(anchor, latest) >= 12 &&
    positionImproved(anchor.value, latest.value) && positionImproved(anchor.value, preceding.value);
  const closing = anchor.distance - s.distance >= 24;
  const approach = s.strategy === 'approach' && window.every(p => p.strategy === 'approach');
  const retreat = s.strategy === 'kite' && window.every(p => p.strategy === 'kite');
  const incoming = s.received! - (anchor.received ?? 0);
  const outgoing = anchor.enemyHealth === undefined || s.enemyHealth === undefined ? undefined
    : s.dealt! - (anchor.dealt ?? 0) + s.uncertainDealt! - (anchor.uncertainDealt ?? 0);
  const persistentLoss = (pressureUntil ?? 0) > s.now && hits.length > 0 && s.now - lastHit >= 350 &&
    window.some(p => p.damage?.periodic || p.ongoingDamage && p.health < anchor.health);
  const precaution = hits.length < 2 && (hits.length + possibleHits.length >= 2 || persistentLoss) &&
    anchor.health - s.health >= 0.02 && anchor.health - s.health > (outgoing ?? 0) && !s.waiting && !s.constrained;
  const kind: FailureKind | undefined =
    !s.constrained && hits.length >= 2 && incoming >= 0.02 && outgoing !== undefined && incoming > outgoing + 0.02 ? 'losing-exchange'
    : !s.constrained && hits.length >= 2 && incoming >= 0.02 && incoming > (outgoing ?? 0) ? 'repeated-hit'
    : precaution ? 'pressure'
    : s.waiting || s.constrained ? undefined
    : misses.length >= 2 ? 'attack'
    : stalled && ready && s.overdueJump && !s.outOfRange ? 'missed-opportunity'
    : stalled && !positionalProgress && retreat && (s.exposed && s.distance - anchor.distance < 24 ||
        idle && s.outOfRange && !closing) ? 'retreat'
    : stalled && !closing && (reversals >= 3 || platformReturns >= 2) && travel >= 60 &&
        distance(anchor, s) <= travel * 0.35 ? 'oscillation'
    : stalled && approach && !closing && !positionalProgress ? 'approach'
    : idle && !closing && !positionalProgress && !s.ownPayload && window.filter(p => p.opportunity).length >= 3 ? 'missed-opportunity'
    : idle && !closing && s.stationary && distance(anchor, s) < 12 ? 'static'
    : undefined;
  const strength = kind ? Math.min(1, 0.45 + Math.max(0, s.now - s.contactAt - span) / 6000 +
    Math.max(0, Math.max(hits.length, misses.length) - 2) * 0.15) : 0;
  let { trial, retryAt, outcome } = previous;
  if (s.now >= retryAt) outcome = undefined;
  let rejected = previous.rejected;
  if (rejected.some(item => item.until <= s.now)) rejected = rejected.filter(item => item.until > s.now);
  if (trial) {
    const applied = trial.appliedAt !== undefined && s.now >= trial.appliedAt;
    const positioning = applied && trial.mode === 'move' && trial.appliedAt !== undefined &&
      latest.now - trial.appliedAt >= 400 && preceding !== undefined && preceding.now >= trial.appliedAt &&
      distance(trial.sample, latest) >= 12 && positionImproved(trial.sample.value, latest.value) &&
      positionImproved(trial.sample.value, preceding.value);
    const improved = applied && !loss && (effective || positioning || (trial.kind === 'repeated-hit' || trial.kind === 'losing-exchange' ||
        trial.kind === 'retreat' && trial.sample.exposed)
      && s.now - trial.appliedAt! >= 600 && !s.exposed && !loss && distance(s, trial.sample) >= 24);
    const interrupted = s.constrained || (loss && !s.damage?.periodic) || s.waiting && trial.mode === 'move';
    if (improved || interrupted || s.now >= trial.until) {
      outcome = improved ? 'improved' : interrupted ? 'interrupted' : applied ? 'expired' : 'unapplied';
      if (outcome === 'expired') rejected = rejectPlan(rejected, trial, s.now + CONFIRM_MS, true);
      trial = undefined;
      retryAt = s.now + (improved ? 600 : 1200);
    }
  }
  return { last: s, samples, hits, possibleHits, pressureUntil, misses, lastHit, readySince, attack, kind, strength, trial, retryAt, rejected, outcome };
}

function positionImproved(before?: PositionValue, after?: PositionValue) {
  if (!before || !after || after.risk >= 35 || after.incoming > before.incoming + 0.01) return false;
  const attackImproved = after.attack && !before.attack && after.outgoing > before.outgoing + 1;
  const safer = after.risk <= before.risk - 2 || after.incoming <= before.incoming - 1;
  return attackImproved || safer && after.outgoing + 1 >= before.outgoing;
}

/** Record the ordinary plan's value at the observed location. No additional forecast. */
export function recordFailureValue(state: FailureMemory, value: PositionValue): FailureMemory {
  const last = { ...state.last, value };
  const samples = state.samples[state.samples.length - 1].now === last.now
    ? [...state.samples.slice(0, -1), { ...state.samples[state.samples.length - 1], value }]
    : state.samples;
  return { ...state, last, samples };
}

export function confirmFailureInput(state: FailureMemory, keys: readonly boolean[], now: number, attack = false): FailureMemory {
  const { trial } = state;
  if (!trial || trial.appliedAt !== undefined || now < trial.selectedAt || now >= trial.until ||
      (trial.mode === 'recheck' ? !attack : !keys.every((key, i) => key === trial.movement[i]))) return state;
  return { ...state, trial: { ...trial, appliedAt: now } };
}
