import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { cpus } from 'node:os';
import { resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';

const require = createRequire(import.meta.url);
const baseline = process.env.ENGINE_BASELINE ?? '40c99f10208d';
const delta = 1000 / 60;
const startTime = 10_000;
const count = Number(process.argv[2] ?? 1000);
const repetitions = Number(process.argv[3] ?? 5);
assert(Number.isInteger(count) && count > 0 && Number.isInteger(repetitions) && repetitions > 0);
async function load(contents, resolveDir) {
  const out = await build({
    stdin: { contents, resolveDir, loader: 'ts' }, bundle: true, write: false,
    alias: { '@': resolve('src') }, platform: 'node', format: 'cjs', external: ['react'],
  });
  const module = { exports: {} };
  new Function('require', 'module', 'exports', out.outputFiles[0].text)(require, module, module.exports);
  return module.exports;
}
const { createRound, CHARACTERS, EMPTY_INPUT, createSeededEngineRandom } = await load(
  "export * from './src/engine/round'; export * from './src/types/game'; export * from './src/engine/input'; export * from './src/engine/random';", process.cwd());
const { useGameEngine } = await load(execFileSync('git', ['show', baseline + ':src/hooks/useGameEngine.ts'], { encoding: 'utf8' }), resolve('src/hooks'));
const dom = new JSDOM('<!doctype html><body></body>');
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { renderHook, act } = require('@testing-library/react');

const players = [CHARACTERS.archer, CHARACTERS.mage];
const input = tick => ({ ...EMPTY_INPUT, d: tick < 30, arrowLeft: tick < 25, f: tick > 40, shift: tick > 40 });
const result = state => [state.roundWinner, ...state.players.flatMap(p => [p.health, p.x, p.y])];
function before(seed) {
  const saved = { setInterval, clearInterval, setTimeout, clearTimeout, now: Date.now };
  const timed = new Map();
  let now = startTime, counter = 0;
  const schedule = (callback, delay, interval) => {
    const id = ++counter;
    timed.set(id, { callback, at: now + delay, interval });
    return id;
  };
  globalThis.setInterval = (callback, delay) => schedule(callback, delay, delay);
  globalThis.setTimeout = (callback, delay) => schedule(callback, delay, 0);
  globalThis.clearTimeout = globalThis.clearInterval = id => timed.delete(id);
  Date.now = () => now;
  let game;
  try {
    const runtime = { random: createSeededEngineRandom(seed) };
    game = renderHook(() => useGameEngine(...players, 2, () => {}, 'multi', false, 1, 'default', undefined, false, undefined, runtime));
    const keys = { current: EMPTY_INPUT };
    act(() => game.result.current.setKeysRef(keys));
    for (let tick = 1; tick <= 120; tick++) {
      keys.current = input(tick);
      now = startTime + tick * delta;
      act(() => {
        for (const [id, timer] of [...timed]) {
          if (timer.at > now + 1e-8 || !timed.has(id)) continue;
          if (timer.interval) timer.at += timer.interval;
          else timed.delete(id);
          timer.callback();
        }
      });
    }
    return result(game.result.current.gameState);
  } finally {
    game?.unmount();
    Date.now = saved.now;
    delete saved.now;
    Object.assign(globalThis, saved);
  }
}
function after(seed) {
  const game = createRound({ players, roundTimeLimit: 2, seed, startTime });
  for (let tick = 1; tick <= 120; tick++) game.step(input(tick));
  return result(game.state);
}
const rounds = { before, after };
const samples = { before: [], after: [] };
for (let seed = 0; seed < Math.min(20, count); seed++) {
  const left = before(seed), right = after(seed);
  assert.equal(left[0], right[0]);
  for (let i = 1; i < left.length; i++) assert(Math.abs(left[i] - right[i]) < 1e-6, [seed, left, right].join(' '));
}
for (let rep = 0; rep < repetitions; rep++) {
  for (const version of rep % 2 ? ['after', 'before'] : ['before', 'after']) {
    const start = performance.now();
    for (let seed = 0; seed < count; seed++) assert.notEqual(rounds[version](seed)[0], null);
    samples[version].push(performance.now() - start);
  }
}
const median = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
console.log(JSON.stringify({ baseline, node: process.version, cpu: cpus()[0]?.model,
  roundsPerSample: count, simulationSeconds: 2, samplesMs: samples, speedup: median(samples.before) / median(samples.after),
}, null, 2));
dom.window.close();
