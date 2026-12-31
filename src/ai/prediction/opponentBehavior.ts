import type { Player } from '@/types/game';
import { PLAYER_SIZE } from '@/types/game';
import type { AIWorld } from '@/ai/observation/world';
import { playerMoveSpeed } from '@/types/combatPhysics';
import type { AILearningParameters } from '@/types/ai';

export const actions = ['approach', 'hold', 'retreat', 'jump', 'drop', 'defend', 'attack', 'skill', 'ultimate', 'horizontalDodge'] as const;
export type ForecastAction = typeof actions[number];
interface Counts { at: number; n: number; meanY: number; events: readonly number[]; opportunities: readonly number[] }
type ObservedMotion = Pick<Player, 'x' | 'y' | 'isGrounded' | 'isDashing' | 'isAttacking' | 'isUsingSkill' | 'isUsingUltimate' | 'isChargingSkill' |
  'isFrozen' | 'isStunned' | 'isSilenced' | 'isShielding' | 'napalmDuration' | 'attackCooldownRemaining' | 'skillCooldownRemaining' | 'mana'>;
interface Sample { at: number; key: number; x: number; canDrop: boolean; threatened: boolean; p: ObservedMotion }
interface Check { at: number; x: number; y: number; horizon?: number }
interface Motion { at: number; x: number; y: number; force: number; blocked: boolean; dashing: boolean; direction?: number; since: number; duration?: number; vertical: number }
const timeEpsilon = 1e-7;
const recentHalfLifeDivisor = 16;
export interface Behavior {
  last: Sample;
  global?: Counts;
  recent?: Counts;
  contexts: ReadonlyMap<number, Counts>;
  checks: readonly Check[];
  error?: number;
  errors?: Readonly<Partial<Record<number, number>>>;
  hits?: Readonly<Partial<Record<number, { rate: number; samples: number }>>>;
  motion?: Motion;
  sampleIntervalMs?: number;
  velocity?: number;
  issuedAt?: number;
  nextValidation?: number;
}

export function context(world: AIWorld, self: Player, enemy: Player) {
  const k = world.knowledge;
  const distance = Math.abs(self.x - enemy.x) / Math.max(PLAYER_SIZE, enemy.character?.attackRange ?? PLAYER_SIZE);
  const height = Math.sign(Math.round((enemy.y - self.y) / PLAYER_SIZE)) + 1;
  const hp = k?.health === 'unknown' ? 3 : Math.sign(Math.round(5 * (enemy.health / enemy.maxHealth - self.health / self.maxHealth))) + 1;
  const mana = k?.mana === 'unknown' ? 2 : Number(enemy.mana >= (enemy.character?.skill.manaCost ?? 0));
  const ready = k?.attack === 'unknown' ? 2 : Number(enemy.attackCooldownRemaining <= 150);
  const threat = self.isAttacking || world.attackHitboxes.some(hit => hit.ownerId === self.id);
  const phase = enemy.isGrounded ? 0 : enemy.isFlying ? 1 : enemy.velocityY < 0 ? 2 : 3;
  const support = world.platforms.some(p => p.type === 'one-way' && Math.abs(p.y - enemy.y - PLAYER_SIZE) < 2 && enemy.x < p.x + p.width && enemy.x + PLAYER_SIZE > p.x);
  const effect = enemy.isFrozen || enemy.isStunned ? 1 : enemy.isSlowed || enemy.rootDuration > 0 ? 2 :
    enemy.speedBoost > 0 || enemy.isInvulnerable ? 3 : enemy.isSilenced ? 4 : 0;
  return ((((((((distance < 1 ? 0 : distance < 2 ? 1 : 2) * 3 + height) * 4 + hp) * 3 + mana)
    * 3 + ready) * 2 + Number(threat)) * 4 + phase) * 2 + Number(support)) * 5 + effect;
}

function decay(row: Counts | undefined, at: number, halfLife: number) {
  return row ? 2 ** (-(at - row.at) / Math.max(1, halfLife)) : 0;
}

