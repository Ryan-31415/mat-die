// Development screen. Run each AI on the same D vs D observations, including
// both controllers and engine work. Only the recorded keys drive the match.
import assert from 'node:assert/strict';
import { runMatch } from './ai-benchmark/match.mjs';
import { seedFor } from './ai-benchmark/schedule.mjs';
import { parseArgs } from 'node:util';
import { bundleEngine, loadAIVersion, loadEngine, root } from './ai-benchmark/bundle.mjs';

const { values } = parseArgs({ options: {
  baseline: { type: 'string' }, before: { type: 'string' }, live: { type: 'boolean' }, 'future-tactics': { type: 'boolean' }, 'candidate-off': { type: 'boolean' },
  screen: { type: 'boolean' }, memory: { type: 'string' }, matches: { type: 'string', default: '52' }, 'min-ticks': { type: 'string', default: '0' },
} });
assert(values.baseline && values.before, 'Pass --baseline <D checkout> --before <previous E checkout>');
const memoryPolicy = values.memory;
assert(!memoryPolicy || ['D', 'E', 'F'].includes(memoryPolicy) && global.gc, 'Pass --expose-gc and --memory D|E|F');
const engineSource = await bundleEngine(values.baseline);
const engine = loadEngine(engineSource);
const dirs = { D: values.baseline, E: values.before, candidate: root };
const version = memoryPolicy === 'F' ? 'candidate' : memoryPolicy;
const agents = {}, bundleHashes = {};
for (const name of version ? [version] : Object.keys(dirs)) {
  const bundled = await loadAIVersion(dirs[name]);
  agents[name] = bundled.api;
  bundleHashes[name] = bundled.bundleSha256;
}
const fixtures = [
  ['gladiator', 'archer', 'default', 1370529566],
  ['mage', 'ice-mage', 'graveyard', 1179381821],
  ['scientist', 'ninja', 'volcano', 743173654],
  ['reaper', 'rocketeer', 'wasteland', 1677642730],
];
if (memoryPolicy) {
  const matches = Number(values.matches), minTicks = Number(values['min-ticks']);
  assert(Number.isSafeInteger(matches) && matches >= 4 && Number.isSafeInteger(minTicks) && minTicks >= 0);
  const readings = [];
  let ticks = 0;
  let i = 0;
  while (i < matches || ticks < minTicks) {
    const [a, b, map, seed] = fixtures[i % fixtures.length];
    const player = (character, role) => ({ character, difficulty: 'perfect', version,
      opponentForecast: memoryPolicy === 'E', futureTactics: memoryPolicy === 'F',
      seed: seedFor(seed, i, role) });
    const result = runMatch(engine, { id: i, map, seconds: 60, maxRounds: 3, environmentSeed: seedFor(seed, i, 0),
      p1: player(a, 1), p2: player(b, 2) }, agents);
    ticks += result.ticks;
    i++;
    if (i % 4 === 0 || i >= matches && ticks >= minTicks) {
      global.gc();
      readings.push({ matches: i, ticks, ...process.memoryUsage() });
    }
  }
  console.log(JSON.stringify({ policy: memoryPolicy, node: process.version, bundleHashes, matches: i, ticks, readings }, null, 2));
  process.exit(0);
}
const tapes = fixtures.map(() => [[], []]);

function run(name, record = false, profile = false) {
  const agent = agents[name], settings = engine.createAISettings('perfect');
  if (name === 'E') settings.opponentForecast = true;
  if (name === 'candidate' && !values['candidate-off']) {
    if (values['future-tactics']) settings.futureTactics = true;
    else settings.opponentForecast = true;
  }
  const decisions = [], stages = {};
  const measure = (phase, ms) => {
    stages[phase] = (stages[phase] ?? 0) + ms;
    if (phase === 'decision') decisions.push(ms);
  };
  let ai = 0, ticks = 0;
  const start = performance.now();
  for (const [i, [a, b, mapId, seed]] of fixtures.entries()) {
    let tick = 0;
    const controller = side => {
      let state = agent.createDifficultyRuntime(agent.createDifficultySession(30 + side));
      const tape = tapes[i][side - 1];
      return raw => {
        const before = performance.now();
        state = agent.stepDifficulty(raw, settings, state, side, undefined, measure, profile ? measure : undefined);
        ai += performance.now() - before;
        if (record) tape.push(state.keys);
        if (values.live) return state.keys;
        return tape[tick];
      };
    };
    const game = engine.createMatch({
      players: [engine.CHARACTERS[a], engine.CHARACTERS[b]], mapId, seed, startTime: 10000,
      gameMode: 'multi', roundTimeLimit: 60, maxRounds: 1, runtime: { controllers: { 1: controller(1), 2: controller(2) } },
    });
    while (tick < 200 && game.progress.matchWinner === null) {
      game.step(engine.EMPTY_INPUT);
      tick++;
    }
    ticks += tick;
  }
  const total = performance.now() - start;
  assert.equal(decisions.length, ticks * 2);
  if (profile) return Object.fromEntries(Object.entries(stages).map(([s, v]) => [s, v * 1000 / decisions.length]));
  decisions.sort((a, b) => a - b);
  return {
    aiMsPerSimSecond: ai * 60 / ticks,
    decisionMeanUs: 1000 * decisions.reduce((sum, duration) => sum + duration, 0) / decisions.length,
    decisionP95Us: 1000 * decisions[Math.ceil(decisions.length * 0.95) - 1],
    decisionP99Us: 1000 * decisions[Math.ceil(decisions.length * 0.99) - 1],
    totalMsPerSimSecond: total * 60 / ticks,
  };
}

if (!values.live) run('D', true);
// Balance order and neighbours. A screen halves the warm-up and measurement work.
const orders = ['DEN', 'NED', 'END', 'DNE', 'NDE', 'EDN'];
const samples = [], heapBytes = [];
const cycles = values.screen ? 1 : 2;
for (let cycle = 0; cycle < cycles * 2; cycle++) {
  for (const order of orders) {
    const result = {};
    for (const key of order) {
      const name = key === 'N' ? 'candidate' : key;
      result[name] = run(name);
    }
    if (cycle >= cycles) samples.push(result);
  }
  global.gc?.();
  heapBytes.push(process.memoryUsage().heapUsed);
}
function median(values) {
  values.sort((a, b) => a - b);
  return (values[values.length / 2 - 1] + values[values.length / 2]) / 2;
}
const summary = {};
for (const metric of Object.keys(samples[0].D)) {
  const cost = name => median(samples.map(row => row[name][metric]));
  const change = name => median(samples.map(row => 100 * (row.candidate[metric] / row[name][metric] - 1)));
  summary[metric] = { D: cost('D'), E: cost('E'), candidate: cost('candidate'), vsDPercent: change('D'), vsEPercent: change('E') };
}
// Internal phase timing, especially within candidate evaluation, is expensive.
// Keep it out of the primary timing samples.
const stageUs = Object.fromEntries(Object.keys(agents).map(name => [name, run(name, false, true)]));
console.log(JSON.stringify({ node: process.version, flags: process.execArgv, bundleHashes, warmupCycles: cycles, candidateForecastEnabled: !values['candidate-off'], candidatePolicy: values['candidate-off'] ? 'D' : values['future-tactics'] ? 'F' : 'E', protocol: values.live ? 'closed-loop' : 'fixed-input', fixtures, summary, stageUs,
  forcedGC: Boolean(global.gc), heapBytes, samples }, null, 2));
