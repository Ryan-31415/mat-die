import legacy from './legacy-c.json';
import { describe, expect, it } from 'vitest';
import { defaultConfig, parseConfig, validSeed } from './config';
import { CHARACTERS } from '@/types/game';
import { createSpectateSession, preview } from './session';
import { createPlaybackRound, parseReplay } from './playback';
import { keyMask, maskKeys, packMasks, unpackMasks } from './codec';
import { readStats, sumStats } from './stats';
import { EMPTY_INPUT } from '@/engine/input';
import { selectAIPreset } from '@/types/ai';
import { createMatchStagnation, recordMatchStagnation, matchStagnationSummary } from '../ai-benchmark/stagnation.mjs';

describe('spectate engine', () => {
  it('validates settings without mutating the defaults or normal-game settings', () => {
    const config = defaultConfig();
    expect(config.ai[0].difficulty).toBe('hard');
    expect(Object.values(config.ai[0].traits).every(t => !t.automatic && t.value === 1)).toBe(true);
    config.ai[0] = selectAIPreset(config.ai[0], 'perfect');
    config.ai[0].traits.aggression.value = 2;
    expect(config.ai[1].difficulty).toBe('hard');
    expect(config.ai[1].traits.aggression.value).toBe(1);
    expect(parseConfig(JSON.parse(JSON.stringify(config)))).toEqual(config);
    expect(parseConfig({ ...config, seed: -1 })).toBeUndefined();
    expect(parseConfig({ ...config, seconds: 5 })).toBeUndefined();
    expect(parseConfig({ ...config, characters: ['__proto__', 'archer'] })).toBeUndefined();
    expect(validSeed(0xffffffff)).toBe(true);
    expect(validSeed(0x100000000)).toBe(false);
  });
  it('packs inputs across byte boundaries using the benchmark layout', () => {
    const masks = [0, 0x3fff, 1234, 4, 0, 0x3fff];
    expect(Array.from(unpackMasks(packMasks(masks), masks.length))).toEqual(masks);
    const input = { ...EMPTY_INPUT, a: true, backslash: true };
    expect(maskKeys(keyMask(input))).toEqual(input);
    expect(() => unpackMasks('AA==', 2)).toThrow();
  });
  it('creates a frozen preview and independently reproducible partial sessions', () => {
    const config = defaultConfig();
    config.characters = ['ninja', 'hacker'];
    config.ai[0] = selectAIPreset(config.ai[0], 'easy');
    config.ai[1] = selectAIPreset(config.ai[1], 'medium');
    const before = preview(config);
    const a = createSpectateSession(config), b = createSpectateSession(config);
    expect(before.now).toBe(a.state.now);
    expect(before.players).toEqual(a.state.players);
    for (let i = 0; i < 640; i++) a.step();
    const replay = a.replay();
    for (let i = 0; i < 320; i++) b.step();
    b.replay(); // reading a partial recording must not affect subsequent simulation
    for (let i = 0; i < 320; i++) b.step();
    expect(a.replay()).toEqual(b.replay());
    expect(replay.rounds[0].ticks).toBe(640);
    const file = parseReplay(JSON.parse(JSON.stringify(replay)));
    expect(file.traits).toEqual(replay.traits);
    expect(parseReplay({ ...replay, traits: undefined }).traits).toBeUndefined();
    const points = new Map();
    const linear = createPlaybackRound(file, 0, points);
    while (!linear.ended) linear.step();
    const restored = createPlaybackRound(file, 0, points, 600);
    expect(restored.tick).toBe(600);
    while (!restored.ended) restored.step();
    expect(restored.state).toEqual(linear.state);
    expect(restored.verify()).toBe(true);
    const player = createPlaybackRound(file, 0);
    while (!player.ended) player.step();
    expect(player.verify()).toBe(true);
    expect(player.state.players).toEqual(a.state.players);
    expect(player.state.projectiles).toEqual(a.state.projectiles);
    expect(readStats(player.state).map(side => side.damage)).toEqual(readStats(a.state).map(side => side.damage));
  }, 30000);
  // Frozen inputs from 7dcdad4. Disabling stagnation does not undo strategy changes.
  it.each(['expert', 'perfect'] as const)('plays the original C recording (%s)', difficulty => {
    const perfect = difficulty === 'perfect';
    const record = perfect ? legacy.perfectdisabled : legacy.expertdisabled;
    const round = record.rounds[0];
    expect(round.ticks).toBe(perfect ? 3600 : 1987);
    expect(round.winner).toBe(perfect ? 1 : 2);
    expect(round.finalHealth).toEqual(perfect ? [66.5, 4.969999999999914] : [0, 69.44999999999995]);
    expect(round).not.toHaveProperty('stagnationEvents');
    for (const recording of perfect ? [record, legacy.perfectactive] : [record]) {
      const file = parseReplay(recording);
      if (recording === legacy.perfectactive) {
        expect(file.rounds[0].ticks).toBe(2843);
        expect(file.rounds[0].stagnationEvents?.flat().some(event =>
          event.failure?.phase === 'applied' && event.failure.mode === 'recheck')).toBe(true);
      }
      const playback = createPlaybackRound(file, 0);
      while (!playback.ended) playback.step();
      expect(playback.verify()).toBe(true);
    }
  });

  it.each(['expert', 'perfect'] as const)('checks stagnation and replay on the reported ice-mage / hacker seed (%s vs perfect)', async difficulty => {
    const config = defaultConfig();
    config.seed = 152023400;
    config.characters = ['ice-mage', 'hacker'];
    config.maxRounds = 1;
    config.ai = [selectAIPreset(config.ai[0], difficulty), selectAIPreset(config.ai[1], 'perfect')];
    const perfect = difficulty === 'perfect';
    for (const ai of config.ai) ai.stagnationEnabled = false;
    const baseline = createSpectateSession(config);
    const baselineTracker = createMatchStagnation(baseline.state);
    for (let i = 0; i < 3600; i++) {
      if (i % 300 === 0) await new Promise(resolve => setTimeout(resolve, 0));
      baseline.step();
      recordMatchStagnation(baselineTracker, baseline.state);
    }
    const round = baseline.replay().rounds[0];
    expect(round.stagnationEvents).toBeUndefined();
    const baselinePlayback = createPlaybackRound(parseReplay(JSON.parse(JSON.stringify(baseline.replay()))), 0);
    while (!baselinePlayback.ended) baselinePlayback.step();
    expect(baselinePlayback.verify()).toBe(true);
    for (const ai of config.ai) ai.stagnationEnabled = true;
    const current = createSpectateSession(config);
    const currentTracker = createMatchStagnation(current.state);
    for (let i = 0; i < 3600 && current.state.isRoundActive; i++) {
      if (i % 300 === 0) await new Promise(resolve => setTimeout(resolve, 0));
      current.step();
      recordMatchStagnation(currentTracker, current.state);
    }
    const before = matchStagnationSummary(baselineTracker)!;
    const after = matchStagnationSummary(currentTracker)!;
    console.info('STAGNATION_REGRESSION', JSON.stringify({ baseline: before, current: after }));
    if (!perfect) {
      expect(after.nonStrategicRate).toBeLessThanOrEqual(38 / 1217 + 1e-9);
      expect(after.longestStagnationMs).toBeLessThanOrEqual(98 * 1000 / 60 + 1e-6);
    }
    if (before.stagnationMs === 0) {
      // A proactive policy may prevent the stall before either recovery can run.
      expect(after.stagnationMs).toBe(0);
      expect(after.longestStagnationMs).toBe(0);
    } else {
      expect(after.stagnationRate).toBeLessThan(before.stagnationRate);
      expect(after.longestStagnationMs).toBeLessThan(before.longestStagnationMs);
    }
    const replay = current.replay();
    expect(replay.rounds[0].stagnationEvents).toBeDefined();
    expect(current.stagnationTimeline).toEqual({
      ticks: replay.rounds[0].ticks,
      stagnationEvents: replay.rounds[0].stagnationEvents,
      stagnationTruncated: replay.rounds[0].stagnationTruncated || undefined,
    });
    const playback = createPlaybackRound(parseReplay(JSON.parse(JSON.stringify(replay))), 0);
    while (!playback.ended) playback.step();
    expect(playback.verify()).toBe(true);
  }, 120000);
  it.each(['mage', 'hacker'] as const)('checks actual intervention against %s', async enemy => {
    const strict = enemy === 'mage';
    const config = defaultConfig();
    config.seed = strict ? 731 : 152023400;
    config.characters = ['ice-mage', enemy];
    config.maxRounds = 1;
    config.ai = [selectAIPreset(config.ai[0], 'perfect'), selectAIPreset(config.ai[1], 'perfect')];
    const play = async () => {
      const session = createSpectateSession(config);
      const tracker = createMatchStagnation(session.state);
      for (let i = 0; i < 3600 && session.state.isRoundActive; i++) {
        // Let the test worker deliver pending progress messages during CPU-heavy simulations.
        if (i % 300 === 0) await new Promise(resolve => setTimeout(resolve, 0));
        session.step();
        recordMatchStagnation(tracker, session.state);
      }
      return { session, metrics: matchStagnationSummary(tracker)! };
    };
    const { session, metrics } = await play();
    for (const ai of config.ai) ai.tacticalFailure = 'off';
    const off = await play();
    const baseline = off.metrics;
    for (const ai of config.ai) ai.tacticalFailure = 'observe';
    const observed = await play();
    const inputs = (result: typeof off) => {
      const round = result.session.replay().rounds[0];
      return [round.p1Inputs, round.p2Inputs];
    };
    expect(inputs(observed)).toEqual(inputs(off));
    for (const side of [1, 2]) {
      const rng = (result: typeof off) => result.session.state.evaluationState!.controllers[side].session.randomState;
      expect(rng(observed)).toBe(rng(off));
    }
    if (!strict) {
      // The active C recording lasted 2843 ticks, including 303 non-strategic ticks.
      expect(metrics.nonStrategicRate).toBeLessThanOrEqual(303 / 2843 + 1e-9);
      expect(metrics.nonStrategicMs).toBeLessThanOrEqual(5050 + 1e-6);
      expect(metrics.longestStagnationMs).toBeLessThanOrEqual(3300 + 1e-6);
      expect(metrics.nonStrategicRate).toBeLessThanOrEqual(baseline.nonStrategicRate);
      expect(metrics.nonStrategicMs).toBeLessThanOrEqual(baseline.nonStrategicMs);
      expect(metrics.longestStagnationMs).toBeLessThanOrEqual(baseline.longestStagnationMs);
      return;
    }
    expect(metrics.nonStrategicRate).toBeLessThan(baseline.nonStrategicRate);
    expect(metrics.nonStrategicMs).toBeLessThan(baseline.nonStrategicMs);
    expect(metrics.longestStagnationMs).toBeLessThan(baseline.longestStagnationMs);
    const replay = parseReplay(JSON.parse(JSON.stringify(session.replay())));
    expect(replay.rounds[0].stagnationEvents?.flat().some(event =>
      event.failure?.phase === 'applied' && event.failure.mode === 'recheck')).toBe(true);
    const playback = createPlaybackRound(replay, 0);
    while (!playback.ended) playback.step();
    expect(playback.verify()).toBe(true);
  }, 60_000);

  it('checks partial schema 1 tick counts, winner and final health', () => {
    const ticks = 60;
    const legacy = { schemaVersion: 1, map: 'default', environmentSeed: 731,
      seconds: 60, startTime: 10000, ticks, winner: null,
      p1: { character: 'gladiator' }, p2: { character: 'archer' },
      finalHealth: [CHARACTERS.gladiator.maxHealth, CHARACTERS.archer.maxHealth],
      p1Inputs: packMasks(Array(ticks).fill(0)), p2Inputs: packMasks(Array(ticks).fill(0)) };
    const verify = (data: unknown) => {
      const player = createPlaybackRound(parseReplay(data), 0);
      while (!player.ended) player.step();
      return player.verify();
    };
    expect(verify(legacy)).toBe(true);
    expect(verify({ ...legacy, finalHealth: [1, 1] })).toBe(false);
    expect(verify({ ...legacy, seconds: 0.1 })).toBe(false);
  });
  it('validates match scores, overtime and completion metadata using match rules', () => {
    const replay = createSpectateSession(defaultConfig()).replay();
    const round = replay.rounds[0];
    const first = { ...round, winner: 1 as const };
    const second = { ...first, number: 2 };
    const complete = { ...replay, complete: true, winner: 1 as const, scores: [2, 0], rounds: [first, second] };
    expect(parseReplay(complete).winner).toBe(1);
    expect(() => parseReplay({ ...complete, winner: 2 })).toThrow();
    expect(() => parseReplay({ ...complete, scores: [1, 1] })).toThrow();
    expect(() => parseReplay({ ...complete, complete: false })).toThrow();
    expect(() => parseReplay({ ...complete, rounds: [first, second, { ...round, number: 3 }] })).toThrow();
    expect(() => parseReplay({ ...complete, rounds: [first, { ...second, overtime: true }] })).toThrow();
    const draws = [1, 2, 3].map(number => ({ ...round, number, winner: 'draw' as const }));
    const overtime = { ...replay, rounds: [...draws, { ...round, number: 4, overtime: true }] };
    expect(parseReplay(overtime).rounds[3].overtime).toBe(true);
    expect(() => parseReplay({ ...overtime, rounds: [...draws, { ...round, number: 4 }] })).toThrow();
  });
  it('records completed rounds and aggregates additive counters exactly once', () => {
    const config = defaultConfig();
    config.seconds = 30;
    config.maxRounds = 3;
    config.ai = config.ai.map(ai => selectAIPreset(ai, 'easy')) as typeof config.ai;
    const session = createSpectateSession(config);
    let firstRound: ReturnType<typeof session.replay> | undefined;
    // At most three normal rounds plus overtime and their presentation delays.
    for (let i = 0; i < 8000 && !session.finished; i++) {
      session.step();
      if (!firstRound && session.state.combatVisual.roundId === 2) firstRound = session.replay();
    }
    expect(session.finished).toBe(true);
    expect(firstRound?.rounds.length).toBe(2);
    const replay = session.replay();
    expect(replay.complete).toBe(true);
    expect(replay.rounds.length).toBeGreaterThanOrEqual(2);
    expect(replay.statistics).toEqual(sumStats(...replay.rounds.map(r => r.statistics)));
    expect(session.statistics(true)).toEqual(replay.statistics);
    const file = parseReplay(JSON.parse(JSON.stringify(replay)));
    for (let i = 0; i < file.rounds.length; i++) {
      const player = createPlaybackRound(file, i);
      while (!player.ended) player.step();
      expect(player.verify()).toBe(true);
    }
  }, 60000);
});
