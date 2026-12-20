import type { AISettings } from '@/types/ai';
import { ARENA, PLAYER_SIZE } from '@/types/game';
import type { OpponentModel } from '../learning';
import type { AIWorld } from '../world';
import { characterOrder, infer, type Models } from './network';

export type Side = 1 | 2;
export type ActionEvent = 'attack' | 'skill' | 'ultimate' | 'shield' | 'charge' | 'release' | 'cancel' | 'overcharge';
export const WINDOW_TICKS = [9, 24] as const;
export const TICK_MS = 1000 / 60;
export const STRATEGIES = ['approach', 'pressure', 'kite'] as const;
export type Tactic = typeof STRATEGIES[number];
export interface Advice {
  onApplied?: (elapsed: number) => void;
  tactic?: Tactic;
  weight: number;
  caution: number;
  imminent: boolean;
}
export interface Sample {
  observationAge: number;
  features: number[];
  timing: boolean;
  probabilities?: number[];
  strategy?: number[];
  legal?: boolean[];
  choice?: Tactic;
  applied?: boolean;
  caution: number;
  imminent: boolean;
}
export interface Assistance extends Models {
  // Only the offline trainer supplies a sampler. Game RNG is never used.
  sampleStrategy?: (probabilities: number[], features: number[]) => number;
  record?: (sample: Sample) => void;
  cost?: (elapsed: number, timing: boolean, strategy: boolean) => void;
  shadow?: boolean;
}
interface Forecast { at: number; until: number; scores: number[]; observed: number }
export interface AssistanceState {
  signals: number; actions: number; fullAt?: number;
  mana?: number; manaChange?: number; manaAt?: number;
  nextTiming: number; forecast?: Forecast; feedback?: Forecast; trust: number[];
  situation: number; nextStrategy: number; tactic?: Tactic; tacticUntil: number;
}

const unit = (v: number) => Math.max(0, Math.min(1, v));
const boolean = (v: boolean) => v ? 1 : 0;

/** Only a matured perception, its age and prior *observations* are allowed here.
 * Hidden positive quantities use -1, distinct from ready (zero wait).
 */
