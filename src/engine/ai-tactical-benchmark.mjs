import { compareScores } from './ai-benchmark/scoreComparison.mjs';
import { compareRecovery } from './ai-benchmark/recoveryComparison.mjs';
import { compareStagnation } from './ai-benchmark/stagnationComparison.mjs';
// One engine and measurement harness for paired B/C comparisons.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { bundleEngine, loadAIVersion, loadEngine, sha256 } from './ai-benchmark/bundle.mjs';
import { runPool } from './ai-benchmark/pool.mjs';
import { runMatch } from './ai-benchmark/match.mjs';
import { seedFor } from './ai-benchmark/schedule.mjs';
import { rawDecisionPercentiles, summarizeAITimingProfile } from './ai-benchmark/profile.mjs';
import { aggregateMatchStagnation } from './ai-benchmark/stagnation.mjs';

const { values } = parseArgs({ options: {
  'opponent-forecast': { type: 'boolean' }, 'future-tactics': { type: 'boolean' },
  'final-future': { type: 'boolean' }, baseline: { type: 'string' }, out: { type: 'string' }, full: { type: 'boolean' }, smoke: { type: 'boolean' }, workers: { type: 'string', default: '2' },
  'final-forecast': { type: 'string' }, 'current-e': { type: 'string' },
  accuracy: { type: 'boolean' }, screen: { type: 'boolean' }, resume: { type: 'boolean' }, 'dry-run': { type: 'boolean' },
  seed: { type: 'string' }, 'skip-cost': { type: 'boolean' }, 'match-rounds': { type: 'string' }, development: { type: 'string' },
} });
assert(values.baseline && values.out, 'Pass --baseline <reference checkout or extracted source> --out <new directory>');
assert(!(values.full && values.smoke) && !(values.accuracy && values.full));
assert(!values.screen || values.accuracy && !values.smoke);
assert(!values.resume || !values['dry-run']);
const maxRounds = values['match-rounds'] === undefined ? undefined : Number(values['match-rounds']);
assert(maxRounds === undefined || [3, 5].includes(maxRounds) && !values.accuracy && !values.full && values['skip-cost']);
const development = Number(values.development ?? 0);
if (values.development !== undefined) {
  assert([640, 800, 1200].includes(development) && !maxRounds && !values.full && !values.accuracy && !values.smoke);
}
const finalForecast = Number(values['final-forecast'] ?? 0);
if (values['final-forecast'] !== undefined) {
  assert([900, 1800].includes(finalForecast) && values['current-e'] && values['opponent-forecast'] &&
    values.seed !== undefined && values['skip-cost'] && !maxRounds && !development && !values.smoke && !values.full && !values.accuracy);
} else assert(!values['current-e'] || values['future-tactics'], '--current-e requires --final-forecast or --future-tactics');
const future = values['future-tactics'];
const finalFuture = values['final-future'];
assert(!future || !values['opponent-forecast'], 'Choose one candidate policy');
assert(!finalFuture || future && values['current-e'] && values.seed !== undefined && values['skip-cost'] &&
  !maxRounds && !development && !values.smoke && !values.full && !values.accuracy);
assert(!future || !values['current-e'] || finalFuture || values.smoke,
  'Use --smoke or --final-future for the three-policy schedule');
const draws = finalForecast || finalFuture ? 10000 : 5000;
const seed = Number(values.seed ?? (values.accuracy ? 92746103 : values.full ? 83140729 : 7540373));
const workers = Number(values.workers);
assert(Number.isSafeInteger(seed) && seed >= 0 && seed <= 0xffffffff);
assert(Number.isInteger(workers) && workers > 0 && workers <= 32);
const [source, baseline, currentE] = await Promise.all([bundleEngine(), loadAIVersion(values.baseline),
  values['current-e'] ? loadAIVersion(values['current-e']) : undefined]);
