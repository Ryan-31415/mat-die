import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createRequire } from 'node:module';
import { availableParallelism, cpus } from 'node:os';
import { join, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { build } from 'esbuild';
import { AI_TIMING_BUCKET_UPPER_MS, AI_TIMING_PHASES, AI_INTERNAL_TIMING_PHASES, createAITimingCollector, mergeAITimingProfile, rawDecisionPercentiles, summarizeAITimingProfile } from './ai-benchmark-profile.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const require = createRequire(import.meta.url);
const START_TIME = 10_000;
const schemaVersion = 4;

export async function bundleEngine(sourceRoot = root) {
  const output = await build({
    stdin: {
      contents: [
        "export { createRound, LOGIC_TICK_MS } from './src/engine/round';",
        "export { EMPTY_INPUT } from './src/engine/input';",
        "export { createSeededEngineRandom } from './src/engine/random';",
        "export { CHARACTERS } from './src/types/game';",
        "export { MAPS } from './src/types/map';",
        "export { AI_PRESET_IDS, createAISettings } from './src/types/ai';",
        "export { createDifficultySession, createDifficultyRuntime, stepDifficulty } from './src/hooks/ai/difficulty';",
      ].join('\n'),
      resolveDir: sourceRoot, loader: 'ts',
    },
    bundle: true, write: false, platform: 'node', format: 'cjs',
    alias: { '@': resolve(sourceRoot, 'src') }, external: ['react'],
  });
  return output.outputFiles[0].text;
}

export function loadEngine(source) {
  const module = { exports: {} };
  new Function('require', 'module', 'exports', source)(require, module, module.exports);
  return module.exports;
}

// Separate streams for environment and each agent role. Roles and their seeds
// travel together on a seat swap; scheduling never affects these values.
function seedFor(base, index, stream) {
  let value = (base ^ Math.imul(index + 1, 0x9e3779b1) ^ Math.imul(stream + 1, 0x85ebca6b)) >>> 0;
  value = Math.imul(value ^ (value >>> 16), 0x7feb352d);
  value = Math.imul(value ^ (value >>> 15), 0x846ca68b);
  return (value ^ (value >>> 16)) >>> 0;
}

function controller(engine, side, agent, timing, trace) {
  const settings = engine.createAISettings(agent.difficulty);
  return {
    initial: () => engine.createDifficultyRuntime(engine.createDifficultySession(agent.seed)),
    reset: previous => engine.createDifficultyRuntime(previous.session),
    step(world, previous) {
      const started = timing ? performance.now() : 0;
      const diagnose = trace ? decision => trace.decisions.push({ side, decision }) : undefined;
      const state = engine.stepDifficulty(world, settings, previous, side, diagnose, timing?.record, timing?.internalRecord);
      if (timing) timing.record('step', performance.now() - started);
      return { keys: state.keys, state };
    },
  };
}

export function createMatch(engine, job, timing, trace) {
  const { p1, p2, map, environmentSeed, seconds, diagnostics, maxTicks } = job;
  const random = trace && engine.createSeededEngineRandom(environmentSeed);
  const game = engine.createRound({
    players: [engine.CHARACTERS[p1.character], engine.CHARACTERS[p2.character]],
    gameMode: 'multi', mapId: map, roundTimeLimit: seconds,
    seed: environmentSeed, startTime: START_TIME, collectDiagnostics: diagnostics,
    runtime: {
      controllers: { 1: controller(engine, 1, p1, timing?.[0], trace), 2: controller(engine, 2, p2, timing?.[1], trace) },
      ...(trace && { random(...args) {
        const value = random(...args);
        trace.random.push([...args, value]);
        return value;
      } }),
    },
  });
  const limit = seconds === 0 ? (maxTicks ?? Infinity) : Math.ceil(seconds * 1000 / engine.LOGIC_TICK_MS) + 2;
  return { game, limit };
}

function runMatch(engine, job) {
  const { seconds, maxTicks, profileAI, profileAIInternal, rawDecision } = job;
  const timing = profileAI ? [createAITimingCollector(profileAIInternal), createAITimingCollector(profileAIInternal)] : null;
  const samples = rawDecision ? timing.map(collector => {
    const values = new Float64Array(seconds
      ? Math.ceil(seconds * 1000 / engine.LOGIC_TICK_MS) + 2 : maxTicks);
    let count = 0;
    const record = collector.record;
    collector.record = (phase, durationMs) => {
      if (phase === 'decision') {
        if (count === values.length) throw new Error('Decision sample buffer exhausted');
        values[count++] = durationMs;
      }
      record(phase, durationMs);
    };
    return () => Array.from(values.subarray(0, count));
  }) : null;
  const { game, limit } = createMatch(engine, job, timing);
  const started = performance.now();
  while (game.state.isRoundActive && game.tick < limit) game.step(engine.EMPTY_INPUT);
  const elapsedMs = performance.now() - started;
  const state = game.state;
  const capped = seconds === 0 && maxTicks != null && game.tick >= maxTicks && state.isRoundActive;
  assert(capped ? state.roundWinner === null : [1, 2, 'draw'].includes(state.roundWinner), 'Round did not terminate: ' + job.id);
  const stats = state.diagnostics;
  const players = state.players.map((p, i) => {
    const ai = state.evaluationState.controllers[i + 1];
    assert(ai && ai.observationsTaken > 0, 'Missing controller observations: ' + job.id);
    const result = {
      health: p.health, maxHealth: p.maxHealth, healthRatio: p.health / p.maxHealth, mana: p.mana,
      decisions: ai.decisionsMade, observations: ai.observationsTaken,
      ...(timing ? { aiTiming: timing[i].snapshot() } : {}),
      ...(samples ? { decisionSamplesMs: samples[i]() } : {}),
      ...(stats ? {
        attempts: stats.attempts[i], hits: stats.hits[i],
        directDamage: stats.directDamage[i], effectiveDamage: stats.effectiveDamage[i],
        receivedDamage: stats.receivedDamage[i], healing: stats.healing[i],
        environmentDamage: stats.damageByOrigin.environment[i],
        environmentImpactDamage: stats.environmentDamage[i],
        environmentBurnDamage: stats.damageByOrigin.environment[i] - stats.damageByKind.environment[i],
        cloneDamageReceived: stats.cloneDamage[i],
        damageByKind: Object.fromEntries(Object.entries(stats.damageByKind).map(([key, values]) => [key, values[i]])),
        damageByOrigin: Object.fromEntries(Object.entries(stats.damageByOrigin).map(([key, values]) => [key, values[i]])),
        actions: stats.actions[i], cloneActions: stats.cloneActions[i],
        meleeGeometry: stats.meleeGeometry[i],
      } : {}),
    };
    assert(Object.values(flattenNumbers(result)).every(Number.isFinite), 'Nonfinite result: ' + job.id);
    return result;
  });
  return {
    ...job, winner: state.roundWinner,
    termination: capped ? 'tick_limit' : state.players.some(p => p.health <= 0) ? 'ko' : 'timeout',
    ticks: game.tick, simulatedMs: state.now - START_TIME, elapsedMs, players,
  };
}

function* agentPairs(config) {
  const agents = config.difficulties.flatMap(difficulty => config.characters.map(character => ({ difficulty, character })));
  // Unordered agent pairs, retaining the standard matrix order.
  for (let a = 0; a < agents.length; a++) {
    for (let b = a; b < agents.length; b++) {
      const A = agents[a];
      const B = agents[b];
      if (config.matchups === 'balance' && (A.difficulty !== B.difficulty || A.character === B.character)) continue;
      yield [A, B];
    }
  }
}

export function countMatches(config) {
  let pairs = 0;
  for (const _pair of agentPairs(config)) pairs++;
  return pairs * config.maps.length * config.seeds * 2;
}

export function makeJobs(config) {
  const jobs = [];
  for (const [agentA, agentB] of agentPairs(config)) {
    for (const map of config.maps) {
      for (let index = 0; index < config.seeds; index++) {
        const A = { ...agentA, seed: seedFor(config.seed, index, 1) };
        const B = { ...agentB, seed: seedFor(config.seed, index, 2) };
        const environmentSeed = seedFor(config.seed, index, 0);
        const pair = jobs.length / 2;
        for (const swap of [false, true]) {
          jobs.push({
            id: jobs.length, pair, seedIndex: index, swap, map, environmentSeed,
            p1: swap ? B : A, p2: swap ? A : B,
            seconds: config.seconds, maxTicks: config.maxTicks, diagnostics: config.diagnostics, profileAI: config.profileAI,
            profileAIInternal: config.profileAIInternal, rawDecision: config.rawDecision,
          });
        }
      }
    }
  }
  return jobs;
}

async function runPool(source, jobs, workerCount, progress = () => {}, warmupCount = 0) {
  const count = Math.min(workerCount, jobs.length);
  const results = new Array(jobs.length);
  const workers = [];
  let next = 0;
  let completed = 0;
  const started = performance.now();
  // Include the final workload, which is the highest tier in the standard matrix.
  const warmup = Array.from({ length: warmupCount }, (_, i) =>
    jobs[Math.floor((i + 1) * (jobs.length - 1) / warmupCount)]);
  try {
    await new Promise((done, fail) => {
      const assign = worker => {
        if (next >= jobs.length) return;
        // Dynamic, small batches keep workers busy without per-tick IPC.
        const batch = jobs.slice(next, next + 4);
        next += batch.length;
        worker.postMessage(batch);
      };
      for (let i = 0; i < count; i++) {
        const worker = new Worker(new URL(import.meta.url), { workerData: { source, warmup }, execArgv: [] });
        workers.push(worker);
        worker.on('error', fail);
        worker.on('exit', code => {
          if (completed !== jobs.length) fail(new Error('Worker exited before all results: ' + code));
        });
        worker.on('message', message => {
          try {
            if (message.error) throw new Error(message.error);
            for (const row of message.rows) {
              assert(Number.isInteger(row.id) && row.id >= 0 && row.id < jobs.length && !results[row.id],
                'Invalid or duplicate match: ' + row.id);
              results[row.id] = row;
              completed++;
            }
            progress(completed, jobs.length);
            if (completed === jobs.length) done();
            else assign(worker);
          } catch (error) { fail(error); }
        });
        worker.once('online', () => assign(worker));
      }
    });
    assert.equal(completed, jobs.length);
    return { results, wallMs: performance.now() - started, workers: count };
  } finally {
    await Promise.all(workers.map(worker => worker.terminate()));
  }
}

// Keep nested JSON diagnostics and expose their numeric leaves in CSV and aggregates.
function flattenNumbers(object, prefix = '', out = {}) {
  for (const [key, value] of Object.entries(object)) {
    const name = prefix ? prefix + '_' + key : key;
    if (typeof value === 'number') out[name] = value;
    else if (value && typeof value === 'object' && !Array.isArray(value)) flattenNumbers(value, name, out);
  }
  return out;
}

function summarize(results, matchups) {
  const groups = new Map();
  const add = (group, key, win, player, match) => {
    const id = group + ':' + key;
    const row = groups.get(id) ?? {
      group, key, games: 0, wins: 0, draws: 0, losses: 0, unfinished: 0,
      koGames: 0, timeoutGames: 0, koWins: 0, timeoutWins: 0,
      health: 0, healthRatio: 0, mana: 0, simulatedMs: 0, decisions: 0, observations: 0, attempts: 0, hits: 0,
      effectiveDamage: 0, receivedDamage: 0, diagnosticGames: 0, profiledGames: 0,
    };
    row.games++;
    if (win === null) row.unfinished++;
    else if (win === 'draw') row.draws++;
    else if (win) row.wins++;
    else row.losses++;
    if (match.termination === 'ko') { row.koGames++; if (win === true) row.koWins++; }
    if (match.termination === 'timeout') { row.timeoutGames++; if (win === true) row.timeoutWins++; }
    row.health += player.health;
    row.healthRatio += player.healthRatio;
    row.mana += player.mana;
    row.simulatedMs += match.simulatedMs;
    row.decisions += player.decisions;
    row.observations += player.observations;
    if (player.aiTiming) {
      row.profiledGames++;
      row._aiTiming = mergeAITimingProfile(row._aiTiming, player.aiTiming);
    }
    if (player.decisionSamplesMs && group === 'all') {
      const samples = row._decisionSamples ??= [];
      for (const duration of player.decisionSamplesMs) samples.push(duration);
    }
    if (player.attempts !== undefined) {
      row.diagnosticGames++;
      const { health, maxHealth, healthRatio, mana, decisions, observations, aiTiming, decisionSamplesMs, ...metrics } = player;
      for (const [name, value] of Object.entries(flattenNumbers(metrics))) row[name] = (row[name] ?? 0) + value;
    }
    groups.set(id, row);
  };
  for (const match of results) {
    for (let i = 0; i < 2; i++) {
      const own = i === 0 ? match.p1 : match.p2;
      const opponent = i === 0 ? match.p2 : match.p1;
      const win = match.winner === null ? null : match.winner === 'draw' ? 'draw' : match.winner === i + 1;
      const player = match.players[i];
      add('all', own.difficulty, win, player, match);
      if (own.difficulty !== opponent.difficulty) {
        add('crossDifficulty', own.difficulty, win, player, match);
        add('character', own.difficulty + '/' + own.character, win, player, match);
        add('map', own.difficulty + '/' + match.map, win, player, match);
      }
      if (matchups === 'balance') {
        add('balanceCharacter', own.difficulty + '/' + own.character, win, player, match);
        add('balanceMatchup', own.difficulty + '/' + own.character + '/' + opponent.character, win, player, match);
      }
      add('pair', own.difficulty + '/' + opponent.difficulty, win, player, match);
    }
  }
  return [...groups.values()].map(({ _aiTiming, _decisionSamples, ...row }) => ({
    ...row, ...summarizeAITimingProfile(_aiTiming, row.simulatedMs),
    ...(_decisionSamples?.length ? rawDecisionPercentiles(_decisionSamples, _aiTiming.decision) : {}),
    ...(_aiTiming ? {
      aiDecisionsPerSimSecond: row.simulatedMs > 0 ? _aiTiming.decision.count * 1000 / row.simulatedMs : null,
      aiDecisionMsPerSimSecond: row.simulatedMs > 0 ? _aiTiming.decision.totalMs * 1000 / row.simulatedMs : null,
      aiStepMsPerSimSecond: row.simulatedMs > 0 ? _aiTiming.step.totalMs * 1000 / row.simulatedMs : null,
      aiDecisionShareOfStep: _aiTiming.step.totalMs > 0 ? _aiTiming.decision.totalMs / _aiTiming.step.totalMs : null,
    } : {}),
    completedGames: row.games - row.unfinished,
    winRate: row.games > row.unfinished ? row.wins / (row.games - row.unfinished) : null,
    scoreRate: row.games > row.unfinished ? (row.wins + 0.5 * row.draws) / (row.games - row.unfinished) : null,
    meanHealth: row.health / row.games,
    meanHealthRatio: row.healthRatio / row.games,
    meanMana: row.mana / row.games,
    meanSimulatedMs: row.simulatedMs / row.games,
    hitsPerAttempt: row.diagnosticGames && row.attempts ? row.hits / row.attempts : null,
  }));
}

const csv = rows => {
  if (!rows.length) return '';
  const keys = Object.keys(rows[0]);
  const cell = value => '"' + String(value ?? '').replaceAll('"', '""') + '"';
  return [keys.map(cell).join(','), ...rows.map(row => keys.map(key => cell(row[key])).join(','))].join('\n') + '\n';
};

function matchCsvRow(match) {
  const { p1, p2, players, ...base } = match;
  const row = { ...base, p1Difficulty: p1.difficulty, p1Character: p1.character, p1Seed: p1.seed,
    p2Difficulty: p2.difficulty, p2Character: p2.character, p2Seed: p2.seed };
  for (let i = 0; i < 2; i++) {
    Object.assign(row, flattenNumbers(players[i], 'p' + (i + 1)));
    if (players[i].aiTiming) for (const phase of Object.keys(players[i].aiTiming)) {
      const timing = players[i].aiTiming[phase];
      for (const key of ['meanMs', 'p50UpperMs', 'p95UpperMs', 'p99UpperMs']) {
        if (key in timing) row['p' + (i + 1) + '_aiTiming_' + phase + '_' + key] = timing[key];
      }
    }
  }
  return row;
}

function git(args) {
  try { return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); }
  catch { return null; }
}