export function extractFeatures(world: AIWorld, side: Side, settings: AISettings, model: OpponentModel,
  age: number, fullAt?: number, manaChange = 0) {
  const me = world.players[side - 1], enemy = world.players[2 - side];
  const info = settings.parameters.information;
  const visibleAttack = info.attackCooldowns && settings.parameters.estimation.cooldowns.mode !== 'none';
  const visibleSkill = info.skillCooldowns && settings.parameters.estimation.cooldowns.mode !== 'none';
  const dx = enemy.x - me.x, dy = enemy.y - me.y, range = enemy.character!.attackRange;
  const rhythm = settings.parameters.learning > 0 && visibleAttack && model.attackCount >= 2 &&
    model.lastAttackAt !== undefined && model.attackInterval > 0;
  return [
    unit(Math.abs(dx) / ARENA.width), Math.max(-1, Math.min(1, dy / 400)),
    Math.tanh(-Math.sign(dx) * (enemy.velocityX - me.velocityX) / 300), Math.tanh(enemy.velocityY / 500),
    boolean(enemy.facingRight === (dx < 0)), boolean(enemy.isGrounded),
    boolean(Math.abs(dx) <= range), boolean(Math.abs(dy) <= PLAYER_SIZE),
    visibleAttack ? boolean(enemy.attackCooldownRemaining <= TICK_MS) : -1,
    visibleAttack ? unit(enemy.attackCooldownRemaining / 500) : -1,
    visibleSkill ? boolean(enemy.skillCooldownRemaining <= TICK_MS) : -1,
    visibleSkill ? unit(enemy.skillCooldownRemaining / 1000) : -1,
    info.mana ? unit(enemy.mana / 100) : -1, info.mana ? boolean(enemy.mana >= 100) : -1,
    info.statuses && info.statusTimers ? (enemy.isChargingSkill ? unit((world.now - (enemy.skillChargeStartTime ?? world.now)) / 1750) : 0) : -1,
    boolean(enemy.isAttacking), boolean(enemy.isUsingSkill), boolean(enemy.isUsingUltimate),
    info.statuses ? boolean(enemy.isShielding) : -1,
    info.statuses ? boolean(enemy.isFrozen || enemy.isStunned || enemy.isSilenced) : -1,
    info.mana ? (fullAt === undefined ? 0 : unit((world.now - fullAt) / 3000)) : -1,
    rhythm ? unit((world.now - model.lastAttackAt!) / model.attackInterval) * settings.parameters.learning / 100 : -1,
    unit(me.health / me.maxHealth), info.health ? unit(enemy.health / enemy.maxHealth) : -1,
    unit(me.mana / 100), unit(me.attackCooldownRemaining / 500), unit(me.skillCooldownRemaining / 1000),
    unit(world.roundTimeRemaining / 30), boolean(world.isOvertime), unit(me.character!.attackRange / ARENA.width),
    unit((dx > 0 ? me.x : ARENA.width - me.x - PLAYER_SIZE) / 300), unit(age / 1000),
    info.mana ? unit(0.5 + manaChange / 200) : -1,
    settings.parameters.learning > 0 && model.lastTurnAt !== undefined
      ? unit((world.now - model.lastTurnAt) / 500) : -1,
    Math.tanh((Math.abs(dx) - range) / 100),
    info.mana ? boolean(enemy.mana >= enemy.character!.skill.manaCost) : -1,
    info.statuses && info.statusTimers
      ? boolean(enemy.isChargingSkill && world.now - (enemy.skillChargeStartTime ?? world.now) >= 1500) : -1,
    ...characterOrder.map(id => boolean(enemy.character!.id === id)),
    ...characterOrder.map(id => boolean(me.character!.id === id)),
  ];
}

export function actionBits(world: AIWorld, side: Side, settings: AISettings) {
  const enemy = world.players[2 - side], info = settings.parameters.information;
  return +enemy.isAttacking | (+(enemy.isUsingSkill || (info.statuses && (enemy.isChargingSkill || enemy.isShielding))) << 1) |
    (+(enemy.isUsingUltimate || (info.statuses && enemy.napalmDuration > 0)) << 2);
}

// Bits describe visible transitions. Holding a key or an animation is not a new onset.
function signals(world: AIWorld, side: Side, settings: AISettings) {
  const me = world.players[side - 1], enemy = world.players[2 - side];
  const info = settings.parameters.information;
  const cooldowns = settings.parameters.estimation.cooldowns.mode !== 'none';
  const dx = enemy.x - me.x;
  const actions = actionBits(world, side, settings);
  const inRange = Math.abs(dx) <= enemy.character!.attackRange;
  const aligned = Math.abs(enemy.y - me.y) < PLAYER_SIZE;
  const full = info.mana && enemy.mana >= 100;
  const charge = info.statuses && info.statusTimers && enemy.isChargingSkill
    ? 1 + Math.min(3, Math.floor((world.now - (enemy.skillChargeStartTime ?? world.now)) / 500)) : 0;
  const mask = +inRange | (+aligned << 1) | (+(enemy.facingRight === (dx < 0)) << 2) | (+full << 3) |
    (+(cooldowns && info.attackCooldowns && enemy.attackCooldownRemaining <= 150) << 4) |
    (+(cooldowns && info.skillCooldowns && enemy.skillCooldownRemaining <= 150) << 5) |
    (+(info.mana && enemy.mana >= enemy.character!.skill.manaCost) << 6) | (charge << 7) |
    (+(cooldowns && info.attackCooldowns && enemy.attackCooldownRemaining <= TICK_MS) << 10) |
    (+(cooldowns && info.skillCooldowns && enemy.skillCooldownRemaining <= TICK_MS) << 11);
  const situation = +(Math.abs(dx) <= me.character!.attackRange) | (+aligned << 1) |
    (+(world.roundTimeRemaining < 12) << 2) | (+(info.health && me.health > enemy.health + 5) << 3) |
    (+(me.health < 0.35 * me.maxHealth) << 4) | (+full << 5);
  return { actions, mask, situation, full };
}

