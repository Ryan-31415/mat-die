import { describe, expect, it, vi } from 'vitest';
import { createAISettings } from '@/types/ai';
import { CHARACTERS, createInitialPlayer } from '@/types/game';
import { MAPS } from '@/types/map';
import { keysForSide, worldForSide } from '@/test/aiEvaluation';
import { createDifficultyRuntime, createDifficultySession, stepDifficulty } from '../difficulty';
import { createOpponentModel } from '../learning';
import { createPerceptionMemory, perceiveWorld } from '../perception';
import { prepareAIFrame, type AIWorld } from '../world';
import { selectGoal } from '../navigation';
import { advise, extractFeatures, TICK_MS, type AssistanceState, type Sample } from './advice';
import { FEATURES, FEATURE_VERSION, infer, loadNetwork, type Network } from './network';
import { labelSamples, type ObservationRecord } from './records';

function fixture(): AIWorld {
  return {
    players: [{ ...createInitialPlayer(1, CHARACTERS.archer), x: 300, y: 440, facingRight: true },
      { ...createInitialPlayer(2, CHARACTERS.mage), x: 500, y: 440 }],
    now: 10000, deltaTime: TICK_MS, platforms: MAPS.default.platforms, mapId: 'default',
    isOvertime: false, roundTimeRemaining: 60, projectiles: [], hazardZones: [], attackHitboxes: [],
    sandstormActive: false, sandstormDirection: 'right', sandstormTimer: 0,
    lightningStrikes: [], soulZones: [], vineShields: [],
  };
}
const fixed = (bias: number[]): Network => ({
  version: FEATURE_VERSION, name: 'unit-test', kind: bias.length === 6 ? 'timing' : 'strategy', features: FEATURES,
  layers: [{ bias, weights: Array(bias.length * FEATURES.length).fill(0) }],
});
const timing = fixed([5, -10, -10, -10, -10, -10]), strategy = fixed([0, 0, 3]);
timing.evidence = [{ high: 40, hits: 36 }, { high: 0, hits: 0 }, { high: 0, hits: 0 }];