const engine = loadEngine(source);
const versions = { baseline: baseline.api };
const roster = Object.keys(engine.CHARACTERS);
const maps = Object.keys(engine.MAPS);
const jobs = [];
const seen = new Set();
function schedule(map, a, b, environments, difficulty = 'perfect') {
  const scenario = ((values.accuracy ? engine.AI_PRESET_IDS.indexOf(difficulty) * maps.length : 0) + maps.indexOf(map)) * roster.length ** 2 + roster.indexOf(a) * roster.length + roster.indexOf(b);
  if (seen.has(scenario)) return;
  seen.add(scenario);
  for (let i = 0; i < environments; i++) {
    const block = scenario * (finalForecast || finalFuture ? 32 : 16) + i;
    const agents = [a, b].map((character, role) => ({ character, difficulty, tacticalFailure: 'active', opponentForecast: values['opponent-forecast'], ...(future && { futureTactics: true }), seed: seedFor(seed, block, role + 1) }));
    const stage = { map, block, environmentSeed: seedFor(seed, block, 0), seconds: 60, diagnostics: !maxRounds, ...(maxRounds && { maxRounds }), ...(values.accuracy && { stagnationV2: true }) };
    function add(group, swap, left, right, candidateSide) {
      const [p1, p2] = swap ? [right, left] : [left, right];
      jobs.push({ ...stage, group, swap, p1, p2, id: jobs.length, candidateSide: swap ? 3 - candidateSide : candidateSide });
    }
    const [left, right] = agents;
    const [oldLeft, oldRight] = agents.map(agent => ({ ...agent, version: 'baseline',
      ...(values['opponent-forecast'] && { opponentForecast: false }), ...(future && { futureTactics: false }) }));
    for (const swap of [false, true]) {
      if (maxRounds) {
        if (a !== b) add('B-B', swap, oldLeft, oldRight, 1);
      } else if (finalForecast || future || a !== b || i < (values.full ? 2 : 1)) {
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
      if (finalForecast || currentE && future && i === 0) {
        const [eLeft, eRight] = agents.map(agent => ({ ...agent, version: 'currentE', opponentForecast: true, ...(future && { futureTactics: false }) }));
        const cross = (group, aLeft, aRight, bLeft, bRight) => {
          add(group, swap, aLeft, bRight, 1);
          if (a !== b) add(group, swap, bLeft, aRight, 2);
          else add(group, swap, { ...aLeft, seed: bRight.seed }, { ...bRight, seed: aLeft.seed }, 1);
        };
        cross(a === b ? 'mirror-vs-e' : 'nonmirror-vs-e', left, right, eLeft, eRight);
        if (i === 0) {
          add('E-E', swap, eLeft, eRight, 1);
          cross(a === b ? 'mirror-e-vs-d' : 'nonmirror-e-vs-d', eLeft, eRight, oldLeft, oldRight);
        }
      }
    }
  }
}

if (finalFuture) {
  for (const map of maps) for (const [i, a] of roster.entries()) for (const b of roster.slice(i)) {
    schedule(map, a, b, a === b ? 10 : 2);
  }
  const blocks = maps.length * (10 * roster.length + roster.length * (roster.length - 1));
  const common = maps.length * roster.length * (roster.length + 1) / 2;
  assert.equal(jobs.length, blocks * 8 + common * 10);
} else if (finalForecast) {
  for (const map of maps) for (const [i, a] of roster.entries()) for (const b of roster.slice(i)) {
    schedule(map, a, b, finalForecast / 900 * (a === b ? 9 : 2));
  }
  assert.equal(jobs.length, finalForecast * 12 + maps.length * roster.length * (roster.length + 1) / 2 * 6);
  assert.equal(new Set(Map.groupBy(jobs, row => row.block).values().map(block => block[0].environmentSeed)).size, finalForecast);
} else if (values.smoke) {
  schedule('default', 'ice-mage', 'hacker', 1);
  if (future) schedule('jungle', 'mage', 'mage', 1);
} else if (development) {
  // The 800-game schedule has every fighter on every map. The 640-game
  // schedule rotates omissions, and 1200 adds a second nonmirror fixture.
  const count = development === 640 ? 8 : 10;
  for (const [index, map] of maps.entries()) {
    for (let j = 0; j < count; j++) {
      const i = (2 * index + j) % roster.length;
      schedule(map, roster[i], roster[i], 1);
      schedule(map, roster[i], roster[(i + 1) % roster.length], 1);
      if (development === 1200) schedule(map, roster[i], roster[(i + 3) % roster.length], 1);
    }
  }
  assert.equal(jobs.length, development);
} else if (maxRounds) {
  for (const [mapIndex, map] of maps.entries()) for (const [i, character] of roster.entries()) {
    schedule(map, character, character, 1);
    schedule(map, character, roster[(i + 1 + mapIndex % 4) % roster.length], 1);
  }
  assert.equal(jobs.length, 500);
} else if (values.accuracy) {
  const cycle = roster.slice(1);
  const rounds = cycle.map((_, offset) => {
    const ring = [roster[0], ...cycle.slice(offset), ...cycle.slice(0, offset)];
    return Array.from({ length: ring.length / 2 }, (_, i) => [ring[i], ring[ring.length - 1 - i]]);
  });
  if (values.screen) {
    for (const [i, map] of maps.entries()) {
      for (const j of [i, i + maps.length]) {
        schedule(map, roster[j], roster[j], 1);
        schedule(map, roster[j], roster[(j + 1) % roster.length], 1);
      }
    }
    assert.equal(jobs.length, 160);
  }
  if (!values.screen) {
    for (const [tier, difficulty] of engine.AI_PRESET_IDS.entries()) {
      for (const [mapIndex, map] of maps.entries()) {
        for (const character of roster) schedule(map, character, character, 1, difficulty);
        for (let r = 0; r < (tier < 3 ? 2 : 7); r++) {
          for (const [a, b] of rounds[(2 * mapIndex + tier + r) % rounds.length]) {
            schedule(map, a, b, 1, difficulty);
          }
        }
      }
    }
    assert.equal(jobs.length, 6000);
    for (const [tier, difficulty] of engine.AI_PRESET_IDS.entries()) {
      const rows = jobs.filter(row => row.p1.difficulty === difficulty && row.p2.difficulty === difficulty);
      assert.equal(rows.length, tier < 3 ? 800 : 1800);
      for (const map of maps) {
        const local = rows.filter(row => row.map === map);
        for (const character of roster) {
          const left = local.filter(row => row.p1.character === character).length;
          const right = local.filter(row => row.p2.character === character).length;
          assert.equal(left, local.length / roster.length);
          assert.equal(right, left);
        }
      }
    }
  }
  for (const block of Map.groupBy(jobs, row => row.block).values()) {
    assert.equal(block.length, 8);
    assert.equal(new Set(block.map(row => row.environmentSeed)).size, 1);
  }
}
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
const schedulePath = join(values.out, 'schedule.json');
const measurementHash = sha256(['./ai-tactical-benchmark.mjs', './ai-benchmark/match.mjs', './ai-benchmark/stagnation.mjs',
  './ai-benchmark/pool.mjs', './ai-benchmark/behavior.mjs', './ai-benchmark/worker.mjs', './ai-benchmark/stagnationComparison.mjs',
  './ai-benchmark/recoveryComparison.mjs', './ai-benchmark/scoreComparison.mjs'].map(file => readFileSync(new URL(file, import.meta.url), 'utf8')).join('\n'));
const manifest = JSON.stringify({ seed, measurementHash, baselineBundle: baseline.bundleSha256,
  candidateBundle: sha256(source), ...(currentE && { currentEBundle: currentE.bundleSha256 }), node: process.version, jobs }, null, 2);
if (values['dry-run']) {
  await new Promise(resolve => process.stdout.write(manifest + '\n', resolve));
  process.exit(0);
}
if (values.resume) assert.equal(readFileSync(schedulePath, 'utf8'), manifest, 'Schedule or bundle changed');
else {
  mkdirSync(values.out, { recursive: false });
  writeFileSync(schedulePath, manifest);
}
const results = new Array(jobs.length);
const checkpoint = join(values.out, 'checkpoint.jsonl');
if (values.resume && existsSync(checkpoint)) {
  for (const line of readFileSync(checkpoint, 'utf8').trim().split('\n')) {
    if (!line) continue;
    const row = JSON.parse(line);
    assert(jobs[row.id] && !results[row.id]);
    results[row.id] = row;
  }
}
let reported = 0;
const started = performance.now();
{
  const blockSizes = new Map([...Map.groupBy(jobs, row => row.block)].map(([block, rows]) => [block, rows.length]));
  const remaining = jobs.filter(row => !results[row.id]);
  const pending = new Map();
  let blocks = 0;
  const save = () => {
    const finished = results.filter(Boolean);
    writeFileSync(checkpoint + '.tmp', finished.map(row => JSON.stringify(row)).join('\n') + '\n');
    renameSync(checkpoint + '.tmp', checkpoint);
  };
  if (remaining.length) await runPool(source, remaining.map((row, id) => ({ ...row, id })), workers, {
    versions: { baseline: baseline.source, ...(currentE && { currentE: currentE.source }) }, workerUrl: new URL('./ai-benchmark/worker.mjs', import.meta.url),
    onBatch(rows) {
      for (const row of rows) {
        const id = remaining[row.id].id;
        const block = pending.get(row.block) ?? [];
        block.push({ ...row, id });
        pending.set(row.block, block);
        if (block.length !== blockSizes.get(row.block)) continue;
        for (const result of block) results[result.id] = result;
        pending.delete(row.block);
        if (++blocks % 10 === 0) save();
      }
    },
    progress(done, total) {
      if (done === total || done - reported >= 20) {
        console.log(`${jobs.length - total + done}/${jobs.length}`);
        reported = done;
      }
    },
  });
  assert.equal(results.filter(Boolean).length, jobs.length);
  save();
}
const wallMs = performance.now() - started;
writeFileSync(join(values.out, 'matches.jsonl'), results.map(row => JSON.stringify(row)).join('\n') + '\n');
const group = name => results.filter(row => row.group === name);
const selfPlay = rows => maxRounds ? { matches: rows.length,
  averageRounds: rows.reduce((n, row) => n + row.rounds.length, 0) / rows.length,
  overtimeRate: rows.filter(row => row.rounds.some(round => round.overtime)).length / rows.length,
} : ({ ...aggregateMatchStagnation(rows),
  p95LongestMs: rows.map(row => row.stagnation.longestStagnationMs)
    .sort((a, b) => a - b)[Math.ceil(0.95 * rows.length) - 1],
  combinedRate: rows.reduce((sum, row) => sum + row.stagnation.nonStrategicMs + row.stagnation.unknownMs, 0) /
    rows.reduce((sum, row) => sum + row.simulatedMs, 0),
  p95LongestNonStrategicMs: rows.map(row => row.stagnation.longestNonStrategicMs)
    .sort((a, b) => a - b)[Math.ceil(0.95 * rows.length) - 1],
  meanDurationMs: rows.reduce((n, row) => n + row.simulatedMs, 0) / rows.length,
  drawRate: rows.filter(row => row.winner === 'draw').length / rows.length,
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
function reductionInterval(rows, measure = row => row.stagnation.nonStrategicMs) {
  const blocks = [...Map.groupBy(rows, row => row.block).values()].map(pair => {
    assert.equal(pair.length, 2);
    const base = pair.map(pairedBase);
    const sum = games => games.reduce((acc, r) => {
      acc.ms += r.simulatedMs;
      acc.stalled += measure(r);
      return acc;
    }, { ms: 0, stalled: 0 });
    return { before: sum(base), after: sum(pair) };
  });
  if (blocks.length < 2) return null;
  const estimates = [];
  let draw = 0;
  for (let i = 0; i < draws; i++) {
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
  return [estimates[Math.floor(draws * .025)], estimates[Math.ceil(draws * .975) - 1]];
}
const score = rows => compareScores(rows, pairedBase, seed, draws, Boolean(finalForecast || finalFuture));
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
const after = selfPlay(maxRounds ? results.filter(row => row.group !== 'B-B') : group('C-C'));
const nonmirror = group('nonmirror');
const mirror = group('mirror');
const candidate = row => row.candidateSide === 1 ? row.p1 : row.p2;
const scoresBy = (rows, key) => Object.fromEntries([...Map.groupBy(rows, key)].map(([name, games]) => [name, score(games)]));
const byDifficulty = values.accuracy && Object.fromEntries(engine.AI_PRESET_IDS.flatMap(difficulty => {
  const rows = key => group(key).filter(row => row.p1.difficulty === difficulty);
  const candidateRows = rows('C-C');
  if (!candidateRows.length) return [];
  const baselineRows = rows('B-B');
  const comparison = subset => {
    const selected = candidateRows.filter(subset);
    return { before: selfPlay(baselineRows.filter(subset)), after: selfPlay(selected),
      v1Interval95: reductionInterval(selected),
      v2Interval95: reductionInterval(selected, row => row.stagnation.v2.nonStrategicMs) };
  };
  const single = rows('nonmirror');
  const direct = rows('mirror');
  const byStage = Object.fromEntries([...Map.groupBy(candidateRows, row => row.map)].map(([map]) => [map, comparison(row => row.map === map)]));
  const byFighter = Object.fromEntries([...new Set(candidateRows.flatMap(row => [row.p1.character, row.p2.character]))]
    .map(name => [name, comparison(row => row.p1.character === name || row.p2.character === name)]));
  return [[difficulty, { ...comparison(() => true), nonmirror: score(single), mirror: score(direct),
    byCharacter: scoresBy(single, row => candidate(row).character), byMap: scoresBy(single, row => row.map),
    mirrorByCharacter: scoresBy(direct, row => candidate(row).character), mirrorByMap: scoresBy(direct, row => row.map),
    stagnationByMap: byStage, stagnationByCharacter: byFighter }]];
}));
const selfPlayRows = group('C-C');
const stagnationComparison = maxRounds ? undefined : {
  overall: compareStagnation(selfPlayRows, pairedBase, seed, values.full ? 10000 : draws),
  byMap: Object.fromEntries(maps.map(map => [
    map, compareStagnation(selfPlayRows.filter(row => row.map === map), pairedBase, seed, draws),
  ])),
  byCharacter: Object.fromEntries(roster.map(character => [
    character, compareStagnation(selfPlayRows.filter(row => row.p1.character === character || row.p2.character === character), pairedBase, seed, draws),
  ])),
};
const eSelf = group('E-E');
const commonBlocks = new Set(eSelf.map(row => row.block));
const commonF = selfPlayRows.filter(row => commonBlocks.has(row.block));
const commonD = group('B-B').filter(row => commonBlocks.has(row.block));
const eBySeat = new Map(eSelf.map(row => [seatKey(row), row]));
const commonPolicyComparison = future && commonBlocks.size ? {
  blocks: commonBlocks.size,
  selfPlay: { D: selfPlay(commonD), E: selfPlay(eSelf), F: selfPlay(commonF) },
  eVsD: compareRecovery(eSelf, pairedBase, seed, draws),
  fVsD: compareRecovery(commonF, pairedBase, seed, draws),
  fVsE: compareRecovery(commonF, row => eBySeat.get(seatKey(row)), seed, draws),
} : undefined;
const summary = { before, after, wallMs, ...(future && { commonPolicyComparison }), stagnationComparison, ...(byDifficulty && { byDifficulty }), relativeReduction: !maxRounds && before.nonStrategicRate > 0 ? 1 - after.nonStrategicRate / before.nonStrategicRate : null,
  relativeReductionInterval95: maxRounds ? null : reductionInterval(group('C-C')),
  unknownAsStagnationReduction: !maxRounds && before.nonStrategicRate + before.unknownRate > 0
    ? 1 - (after.nonStrategicRate + after.unknownRate) / (before.nonStrategicRate + before.unknownRate) : null,
  nonmirror: score(nonmirror), mirror: score(mirror),
  byCharacter: scoresBy(nonmirror, row => candidate(row).character), byMap: scoresBy(nonmirror, row => row.map),
  mirrorByCharacter: scoresBy(mirror, row => candidate(row).character), mirrorByMap: scoresBy(mirror, row => row.map),
  ...((finalForecast || future) && { recoveryComparison: compareRecovery(selfPlayRows, pairedBase, seed, draws),
    recoveryByCharacter: Object.fromEntries(roster.map(character => [character,
      compareRecovery(selfPlayRows.filter(row => row.p1.character === character || row.p2.character === character),
        pairedBase, seed, draws, character)])),
    ...(currentE && { currentEComparison: {
      selfPlay: selfPlay(eSelf),
      mirror: score(group('mirror-vs-e')), nonmirror: score(group('nonmirror-vs-e')),
      mirrorVsD: score(group('mirror-e-vs-d')), nonmirrorVsD: score(group('nonmirror-e-vs-d')),
    } }), combinedByCharacter: scoresBy([...nonmirror, ...mirror], row => candidate(row).character),
    combinedByMap: scoresBy([...nonmirror, ...mirror], row => row.map) }),
  cost };
if (finalForecast) {
  const finite = (value, compare) => Number.isFinite(value) && compare(value);
  const limits = {
    minimum: { score: [.50, .50], lower: .48, point: [.005, .003, .005], upper: [.015, .010, .015],
      repeated: [.05, .15], recovery: [-.03, -.07], slice: [.47, .02, .15] },
    success: { score: [.52, .53], lower: .50, relative: [-.05, -.10, -.10], upper: [0, 0, 0],
      repeated: [-.10, 0], recovery: [.03, 0], slice: [.49, 0, .05] },
  };
  const { recoveryComparison: metrics } = summary;
  summary.combatGates = Object.fromEntries(Object.entries(limits).map(([tier, limit]) => {
    const gates = {};
    [summary.nonmirror, summary.mirror].forEach((row, i) => {
      gates[i ? 'mirror' : 'nonmirror'] = finite(row?.scoreRate, p => p >= limit.score[i]) &&
        finite(row?.absoluteLower95, p => p > limit.lower);
    });
    ['overallStagnation', 'nonStrategicStagnation', 'timeout'].forEach((metric, i) => {
      const row = metrics[metric];
      gates[metric] = (limit.point ? finite(row.difference, p => p <= limit.point[i])
        : finite(row.relative, p => p <= limit.relative[i])) && finite(row.upper95, p => p <= limit.upper[i]);
    });
    gates.repeatedHit = finite(metrics.repeatedHit.relative, p => p <= limit.repeated[0]) &&
      finite(metrics.repeatedHit.upper95, p => p <= limit.repeated[1]);
    gates.recoverySuccess = finite(metrics.recoverySuccess.difference, p => p >= limit.recovery[0]) &&
      finite(metrics.recoverySuccess.lower95, p => p > limit.recovery[1]);
    gates.character = roster.every(character => finite(summary.combinedByCharacter[character]?.adjustedScoreRate, p => p >= limit.slice[0]) &&
      finite(stagnationComparison.byCharacter[character]?.delta.nonStrategicRate, p => p <= limit.slice[1]) &&
      finite(summary.recoveryByCharacter[character]?.repeatedHit.relative, p => p <= limit.slice[2]));
    gates.map = maps.every(map => finite(summary.combinedByMap[map]?.adjustedScoreRate, p => p >= limit.slice[0]) &&
      finite(stagnationComparison.byMap[map]?.delta.nonStrategicRate, p => p <= limit.slice[1]));
    return [tier, { pass: Object.values(gates).every(Boolean), gates }];
  }));
}
writeFileSync(join(values.out, 'summary.json'), JSON.stringify(summary, null, 2));
writeFileSync(join(values.out, 'metadata.json'), JSON.stringify({ schemaVersion: 5,
  config: { matchups: 'tactical-comparison', ...(maxRounds && { maxRounds }), ...(values.accuracy && { stagnationV2: true }) }, engineBundleSha256: sha256(source),
  aiVersionSha256: baseline.bundleSha256, seed, matches: results.length }, null, 2));
console.log(JSON.stringify(summary, null, 2));
