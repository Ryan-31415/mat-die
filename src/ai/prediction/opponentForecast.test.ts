import { describe, expect, it } from 'vitest';
import { SCIENTIST_FULL_CHARGE_MS, SCIENTIST_OVERCHARGE_MS } from '@/types/projectile';
import { CHARACTERS, createInitialPlayer } from '@/types/game';
import { createDifficultyRuntime, createDifficultySession, stepDifficulty } from '@/ai/difficulty/difficulty';
import { createAISettings, AI_PRESET_IDS, AI_PRESETS, NEUTRAL_AI_TRAITS } from '@/types/ai';
import { createOpponentForecast } from './opponentForecast';
import { behaviorDistribution, observeBehavior, rememberPositionForecast } from './opponentBehavior';
import { createMovementEvaluator } from '../decision/movementEvaluation';
import { landingGoal } from '../navigation/landingGoal';
import { createOpponentModel } from '../difficulty/learning';
import { prepareAIFrame, type AIFrame, type AIWorld } from '@/ai/observation/world';

function fixture() {
  const self = { ...createInitialPlayer(1, CHARACTERS.mage, 0), x: 500 };
  const enemy = { ...createInitialPlayer(2, CHARACTERS.ninja, 0), x: 100, y: 150, mana: 100, isGrounded: false };
  const world: AIWorld = { players: [self, enemy], now: 0, deltaTime: 1000 / 60,
    platforms: [{ id: 'test', x: 0, y: 260, width: 700, height: 20, type: 'one-way' }],
    mapId: 'default', isOvertime: false, roundTimeRemaining: 60, projectiles: [], hazardZones: [], attackHitboxes: [],
    sandstormActive: false, sandstormDirection: 'right', sandstormTimer: 0, lightningStrikes: [], soulZones: [], vineShields: [] };
  const params = AI_PRESETS.perfect;
  const frame = { world, forecasts: params.forecasts } as AIFrame;
  const history = observeBehavior(undefined, world, self, enemy, params.learningOptions);
  return { self, enemy, frame, history, params };
}