export function parseConfig(engine, args) {
  const all = { difficulties: [...engine.AI_PRESET_IDS], characters: Object.keys(engine.CHARACTERS), maps: Object.keys(engine.MAPS) };
  const presets = {
    smoke: { difficulties: ['easy', 'perfect'], characters: ['gladiator', 'archer'], maps: ['default'], seeds: 1, seconds: 3 },
    quick: { difficulties: all.difficulties, characters: ['gladiator', 'archer'], maps: ['default', 'volcano'], seeds: 2, seconds: 60 },
    standard: { ...all, seeds: 1, seconds: 60 },
    full: { ...all, seeds: 10, seconds: 60 },
    'balance-quick': { ...all, seeds: 1, seconds: 60, matchups: 'balance' },
    balance: { ...all, seeds: 2, seconds: 60, matchups: 'balance' },
    'balance-deep': { ...all, seeds: 5, seconds: 60, matchups: 'balance' },
  };
  const preset = args.preset ?? 'quick';
  assert(Object.hasOwn(presets, preset), 'Unknown preset: ' + preset);
  const defaults = presets[preset];
  function selected(value, fallback, allowed, name) {
    const list = value === undefined ? fallback : value.split(',').map(x => x.trim());
    assert(list.length && list.every(x => allowed.includes(x)) && new Set(list).size === list.length,
      'Invalid or duplicate ' + name + ': ' + list.join(','));
    return list;
  }
  function integer(value, fallback, min, max, name) {
    const n = value === undefined ? fallback : Number(value);
    assert(Number.isSafeInteger(n) && n >= min && n <= max, name + ' must be an integer from ' + min + ' to ' + max);
    return n;
  }
  const seconds = args.seconds === 'unlimited' ? 0 : integer(args.seconds, defaults.seconds, 0, 600, 'seconds');
  const maxTicks = args['max-ticks'] === undefined ? null : integer(args['max-ticks'], null, 1, Number.MAX_SAFE_INTEGER, 'max-ticks');
  assert(maxTicks === null || seconds === 0, '--max-ticks requires an unlimited match');
  const rawDecision = !!args['raw-decision'];
  assert(!rawDecision || (!args['profile-ai-internal'] && (seconds > 0 || maxTicks !== null)),
    '--raw-decision requires a bounded match and cannot be combined with internal profiling');
  const characters = selected(args.characters, defaults.characters, all.characters, 'characters');
  assert(defaults.matchups !== 'balance' || characters.length >= 2, 'Balance presets require at least two different characters');
  return {
    preset,
    ...(defaults.matchups && { matchups: defaults.matchups }),
    difficulties: selected(args.difficulties, defaults.difficulties, all.difficulties, 'difficulties'),
    characters,
    maps: selected(args.maps, defaults.maps, all.maps, 'maps'),
    seeds: integer(args.seeds, defaults.seeds, 1, 10000, 'seeds'),
    seed: integer(args.seed, 731, 0, 0xffffffff, 'seed'),
    seconds, maxTicks,
    workers: integer(args.workers, Math.max(1, Math.min(8, availableParallelism() - 1)), 1, 256, 'workers'),
    diagnostics: !args['no-diagnostics'],
    profileAI: !!(args['profile-ai'] || args['profile-ai-internal'] || rawDecision),
    profileAIInternal: !!args['profile-ai-internal'],
    rawDecision,
    warmup: integer(args.warmup, 0, 0, 100, 'warmup'),
  };
}

