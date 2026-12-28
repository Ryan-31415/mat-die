// Headless AI benchmark CLI. Scheduling, execution, aggregation, version
// loading and reporting live in ./ai-benchmark/; this entry wires them up.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { cpus } from 'node:os';
import { performance } from 'node:perf_hooks';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { bundleEngine, loadAIVersion, loadEngine, root } from './ai-benchmark/bundle.mjs';
import { countMatches, makeJobs, parseConfig } from './ai-benchmark/schedule.mjs';
import { runPool } from './ai-benchmark/pool.mjs';
import { summarize } from './ai-benchmark/aggregate.mjs';
import { buildMetadata, writeOutputs } from './ai-benchmark/report.mjs';
import { AI_INTERNAL_TIMING_PHASES } from './ai-benchmark/profile.mjs';

// Compatibility re-exports for ai-decision-parity.mjs and tests.
export { bundleEngine, loadEngine, root };
export { countMatches, makeJobs, parseConfig } from './ai-benchmark/schedule.mjs';
export { createMatch, runMatch } from './ai-benchmark/match.mjs';
export { summarize } from './ai-benchmark/aggregate.mjs';

const git = args => {
  try { return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); }
  catch { return null; }
};

async function selfTest(source, engine) {
  const config = parseConfig(engine, { preset: 'smoke', seconds: '2', maps: 'default,volcano' });
  const jobs = makeJobs(config);
  assert.equal(jobs.length, 40);
  for (let i = 0; i < jobs.length; i += 2) {
    assert.deepEqual(jobs[i].p1, jobs[i + 1].p2);
    assert.deepEqual(jobs[i].p2, jobs[i + 1].p1);
    assert.equal(jobs[i].environmentSeed, jobs[i + 1].environmentSeed);
  }
  const workerUrl = fileURLToPath(new URL('./ai-benchmark/worker.mjs', import.meta.url));
  const serial = await runPool(source, jobs, 1, { workerUrl });
  const parallel = await runPool(source, jobs, 2, { workerUrl });
  const strip = rows => rows.map(({ elapsedMs, profileAI, profileAIInternal, players, ...row }) => ({
    ...row, players: players.map(({ aiTiming, ...player }) => player),
  }));
  assert.deepEqual(strip(serial.results), strip(parallel.results), 'Worker count changed simulation results');
  assert(serial.results.every(row => row.players.every(p => p.decisions > 0)));
  assert(serial.results.some(row => row.players.some(p => p.attempts > 0)), 'No combat actions recorded');
  assert(serial.results.every(row => row.players.every(p => p.behavior && p.behavior.ticks > 0)), 'Missing behavior counters');
  assert(serial.results.some(row => row.players.some(p =>
    Object.values(p.attackDeliveries ?? {}).some(delivery => delivery.emitted > 0))), 'No attack deliveries recorded');
  // Diagnostics must not change simulation outcomes.
  const plain = await runPool(source, makeJobs({ ...config, diagnostics: false }), 2, { workerUrl });
  assert(plain.results.every(row => row.stagnation === undefined), 'Missing diagnostics must not report zero stagnation');
  assert(parallel.results.every(row => row.stagnation !== undefined), 'Missing objective stagnation counters');
  const outcomes = rows => strip(rows).map(({ players, diagnostics, stagnation, ...row }) => {
    void stagnation;
    return { ...row, players: players.map(({ health, mana, decisions, observations, behavior, stagnation }) =>
      ({ health, mana, decisions, observations, behavior, stagnation })) };
  });
  assert.deepEqual(outcomes(plain.results), outcomes(parallel.results), 'Diagnostics changed simulation results');
  const profiledJobs = jobs.map(job => ({ ...job, profileAI: true, profileAIInternal: true }));
  const profiled = await runPool(source, profiledJobs, 2, { workerUrl });
  assert.deepEqual(strip(serial.results), strip(profiled.results), 'Profiling changed simulation results');
  for (const match of profiled.results) for (const player of match.players) {
    assert.equal(player.aiTiming.decision.count, player.decisions);
    assert.equal(player.aiTiming.frame.count, player.decisions);
    assert.equal(player.aiTiming.input.count, player.decisions);
    assert.equal(player.aiTiming.perception.count, player.observations);
    assert(player.aiTiming.step.count >= player.decisions);
    assert(player.aiTiming.decision.totalMs >= 0);
    const timing = player.aiTiming;
    assert(timing.goal.count <= player.decisions);
    // Frozen/stunned observations can end before planning. Each finalized
    // decision evaluates the ordinary plan and at most one counterfactual.
    assert(timing.finalization.count <= timing.goal.count);
    assert(timing.movementSelection.count >= timing.finalization.count);
    assert(timing.movementSelection.count <= timing.finalization.count * 2);
    assert.equal(timing.combatSelection.count, timing.movementSelection.count);
    assert.equal(timing.combatCoupling.count, timing.movementSelection.count);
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
  assert(summary.every(row => (row.winRateCI && row.winRateCI.low !== null) || row.completedGames === 0));
  // Replay input logs must cover every executed tick.
  const replayJobs = jobs.slice(0, 4).map(job => ({ ...job, replay: true }));
  const replayed = await runPool(source, replayJobs, 2, { workerUrl });
  for (const row of replayed.results) {
    assert(row.replay && row.replay.ticks === row.ticks, 'Replay input log mismatch: ' + row.id);
  }
  console.log('AI benchmark self-test passed (' + jobs.length + ' matches, 1 vs 2 workers).');
}

async function main() {
  const { values: args } = parseArgs({ options: {
    help: { type: 'boolean', short: 'h' }, preset: { type: 'string' },
    difficulties: { type: 'string' }, characters: { type: 'string' }, maps: { type: 'string' },
    seeds: { type: 'string' }, seed: { type: 'string' }, seconds: { type: 'string' }, 'max-ticks': { type: 'string' },
    workers: { type: 'string' }, out: { type: 'string' }, 'no-diagnostics': { type: 'boolean' },
    warmup: { type: 'string' }, 'source-root': { type: 'string' }, 'ai-version': { type: 'string' },
    replay: { type: 'boolean' }, 'raw-decision': { type: 'boolean' },
    'dry-run': { type: 'boolean' }, 'self-test': { type: 'boolean' }, 'profile-ai': { type: 'boolean' }, 'profile-ai-internal': { type: 'boolean' },
  } });
  if (args.help) {
    console.log('npm run bench:ai -- [--preset smoke|quick|extended|standard|full|balance-quick|balance|balance-deep|versus|versus-deep] [--difficulties easy,perfect] [--characters gladiator,archer] [--maps default,volcano] [--seeds N] [--seed N] [--seconds N|unlimited] [--max-ticks N] [--workers N] [--warmup N] [--source-root DIR] [--ai-version DIR|FILE] [--replay] [--out DIR] [--no-diagnostics] [--profile-ai] [--profile-ai-internal] [--raw-decision] [--dry-run] [--self-test]');
    return;
  }
  const sourceRoot = args['source-root'] ? resolve(args['source-root']) : undefined;
  const source = await bundleEngine(sourceRoot);
  const engine = loadEngine(source);
  if (args['self-test']) return selfTest(source, engine);
  const config = parseConfig(engine, args);
  const planned = countMatches(config);
  assert(planned <= 250_000, 'Limit each run to 250,000 matches; split larger experiments');
  const version = config.aiVersion ? await loadAIVersion(config.aiVersion) : null;
  const versions = version ? { baseline: version.api } : null;
  console.log(JSON.stringify({ config: { ...config, aiVersionSha256: version?.bundleSha256 }, plannedMatches: planned }, null, 2));
  if (args['dry-run']) return;
  const jobs = makeJobs(config);
  assert.equal(jobs.length, planned);
  const commit = git(['rev-parse', 'HEAD']);
  const status = git(['status', '--porcelain']);
  const out = resolve(args.out ?? join(root, 'benchmark-results', new Date().toISOString().replaceAll(':', '-')));
  await mkdir(resolve(out, '..'), { recursive: true });
  await mkdir(out); // Never overwrite a prior experiment.
  let lastUpdate = 0;
  const workerUrl = fileURLToPath(new URL('./ai-benchmark/worker.mjs', import.meta.url));
  const run = await runPool(source, jobs, config.workers, {
    versions: version ? { baseline: version.source } : null,
    warmupCount: config.warmup, workerUrl,
    progress: (n, total) => {
      const now = performance.now();
      if (now - lastUpdate >= 1000 || n === total) {
        console.error(n + '/' + total + ' matches (' + (100 * n / total).toFixed(1) + '%)');
        lastUpdate = now;
      }
    },
  });
  const summary = summarize(run.results, config.matchups);
  const metadata = buildMetadata(config, engine, run, {
    commit, dirty: sourceRoot || status === null ? null : status.length > 0,
    ...(sourceRoot && { sourceRoot, harnessCommit: commit }),
    engineSha256: createHash('sha256').update(source).digest('hex'),
    aiVersionSha256: version?.bundleSha256 ?? null,
    aiVersionName: version?.name ?? null,
  });
  await writeOutputs(out, run.results, summary, metadata, config, config.matchups);
  const scoreboardGroup = config.matchups === 'balance' ? 'balanceCharacter'
    : config.matchups === 'versus' ? 'versusVersion' : 'crossDifficulty';
  const scoreboardKey = config.matchups === 'balance' ? 'difficulty/character'
    : config.matchups === 'versus' ? 'version/difficulty' : 'difficulty';
  console.table(summary.filter(row => row.group === scoreboardGroup).map(row => ({
    [scoreboardKey]: row.key, games: row.games, wins: row.wins, draws: row.draws,
    unfinished: row.unfinished,
    winRate: row.winRate === null ? 'N/A' : (100 * row.winRate).toFixed(2) + '%',
    win95CI: row.winRate === null ? 'N/A'
      : (100 * row.winRateCI.low).toFixed(1) + '-' + (100 * row.winRateCI.high).toFixed(1) + '%',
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

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => { console.error(error); process.exitCode = 1; });
}
