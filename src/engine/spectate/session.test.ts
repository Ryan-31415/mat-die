import { describe, expect, it } from 'vitest';
import { defaultConfig, parseConfig, validSeed } from './config';
import { createSpectateSession, preview } from './session';
import { createPlaybackRound, parseReplay } from './playback';
import { keyMask, maskKeys, packMasks, unpackMasks } from './codec';
import { sumStats } from './stats';
import { EMPTY_INPUT } from '@/engine/input';
import { selectAIPreset } from '@/types/ai';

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
    for (let i = 0; i < 240; i++) a.step();
    const replay = a.replay();
    for (let i = 0; i < 120; i++) b.step();
    b.replay(); // reading a partial recording must not affect subsequent simulation
    for (let i = 0; i < 120; i++) b.step();
    expect(a.replay()).toEqual(b.replay());
    expect(replay.rounds[0].ticks).toBe(240);
    const file = parseReplay(JSON.parse(JSON.stringify(replay)));
    const player = createPlaybackRound(file, 0);
    while (!player.ended) player.step();
    expect(player.verify()).toBe(true);
    expect(player.state.players).toEqual(a.state.players);
    expect(player.state.projectiles).toEqual(a.state.projectiles);
  }, 30000);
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
