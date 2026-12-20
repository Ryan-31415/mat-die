import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

// The map assigned to each opposing character is reserved for independent
// confirmation. The two seat orders and all rounds share a seed and group.
export function protocol(arena) {
  const maps = Object.keys(arena.MAPS).sort();
  assert(maps.length >= 2);
  return { version: 2, heldOut: Object.fromEntries(arena.characterOrder.map((id, i) => [id, maps[i % maps.length]])) };
}
export function createSchedule(arena, options, mode, models = {}, epoch = 0) {
  const jobs = [], characters = arena.characterOrder, n = characters.length;
  const maps = Object.keys(arena.MAPS).sort();
  const { heldOut } = protocol(arena);
  const partition = { train: 0, development: 1, final: 2 }[options.split];
  const seedBase = createHash('sha256').update(JSON.stringify([options.seed, epoch])).digest().readUInt32LE();
  const rng = arena.seededRandom(seedBase);
  const offset = Math.floor(rng.next() * n);
  const startMap = Math.floor(rng.next() * (maps.length - 1));
  for (let i = 0; i < options.pairs; i++) {
    // A bijection modulo 2^30 prevents duplicate seeds in the same run.
    const seed = partition * 0x40000000 + ((seedBase + Math.imul(i, 0x9e3779b1)) & 0x3fffffff);
    const cycle = Math.floor(i / n), seat = i % n;
    const character = characters[seat];
    const opponent = characters[(seat + cycle + offset) % n];
    const available = maps.filter(m => m !== heldOut[opponent]);
    const map = options.split === 'final' ? heldOut[opponent] :
      available[(startMap + seat + 2 * cycle + Math.floor(cycle / n)) % available.length];
    const script = options.opponent === 'mixed' && (seat + 2 * cycle + Math.floor(cycle / n)) % 5 === 2;
    const group = [options.split, seed, character, opponent, map, script ? 'feint' : 'rules'].join('/');
    for (const side of [1, 2]) jobs.push({ group, seed, character, opponent, map, script, side,
      seconds: options.seconds, rounds: options.rounds, preset: options.preset, maxTicks: options.maxTicks,
      mode, models, exploration: (options.seed + epoch + 79) >>> 0 });
  }
  return jobs;
}
