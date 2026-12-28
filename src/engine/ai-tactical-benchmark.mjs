// One engine and measurement harness for paired B/C comparisons.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { bundleEngine, loadAIVersion, loadEngine, sha256 } from './ai-benchmark/bundle.mjs';
import { runPool } from './ai-benchmark/pool.mjs';
import { runMatch } from './ai-benchmark/match.mjs';
import { seedFor } from './ai-benchmark/schedule.mjs';
import { rawDecisionPercentiles, summarizeAITimingProfile } from './ai-benchmark/profile.mjs';
import { aggregateMatchStagnation } from './ai-benchmark/stagnation.mjs';

const { values } = parseArgs({ options: {
  baseline: { type: 'string' }, out: { type: 'string' }, full: { type: 'boolean' }, smoke: { type: 'boolean' }, workers: { type: 'string', default: '2' },
  seed: { type: 'string' }, 'skip-cost': { type: 'boolean' },
} });
assert(values.baseline && values.out, 'Pass --baseline <990f744 checkout or extracted source> --out <new directory>');
assert(!(values.full && values.smoke));
const seed = Number(values.seed ?? (values.full ? 83140729 : 7540373));
const workers = Number(values.workers);
assert(Number.isSafeInteger(seed) && seed >= 0 && seed <= 0xffffffff);
assert(Number.isInteger(workers) && workers > 0 && workers <= 32);
const [source, baseline] = await Promise.all([bundleEngine(), loadAIVersion(values.baseline)]);
const engine = loadEngine(source);
const versions = { baseline: baseline.api };
const roster = Object.keys(engine.CHARACTERS);
const maps = Object.keys(engine.MAPS);
const jobs = [];
const seen = new Set();
function schedule(map, a, b, environments) {
  const scenario = maps.indexOf(map) * roster.length ** 2 + roster.indexOf(a) * roster.length + roster.indexOf(b);
  if (seen.has(scenario)) return;
  seen.add(scenario);
  for (let i = 0; i < environments; i++) {
    const block = scenario * 16 + i;
    const agents = [a, b].map((character, role) => ({ character, difficulty: 'perfect', tacticalFailure: 'active', seed: seedFor(seed, block, role + 1) }));
    const stage = { map, block, environmentSeed: seedFor(seed, block, 0), seconds: 60, diagnostics: true };
    function add(group, swap, left, right, candidateSide) {
      const [p1, p2] = swap ? [right, left] : [left, right];
      jobs.push({ ...stage, group, swap, p1, p2, id: jobs.length, candidateSide: swap ? 3 - candidateSide : candidateSide });
    }
    const [left, right] = agents;
    const [oldLeft, oldRight] = agents.map(agent => ({ ...agent, version: 'baseline' }));
    for (const swap of [false, true]) {
      if (a !== b || i < (values.full ? 2 : 1)) {
        add('B-B', swap, oldLeft, oldRight, 1);
        add('C-C', swap, left, right, 1);
      }
      if (a !== b) {
        add('nonmirror', swap, left, oldRight, 1);
        add('nonmirror', swap, oldLeft, right, 2);
      } else {
        add('mirror', swap, left, oldRight, 1);
        add('mirror', swap, { ...left, seed: right.seed }, { ...oldRight, seed: left.seed }, 1);
      }
    }
  }
}

if (values.smoke) schedule('default', 'ice-mage', 'hacker', 1);
else for (const [mapIndex, map] of maps.entries()) {
  if (values.full) {
    for (const [i, a] of roster.entries()) for (const b of roster.slice(i)) schedule(map, a, b, a === b ? 10 : 2);
  } else {
    // Fixed cover of the roster and maps, with two mirrors and two nonmirrors per map.
    for (const i of [0, 1]) {
      const index = (mapIndex * 2 + i) % roster.length;
      schedule(map, roster[index], roster[index], 1);
      schedule(map, roster[index], roster[(index + 1) % roster.length], 1);
    }
  }
}
mkdirSync(values.out, { recursive: false });
writeFileSync(join(values.out, 'schedule.json'), JSON.stringify({ seed, baselineBundle: baseline.bundleSha256,
  candidateBundle: sha256(source), node: process.version, jobs }, null, 2));