describe('event-driven model assistance', () => {
  it('requires independent support before a high score can trigger preemptive combat', () => {
    const w = fixture(), settings = createAISettings('perfect');
    for (const evidence of [undefined, [{ high: 2, hits: 2 }], [{ high: 50, hits: 10 }]]) {
      const result = advise(w, w.now, 2, settings, createOpponentModel(), undefined, { timing: { ...timing, evidence } });
      expect(result?.advice?.caution).toBeGreaterThan(0);
      expect(result?.advice?.imminent).toBe(false);
    }
    expect(loadNetwork({ ...timing, evidence: [{ high: 1, hits: 2 }, ...timing.evidence!.slice(1)] }, 'timing')).toBeUndefined();
  });
  it('rejects missing or incompatible models, nonfinite observations and unsafe shapes', () => {
    expect(loadNetwork(undefined, 'timing')).toBeUndefined();
    expect(loadNetwork(strategy, 'timing')).toBeUndefined();
    expect(loadNetwork({ ...timing, version: 0 }, 'timing')).toBeUndefined();
    expect(loadNetwork({ ...timing, features: [...FEATURES].reverse() }, 'timing')).toBeUndefined();
    expect(loadNetwork({ ...timing, layers: [{ bias: [0], weights: [] }] }, 'timing')).toBeUndefined();
    expect(loadNetwork(fixed([NaN, 0, 0]), 'strategy')).toBeUndefined();
    expect(infer(timing, Array(FEATURES.length).fill(Infinity))).toBeUndefined();
    expect(infer(strategy, Array(FEATURES.length).fill(1))?.reduce((a,b) => a+b)).toBeCloseTo(1);
  });

  it('marks hidden information as missing and ignores tendencies at 0%', () => {
    const settings = createAISettings('perfect'), p = settings.parameters, w = fixture();
    Object.assign(p.information, { mana: false, attackCooldowns: false, skillCooldowns: false, statuses: false, health: false });
    p.learning = 0;
    const model = { ...createOpponentModel(), attackCount: 5, lastAttackAt: 9800, attackInterval: 200 };
    const view = () => perceiveWorld(w, p, createPerceptionMemory(), w.now, () => 0.5, 2).world;
    const input = extractFeatures(view(), 2, settings, model, 0);
    expect(input.length).toBe(FEATURES.length);
    for (const i of [8, 9, 10, 11, 12, 13, 14, 18, 19, 20, 21, 23]) expect(input[i]).toBe(-1);
    Object.assign(w.players[0], { mana: 1, skillCooldownRemaining: 5000, health: 10, isChargingSkill: true });
    expect(extractFeatures(view(), 2, settings, model, 0)).toEqual(input);
    p.prediction = 0;
    expect(advise(view(), w.now, 2, settings, model, undefined, { timing })?.advice).toBeUndefined();
  });

  it('uses matured observations, shares one inference and preserves the RNG in shadow mode', () => {
    const w = fixture(), settings = createAISettings('medium');
    const samples: Sample[] = [];
    let plain = createDifficultyRuntime(createDifficultySession(91)), shadow = plain;
    for (let i = 0; i < 40; i++) {
      w.now += TICK_MS;
      plain = stepDifficulty(w, settings, plain);
      shadow = stepDifficulty(w, settings, shadow, 2, undefined, undefined, undefined,
        { timing, strategy, shadow: true, record: sample => samples.push(sample) });
      expect(shadow.keys).toEqual(plain.keys);
      expect(shadow.session).toEqual(plain.session);
      if (i < 7) expect(samples).toHaveLength(0);
    }
    expect(samples.length).toBeGreaterThan(0);
    expect(samples.length).toBeLessThan(shadow.decisionsMade);
    expect(samples.every(s => s.observationAge >= settings.parameters.reactionMin)).toBe(true);
    expect(createDifficultyRuntime(shadow.session).assistance).toBeUndefined();
  });

  it('keeps each observer aligned with the normalized controller in either seat', () => {
    const w = fixture(), settings = createAISettings('perfect');
    const prior = createDifficultyRuntime(createDifficultySession(302)), sample = vi.fn();
    const native = stepDifficulty(w, settings, prior, 1, undefined, undefined, undefined, { timing, strategy, record: sample });
    const normalized = stepDifficulty(worldForSide(w, 1), settings, prior, 2, undefined, undefined, undefined, { timing, strategy, record: sample });
    expect(native.keys).toEqual(keysForSide(normalized.keys, 1));
    expect(sample.mock.calls[0]).toEqual(sample.mock.calls[1]);
  });

  it('respects horizons, clone exclusion, and degrades confidence after repeated misses', () => {
    const settings = createAISettings('perfect'), w = fixture(), model = createOpponentModel();
    const call = (prior?: AssistanceState) => advise(w, w.now, 2, settings, model, prior, { timing });
    expect(advise(w, w.now + 1900, 2, settings, model, undefined, { timing })?.advice).toBeUndefined();
    const high = call();
    expect(high?.advice?.imminent).toBe(true);
    expect(call(high!.state)?.ranTiming).toBe(false);
    let state = high!.state;
    for (let i = 0; i < 3; i++) { w.now += 450; state = call(state)!.state; }
    expect(state.trust[0]).toBeLessThan(0.6);
    expect(call(state)?.advice?.imminent).toBeFalsy();
    w.players[1].isClone = true;
    expect(call()).toBeUndefined();
  });

  it('maps strategies to different positions and preserves emergency escapes', () => {
    const w = fixture(), frame = prepareAIFrame(w);
    const act = (tactic: 'pressure' | 'kite') => selectGoal(w.players[1], w.players[0], frame, undefined, 1, undefined,
      { tactic, weight: 1, imminent: false, caution: 0 });
    const press = act('pressure'), kite = act('kite');
    expect(press.preferred).toBeLessThan(kite.preferred);
    expect(press.goal.x).not.toBe(kite.goal.x);
    const emergency = selectGoal(w.players[1], w.players[0], frame, { ...press.memory, escapeUntil: w.now + 600 },
      1, undefined, { tactic: 'pressure', weight: 1, imminent: true, caution: 1 });
    expect(emergency.strategy).toBe('escape');
    expect(emergency.memory.appliedTactic).toBeUndefined();
  });

  it('ignores spawn spacing, masks retreat when behind late, and defers to the preset', () => {
    const w = fixture(), settings = createAISettings('perfect'), model = createOpponentModel();
    w.players[0].x = 40;
    expect(advise(w, w.now, 2, settings, model, undefined, { strategy })?.ranStrategy).toBe(false);
    w.players[0].x = 300;
    w.roundTimeRemaining = 5;
    w.players[1].health = 10;
    const result = advise(w, w.now, 2, settings, model, undefined, { strategy, record: vi.fn() });
    expect(result?.sample?.legal).toEqual([true, true, false]);
    expect(result?.sample?.strategy).toEqual([0.5, 0.5, 0]);
    expect(result?.advice?.tactic).not.toBe('kite');
    const easy = advise(w, w.now, 2, createAISettings('easy'), model, undefined, { timing, strategy });
    expect(easy?.ranTiming).toBe(false);
    expect(easy?.advice?.weight).toBe(0.2);
  });

  it('distinguishes charge power from the full bar, and cannot infer hidden cooldowns', () => {
    const w = fixture(), settings = createAISettings('perfect'), model = createOpponentModel();
    settings.parameters.estimation.cooldowns.mode = 'none';
    const input = () => extractFeatures(w, 2, settings, model, 0);
    Object.assign(w.players[0], { character: CHARACTERS.scientist, isChargingSkill: true, skillChargeStartTime: w.now - 1499 });
    expect(input().slice(8, 12)).toEqual([-1,-1,-1,-1]);
    expect(input()[36]).toBe(0);
    w.now++;
    expect(input()[36]).toBe(1);
    expect(input()[14]).toBeLessThan(1);
    w.now += 250;
    expect(input()[14]).toBe(1);
    settings.parameters.information.statusTimers = false;
    expect([input()[14], input()[36]]).toEqual([-1, -1]);
  });

  it('drops stale advice after a visible action, even if the last queued observation has no animation', () => {
    const w = fixture(), settings = createAISettings('perfect'), model = createOpponentModel();
    const first = advise(w, w.now, 2, settings, model, undefined, { timing })!;
    expect(first.advice?.imminent).toBe(true);
    w.now += TICK_MS;
    const next = advise(w, w.now, 2, settings, model, first.state, { timing }, 1)!;
    expect(next.state.forecast).toBeUndefined();
    expect(next.advice).toBeUndefined();
  });

  it('counts simultaneous actions, skips same tick, excludes releases and censors incomplete windows', () => {
    const sample = { side: 1, tick: 10, timing: true, features: Array(57).fill(0) } as ObservationRecord;
    const rows = labelSamples([sample, { ...sample, tick: 12 }, { ...sample, tick: 33 }], [
      { side: 2, tick: 10, kind: 'skill' }, { side: 1, tick: 11, kind: 'attack' },
      { side: 2, tick: 19, kind: 'ultimate' }, { side: 2, tick: 19, kind: 'attack' },
      { side: 2, tick: 20, kind: 'charge' }, { side: 2, tick: 21, kind: 'release' },
      { side: 2, tick: 34, kind: 'attack' },
    ], 34);
    expect(rows).toHaveLength(2);
    expect(rows[0].labels).toEqual([1,1,0,1,1,0]);
    expect(rows[1].labels).toEqual([1,-1,1,-1,1,-1]);
  });

  it('labels release only for the charge already observed', () => {
    const features = Array(57).fill(0);
    features[14] = 0.5;
    const sample = { side: 1, tick: 10, observedTick: 9, timing: true, features } as ObservationRecord;
    const start = { side: 2, tick: 2, kind: 'charge' } as const;
    const release = { side: 2, tick: 22, kind: 'release' } as const;
    const [fired] = labelSamples([sample], [start, release], 40);
    expect(fired.extended.slice(6)).toEqual([0, 1]);
    expect(fired.fine.slice(12)).toEqual([0, 0, 1, 0]);
    expect(fired.remaining[3]).toBe(0.5);
    const [cancelled] = labelSamples([sample], [
      start, { side: 2, tick: 12, kind: 'cancel' }, { side: 2, tick: 13, kind: 'charge' }, release,
    ], 40);
    expect(cancelled.extended.slice(6)).toEqual([0, 0]);
    expect(cancelled.remaining[3]).toBe(-1);
  });
});