async function selfTest(source, engine) {
  const config = parseConfig(engine, { preset: 'smoke', seconds: '2', maps: 'default,volcano' });
  const jobs = makeJobs(config);
  assert.equal(jobs.length, 40);
  for (let i = 0; i < jobs.length; i += 2) {
    assert.deepEqual(jobs[i].p1, jobs[i + 1].p2);
    assert.deepEqual(jobs[i].p2, jobs[i + 1].p1);
    assert.equal(jobs[i].environmentSeed, jobs[i + 1].environmentSeed);
  }
  const serial = await runPool(source, jobs, 1);
  const parallel = await runPool(source, jobs, 2);
  const stable = rows => rows.map(({ elapsedMs, profileAI, profileAIInternal, players, ...row }) => ({
    ...row, players: players.map(({ aiTiming, ...player }) => player),
  }));
  assert.deepEqual(stable(serial.results), stable(parallel.results), 'Worker count changed simulation results');
  assert(serial.results.every(row => row.players.every(p => p.decisions > 0)));
  assert(serial.results.some(row => row.players.some(p => p.attempts > 0)), 'No combat actions recorded');
  const profiledJobs = jobs.map(job => ({ ...job, profileAI: true, profileAIInternal: true }));
  const profiled = await runPool(source, profiledJobs, 2);
  assert.deepEqual(stable(serial.results), stable(profiled.results), 'Profiling changed simulation results');
  for (const match of profiled.results) for (const player of match.players) {
    assert.equal(player.aiTiming.decision.count, player.decisions);
    assert.equal(player.aiTiming.frame.count, player.decisions);
    assert.equal(player.aiTiming.input.count, player.decisions);
    assert.equal(player.aiTiming.perception.count, player.observations);
    assert(player.aiTiming.step.count >= player.decisions);
    assert(player.aiTiming.decision.totalMs >= 0);
    const timing = player.aiTiming;
    assert(timing.goal.count <= player.decisions);
    assert(timing.movementSelection.count <= timing.goal.count);
    assert.equal(timing.combatSelection.count, timing.movementSelection.count);
    assert.equal(timing.combatCoupling.count, timing.movementSelection.count);
    assert.equal(timing.finalization.count, timing.movementSelection.count);
    assert(timing.candidateEvaluation.count >= timing.movementSelection.count * 3);
    for (const phase of AI_INTERNAL_TIMING_PHASES) {
      assert.equal(timing[phase].histogram.reduce((sum, n) => sum + n, 0), timing[phase].count);
    }
    for (const phase of ['candidateMotion', 'candidateThreat', 'candidateProjectile', 'candidateBenefit']) {
      assert.equal(timing[phase].count, timing.candidateEvaluation.count);
    }
  }
  const timingSummary = summarize(profiled.results);
  assert(timingSummary.filter(row => row.group === 'all').every(row =>
    row.aiDecisionCalls === row.decisions && row.aiStepP95UpperMs !== null));
  const summary = summarize(parallel.results);
  assert.equal(summary.filter(row => row.group === 'all').reduce((n, row) => n + row.games, 0), jobs.length * 2);
  assert(summary.every(row => row.wins + row.draws + row.losses + row.unfinished === row.games));
  console.log('AI benchmark self-test passed (' + jobs.length + ' matches, 1 vs 2 workers).');
}