export function observeBehavior(previous: Behavior | undefined, world: AIWorld, self: Player, p: Player, options: AILearningParameters): Behavior {
  const at = world.now;
  const priorMotion = previous?.motion;
  const elapsed = priorMotion ? at - priorMotion.at : 0;
  // The displacement is instantaneous. The visible dash marker outlasts it.
  const blocked = p.isStunned || p.isFrozen || p.rootDuration > 0;
  const motion: Motion = { at, x: p.x, y: p.y, force: p.knockbackVelocityX, blocked, dashing: p.isDashing, since: at, vertical: 0 };
  if (priorMotion && elapsed > timeEpsilon && elapsed < 250 && !blocked && !priorMotion.blocked &&
      !(p.isDashing && !priorMotion.dashing)) {
    const vx = (p.x - priorMotion.x) * 1000 / elapsed - priorMotion.force * Math.pow(0.9, elapsed / 16);
    const speed = playerMoveSpeed(p, at);
    if (Math.abs(vx) <= speed * 1.6 + 80) {
      motion.direction = Math.abs(vx) > 25 ? Math.sign(vx) : 0;
      motion.vertical = (p.y - priorMotion.y) * 1000 / elapsed;
      motion.duration = priorMotion.duration;
      if (motion.direction === priorMotion.direction) motion.since = priorMotion.since;
      else if (priorMotion.direction) {
        const duration = at - priorMotion.since;
        motion.duration = priorMotion.duration === undefined ? duration : priorMotion.duration * 0.8 + duration * 0.2;
      }
    }
  }
  const reset = !previous || at < previous.last.at;
  if (!reset && priorMotion && elapsed <= timeEpsilon) return previous;
  const expired = reset || at - (previous.global?.at ?? at) > options.memoryMs;
  const dt = previous ? at - previous.last.at : 0;
  // Motion and due checks update every observation. Only training samples
  // need a context key and a copy of the observed action flags.
  function sample(): Sample {
    const canDrop = p.isGrounded && !p.isJumping && world.platforms.some(platform =>
      platform.type === 'one-way' && Math.abs(platform.y - p.y - PLAYER_SIZE) < 2 &&
      p.x < platform.x + platform.width && p.x + PLAYER_SIZE > platform.x);
    return { at, canDrop, key: context(world, self, p), x: self.x, threatened: self.isAttacking, p: { x: p.x, y: p.y, isGrounded: p.isGrounded,
      isDashing: p.isDashing, isShielding: p.isShielding, isChargingSkill: p.isChargingSkill, napalmDuration: p.napalmDuration,
      isFrozen: p.isFrozen, isStunned: p.isStunned, isSilenced: p.isSilenced,
      attackCooldownRemaining: p.attackCooldownRemaining, skillCooldownRemaining: p.skillCooldownRemaining, mana: p.mana,
      isAttacking: p.isAttacking, isUsingSkill: p.isUsingSkill, isUsingUltimate: p.isUsingUltimate } };
  }
  if (expired) return { last: sample(), motion, contexts: new Map(), checks: [], sampleIntervalMs: options.sampleIntervalMs };
  let error = previous.error;
  let errors = previous.errors;
  let hits = previous.hits;
  const checks = previous.checks.filter(check => {
    if (check.at > at + timeEpsilon) return true;
    if (at - check.at <= Math.max(options.sampleIntervalMs, 17)) {
      const miss = Math.hypot(check.x - p.x, check.y - p.y) / PLAYER_SIZE;
      const horizon = check.horizon ?? 100;
      const prior = errors?.[horizon];
      errors = { ...errors, [horizon]: prior === undefined ? miss : prior * 0.8 + miss * 0.2 };
      error = errors[100] ?? errors[300];
      const hit = hits?.[horizon];
      const samples = Math.min(20, (hit?.samples ?? 0) + 1);
      const rate = (hit?.rate ?? 0) + (Number(miss <= 0.5) - (hit?.rate ?? 0)) / samples;
      hits = { ...hits, [horizon]: { rate, samples } };
    }
    return false;
  });
  const old = previous.last;
  const continuity = { ...previous, motion, checks, error, errors, hits };
  if (dt + timeEpsilon < options.sampleIntervalMs) return continuity;
  const last = sample();
  if (dt > 250) return { ...continuity, last, velocity: undefined };
  // Reject forced displacement as voluntary movement without throwing away
  // the visible cast (often the very event that caused the displacement).
  const voluntary = !(p.isDashing && !old.p.isDashing) && !blocked &&
    Math.abs(p.knockbackVelocityX) <= 40 && Math.abs(p.x - old.p.x) <= 100;
  const v = (p.x - old.p.x) * 1000 / dt;
  const direction = Math.abs(v) < 25 ? 1 : Math.sign(v) === (old.p.x < old.x ? 1 : -1) ? 0 : 2;
  const shieldStart = p.isShielding && !old.p.isShielding;
  const skill = p.isUsingSkill && !old.p.isUsingSkill || p.skillCooldownRemaining > old.p.skillCooldownRemaining + dt;
  const observed = [voluntary && direction === 0, voluntary && direction === 1, voluntary && direction === 2,
    voluntary && old.p.isGrounded && !p.isGrounded && p.velocityY < -100 && Math.abs(p.knockbackVelocityY) < 50,
    voluntary && old.p.isGrounded && !p.isGrounded && p.velocityY > 150 && p.y - old.p.y >= 20,
    shieldStart,
    p.isAttacking && !old.p.isAttacking || p.attackCooldownRemaining > old.p.attackCooldownRemaining + dt,
    shieldStart || skill || p.isDashing && !old.p.isDashing,
    p.isUsingUltimate && !old.p.isUsingUltimate || p.napalmDuration > old.p.napalmDuration + dt,
    voluntary && (old.threatened || last.threatened) && direction === 2 && v * (previous.velocity ?? 0) < 0];
  const k = world.knowledge;
  const canAct = !old.p.isFrozen && !old.p.isStunned;
  const canCast = canAct && !old.p.isSilenced;
  const eligible = [
    voluntary, voluntary, voluntary, voluntary && old.p.isGrounded, voluntary && old.canDrop,
    canCast && p.character?.id === 'gladiator' && !old.p.isShielding,
    canAct && (k?.attack === 'unknown' || old.p.attackCooldownRemaining <= dt),
    canCast && !old.p.isShielding && (p.character?.id !== 'scientist' || old.p.isChargingSkill) &&
      (k?.skill === 'unknown' || old.p.skillCooldownRemaining <= dt) &&
      (k?.mana === 'unknown' || old.p.mana >= (p.character?.skill.manaCost ?? Infinity)),
    canCast && (k?.mana === 'unknown' || old.p.mana >= 100),
    voluntary && (old.threatened || last.threatened),
  ];
  const update = (row: Counts | undefined, halfLife: number): Counts => {
    const factor = decay(row, at, halfLife);
    const n = (row?.n ?? 0) * factor + 1;
    const meanY = row ? row.meanY + (p.y - row.meanY) / n : p.y;
    return { at, n, meanY,
      events: observed.map((yes, i) => (row?.events[i] ?? 0) * factor + Number(yes)),
      opportunities: eligible.map((yes, i) => (row?.opportunities[i] ?? 0) * factor + Number(yes || observed[i])) };
  };
  const contexts = new Map<number, Counts>();
  for (const [key, row] of previous.contexts) {
    if (at - row.at <= options.memoryMs) contexts.set(key, row);
  }
  if (contexts.size >= 64 && !contexts.has(old.key)) {
    let weakest = old.key, weight = Infinity;
    for (const [key, row] of contexts) {
      const effective = row.n * decay(row, at, options.halfLifeMs);
      if (effective < weight) { weakest = key; weight = effective; }
    }
    contexts.delete(weakest);
  }
  contexts.set(old.key, update(contexts.get(old.key), options.halfLifeMs));
  return { ...continuity, last, velocity: voluntary ? v : undefined, contexts, global: update(previous.global, options.halfLifeMs),
    recent: update(previous.recent, options.halfLifeMs / recentHalfLifeDivisor) };
}

