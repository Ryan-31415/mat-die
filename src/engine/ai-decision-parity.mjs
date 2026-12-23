import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { inspect, isDeepStrictEqual, parseArgs } from 'node:util';
import { bundleEngine, createMatch, loadEngine, makeJobs, parseConfig } from './ai-benchmark.mjs';

function firstDifference(expected, actual, path = 'tick') {
  if (isDeepStrictEqual(expected, actual)) return null;
  if (expected && actual && typeof expected === 'object' && typeof actual === 'object' &&
      Object.getPrototypeOf(expected) === Object.getPrototypeOf(actual) &&
      (Array.isArray(expected) || Object.getPrototypeOf(expected) === Object.prototype)) {
    for (const key of new Set([...Object.keys(expected), ...Object.keys(actual)])) {
      const field = path + '.' + key;
      if (Object.hasOwn(expected, key) !== Object.hasOwn(actual, key)) return field + ': field presence differs';
      const difference = firstDifference(expected[key], actual[key], field);
      if (difference) return difference;
    }
  }
  const format = value => inspect(value, { depth: 1, maxArrayLength: 5, maxStringLength: 200 });
  return path + ': ' + format(expected) + ' -> ' + format(actual);
}

export function assertTickEqual(expected, actual, context) {
  const difference = firstDifference(expected, actual);
  if (difference) throw new Error(context + ' ' + difference);
}

function createReplay(engine, job, detail, projectCombatDiagnostics) {
  const trace = { decisions: [], random: [] };
  const { game, limit } = createMatch(engine, job, undefined, trace, undefined, detail);
  return {
    get active() { return game.state.isRoundActive && game.tick < limit; },
    read() {
      const state = projectCombatDiagnostics ? { ...game.state, diagnostics: undefined } : game.state;
      return { tick: game.tick, trace, state };
    },
    step() {
      trace.decisions.length = 0;
      trace.random.length = 0;
      const before = detail ? game.state : undefined;
      detail?.begin(game.tick + 1);
      game.step(engine.EMPTY_INPUT);
      detail?.end(before, game.state);
    },
  };
}

export function compareMatch(baseline, candidate, job, detail, compareDiagnosticsToggle = false) {
  const expected = createReplay(baseline, compareDiagnosticsToggle ? { ...job, diagnostics: false } : job, undefined, compareDiagnosticsToggle);
  const actual = createReplay(candidate, job, detail, compareDiagnosticsToggle);
  const match = 'Match ' + JSON.stringify(job) + ', tick ';
  assertTickEqual(expected.read(), actual.read(), match + '0');
  while (expected.active && actual.active) {
    expected.step();
    actual.step();
    const frame = expected.read();
    assertTickEqual(frame, actual.read(), match + frame.tick);
  }
  assert.equal(expected.active, actual.active, match + expected.read().tick + ': different match termination');
  return expected.read().tick;
}

async function main() {
  const options = {
    baseline: { type: 'string' }, candidate: { type: 'string' }, preset: { type: 'string' },
    difficulties: { type: 'string' }, characters: { type: 'string' }, maps: { type: 'string' },
    seeds: { type: 'string' }, seed: { type: 'string' }, seconds: { type: 'string' },
    'max-ticks': { type: 'string' }, 'match-id': { type: 'string', multiple: true },
  };
  const { values: args } = parseArgs({ options });
  assert(args.baseline, 'Provide --baseline with the source directory of the pinned baseline');
  const [before, after] = await Promise.all([
    bundleEngine(resolve(args.baseline)),
    bundleEngine(args.candidate ? resolve(args.candidate) : undefined),
  ]);
  const baseline = loadEngine(before);
  const candidate = loadEngine(after);
  const jobs = makeJobs(parseConfig(baseline, { preset: 'smoke', ...args }));
  const ids = args['match-id']?.map(value => {
    assert(/^\d+$/.test(value) && Number(value) < jobs.length, 'Unknown match id: ' + value);
    return Number(value);
  });
  const selectedJobs = ids ? [...new Set(ids)].map(id => jobs[id]) : jobs;
  let ticks = 0;
  for (const job of selectedJobs) ticks += compareMatch(baseline, candidate, job);
  console.log('AI decision parity passed (' + selectedJobs.length + ' matches, ' + ticks + ' ticks).');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => { console.error(error); process.exitCode = 1; });
}
