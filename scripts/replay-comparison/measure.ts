import { it, expect } from 'vitest';
import { performance } from 'node:perf_hooks';
import { writeFileSync } from 'node:fs';
import { createPlaybackRound, parseReplay } from '@/engine/spectate/playback';
import { createRound } from '@/engine/round';
import { CHARACTERS } from '@/types/game';
import { packMasks } from '@/engine/spectate/codec';

it('measures identical deterministic replay workloads', () => {
  const candidate = process.env.REPLAY_VARIANT === 'candidate';
  const ticks = 36000;
  const input = packMasks(Array(ticks).fill(0));
  const makeFile = (n: number, packed: string) => parseReplay({
    schemaVersion: 1, map: 'default', ticks: n, startTime: 10000,
    environmentSeed: 731, seconds: 0, winner: null,
    finalHealth: [120, 105],
    p1: { character: 'gladiator', difficulty: 'hard' },
    p2: { character: 'archer', difficulty: 'hard' },
    p1Inputs: packed, p2Inputs: packed,
  });
  // Derive the actual initial health from the engine, not metadata assumptions.
  const file = makeFile(ticks, input);
  const initial = createRound({ players: [CHARACTERS.gladiator, CHARACTERS.archer],
    gameMode: 'multi', mapId: 'default', roundTimeLimit: 0, seed: 731, startTime: 10000 });
  file.rounds[0].finalHealth = [initial.state.players[0].health, initial.state.players[1].health];
  const create = createPlaybackRound as unknown as (f: typeof file, i: number, p?: Map<number, unknown>, t?: number) => ReturnType<typeof createPlaybackRound>;
  const timed = (fn: () => void) => { const start = performance.now(); fn(); return performance.now() - start; };
  const advance = (game: ReturnType<typeof createPlaybackRound>, target: number) => {
    while (game.tick < target && !game.ended) game.step();
    expect(game.tick).toBe(target);
  };
  // Warm up both modes without cache.
  advance(create(file, 0), 6000);
  const samples = [];
  for (let i = 0; i < 3; i++) {
    const linear = create(file, 0);
    const linearMs = timed(() => advance(linear, ticks));
    expect(linear.verify()).toBe(true);
    const points = new Map<number, unknown>();
    let game = create(file, 0, candidate ? points : undefined, 0);
    const firstSeekMs = timed(() => { game = create(file, 0, candidate ? points : undefined, ticks); advance(game, ticks); });
    expect(game.verify()).toBe(true);
    const rewindMs = [];
    for (const target of [35999, 35998, 35997]) {
      rewindMs.push(timed(() => { game = create(file, 0, candidate ? points : undefined, target); advance(game, target); }));
    }
    expect(game.state.players).toEqual((() => { const reference = create(file, 0); advance(reference, 35997); return reference.state.players; })());
    const serializedBytes = Buffer.byteLength(JSON.stringify([...points]), 'utf8');
    expect(points.size).toBeLessThanOrEqual(12);
    samples.push({ linearMs, firstSeekMs, rewindMs, checkpointCount: points.size, serializedBytes, heapUsedBytes: process.memoryUsage().heapUsed });
  }
  const longTicks = 990000;
  let stress: { ticks: number; ms: number; checkpointCount: number; serializedBytes: number } | undefined;
  if (process.env.REPLAY_STRESS === '1') {
    const long = makeFile(longTicks, packMasks(Array(longTicks).fill(0)));
    long.rounds[0].finalHealth = file.rounds[0].finalHealth;
    const points = new Map<number, unknown>();
    const game = create(long, 0, candidate ? points : undefined, longTicks);
    const ms = timed(() => { advance(game, longTicks); });
    expect(game.verify()).toBe(true);
    expect(points.size).toBeLessThanOrEqual(12);
    stress = { ticks: longTicks, ms, checkpointCount: points.size, serializedBytes: Buffer.byteLength(JSON.stringify([...points]), 'utf8') };
  }
  writeFileSync(process.env.REPLAY_RESULT!, JSON.stringify({ samples, stress }));
}, 180000);