async function main() {
  const { values: args } = parseArgs({ options: {
    help: { type: 'boolean', short: 'h' }, preset: { type: 'string' },
    difficulties: { type: 'string' }, characters: { type: 'string' }, maps: { type: 'string' },
    seeds: { type: 'string' }, seed: { type: 'string' }, seconds: { type: 'string' }, 'max-ticks': { type: 'string' },
    workers: { type: 'string' }, out: { type: 'string' }, 'no-diagnostics': { type: 'boolean' },
    warmup: { type: 'string' }, 'source-root': { type: 'string' }, 'raw-decision': { type: 'boolean' },
    'dry-run': { type: 'boolean' }, 'self-test': { type: 'boolean' }, 'profile-ai': { type: 'boolean' }, 'profile-ai-internal': { type: 'boolean' },
  } });
  if (args.help) {
    console.log('npm run bench:ai -- [--preset smoke|quick|standard|full|balance-quick|balance|balance-deep] [--difficulties easy,perfect] [--characters gladiator,archer] [--maps default,volcano] [--seeds N] [--seed N] [--seconds N|unlimited] [--max-ticks N] [--workers N] [--warmup N] [--source-root DIR] [--out DIR] [--no-diagnostics] [--profile-ai] [--profile-ai-internal] [--raw-decision] [--dry-run] [--self-test]');
    return;
  }
  const sourceRoot = args['source-root'] ? resolve(args['source-root']) : undefined;
  const source = await bundleEngine(sourceRoot);
  const engine = loadEngine(source);
  if (args['self-test']) return selfTest(source, engine);
  const config = parseConfig(engine, args);
  const planned = countMatches(config);
  assert(planned <= 250_000, 'Limit each run to 250,000 matches; split larger experiments');
  console.log(JSON.stringify({ config, plannedMatches: planned }, null, 2));
  if (args['dry-run']) return;
  const jobs = makeJobs(config);
  assert.equal(jobs.length, planned);
  const commit = git(['rev-parse', 'HEAD']);
  const status = git(['status', '--porcelain']);
  const out = resolve(args.out ?? join(root, 'benchmark-results', new Date().toISOString().replaceAll(':', '-')));
  await mkdir(resolve(out, '..'), { recursive: true });
  await mkdir(out); // Never overwrite a prior experiment.
  let lastUpdate = 0;
  const run = await runPool(source, jobs, config.workers, (n, total) => {
    const now = performance.now();
    if (now - lastUpdate >= 1000 || n === total) {
      console.error(n + '/' + total + ' matches (' + (100 * n / total).toFixed(1) + '%)');
      lastUpdate = now;
    }
  }, config.warmup);
  const summary = summarize(run.results, config.matchups);
  const ticks = run.results.reduce((n, row) => n + row.ticks, 0);
  const metadata = {
    schemaVersion, commit: sourceRoot ? null : commit, dirty: sourceRoot || status === null ? null : status.length > 0,
    ...(sourceRoot && { sourceRoot, harnessCommit: commit }),
    engineBundleSha256: createHash('sha256').update(source).digest('hex'),
    completedAt: new Date().toISOString(), node: process.version, cpu: cpus()[0]?.model,
    availableParallelism: availableParallelism(), config,
    aiTiming: { enabled: config.profileAI, internalEnabled: config.profileAIInternal, rawDecisionEnabled: config.rawDecision,
      phases: config.profileAIInternal ? [...AI_TIMING_PHASES, ...AI_INTERNAL_TIMING_PHASES] : AI_TIMING_PHASES,
      percentileMethod: 'mergeable log histogram; approximate upper bound in milliseconds; null on overflow',
      histogramBucketUpperMs: AI_TIMING_BUCKET_UPPER_MS },
    settings: Object.fromEntries(config.difficulties.map(id => [id, engine.createAISettings(id)])),
    matches: run.results.length, completedMatches: run.results.filter(row => row.winner !== null).length,
    unfinishedMatches: run.results.filter(row => row.winner === null).length,
    workers: run.workers, ticks, wallMs: run.wallMs,
    matchLoopMs: run.results.reduce((n, row) => n + row.elapsedMs, 0),
    simulatedMs: run.results.reduce((n, row) => n + row.simulatedMs, 0),
    matchesPerSecond: run.results.length * 1000 / run.wallMs,
    ticksPerSecond: ticks * 1000 / run.wallMs,
  };
  await pipeline(Readable.from((function* () {
    for (const row of run.results) yield JSON.stringify(row) + '\n';
  })()), createWriteStream(join(out, 'matches.jsonl'), { flags: 'wx' }));
  await pipeline(Readable.from((function* () {
    const keys = Object.keys(matchCsvRow(run.results[0]));
    const cell = value => '"' + String(value ?? '').replaceAll('"', '""') + '"';
    yield keys.map(cell).join(',') + '\n';
    for (const match of run.results) {
      const row = matchCsvRow(match);
      yield keys.map(key => cell(row[key])).join(',') + '\n';
    }
  })()), createWriteStream(join(out, 'matches.csv'), { flags: 'wx' }));
  await writeFile(join(out, 'summary.csv'), csv(summary));
  await writeFile(join(out, 'summary.json'), JSON.stringify(summary, null, 2) + '\n');
  // Written last: its presence marks a complete run.
  await writeFile(join(out, 'metadata.json'), JSON.stringify(metadata, null, 2) + '\n');
  const scoreboardGroup = config.matchups === 'balance' ? 'balanceCharacter' : 'crossDifficulty';
  const scoreboardKey = config.matchups === 'balance' ? 'difficulty/character' : 'difficulty';
  console.table(summary.filter(row => row.group === scoreboardGroup).map(row => ({
    [scoreboardKey]: row.key, games: row.games, wins: row.wins, draws: row.draws,
    unfinished: row.unfinished,
    winRate: row.winRate === null ? 'N/A' : (100 * row.winRate).toFixed(2) + '%',
    scoreRate: row.scoreRate === null ? 'N/A' : (100 * row.scoreRate).toFixed(2) + '%',
  })));
  if (config.profileAI) console.table(summary.filter(row => row.group === 'all').map(row => ({
    difficulty: row.key, decisions: row.aiDecisionCalls,
    decisionMeanMs: row.aiDecisionMeanMs?.toFixed(3) ?? 'N/A', decisionP95UpperMs: row.aiDecisionP95UpperMs,
    decisionMsPerSimSecond: row.aiDecisionMsPerSimSecond.toFixed(2),
    stepMeanMs: row.aiStepMeanMs.toFixed(3), stepP95UpperMs: row.aiStepP95UpperMs,
  })));
  console.log(JSON.stringify({ output: out, ...metadata }, null, 2));
}

if (isMainThread && process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => { console.error(error); process.exitCode = 1; });
} else if (!isMainThread && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const engine = loadEngine(workerData.source);
  let warmed = false;
  parentPort.on('message', jobs => {
    try {
      if (!warmed) {
        for (const job of workerData.warmup) runMatch(engine, job);
        warmed = true;
      }
      parentPort.postMessage({ rows: jobs.map(job => runMatch(engine, job)) });
    }
    catch (error) { parentPort.postMessage({ error: error.stack ?? String(error) }); }
  });
}
