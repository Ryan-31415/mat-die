import { describe, expect, it } from 'vitest';
import { CHARACTERS, createInitialPlayer } from '@/types/game';
import { createDifficultyRuntime, createDifficultySession, stepDifficulty } from '@/ai/difficulty/difficulty';
import { createAISettings, AI_PRESET_IDS, AI_PRESETS } from '@/types/ai';
import { createOpponentForecast } from './opponentForecast';
import { behaviorDistribution, observeBehavior, rememberPositionForecast } from './opponentBehavior';
import type { AIFrame, AIWorld } from '@/ai/observation/world';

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
