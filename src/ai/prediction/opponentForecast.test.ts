import { describe, expect, it } from 'vitest';
import { CHARACTERS, createInitialPlayer } from '@/types/game';
import { createDifficultyRuntime, createDifficultySession, stepDifficulty } from '@/ai/difficulty/difficulty';
import { createAISettings, AI_PRESET_IDS, AI_PRESETS, NEUTRAL_AI_TRAITS } from '@/types/ai';
import { createOpponentForecast } from './opponentForecast';
import { behaviorDistribution, observeBehavior, rememberPositionForecast } from './opponentBehavior';
import { createMovementEvaluator } from '../decision/movementEvaluation';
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
  it('predicts platform contact without moving the observed fighter', () => {
    const { frame, self, enemy, history } = fixture();
    const forecast = createOpponentForecast(frame, self, enemy, history, 1, 15000, 0);
    expect(forecast.landingMs).toBeGreaterThan(0);
    expect(forecast.at(forecast.landingMs!).primary.phase).toBe('ground');
    expect(enemy.y).toBe(150);
    expect(forecast.at(600).confidence).toBe(0);
    expect(forecast.at(600).points.length).toBeGreaterThan(1);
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

  it('uses the soft forecast for positioning without inventing a collision or erasing counter risk', () => {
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
    expect(adjusted.outgoing).toBeLessThan(original.outgoing);
    expect(candidate.targetAt(0.2)).toEqual(baseline.targetAt(0.2));
  });

  it('separates the first ready tick from readiness after possible uses', () => {
    const { frame, self, enemy, history } = fixture();
    enemy.attackCooldownRemaining = 10;
    const attack = createOpponentForecast(frame, self, enemy, history, 1, 15000, 0).ability('attack');
    expect(attack.currentReady).toBe(false);
    expect(attack.earliestReadyMs).toBeCloseTo(frame.world.deltaTime);
    expect(attack.readyWithoutUseProbability[2]).toBe(1);
    expect(attack.readyProbability[2]).toBeLessThan(1);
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

  it.each(AI_PRESET_IDS)('preserves %s inputs and learning across hidden-resource and diagnostic changes', preset => {
    const { frame, enemy } = fixture();
    const settings = createAISettings(preset);
    settings.opponentForecast = true;
    settings.parameters.information.mana = false;
    const run = (mana: number, diagnostic: boolean) => {
      let runtime = createDifficultyRuntime(createDifficultySession(731));
      const inputs = [];
      for (let tick = 0; tick < 72; tick++) {
        const world: AIWorld = { ...frame.world, now: tick * frame.world.deltaTime,
          players: [frame.world.players[0], { ...enemy, mana }] };
        runtime = stepDifficulty(world, settings, runtime, 1, diagnostic ? () => undefined : undefined);
        inputs.push(runtime.keys);
      }
      expect(runtime.decisionsMade).toBeGreaterThan(0);
      if (preset === 'perfect') expect(runtime.session.model.behavior?.error).toBeDefined();
      return { runtime, inputs };
    };
    expect(run(100, true)).toEqual(run(0, false));
  });
});