let reported = 0;
const { results } = await runPool(source, jobs, workers, {
  versions: { baseline: baseline.source }, workerUrl: new URL('./ai-benchmark/worker.mjs', import.meta.url),
  progress(done, total) {
    if (done === total || done - reported >= 20) {
      console.log(`${done}/${total}`);
      reported = done;
    }
  },
});
writeFileSync(join(values.out, 'matches.jsonl'), results.map(row => JSON.stringify(row)).join('\n') + '\n');
const group = name => results.filter(row => row.group === name);
const selfPlay = rows => ({ ...aggregateMatchStagnation(rows),
  p95LongestNonStrategicMs: rows.map(row => row.stagnation.longestNonStrategicMs)
    .sort((a, b) => a - b)[Math.ceil(0.95 * rows.length) - 1],
  timeoutRate: rows.filter(row => row.termination === 'timeout').length / rows.length,
  hitRate: rows.reduce((n, row) => n + row.players.reduce((k, p) => k + p.hits, 0), 0) /
    Math.max(1, rows.reduce((n, row) => n + row.players.reduce((k, p) => k + p.attempts, 0), 0)),
  meanOpponentDamage: rows.reduce((n, row) => n + row.players.reduce((k, p) => k + p.damageByOrigin.opponent, 0), 0) / rows.length,
});
const seatKey = row => `${row.block}:${row.swap}`;
const baseBySeat = new Map(group('B-B').map(row => [seatKey(row), row]));
const candidateBySeat = new Map(group('C-C').map(row => [seatKey(row), row]));
const pairedBase = row => baseBySeat.get(seatKey(row));
// Resample complete environment blocks. Both seats and both versions travel
// together, and the denominator is the simulated time in that resample.
function reductionInterval(rows) {
  const blocks = [...Map.groupBy(rows, row => row.block).values()].map(pair => {
    assert.equal(pair.length, 2);
    const base = pair.map(pairedBase);
    const sum = games => games.reduce((acc, r) => {
      acc.ms += r.simulatedMs;
      acc.stalled += r.stagnation.nonStrategicMs;
      return acc;
    }, { ms: 0, stalled: 0 });
    return { before: sum(base), after: sum(pair) };
  });
  if (blocks.length < 2) return null;
  const estimates = [];
  let draw = 0;
  for (let i = 0; i < 5000; i++) {
    let oldTime = 0, oldStall = 0, newTime = 0, newStall = 0;
    for (let j = 0; j < blocks.length; j++) {
      const { before, after } = blocks[seedFor(seed, draw++, 4) % blocks.length];
      oldTime += before.ms; oldStall += before.stalled;
      newTime += after.ms; newStall += after.stalled;
    }
    if (!oldStall) return null;
    estimates.push(1 - (newStall / newTime) / (oldStall / oldTime));
  }
  estimates.sort((a, b) => a - b);
  return [estimates[125], estimates[4874]];
}
const points = (row, side) => row.winner === side ? 1 : row.winner === 'draw' ? 0.5 : 0;
const delta = row => points(row, row.candidateSide) - (row.group === 'mirror' ? 0.5
  : points(pairedBase(row), row.candidateSide));
