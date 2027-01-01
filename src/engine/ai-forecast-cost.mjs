// Development screen. Run each AI on the same D vs D observations, including
// both controllers and engine work. Only the recorded keys drive the match.
import assert from 'node:assert/strict';
import { parseArgs } from 'node:util';
import { bundleEngine, loadAIVersion, loadEngine, root } from './ai-benchmark/bundle.mjs';

const { values } = parseArgs({ options: {
  baseline: { type: 'string' }, before: { type: 'string' }, live: { type: 'boolean' }, 'candidate-off': { type: 'boolean' },
} });
assert(values.baseline && values.before, 'Pass --baseline <D checkout> --before <previous E checkout>');
const engine = loadEngine(await bundleEngine(values.baseline));
const agents = {};
for (const [name, dir] of Object.entries({ D: values.baseline, E: values.before, candidate: root })) {
  agents[name] = (await loadAIVersion(dir)).api;
}
const fixtures = [
  ['gladiator', 'archer', 'default', 1370529566],
  ['mage', 'ice-mage', 'graveyard', 1179381821],
  ['scientist', 'ninja', 'volcano', 743173654],
  ['reaper', 'rocketeer', 'wasteland', 1677642730],
];
const tapes = fixtures.map(() => [[], []]);

function run(name, record = false, profile = false) {
  const agent = agents[name], settings = engine.createAISettings('perfect');
  if (name === 'E' || name === 'candidate' && !values['candidate-off']) settings.opponentForecast = true;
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
    decisionP95Us: 1000 * decisions[Math.ceil(decisions.length * 0.95) - 1],
    decisionP99Us: 1000 * decisions[Math.ceil(decisions.length * 0.99) - 1],
    totalMsPerSimSecond: total * 60 / ticks,
  };
}

if (!values.live) run('D', true);
// Balance order and neighbours. Discard two complete warm-up cycles.
const orders = ['DEN', 'NED', 'END', 'DNE', 'NDE', 'EDN'];
const samples = [], heapBytes = [];
for (let cycle = 0; cycle < 4; cycle++) {
  for (const order of orders) {
    const result = {};
    for (const key of order) {
      const name = key === 'N' ? 'candidate' : key;
      result[name] = run(name);
    }
    if (cycle >= 2) samples.push(result);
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
console.log(JSON.stringify({ node: process.version, flags: process.execArgv, candidateForecastEnabled: !values['candidate-off'], protocol: values.live ? 'closed-loop' : 'fixed-input', fixtures, summary, stageUs,
  forcedGC: Boolean(global.gc), heapBytes, samples }, null, 2));