describe('opponent forecast', () => {
  it('requires a majority on the same ledge before moving to meet a landing', () => {
    const { frame, self, enemy, params } = fixture();
    Object.assign(self, { isGrounded: true, y: 220 });
    Object.assign(enemy, { y: 130, velocityY: 200, lastGroundedTime: 0 });
    frame.world.now = 1000;
    const observe = (now: number, prior?: ReturnType<typeof observeBehavior>) =>
      observeBehavior(prior, { ...frame.world, now }, self, enemy, params.learningOptions);
    const forecast = createOpponentForecast(frame, self, enemy, observe(1000, observe(950)), 1, 15000, 0);
    const propose = () => landingGoal(frame, self, enemy, { x: 200, y: 100 }, 80, undefined, forecast, 1);
    expect(propose()?.goal.y).toBe(220);
    expect(propose()?.mass).toBeGreaterThan(0.5);
    expect(propose()?.canAttack).toBe(true);
    self.attackCooldownRemaining = 700;
    expect(propose()).toBeUndefined();
    self.attackCooldownRemaining = 0;
    enemy.velocityY = -200;
    expect(propose()).toBeUndefined();
    enemy.velocityY = 200;
    const projected = forecast.at(300);
    const destination = projected.primary;
    const at = forecast.at;
    forecast.at = ms => ms !== 300 ? at(ms) : { ...projected, points: [
      { ...destination, weight: 0.5 }, { ...destination, weight: 0.5, platformId: 'another' },
    ] };
    expect(propose()).toBeUndefined();
    forecast.at = at;
    forecast.horizonMs = 200;
    expect(propose()).toBeUndefined();
  });

  it('calibrates a fixed half-body hit independently of trust in learned intent', () => {
    const { frame, self, enemy, history } = fixture();
    const predict = (rate?: number) => createOpponentForecast(frame, self, enemy, {
      ...history, hits: rate === undefined ? undefined : { 100: { rate, samples: 12 } },
    }, 1, 15000, 0).at(100);
    const cold = predict();
    expect(cold.confidence).toBe(0);
    expect(cold.hitProbability).toBeGreaterThan(0);
    expect(cold.hitProbability).toBeLessThan(1);
    const missed = predict(0), accurate = predict(1);
    expect(missed.hitProbability).toBeLessThan(cold.hitProbability);
    expect(accurate.hitProbability).toBeGreaterThan(cold.hitProbability);
    expect(missed.representative).toEqual(accurate.representative);
    expect(missed.points).toEqual(accurate.points);
    expect(missed.bounds).toEqual(accurate.bounds);
  });

  it('reserves a legal jump on landing, even before the normal branch split', () => {
    const { frame, self, enemy, params } = fixture();
    frame.world.now = 1000;
    Object.assign(enemy, { y: 219, velocityY: 200, lastGroundedTime: 0, isJumping: false });
    const history = observeBehavior(undefined, frame.world, self, enemy, params.learningOptions);
    const forecast = createOpponentForecast(frame, self, enemy, history, 1, 15000, 0);
    const tick = frame.world.deltaTime;
    expect(forecast.landingMs).toBeCloseTo(tick);
    expect(forecast.at(tick).points.every(p => p.phase === 'ground')).toBe(true);
    const after = forecast.at(tick * 2).points;
    expect(after.some(p => p.weight > 0 && p.phase === 'rising')).toBe(true);
    expect(after.some(p => p.weight > 0 && p.phase === 'ground')).toBe(true);
    expect(after.reduce((sum, p) => sum + p.weight, 0)).toBeCloseTo(1, 12);
  });

  it('learns the observed dash cast without treating the displacement as a voluntary run', () => {
    const { frame, self, enemy, history, params } = fixture();
    const moved = { ...enemy, x: enemy.x + 280, isDashing: true, isUsingSkill: true, skillCooldownRemaining: 2000 };
    const cast = observeBehavior(history, { ...frame.world, now: 50 }, self, moved, params.learningOptions);
    expect(cast.global?.events[7]).toBe(1);
    expect(cast.global?.opportunities.slice(0, 3)).toEqual([0, 0, 0]);
    expect(cast.motion?.direction).toBeUndefined();
    expect(behaviorDistribution(cast, { ...frame.world, now: 50 }, self, moved, 1, 15000, 0).confidence).toBe(0);
    const run = observeBehavior(cast, { ...frame.world, now: 100 }, self, { ...moved, x: moved.x + 18 }, params.learningOptions);
    expect(run.motion?.direction).toBe(1);
    expect(run.global?.events[7]).toBeLessThanOrEqual(1);
    expect(run.global?.events[0]).toBe(1);
  });

  it('accounts for forced motion and blocked inputs in the observable movement probabilities', () => {
    const { frame, self, enemy, params } = fixture();
    const stopped = { ...enemy, isFrozen: true, frozenDuration: 250 };
    const forecast = (p: typeof enemy) => createOpponentForecast(frame, self, p,
      observeBehavior(undefined, frame.world, self, p, params.learningOptions), 1, 15000, 0);
    const still = forecast(stopped);
    expect(still.movementProbabilities(50)[1]).toBeCloseTo(1, 12);
    expect(still.movementProbabilities(500)[1]).toBeLessThan(1);
    const pushed = forecast({ ...stopped, knockbackVelocityX: -300 });
    expect(pushed.movementProbabilities(50)[2]).toBeCloseTo(1, 12);
    expect(pushed.movementProbabilities(0)[1]).toBeCloseTo(1, 12);
    expect(pushed.at(50).points.every(p => !p.canMove && p.x < enemy.x)).toBe(true);
  });

  it('counts a new shield as one defense and one skill use without repeating it while held', () => {
    const { frame, self, enemy, params } = fixture();
    const fighter = { ...enemy, character: CHARACTERS.gladiator };
    const before = observeBehavior(undefined, frame.world, self, fighter, params.learningOptions);
    fighter.isShielding = true;
    const start = observeBehavior(before, { ...frame.world, now: 50 }, self, fighter, params.learningOptions);
    const held = observeBehavior(start, { ...frame.world, now: 100 }, self, fighter, params.learningOptions);
    for (const index of [5, 7]) {
      expect(start.global?.events[index]).toBe(1);
      expect(held.global?.opportunities[index]).toBeLessThanOrEqual(1);
      expect(held.global?.events[index]).toEqual(held.global?.opportunities[index]);
    }
  });

  it('does not reveal a landing past a fractional horizon through a warmed path', () => {
    const { frame, self, enemy, history, params } = fixture();
    const forecasts = { ...params.forecasts, opponent: { ...params.forecasts.opponent, horizonMs: 10 } };
    const near = { ...enemy, y: 219, velocityY: 200 };
    const forecast = createOpponentForecast({ ...frame, forecasts }, self, near, history, 1, 15000, 0);
    expect(forecast.landingMs).toBeNull();
    forecast.at(100);
    expect(forecast.landingMs).toBeNull();
    expect(forecast.landingDistribution().every(row => row.atMs === null)).toBe(true);
  });

  it('predicts platform contact without moving the observed fighter', () => {
    const { frame, self, enemy, history } = fixture();
    const forecast = createOpponentForecast(frame, self, enemy, history, 1, 15000, 0);
    expect(forecast.landingMs).toBeGreaterThan(0);
    expect(forecast.at(forecast.landingMs!).primary.phase).toBe('ground');
    expect(enemy.y).toBe(150);
    expect(forecast.at(600).confidence).toBe(0);
    expect(forecast.at(600).points.length).toBeGreaterThan(1);
  });

  it('preserves branch positions and landing history across the 300ms split in any query order', () => {
    const { frame, self, enemy, history } = fixture();
    const initial = { ...enemy };
    const make = () => createOpponentForecast(frame, self, enemy, history, 1, 15000, 0);
    const early = make(), late = make();
    const split = early.at(300);
    expect(split.points.length).toBeGreaterThan(5);
    expect(early.aimAt(600)).toEqual(late.aimAt(600));
    const landings = late.landingDistribution();
    expect(early.at(1200)).toEqual(late.at(1200));
    expect(early.landingDistribution()).toEqual(landings);
    expect(late.at(300)).toEqual(split);
    expect(early.at(600)).toEqual(make().at(600));
    expect(enemy).toEqual(initial);
  });

  it('splits vertical responses on the first eligible tick after a freeze expires', () => {
    const { frame, self, enemy, params } = fixture();
    Object.assign(enemy, { isGrounded: true, y: 220, isJumping: false, isFrozen: true, frozenDuration: 490 });
    const history = observeBehavior(undefined, frame.world, self, enemy, params.learningOptions);
    const make = () => createOpponentForecast(frame, self, enemy, history, 1, 15000, 0);
    const forecast = make();
    const frozen = forecast.at(480);
    expect(frozen.points.every(p => p.y === enemy.y)).toBe(true);
    const released = forecast.at(500);
    expect(released.points.some(p => p.y < enemy.y)).toBe(true);
    expect(released.points.some(p => p.y > enemy.y)).toBe(true);
    const reverse = make();
    reverse.landingDistribution();
    expect(reverse.at(500)).toEqual(released);
    expect(reverse.at(480)).toEqual(frozen);
  });

  it('learns movement duration on the same ticks at different time origins', () => {
    const { frame, self, enemy, params } = fixture();
    const run = (origin: number) => {
      let history: ReturnType<typeof observeBehavior> | undefined;
      const samples: number[] = [];
      for (let tick = 0; tick < 24; tick++) {
        const now = origin + tick * frame.world.deltaTime;
        const old = history?.last;
        history = observeBehavior(history, { ...frame.world, now }, self,
          { ...enemy, x: enemy.x + 5 * Math.min(tick, 10) }, params.learningOptions);
        if (old !== history.last) samples.push(tick);
      }
      return { samples, direction: history?.motion?.direction, duration: history?.motion?.duration };
    };
    const first = run(0);
    const second = run(10_000);
    expect(first.samples).toEqual([0, 3, 6, 9, 12, 15, 18, 21]);
    expect(second.samples).toEqual(first.samples);
    expect(second.duration).toBeCloseTo(first.duration!);
    expect(second.direction).toBe(0);
  });

  it('gives recent evidence more weight after a sustained direction change', () => {
    const { frame, self, enemy, params } = fixture();
    Object.assign(self, { x: 40, y: 440, isGrounded: true, character: CHARACTERS.archer });
    Object.assign(enemy, { x: 735, y: 440, isGrounded: true, character: CHARACTERS.gladiator });
    let behavior: ReturnType<typeof observeBehavior> | undefined;
    let x = enemy.x;
    for (let sample = 0; sample <= 174; sample++) {
      const now = sample * 50;
      x += sample === 0 ? 0 : sample <= 120 ? -2 : 2;
      const player = { ...enemy, x };
      const world = { ...frame.world, now };
      behavior = observeBehavior(behavior, world, self, player, params.learningOptions);
      const distribution = behaviorDistribution(behavior, world, self, player, 1, params.learningOptions.halfLifeMs, 0);
      if (sample === 120) expect(distribution.probabilities[0]).toBeGreaterThan(distribution.probabilities[2]);
      if (sample === 174) expect(distribution.probabilities[2]).toBeGreaterThan(distribution.probabilities[0]);
    }
  });

  it('retains platform drop, jump and grounded routes beyond 300ms', () => {
    const { frame, self, enemy, params } = fixture();
    Object.assign(enemy, { y: 220, isGrounded: true, isJumping: false });
    const history = observeBehavior(undefined, frame.world, self, enemy, params.learningOptions);
    const forecast = createOpponentForecast(frame, self, enemy, history, 1, 15000, 0);
    const near = forecast.at(100);
    expect(near.points.some(point => point.phase === 'rising')).toBe(true);
    expect(near.points.some(point => point.y > enemy.y)).toBe(true);
    expect(forecast.at(600).points).toHaveLength(near.points.length);
    expect(forecast.at(600).bounds.maxY).toBeGreaterThan(forecast.at(600).bounds.minY);
    expect(forecast.landingDistribution().reduce((total, landing) => total + landing.weight, 0)).toBeCloseTo(1);
  });

  it('branches again after landing and conserves the short forecast through the split', () => {
    const { frame, self, enemy, history } = fixture();
    const full = createOpponentForecast(frame, self, enemy, history, 1, 15000, 0);
    const short = createOpponentForecast({ ...frame, forecasts: { ...frame.forecasts!,
      opponent: { ...frame.forecasts!.opponent, horizonMs: 300 } } }, self, enemy, history, 1, 15000, 0);
    const late = full.at(600);
    expect(late.points.some(p => p.y < 220 && p.weight > 0)).toBe(true);
    expect(late.points.some(p => p.phase === 'ground' && p.weight > 0)).toBe(true);
    expect(late.points.some(p => p.y > 220 && p.weight > 0)).toBe(true);
    expect(late.bounds.maxX - late.bounds.minX).toBeGreaterThan(full.at(300).bounds.maxX - full.at(300).bounds.minX);
    for (const ms of [100, 300]) {
      expect(full.at(ms).representative.x).toBeCloseTo(short.at(ms).representative.x, 10);
      expect(full.at(ms).representative.y).toBeCloseTo(short.at(ms).representative.y, 10);
    }
    for (const ms of [600, 1200, 2000]) {
      const { bounds, representative, points } = full.at(ms);
      expect(points.reduce((sum, point) => sum + point.weight, 0)).toBeCloseTo(1, 12);
      expect(representative.x).toBeGreaterThanOrEqual(bounds.minX);
      expect(representative.x).toBeLessThanOrEqual(bounds.maxX);
      expect(representative.y).toBeGreaterThanOrEqual(bounds.minY);
      expect(representative.y).toBeLessThanOrEqual(bounds.maxY);
    }
    expect(short.at(2000)).toBe(short.at(300));
  });

  it('resumes legal movement after a long freeze, independent of query order', () => {
    const { frame, self, enemy, params } = fixture();
    Object.assign(enemy, { x: 350, y: 220, isGrounded: true, isFrozen: true, frozenDuration: 800 });
    const history = observeBehavior(undefined, frame.world, self, enemy, params.learningOptions);
    const create = () => createOpponentForecast(frame, self, enemy, history, 1, 15000, 0);
    const forecast = create();
    const late = forecast.at(1200);
    expect(late.bounds.minX).toBeLessThan(enemy.x);
    expect(late.bounds.maxX).toBeGreaterThan(enemy.x);
    expect(forecast.at(600).points.every(p => !p.canMove && p.x === enemy.x)).toBe(true);
    const replay = create();
    replay.at(600);
    expect(replay.at(1200)).toEqual(late);
  });

  it('does not move an immobilized target towards the arena center', () => {
    const { frame, self, enemy, params } = fixture();
    Object.assign(enemy, { isGrounded: true, y: 220, isFrozen: true, frozenDuration: 2200 });
    const history = observeBehavior(undefined, frame.world, self, enemy, params.learningOptions);
    const forecast = createOpponentForecast(frame, self, enemy, history, 1, 15000, 0);
    for (const ms of [600, 1200, 2000]) {
      expect(forecast.at(ms).representative).toEqual({ x: enemy.x, y: enemy.y });
    }
  });

  it('keeps a legal straight-shot opportunity and counter risk when the soft forecast moves off the shot line', () => {
    const { frame, self, enemy, params } = fixture();
    Object.assign(self, { x: 300, y: 220, facingRight: true, isGrounded: true, attackCooldownRemaining: 100 });
    Object.assign(enemy, { x: 360, y: 220, character: CHARACTERS.gladiator, isGrounded: true, facingRight: false });
    const history = observeBehavior(undefined, frame.world, self, enemy, params.learningOptions);
    const prepared = prepareAIFrame(frame.world, { forecasts: params.forecasts, random: () => 0.5 });
    const forecast = createOpponentForecast(prepared, self, enemy, history, 1, 15000, 0);
    const evaluator = (enabled: boolean) => createMovementEvaluator({
      frame: prepared, player: self, opponent: enemy, id: 'mage', model: createOpponentModel(),
      goal: enemy, strategy: 'pressure', ninjaSpacing: false, prediction: 1, parameters: params, traits: NEUTRAL_AI_TRAITS,
      opponentForecast: enabled ? { ...forecast, hasMotionEvidence: true,
        aimAt: ms => ({ ...forecast.aimAt(ms), y: 60, confidence: 1 }) } : undefined,
    });
    const baseline = evaluator(false), candidate = evaluator(true);
    const hold = { direction: 0, jump: false, drop: false } as const;
    const original = baseline.evaluate(hold), adjusted = candidate.evaluate(hold);
    expect(original.risk).toBeGreaterThan(0);
    expect(adjusted.risk).toBe(original.risk);
    expect(original.outgoing).toBeGreaterThan(0);
    expect(adjusted.outgoing).toBe(original.outgoing);
    expect(candidate.targetAt(0.2)).toEqual(baseline.targetAt(0.2));
  });

  it('does not award a straight-shot hit when only the blended target crosses the shot line', () => {
    const { frame, self, enemy, params } = fixture();
    Object.assign(self, { x: 300, y: 220, facingRight: true, isGrounded: true, attackCooldownRemaining: 100 });
    Object.assign(enemy, { x: 460, y: 100, isGrounded: true });
    const world = { ...frame.world, platforms: [...frame.world.platforms,
      { id: 'upper', x: 420, y: 140, width: 150, height: 20, type: 'one-way' as const }],
    };
    const prepared = prepareAIFrame(world, { forecasts: params.forecasts, random: () => 0.5 });
    const history = observeBehavior(undefined, world, self, enemy, params.learningOptions);
    const forecast = createOpponentForecast(prepared, self, enemy, history, 1, 15000, 0);
    const evaluator = createMovementEvaluator({
      frame: prepared, player: self, opponent: enemy, id: 'mage', model: createOpponentModel(),
      goal: enemy, strategy: 'pressure', ninjaSpacing: false, prediction: 1, parameters: params, traits: NEUTRAL_AI_TRAITS,
      opponentForecast: { ...forecast, hasMotionEvidence: true,
        aimAt: ms => ({ ...forecast.aimAt(ms), y: self.y, confidence: 1 }) },
    });
    expect(evaluator.evaluate({ direction: 0, jump: false, drop: false }).outgoing).toBe(0);
  });

  it('only resolves alternative firing lines while a hit could increase risk', () => {
    const { frame, self, enemy, params } = fixture();
    Object.assign(self, { x: 300, y: 220, isGrounded: true });
    Object.assign(enemy, { x: 100, y: 220, character: CHARACTERS.rocketeer, isGrounded: true,
      facingRight: false, napalmDuration: 2000 });
    const hold = { direction: 0, jump: false, drop: false } as const;
    function measure(cooldown: number, facingRight: boolean) {
      Object.assign(enemy, { attackCooldownRemaining: cooldown, facingRight });
      const prepared = prepareAIFrame(frame.world, { forecasts: params.forecasts, random: () => 0.5 });
      const history = observeBehavior(undefined, frame.world, self, enemy, params.learningOptions);
      const forecast = createOpponentForecast(prepared, self, enemy, history, 1, 15000, 0);
      const queries: number[] = [];
      const evaluator = createMovementEvaluator({
        frame: prepared, player: self, opponent: enemy, id: 'mage', model: createOpponentModel(),
        goal: enemy, strategy: 'pressure', ninjaSpacing: false, prediction: 1, parameters: params, traits: NEUTRAL_AI_TRAITS,
        opponentForecast: { ...forecast, at: ms => { queries.push(ms); return forecast.at(ms); } },
      });
      const result = evaluator.evaluate(hold);
      evaluator.evaluate(hold);
      expect(new Set(queries).size).toBe(queries.length);
      return { queries, risk: result.risk };
    }
    expect(measure(500, false).queries).toEqual([]);
    const hit = measure(0, true);
    expect(hit.queries).toEqual([]);
    const miss = measure(0, false);
    expect(miss.queries.length).toBeGreaterThan(0);
    expect(hit.risk).toBeGreaterThan(miss.risk);
  });

  it('shifts release probability toward observed full charge without leaking hidden timers', () => {
    const { self, enemy, frame, history } = fixture();
    frame.world.now = SCIENTIST_FULL_CHARGE_MS;
    const release = (start: number) => createOpponentForecast(frame, self, {
      ...enemy, character: CHARACTERS.scientist, isChargingSkill: true, skillChargeStartTime: start,
    }, history, 1, 15000, 0).ability('skill');
    const near = release(50);
    const early = release(500);
    expect(near.activationProbability[0]).toBeGreaterThan(early.activationProbability[0]);
    expect(near.readyWithoutUseProbability[1]).toBe(early.readyWithoutUseProbability[1]);
    expect(near.noActivationProbability).toBeGreaterThan(0);
    frame.world.knowledge = { observerId: 1, health: 'unknown', effects: 'observed', timers: 'unknown',
      attack: 'observed', mana: 'unknown', skill: 'unknown' };
    expect(release(50)).toEqual(release(500));
  });

  it('only credits legal release ticks before an observed overcharge', () => {
    const { self, enemy, frame, history } = fixture();
    const charging = { ...enemy, character: CHARACTERS.scientist, isChargingSkill: true, skillChargeStartTime: 0 };
    const forecast = (remaining: number) => createOpponentForecast({
      ...frame, world: { ...frame.world, now: SCIENTIST_OVERCHARGE_MS - remaining },
    }, self, charging, history, 1, 15000, 0).ability('skill');
    const short = forecast(50);
    expect(short.activationProbability[0]).toBeGreaterThan(0);
    expect(short.activationProbability[0]).toBeLessThan(forecast(100).activationProbability[0]);
    expect(short.activationProbability.slice(1).every(p => p === 0)).toBe(true);
    expect(short.readyWithoutUseProbability[1]).toBe(0);
    expect(forecast(10).noActivationProbability).toBe(1);
  });

  it('does not assign shield starts to other abilities or an already held shield', () => {
    const { frame, self, enemy, history } = fixture();
    const defense = (p: typeof enemy) => behaviorDistribution(history, frame.world, self, p, 1, 15000, 0).probabilities[5];
    const fighter = { ...enemy, character: CHARACTERS.gladiator };
    expect(defense(enemy)).toBe(0);
    expect(defense(fighter)).toBeGreaterThan(0);
    expect(defense({ ...fighter, isShielding: true })).toBe(0);
  });

  it('separates the first ready tick from readiness after possible uses', () => {
    const { frame, self, enemy, history } = fixture();
    enemy.attackCooldownRemaining = 10;
    const attack = createOpponentForecast(frame, self, enemy, history, 1, 15000, 0).ability('attack');
    expect(attack.currentReady).toBe(false);
    expect(attack.earliestReadyMs).toBeCloseTo(frame.world.deltaTime);
    expect(attack.readyWithoutUseProbability[2]).toBe(1);
    expect(attack.readyProbability[2]).toBeLessThan(1);
    expect(attack.readyProbability[1]).toBeCloseTo(1 - attack.activationProbability[0], 12);
  });

  it('cannot activate in an earlier bin when only the next input will be legal', () => {
    const { frame, self, enemy, history } = fixture();
    enemy.attackCooldownRemaining = 110;
    const attack = createOpponentForecast(frame, self, enemy, history, 1, 15000, 0).ability('attack');
    expect(attack.activationProbability[0]).toBe(0);
    expect(attack.earliestReadyMs).toBeCloseTo(frame.world.deltaTime * 7);
    expect(attack.readyProbability[1]).toBe(1);
    expect(attack.activationProbability[1]).toBeGreaterThan(0);
    expect(attack.activationProbability.reduce((sum, p) => sum + p, attack.noActivationProbability)).toBeCloseTo(1, 12);
    attack.readyProbability.forEach((p, i) => {
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThanOrEqual(attack.readyWithoutUseProbability[i]);
    });
  });

  it('reserves shared mana on skill paths without delaying confirmed or unspent ultimate readiness', () => {
    const { frame, self, enemy, history } = fixture();
    const forecast = (skillCooldownRemaining: number) => createOpponentForecast(frame, self,
      { ...enemy, skillCooldownRemaining }, history, 1, 15000, 0);
    const immediate = forecast(0);
    const later = forecast(3000);
    const ready = immediate.ability('ultimate');
    const free = later.ability('ultimate');
    expect(ready.currentReady).toBe(true);
    expect(ready.earliestReadyMs).toBe(0);
    expect(ready.readyWithoutUseProbability).toEqual(free.readyWithoutUseProbability);
    expect(ready.readyProbability[10]).toBeLessThan(free.readyProbability[10]);
    expect(ready.noActivationProbability).toBeGreaterThan(free.noActivationProbability);
    expect(ready.activationProbability.reduce((sum, p) => sum + p, ready.noActivationProbability)).toBeCloseTo(1, 12);
    const reversed = forecast(0);
    reversed.ability('skill');
    expect(ready).toEqual(reversed.ability('ultimate'));
  });

  it('keeps unobserved resources unknown and preserves probability mass', () => {
    const { frame, self, enemy, history } = fixture();
    frame.world.knowledge = { observerId: 1, health: 'unknown', effects: 'observed', timers: 'observed',
      mana: 'unknown', attack: 'observed', skill: 'observed' };
    const low = createOpponentForecast(frame, self, { ...enemy, mana: 0 }, history, 1, 15000, 0).ability('ultimate');
    const high = createOpponentForecast(frame, self, enemy, history, 1, 15000, 0).ability('ultimate');
    expect(low).toEqual(high);
    expect(high.evidence).toBe('unknown');
    expect(high.currentReady).toBeNull();
    expect(high.activationProbability.reduce((sum, p) => sum + p, high.noActivationProbability)).toBeCloseTo(1, 12);
  });

  it('validates every permitted horizon with one projection per issue', () => {
    let history = fixture().history;
    const queried: number[] = [];
    for (let now = 0; now <= 400; now += 100) {
      history = rememberPositionForecast(history, now, 300, 50, time => {
        queried.push(time);
        return { x: 0, y: 0 };
      });
    }
    expect(queried).toEqual([100, 300, 100, 300, 100]);
    expect(history.checks).toHaveLength(5);
  });

  it('only settles outstanding prediction checks after the target observation', () => {
    const { frame, self, enemy, history, params } = fixture();
    const pending = { ...history, checks: [{ at: 100, x: enemy.x + 50, y: enemy.y }] };
    const at50 = observeBehavior(pending, { ...frame.world, now: 50 }, self, enemy, params.learningOptions);
    expect(at50.error).toBeUndefined();
    const at100 = observeBehavior(at50, { ...frame.world, now: 100 }, self, enemy, params.learningOptions);
    expect(at100.error).toBeGreaterThan(0);
    expect(at100.checks).toHaveLength(0);
    expect(pending.checks).toHaveLength(1);
  });

  it.each(AI_PRESET_IDS.flatMap(preset => [[preset, 'E'], [preset, 'F']] as const))(
    '%s policy %s preserves inputs and learning across hidden-resource and diagnostic changes', (preset, policy) => {
    const { frame, enemy } = fixture();
    const settings = createAISettings(preset);
    if (policy === 'F') settings.futureTactics = true;
    else settings.opponentForecast = true;
    settings.parameters.information.mana = false;
    const run = (mana: number, diagnostic: boolean) => {
      let runtime = createDifficultyRuntime(createDifficultySession(731));
      const inputs = [];
      let candidateTraces = 0;
      for (let tick = 0; tick < 72; tick++) {
        const world: AIWorld = { ...frame.world, now: tick * frame.world.deltaTime,
          players: [frame.world.players[0], { ...enemy, mana }] };
        runtime = stepDifficulty(world, settings, runtime, 1, diagnostic ? () => undefined : undefined,
          undefined, undefined, diagnostic ? (stage, event) => {
            if (stage === 'movement' && event.stage === 'candidate-score') candidateTraces++;
          } : undefined);
        inputs.push(runtime.keys);
      }
      expect(runtime.decisionsMade).toBeGreaterThan(0);
      if (preset === 'perfect') {
        expect(runtime.session.model.behavior?.error).toBeDefined();
        if (policy === 'E') expect(candidateTraces > 0).toBe(diagnostic);
      }
      return { runtime, inputs };
    };
    expect(run(100, true)).toEqual(run(0, false));
  });
});