const score = rows => {
  if (!rows.length) return null;
  const byBlock = Map.groupBy(rows, row => row.block);
  const blockMeans = [...byBlock.values()].map(block => block.reduce((n, row) => n + delta(row), 0) / block.length);
  const n = blockMeans.length;
  const average = blockMeans.reduce((a, b) => a + b, 0) / n;
  const scoreRate = rows.reduce((sum, row) => sum + points(row, row.candidateSide), 0) / rows.length;
  const comparison = { games: rows.length, blocks: n, baselineScoreRate: scoreRate - average, scoreRate, delta: average };
  if (n < 2) return { ...comparison, interval95: null };
  let draw = 0;
  const resamples = Array.from({ length: 5000 }, () => {
    let sum = 0;
    for (let i = 0; i < n; i++) sum += blockMeans[seedFor(seed, draw++, 3) % n];
    return sum / n;
  }).sort((a, b) => a - b);
  return { ...comparison, interval95: [resamples[125], resamples[4874]] };
};
const cost = [];
const byGroup = group('B-B');
const fixtureCount = Math.min(8, byGroup.length);
const fixtures = Array.from({ length: fixtureCount }, (_, i) => byGroup[Math.floor(i * byGroup.length / fixtureCount)]);
for (const old of values['skip-cost'] ? [] : fixtures) {
  const current = candidateBySeat.get(seatKey(old));
  const measure = reference => {
    const row = runMatch(engine, { ...jobs[reference.id], profileAI: true, rawDecision: true }, versions);
    assert.equal(row.ticks, reference.ticks);
    assert.equal(row.winner, reference.winner);
    assert.deepEqual(row.stagnation, reference.stagnation);
    const samples = row.players.map(p => summarizeAITimingProfile(p.aiTiming, row.simulatedMs));
    const calls = samples.reduce((n, p) => n + p.aiDecisionCalls, 0);
    return { ticksPerSecond: row.ticks * 1000 / row.elapsedMs,
      aiStepMsPerSimSecond: row.players.reduce((n, p) => n + p.aiTiming.step.totalMs, 0) * 1000 / row.simulatedMs,
      decisionMeanMs: samples.reduce((n, p) => n + p.aiDecisionTotalMs, 0) / Math.max(1, calls),
      decisionP95Ms: Math.max(...row.players.map(p => rawDecisionPercentiles(p.decisionSamplesMs, p.aiTiming.decision).aiDecisionP95Ms)),
      decisionP95UpperMs: Math.max(...samples.map(p => p.aiDecisionP95UpperMs ?? 0)) };
  };
  // Cost runs are sequential and alternate ordering after warmup.
  for (let i = 0; i < 2; i++) { measure(old); measure(current); }
  const pairs = [];
  for (let i = 0; i < 6; i++) {
    if (i % 2) { const c = measure(current); pairs.push([measure(old), c]); }
    else pairs.push([measure(old), measure(current)]);
  }
  cost.push({ block: old.block, swap: old.swap, pairs });
}
const before = selfPlay(group('B-B'));
const after = selfPlay(group('C-C'));
const nonmirror = group('nonmirror');
const mirror = group('mirror');
const candidate = row => row.candidateSide === 1 ? row.p1 : row.p2;
const scoresBy = (rows, key) => Object.fromEntries([...Map.groupBy(rows, key)].map(([name, games]) => [name, score(games)]));
const summary = { before, after, relativeReduction: before.nonStrategicRate > 0 ? 1 - after.nonStrategicRate / before.nonStrategicRate : null,
  relativeReductionInterval95: reductionInterval(group('C-C')),
  unknownAsStagnationReduction: before.nonStrategicRate + before.unknownRate > 0
    ? 1 - (after.nonStrategicRate + after.unknownRate) / (before.nonStrategicRate + before.unknownRate) : null,
  nonmirror: score(nonmirror), mirror: score(mirror),
  byCharacter: scoresBy(nonmirror, row => candidate(row).character), byMap: scoresBy(nonmirror, row => row.map),
  mirrorByCharacter: scoresBy(mirror, row => candidate(row).character), mirrorByMap: scoresBy(mirror, row => row.map),
  cost };
writeFileSync(join(values.out, 'summary.json'), JSON.stringify(summary, null, 2));
writeFileSync(join(values.out, 'metadata.json'), JSON.stringify({ schemaVersion: 5,
  config: { matchups: 'tactical-comparison' }, engineBundleSha256: sha256(source),
  aiVersionSha256: baseline.bundleSha256, seed, matches: results.length }, null, 2));
console.log(JSON.stringify(summary, null, 2));