export function advise(world: AIWorld, now: number, side: Side, settings: AISettings,
  model: OpponentModel, old: AssistanceState | undefined, config: Assistance, intermediateOnsets = 0) {
  const start = config.cost ? performance.now() : 0;
  const me = world.players[side - 1], enemy = world.players[2 - side];
  if (!me.character || !enemy.character || me.isClone || me.health <= 0 || enemy.health <= 0) return;
  const params = settings.parameters;
  const age = Math.max(0, now - world.now);
  const horizon = params.forecasts.opponent.horizonMs - age;
  const prediction = settings.difficulty !== 'easy' && params.prediction > 0 && horizon >= 150;
  const { actions, mask, situation, full } = signals(world, side, settings);
  const fullAt = full ? old?.fullAt ?? world.now : undefined;
  const onset = intermediateOnsets | (actions & ~(old?.actions ?? actions));
  const mana = params.information.mana ? enemy.mana : undefined;
  const change = mana !== undefined && old?.mana !== undefined ? mana - old.mana : 0;
  const manaAt = change ? world.now : old?.manaAt;
  const manaChange = change || (manaAt !== undefined && world.now - manaAt < 300 ? old?.manaChange : 0);
  let trust = params.learning > 0 && old ? old.trust : [1, 1, 1];
  // A new cue may replace the immediate advice, but cannot erase an earlier
  // miss. Judge one non-overlapping window at a time, with delayed cues only.
  let feedback = params.learning > 0 ? old?.feedback : undefined;
  let forecast = prediction && config.timing && !onset && old?.forecast && now < old.forecast.until ? old.forecast : undefined;
  if (feedback && world.now > feedback.at) {
    const observed = feedback.observed | (world.now <= feedback.until + 1e-5 ? onset : 0);
    if (world.now + 1e-5 >= feedback.until) {
      const judged = feedback;
      trust = trust.map((v, k) => {
        const expected = Math.max(judged.scores[k * 2], judged.until - judged.at > 200 ? judged.scores[k * 2 + 1] : 0) >= 0.6;
        const change = observed & (1 << k) ? 0.12 : expected ? -0.22 : 0.015;
        return Math.max(0.25, Math.min(1, v + change * params.learning / 100));
      });
      feedback = undefined;
    } else if (onset) feedback = { ...feedback, observed };
  }
  const timing = (prediction || !!config.record) && !!(config.timing || config.record) &&
    now >= (old?.nextTiming ?? 0) && (mask !== old?.signals || now >= (old?.nextTiming ?? 0) + 300);
  // At spawn all spacing targets lead to the same approach. Wait until
  // pressing and withdrawing can actually lead to different paths.
  const canChoose = !!config.strategy && params.character > 0 && !me.isStunned && !me.isFrozen &&
    !me.isFlying && !me.isChargingSkill && me.rootDuration <= 0 && !enemy.isInvulnerable &&
    !enemy.isFrozen && !enemy.isStunned && enemy.rootDuration <= 0 &&
    Math.abs(me.x - enemy.x) <= 350 && Math.abs(me.y - enemy.y) <= PLAYER_SIZE * 2;
  const strategy = canChoose && now >= (old?.nextStrategy ?? 0) &&
    (!old?.tactic || situation !== old.situation || now >= old.tacticUntil);
  let tactic = canChoose && old && now < old.tacticUntil && situation === old.situation ? old.tactic : undefined;
  const features = timing || strategy ? extractFeatures(world, side, settings, model, age, fullAt, manaChange) : undefined;
  const probabilities = timing && prediction && config.timing ? infer(config.timing, features!) : undefined;
  if (timing && config.timing) {
    forecast = probabilities ? { at: now, until: now + (horizon >= 400 ? 400 : 150), scores: probabilities, observed: 0 } : undefined;
    if (params.learning > 0) feedback ??= forecast;
  }
  const scores = strategy ? infer(config.strategy!, features!) : undefined;
  const legal = scores ? [true, true, !(world.roundTimeRemaining < 12 && me.health <= enemy.health)] : undefined;
  if (scores && !legal![2]) {
    const mass = scores[0] + scores[1];
    scores[0] = mass ? scores[0] / mass : 0.5;
    scores[1] = 1 - scores[0];
    scores[2] = 0;
  }
  if (strategy) tactic = scores ? STRATEGIES[config.sampleStrategy ? config.sampleStrategy(scores, features!) : scores.indexOf(Math.max(...scores))] : undefined;
  const state: AssistanceState = {
    fullAt, mana, manaChange, manaAt, actions, trust, forecast, feedback,
    signals: timing ? mask : old?.signals ?? -1,
    nextTiming: timing ? now + 120 : old?.nextTiming ?? 0,
    situation: strategy ? situation : old?.situation ?? -1,
    nextStrategy: strategy ? now + 550 : old?.nextStrategy ?? 0,
    tactic, tacticUntil: strategy ? now + 1450 : old?.tacticUntil ?? 0,
  };
  let confidence = 0, near = 0;
  if (forecast && !onset && now < forecast.until) {
    for (let i = 0; i < 3; i++) {
      const scale = trust[i] * params.prediction / 100;
      const soon = now - forecast.at < 150 ? forecast.scores[2 * i] * scale : 0;
      const later = forecast.until - forecast.at > 200 ? forecast.scores[2 * i + 1] * scale : 0;
      // An uncalibrated output may adjust spacing, but cannot spend mana.
      const evidence = config.timing?.evidence?.[i];
      if (evidence && evidence.high >= 30 && evidence.hits >= 0.75 * evidence.high) near = Math.max(near, soon);
      const ageTicks = (now - forecast.at) / TICK_MS;
      const estimatedTick = config.timing?.timingFormat === 'lead' ? forecast.scores[8 + i] * 24 : Infinity;
      const earlyBinExpired = config.timing?.timingFormat === 'fine' && ageTicks > 4 &&
        forecast.scores[8 + 4 * i] > forecast.scores[9 + 4 * i];
      confidence = Math.max(confidence, estimatedTick <= ageTicks ? 0 : earlyBinExpired ? soon * 0.5 : soon, later);
    }
    if (config.timing?.timingFormat && config.timing.timingFormat !== 'windows' &&
      enemy.character?.id === 'scientist' && params.information.statuses && enemy.isChargingSkill) {
      const soon = now - forecast.at < 150 ? forecast.scores[6] : 0;
      const later = forecast.until - forecast.at > 200 ? forecast.scores[7] : 0;
      confidence = Math.max(confidence, trust[1] * params.prediction / 100 * Math.max(soon, later));
    }
  }
  const exposed = enemy.facingRight === (me.x > enemy.x) && Math.abs(me.y - enemy.y) < PLAYER_SIZE &&
    Math.abs(me.x - enemy.x) < enemy.character.attackRange + 35 && !enemy.isStunned && !enemy.isFrozen;
  const caution = exposed && confidence >= 0.35 ? confidence : 0;
  const imminent = exposed && near >= 0.75;
  const advice: Advice | undefined = !config.shadow && (tactic || caution) ?
    { tactic, weight: params.character / 100, caution, imminent } : undefined;
  const sample: Sample | undefined = config.record && features
    ? { observationAge: age, features, timing, probabilities: probabilities?.slice(0, 6),
      strategy: scores, legal, choice: scores ? tactic : undefined, caution, imminent } : undefined;
  const result = { state, advice, sample, cost: config.cost ? performance.now() - start : 0,
    ranTiming: !!probabilities, ranStrategy: !!scores };
  if (config.cost && advice) advice.onApplied = elapsed => { result.cost += elapsed; };
  return result;
}