export function behaviorDistribution(state: Behavior | undefined, world: AIWorld, self: Player, enemy: Player,
  strength: number, halfLife: number, age: number) {
  const row = state?.contexts.get(context(world, self, enemy));
  const global = state?.global;
  const recent = state?.recent;
  const gn = (global?.n ?? 0) * decay(global, world.now, halfLife) * strength;
  const rn = (recent?.n ?? 0) * decay(recent, world.now, halfLife / recentHalfLifeDivisor) * strength;
  const cn = (row?.n ?? 0) * decay(row, world.now, halfLife) * strength;
  const distributionChange = [0, 1, 2].reduce((total, index) => {
    const longRate = (global?.events[index] ?? 0) / (global?.opportunities[index] || 1);
    const recentRate = (recent?.events[index] ?? 0) / (recent?.opportunities[index] || 1);
    return total + Math.abs(recentRate - longRate);
  }, 0) / 2;
  const adaptation = distributionChange * rn / (rn + 8);
  const mix = Math.min(0.9, 0.25 + (state?.error ?? 0) * 0.2 + adaptation * 0.75);
  const contextualStrength = cn / (1 + adaptation * cn / 4);
  const probabilities = actions.map((_, i) => {
    const prior = i < 3 ? 1 / 3 : i === 5 ? 0.1 : 0.04;
    const rate = (r: Counts | undefined, n: number, backing: number, priorWeight: number) => {
      const factor = n / (r?.n || 1);
      const trials = (r?.opportunities[i] ?? 0) * factor;
      return ((r?.events[i] ?? 0) * factor + backing * priorWeight) / (trials + priorWeight);
    };
    const base = rate(global, gn, prior, 8);
    const short = rate(recent, rn, base, 4);
    return rate(row, contextualStrength, base * (1 - mix) + short * mix, 16);
  });
  // Defense here means the start of a held shield. Other forms of
  // avoidance have separate motion and ability outcomes.
  if (enemy.character?.id !== 'gladiator' || enemy.isShielding) probabilities[5] = 0;
  const movementMass = probabilities[0] + probabilities[1] + probabilities[2];
  for (let index = 0; index < 3; index++) probabilities[index] /= movementMass;
  const consistency = Math.max(probabilities[0], probabilities[1], probabilities[2]);
  // A cast observed during forced movement provides no evidence about
  // voluntary direction. Count only eligible movement trials here.
  const moves = gn * (global?.opportunities[0] ?? 0) / (global?.n || 1);
  const localMoves = cn * (row?.opportunities[0] ?? 0) / (row?.n || 1);
  const confidence = moves / (moves + 8) * Math.sqrt(consistency * (0.5 + 0.5 * localMoves / (localMoves + 8))) *
    2 ** (-age / 250);
  return { probabilities, confidence };
}

const validationHorizons = [100, 300, 600, 1200, 2000];

/** Keep the policy and fixed-observation comparison on the same validation schedule. */
export function rememberPositionForecast(behavior: Behavior, now: number, horizonMs: number, sampleIntervalMs: number,
  pointAt: (timeMs: number) => { x: number; y: number }): Behavior {
  if (now - (behavior.issuedAt ?? -Infinity) + timeEpsilon < Math.max(100, sampleIntervalMs)) return behavior;
  const eligible = validationHorizons.filter(ms => ms <= horizonMs);
  if (!eligible.length) return behavior;
  // Distribute validation across decisions so issuing a check executes at
  // most one horizon. Every permitted horizon continues to receive samples.
  const index = (behavior.nextValidation ?? 0) % eligible.length;
  const ms = eligible[index];
  const point = pointAt(ms);
  const check = { at: now + ms, horizon: ms, x: point.x, y: point.y };
  return { ...behavior, issuedAt: now, nextValidation: index + 1, checks: [...behavior.checks, check].slice(-128) };
}
