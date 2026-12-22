// @vitest-environment node

import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { assess } from './ai-benchmark-paired.mjs';
import { bundleEngine, loadEngine, makeJobs } from './ai-benchmark.mjs';
import { mcnemarSeats, summarize } from './ai-benchmark/aggregate.mjs';
import { behaviorSummary, createBehaviorTracker, recordBehavior } from './ai-benchmark/behavior.mjs';
import { writeOutputs } from './ai-benchmark/report.mjs';
import { resimulateMatch } from './ai-benchmark/replay.mjs';
import { regenerateReplay } from './ai-replay.mjs';

const cli = fileURLToPath(new URL('./ai-benchmark.mjs', import.meta.url));
const run = (...args: string[]) => execFileSync(process.execPath, [cli, ...args], {
  encoding: 'utf8', timeout: 120_000,
});

describe('headless AI benchmark', () => {
  it('classifies paired runs by the confidence bounds at both sample sizes', () => {
    const assessCosts = (costs: number[]) => assess(costs.map(cost => ({
      baseline: { cost: 100 }, candidate: { cost },
    })), 'cost');
    expect(assessCosts([105, 99, 99, 99, 99, 99, 99, 99]).status).toBe('uncertain');
    expect(assessCosts([105, 105, 105, ...Array(13).fill(99)]).status).toBe('pass');
    expect(assessCosts([105, 105, 105, 105, ...Array(12).fill(99)]).status).toBe('uncertain');
    expect(assessCosts(Array(8).fill(101)).status).toBe('regression');
    expect(assessCosts(Array(8).fill(100)).status).toBe('pass');
  });

  it('calculates symmetric, inclusive McNemar tails for swapped seats', () => {
    const seatPairs = (unswappedWins: number, swappedWins: number) =>
      Array.from({ length: unswappedWins + swappedWins }, (_, pair) => {
        const winner = pair < unswappedWins ? 1 : 2;
        return [{ pair, swap: false, winner }, { pair, swap: true, winner }];
      }).flat();
    expect(mcnemarSeats([]).pValue).toBeNull();
    expect(mcnemarSeats(seatPairs(1, 0)).pValue).toBe(1);
    expect(mcnemarSeats(seatPairs(0, 1)).pValue).toBe(1);
    expect(mcnemarSeats(seatPairs(6, 2)).pValue).toBeCloseTo(74 / 256, 12);
    expect(mcnemarSeats(seatPairs(2, 6)).pValue).toBeCloseTo(74 / 256, 12);
    const largeSample = mcnemarSeats(seatPairs(2100, 2000)).pValue!;
    expect(largeSample).toBeGreaterThan(0);
    expect(largeSample).toBeLessThan(1);
    expect(mcnemarSeats(seatPairs(2000, 2100)).pValue).toBe(largeSample);
  });

  it('uses world time for progress stalls and counts only stalled decisions', () => {
    const tracker = createBehaviorTracker();
    const state = {
      activeTime: 0, decisionsMade: 1, observationsTaken: 1,
      memory: { progressAt: 10_000, goalSignature: 'goal', strategy: 'approach' },
    };
    recordBehavior(tracker, state, {}, 10_000);
    recordBehavior(tracker, { ...state, activeTime: 3000, decisionsMade: 2 }, { a: true }, 13_000);
    recordBehavior(tracker, { ...state, activeTime: 3100, decisionsMade: 2 }, { a: true }, 13_100);
    expect(behaviorSummary(tracker)).toMatchObject({
      idleTicks: 1, idleRate: 1 / 3, maxProgressStallMs: 3100, stalledDecisions: 1,
    });
  });

  it('keeps current-version character results and exports sparse CSV columns', async () => {
    const out = mkdtempSync(join(tmpdir(), 'mat-die-versus-report-'));
    try {
      const current = { character: 'rocketeer', difficulty: 'perfect', seed: 1 };
      const baseline = { ...current, version: 'baseline' };
      const player = {
        health: 100, healthRatio: 1, mana: 0, decisions: 1, observations: 1, attempts: 0,
      };
      const results = [
        { id: 0, pair: 0, swap: false, winner: 1, p1: current, p2: baseline, players: [player, player] },
        { id: 1, pair: 0, swap: true, winner: 2, p1: baseline, p2: current,
          players: [player, { ...player, abilityTicks: { napalm: 125 } }] },
      ].map(row => ({ ...row, map: 'default', simulatedMs: 150, termination: 'timeout' }));
      const summary = summarize(results, 'versus');
      expect(summary.filter(row => row.group === 'versusCharacter')).toEqual([
        expect.objectContaining({ key: 'perfect/rocketeer', games: 2, wins: 2, losses: 0, winRate: 1 }),
      ]);
      await writeOutputs(out, results, summary, {}, { replay: false }, 'versus');
      const [header, first, second] = readFileSync(join(out, 'matches.csv'), 'utf8').trim().split('\n')
        .map(line => line.split(','));
      expect(first[header.indexOf('"p2Version"')]).toBe('"baseline"');
      expect(first[header.indexOf('"p1Version"')]).toBe('""');
      expect(second[header.indexOf('"p1Version"')]).toBe('"baseline"');
      expect(second[header.indexOf('"p2_abilityTicks_napalm"')]).toBe('"125"');
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  });

  it('cancels decisive A/A wins across seed assignments and accounts for draws and unfinished games', async () => {
    const out = mkdtempSync(join(tmpdir(), 'mat-die-crossed-report-'));
    try {
      const config = { matchups: 'versus', versusSeedDesign: 'crossed-v1', replay: false,
        difficulties: ['perfect'], characters: ['gladiator'], maps: ['default'], seeds: 2,
        seed: 731, seconds: 60 };
      const jobs = makeJobs(config);
      // Seed A wins regardless of seat in block 0; block 1 mirrors a draw
      // and an unfinished game. These outcomes do not depend on engine tactics.
      const winners = [1, 2, 2, 1, 'draw', null, null, 'draw'];
      const player = { health: 100, healthRatio: 1, mana: 0, decisions: 1, observations: 1 };
      const results = jobs.map((job, i) => ({ ...job, winner: winners[i],
        termination: winners[i] === null ? 'tick_limit' : 'timeout',
        players: [player, player], simulatedMs: 100 }));
      const summary = summarize(results, 'versus');
      for (const version of ['current', 'baseline']) {
        expect(summary).toContainEqual(expect.objectContaining({
          group: 'versusVersion', key: version + '/perfect', games: 8,
          wins: 2, losses: 2, draws: 2, unfinished: 2, completedGames: 6, scoreRate: 0.5,
        }));
      }
      await writeOutputs(out, results, summary, {}, config, 'versus');
      const metadata = JSON.parse(readFileSync(join(out, 'metadata.json'), 'utf8'));
      expect(metadata.versusSeedBlocks).toBe(2);
      expect(metadata.versusSeedAssignments).toEqual([
        { seedIndex: 0, seedSwap: false, games: 2, currentWins: 2, baselineWins: 0, draws: 0, unfinished: 0 },
        { seedIndex: 0, seedSwap: true, games: 2, currentWins: 0, baselineWins: 2, draws: 0, unfinished: 0 },
        { seedIndex: 1, seedSwap: false, games: 2, currentWins: 0, baselineWins: 0, draws: 1, unfinished: 1 },
        { seedIndex: 1, seedSwap: true, games: 2, currentWins: 0, baselineWins: 0, draws: 1, unfinished: 1 },
      ]);
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  });

  it('produces identical outcomes with one and two workers', () => {
    expect(run('--self-test')).toContain('AI benchmark self-test passed');
  }, 125_000);

  it.each([
    ['standard', 1, 12_750],
    ['extended', 3, 38_250],
    ['quick', 1, 2_550],
    ['balance-quick', 1, 2_250],
    ['balance', 2, 4_500],
    ['balance-deep', 5, 11_250],
  ])('plans the %s default matrix', (preset, seeds, games) => {
    const plan = JSON.parse(run('--preset', preset, '--dry-run'));
    expect(plan.config.seeds).toBe(seeds);
    expect(plan.config.seconds).toBe(60);
    expect(plan.config.seed).toBe(731);
    expect(plan.plannedMatches).toBe(games);
  }, 125_000);

  it('plans the versus matrices against a full roster on every map', () => {
    const plan = JSON.parse(run('--preset', 'versus', '--dry-run'));
    expect(plan.config.matchups).toBe('versus');
    expect(plan.config.seeds).toBe(3);
    expect(plan.config.versusSeedDesign).toBe('crossed-v1');
    expect(plan.plannedMatches).toBe(3_000);
    const deep = JSON.parse(run('--preset', 'versus-deep', '--dry-run'));
    expect(deep.config.seeds).toBe(10);
    expect(deep.plannedMatches).toBe(10_000);
  }, 125_000);

  it('requires --ai-version for versus runs but plans without one in dry runs', () => {
    expect(() => run('--preset', 'versus', '--maps', 'default', '--characters', 'archer', '--difficulties', 'perfect', '--dry-run')).not.toThrow();
    expect(() => run('--preset', 'versus', '--maps', 'default', '--characters', 'archer', '--difficulties', 'perfect'))
      .toThrow('Versus presets compare the current AI against --ai-version');
  }, 125_000);

  it('seats both versions on the same character and difficulty with swapped seats', () => {
    const plan = JSON.parse(run('--preset', 'versus', '--dry-run'));
    const jobs = makeJobs(plan.config);
    expect(jobs).toHaveLength(plan.plannedMatches);
    expect(makeJobs(plan.config)).toEqual(jobs);
    for (let i = 0; i < jobs.length; i += 4) {
      const [a, b, c, d] = jobs.slice(i, i + 4);
      expect([a, b, c, d].map(job => job.id)).toEqual([i, i + 1, i + 2, i + 3]);
      expect([a, b, c, d].map(job => job.seedBlock)).toEqual(Array(4).fill(i / 4));
      expect([a, b, c, d].map(job => job.seedSwap)).toEqual([false, false, true, true]);
      expect([a, b, c, d].map(job => job.pair)).toEqual([i / 2, i / 2, i / 2 + 1, i / 2 + 1]);
      expect([a, b, c, d].every(job => job.environmentSeed === a.environmentSeed &&
        job.seedIndex === a.seedIndex && job.map === a.map)).toBe(true);
      expect(a.p1.seed).not.toBe(a.p2.seed);
      expect(c.p1).toEqual({ ...a.p1, seed: a.p2.seed });
      expect(c.p2).toEqual({ ...a.p2, seed: a.p1.seed });
      expect(c.p1).toEqual(d.p2);
      expect(c.p2).toEqual(d.p1);
    }
    for (let i = 0; i < jobs.length; i += 2) {
      const a = jobs[i], b = jobs[i + 1];
      expect(a.swap).toBe(false);
      expect(b.swap).toBe(true);
      expect(a.p1.version).toBeUndefined();
      expect(a.p2.version).toBe('baseline');
      expect(a.p1.character).toBe(a.p2.character);
      expect(a.p1.difficulty).toBe(a.p2.difficulty);
      expect(a.environmentSeed).toBe(b.environmentSeed);
      expect(a.p1).toEqual(b.p2);
      expect(a.p2).toEqual(b.p1);
    }
  }, 125_000);

  it('preserves the seeds and order of the filtered two-seed Standard schedule', () => {
    const { config } = JSON.parse(run('--preset', 'balance', '--dry-run'));
    const standard = makeJobs({ ...config, matchups: undefined });
    const expected = standard.filter(({ p1, p2 }) =>
      p1.difficulty === p2.difficulty && p1.character !== p2.character)
      .map((job, id) => ({ ...job, id, pair: Math.floor(id / 2) }));
    expect(makeJobs(config)).toEqual(expected);
  }, 125_000);

  it('runs only different characters at the same difficulty with both seats and summarizes balance', () => {
    const dir = mkdtempSync(join(tmpdir(), 'mat-die-balance-'));
    const out = join(dir, 'results');
    try {
      const args = ['--preset', 'balance-deep', '--characters', 'archer,gladiator',
        '--difficulties', 'easy,perfect', '--maps', 'default', '--seeds', '2', '--seconds', '2',
        '--workers', '2', '--out', out];
      const { plannedMatches } = JSON.parse(run(...args, '--dry-run'));
      expect(plannedMatches).toBe(8);
      expect(run(...args)).toContain('difficulty/character');
      const rows = readFileSync(join(out, 'matches.jsonl'), 'utf8').trim().split('\n').map(line => JSON.parse(line));
      expect(rows).toHaveLength(plannedMatches);
      for (let i = 0; i < rows.length; i += 2) {
        const [a, b] = rows.slice(i, i + 2);
        expect(a.p1.character).not.toBe(a.p2.character);
        expect(a.p1.difficulty).toBe(a.p2.difficulty);
        expect(a.p1).toEqual(b.p2);
        expect(a.p2).toEqual(b.p1);
        expect(a.seedIndex).toBe(b.seedIndex);
      }
      expect(rows.map(row => [row.p1.difficulty, row.seedIndex])).toEqual([
        ['easy', 0], ['easy', 0], ['easy', 1], ['easy', 1],
        ['perfect', 0], ['perfect', 0], ['perfect', 1], ['perfect', 1],
      ]);
      const metadata = JSON.parse(readFileSync(join(out, 'metadata.json'), 'utf8'));
      expect(metadata.config.matchups).toBe('balance');
      expect(metadata.config.seeds).toBe(2);
      const summary = JSON.parse(readFileSync(join(out, 'summary.json'), 'utf8'));
      expect(summary.filter(row => row.group === 'balanceCharacter')).toHaveLength(4);
      expect(summary.filter(row => row.group === 'balanceMatchup')).toHaveLength(4);
      expect(summary).toContainEqual(expect.objectContaining({
        group: 'balanceMatchup', key: 'perfect/archer/gladiator', games: 4,
      }));
      expect(summary.some(row => row.group === 'crossDifficulty')).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 125_000);

  it('rejects a balance preset with only one character', () => {
    expect(() => run('--preset', 'balance', '--characters', 'archer', '--dry-run'))
      .toThrow('Balance presets require at least two different characters');
  }, 125_000);

  it('writes complete, ordered results and metadata', () => {
    const dir = mkdtempSync(join(tmpdir(), 'mat-die-bench-'));
    const out = join(dir, 'results');
    try {
      run('--preset', 'smoke', '--characters', 'archer', '--seconds', '2',
        '--workers', '2', '--out', out);
      const metadata = JSON.parse(readFileSync(join(out, 'metadata.json'), 'utf8'));
      const rows = readFileSync(join(out, 'matches.jsonl'), 'utf8').trim().split('\n').map(line => JSON.parse(line));
      expect(metadata.matches).toBe(6);
      expect(metadata.schemaVersion).toBe(5);
      expect(metadata.aiTiming.enabled).toBe(false);
      expect(metadata.completedMatches).toBe(6);
      expect(metadata.unfinishedMatches).toBe(0);
      expect(metadata.workers).toBe(2);
      expect(rows.map(row => row.id)).toEqual([0, 1, 2, 3, 4, 5]);
      expect(rows.every(row => [1, 2, 'draw'].includes(row.winner))).toBe(true);
      const csv = readFileSync(join(out, 'matches.csv'), 'utf8').trim().split('\n');
      expect(csv).toHaveLength(7);
      expect(csv[0]).toContain('p1_environmentDamage');
      expect(csv[0]).toContain('p1_actions_attack_uses');
      expect(csv[0]).toContain('p2_damageByOrigin_opponent');
      const behaviorRows = JSON.parse(readFileSync(join(out, 'summary.json'), 'utf8'));
      for (const row of behaviorRows.filter(row => row.group === 'all')) {
        const players = rows.flatMap(match => match.players.filter((_, i) =>
          (i === 0 ? match.p1 : match.p2).difficulty === row.key));
        const totals = players.reduce((total, { behavior }) => ({
          idleTicks: total.idleTicks + behavior.idleTicks,
          ticks: total.ticks + behavior.ticks,
        }), { idleTicks: 0, ticks: 0 });
        expect(row.meanIdleRate).toBeCloseTo(totals.idleTicks / totals.ticks, 12);
      }
      for (const row of rows) {
        for (const p of row.players) {
          expect(p.environmentDamage).toBeCloseTo(p.damageByKind.environment + p.environmentBurnDamage, 8);
          expect(Object.values(p.damageByOrigin as Record<string, number>).reduce((a, b) => a + b, 0)).toBeCloseTo(p.receivedDamage, 8);
          expect(p.behavior.ticks).toBeGreaterThan(0);
          expect(p.behavior.idleRate).toBeGreaterThanOrEqual(0);
        }
        const emitted = row.players.flatMap((p: { attackDeliveries?: Record<string, { emitted: number; finished: number; outcomes: Record<string, number> }> }) =>
          Object.values(p.attackDeliveries ?? {}));
        for (const delivery of emitted) {
          expect(delivery.finished).toBeLessThanOrEqual(delivery.emitted);
          expect(Object.values(delivery.outcomes).reduce((a: number, b: number) => a + b, 0)).toBe(delivery.finished);
        }
      }
      const summary = JSON.parse(readFileSync(join(out, 'summary.json'), 'utf8'));
      expect(summary.every((row: { environmentDamage?: number; actions_attack_uses?: number }) =>
        typeof row.environmentDamage === 'number' && typeof row.actions_attack_uses === 'number')).toBe(true);
      expect(readFileSync(join(out, 'summary.csv'), 'utf8')).toContain('crossDifficulty');
      expect(() => run('--preset', 'smoke', '--out', out)).toThrow();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 125_000);
  it('profiles AI phases without changing deterministic round results', () => {
    const dir = mkdtempSync(join(tmpdir(), 'mat-die-bench-'));
    const normal = join(dir, 'normal');
    const profiled = join(dir, 'profiled');
    const internal = join(dir, 'internal');
    const raw = join(dir, 'raw');
    try {
      const args = ['--preset', 'smoke', '--characters', 'archer', '--seconds', '2',
        '--workers', '1', '--no-diagnostics'];
      run(...args, '--out', normal);
      run(...args, '--profile-ai', '--out', profiled);
      run(...args, '--profile-ai-internal', '--out', internal);
      run(...args, '--raw-decision', '--warmup', '1', '--out', raw);
      const load = (path: string) => readFileSync(join(path, 'matches.jsonl'), 'utf8')
        .trim().split('\n').map(line => JSON.parse(line));
      const plainRows = load(normal);
      const profiledRows = load(profiled);
      const stripTiming = (rows: typeof profiledRows) => rows.map(({ elapsedMs, profileAI, profileAIInternal, rawDecision, players, ...round }: {
        elapsedMs: number; profileAI: boolean; profileAIInternal: boolean; rawDecision?: boolean;
        players: Array<Record<string, unknown>>;
      }) => ({ ...round, players: players.map(({ aiTiming, decisionSamplesMs, ...player }) => player) }));
      expect(stripTiming(profiledRows)).toEqual(stripTiming(plainRows));
      const internalRows = load(internal);
      expect(stripTiming(internalRows)).toEqual(stripTiming(plainRows));
      const rawRows = load(raw);
      expect(stripTiming(rawRows)).toEqual(stripTiming(plainRows));
      for (const match of rawRows) for (const player of match.players) {
        expect(player.decisionSamplesMs).toHaveLength(player.decisions);
      }
      const rawSummary = JSON.parse(readFileSync(join(raw, 'summary.json'), 'utf8'));
      const perfect = rawSummary.find(row => row.group === 'all' && row.key === 'perfect');
      const samples = rawRows.flatMap(match => match.players
        .filter((_, side) => (side === 0 ? match.p1 : match.p2).difficulty === 'perfect')
        .flatMap(player => player.decisionSamplesMs)).sort((a, b) => a - b);
      expect(perfect.aiDecisionP95Ms).toBe(samples[Math.ceil(samples.length * 0.95) - 1]);
      expect(perfect.aiDecisionP99Ms).toBe(samples[Math.ceil(samples.length * 0.99) - 1]);
      const internalPhases = ['goal', 'opponentForecast', 'movementSelection', 'combatSelection',
        'combatCoupling', 'finalization', 'candidateEvaluation', 'candidateMotion', 'candidateThreat',
        'candidateProjectile', 'candidateBenefit'];
      for (const round of internalRows) for (const player of round.players) {
        const timing = player.aiTiming;
        expect(timing.candidateEvaluation.count).toBeGreaterThanOrEqual(timing.movementSelection.count * 3);
        expect(timing.goal.count).toBeLessThanOrEqual(player.decisions);
        for (const phase of internalPhases) {
          const row = timing[phase];
          expect(row.totalMs).toBeGreaterThanOrEqual(0);
          expect(row.histogram.reduce((sum: number, n: number) => sum + n, 0)).toBe(row.count);
        }
        for (const phase of ['candidateMotion', 'candidateThreat', 'candidateProjectile', 'candidateBenefit']) {
          expect(timing[phase].count).toBe(timing.candidateEvaluation.count);
        }
      }
      expect(internalRows.some(round => round.players.some(player => player.aiTiming.candidateEvaluation.count > 0))).toBe(true);
      const internalMeta = JSON.parse(readFileSync(join(internal, 'metadata.json'), 'utf8'));
      expect(internalMeta.aiTiming.internalEnabled).toBe(true);
      expect(internalMeta.aiTiming.phases).toEqual(expect.arrayContaining(internalPhases));
      const internalSummary = JSON.parse(readFileSync(join(internal, 'summary.json'), 'utf8'));
      expect(internalSummary.every((row: { aiCandidateEvaluationMsPerSimSecond: number }) =>
        Number.isFinite(row.aiCandidateEvaluationMsPerSimSecond))).toBe(true);
      expect(readFileSync(join(internal, 'matches.csv'), 'utf8')).toContain('p1_aiTiming_candidateProjectile_p95UpperMs');
      expect(readFileSync(join(internal, 'summary.csv'), 'utf8')).toContain('aiCandidateEvaluationMsPerSimSecond');
      for (const round of profiledRows) {
        for (const player of round.players) {
          const timing = player.aiTiming;
          expect(timing).toBeDefined();
          expect(timing.candidateEvaluation).toBeUndefined();
          expect(timing.step.count).toBeGreaterThanOrEqual(player.decisions);
          expect(timing.perception.count).toBe(player.observations);
          for (const phase of ['learning', 'frame', 'decision', 'input']) {
            expect(timing[phase].count).toBe(player.decisions);
          }
          expect(timing.decision.totalMs).toBeGreaterThan(0);
          expect(timing.decision.histogram).toHaveLength(65);
          expect(timing.decision.histogram.reduce((a: number, b: number) => a + b, 0))
            .toBe(player.decisions);
          expect(timing.decision.p95UpperMs).toBeGreaterThan(0);
        }
      }
      const metadata = JSON.parse(readFileSync(join(profiled, 'metadata.json'), 'utf8'));
      expect(metadata.schemaVersion).toBe(5);
      expect(metadata.aiTiming.enabled).toBe(true);
      expect(metadata.aiTiming.internalEnabled).toBe(false);
      expect(metadata.aiTiming.histogramBucketUpperMs).toHaveLength(64);
      const summary = JSON.parse(readFileSync(join(profiled, 'summary.json'), 'utf8'));
      expect(summary.filter((row: { group: string }) => row.group === 'all').every(
        (row: { aiDecisionCalls: number; decisions: number; aiDecisionP95UpperMs: number }) =>
          row.aiDecisionCalls === row.decisions && row.aiDecisionP95UpperMs > 0 &&
          Number.isFinite((row as typeof row & { aiDecisionMsPerSimSecond: number }).aiDecisionMsPerSimSecond),
      )).toBe(true);
      expect(readFileSync(join(profiled, 'matches.csv'), 'utf8'))
        .toContain('p1_aiTiming_decision_totalMs');
      expect(readFileSync(join(profiled, 'summary.csv'), 'utf8'))
        .toContain('aiDecisionP95UpperMs');
      expect(profiledRows.every((row: { players: Array<{ attempts?: number }> }) =>
        row.players.every(player => player.attempts === undefined))).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 125_000);

  it('exports valid timing fields even when no AI decision has matured yet', () => {
    const dir = mkdtempSync(join(tmpdir(), 'mat-die-bench-'));
    const out = join(dir, 'results');
    try {
      run('--difficulties', 'easy', '--characters', 'gladiator', '--maps', 'default',
        '--seeds', '1', '--seconds', 'unlimited', '--max-ticks', '1',
        '--workers', '1', '--profile-ai', '--out', out);
      const rows = readFileSync(join(out, 'matches.jsonl'), 'utf8').trim().split('\n')
        .map(line => JSON.parse(line));
      expect(rows).toHaveLength(2);
      expect(rows.every(row => row.termination === 'tick_limit')).toBe(true);
      for (const round of rows) for (const player of round.players) {
        expect(player.aiTiming.decision.count).toBe(0);
        expect(player.aiTiming.decision.meanMs).toBeNull();
        expect(player.aiTiming.decision.p95UpperMs).toBeNull();
        expect(player.aiTiming.step.count).toBeGreaterThan(0);
      }
      const csv = readFileSync(join(out, 'matches.csv'), 'utf8').trim().split('\n');
      expect(csv[0]).toContain('p1_aiTiming_decision_meanMs');
      expect(csv[0]).toContain('p1_aiTiming_decision_p95UpperMs');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 125_000);

  it('accepts unlimited rounds without a default cap and rejects finite caps', () => {
    for (const seconds of ['0', 'unlimited']) {
      const plan = JSON.parse(run('--preset', 'smoke', '--seconds', seconds, '--dry-run'));
      expect(plan.config).toMatchObject({ seconds: 0, maxTicks: null });
    }
    expect(() => run('--seconds', '60', '--max-ticks', '120', '--dry-run')).toThrow();
  }, 125_000);

  it('keeps capped unlimited games out of win/loss/draw and reports null rates', () => {
    const dir = mkdtempSync(join(tmpdir(), 'mat-die-bench-'));
    const out = join(dir, 'results');
    try {
      run('--preset', 'smoke', '--characters', 'archer', '--seconds', 'unlimited',
        '--max-ticks', '120', '--workers', '2', '--out', out);
      const rows = readFileSync(join(out, 'matches.jsonl'), 'utf8').trim().split('\n').map(line => JSON.parse(line));
      expect(rows.some(row => row.termination === 'tick_limit')).toBe(true);
      expect(rows.every(row => row.termination === 'ko' ||
        (row.termination === 'tick_limit' && row.winner === null && row.ticks === 120))).toBe(true);
      const metadata = JSON.parse(readFileSync(join(out, 'metadata.json'), 'utf8'));
      expect(metadata.unfinishedMatches).toBe(rows.filter(row => row.winner === null).length);
      const summary = JSON.parse(readFileSync(join(out, 'summary.json'), 'utf8'));
      for (const row of summary) {
        expect(row.games).toBe(row.wins + row.losses + row.draws + row.unfinished);
        if (!row.completedGames) {
          expect(row.winRate).toBeNull();
          expect(row.scoreRate).toBeNull();
        } else {
          expect(row.winRateCI.low).toBeLessThanOrEqual(row.winRate);
          expect(row.winRateCI.high).toBeGreaterThanOrEqual(row.winRate);
        }
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 125_000);

  it('records replay input logs that reproduce identical re-simulated matches', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'mat-die-replay-'));
    const out = join(dir, 'results');
    try {
      run('--preset', 'smoke', '--characters', 'archer,gladiator', '--seconds', '2',
        '--workers', '1', '--replay', '--out', out);
      const rows = readFileSync(join(out, 'matches.jsonl'), 'utf8').trim().split('\n').map(line => JSON.parse(line));
      expect(rows.every((row: { replayFile?: string }) => typeof row.replayFile === 'string')).toBe(true);
      expect(readFileSync(join(out, 'replays', '0.json'), 'utf8')).toContain('"p1Inputs"');
      const engine = loadEngine(await bundleEngine());
      for (const row of rows) {
        const replay = JSON.parse(readFileSync(join(out, 'replays', row.id + '.json'), 'utf8'));
        const result = resimulateMatch(engine, replay);
        expect(result.ticks).toBe(replay.ticks);
        expect(result.winner).toBe(replay.winner);
        expect(result.finalHealth).toEqual(replay.finalHealth);
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 125_000);

  it('cancels version bias in an identical-code A/A versus block', async () => {
    // Self-duel: the checkout's own AI as version B exercises the cross-version
    // loading path; frozen baseline fixtures slot into the same path.
    const versionSource = fileURLToPath(new URL('../..', import.meta.url));
    const dir = mkdtempSync(join(tmpdir(), 'mat-die-versus-'));
    const out = join(dir, 'results');
    try {
      run('--preset', 'versus', '--characters', 'gladiator', '--difficulties', 'perfect',
        '--maps', 'default', '--seeds', '1', '--seconds', '2', '--workers', '1',
        '--ai-version', versionSource, '--out', out);
      const rows = readFileSync(join(out, 'matches.jsonl'), 'utf8').trim().split('\n').map(line => JSON.parse(line));
      expect(rows).toHaveLength(4);
      // Same seat-specific seeds and world, with version labels reversed.
      for (const [a, b] of [[rows[0], rows[3]], [rows[1], rows[2]]]) {
        expect(a.p1.seed).toBe(b.p1.seed);
        expect(a.p2.seed).toBe(b.p2.seed);
        expect(a.winner).toBe(b.winner);
        expect(a.ticks).toBe(b.ticks);
        expect(a.termination).toBe(b.termination);
        expect(a.players.map(p => p.health)).toEqual(b.players.map(p => p.health));
      }
      for (const row of rows) {
        const versions = [row.p1.version ?? 'current', row.p2.version ?? 'current'].sort();
        expect(versions).toEqual(['baseline', 'current']);
        expect(row.p1.character).toBe(row.p2.character);
        expect(row.p1.difficulty).toBe(row.p2.difficulty);
        for (const player of row.players) {
          expect(player.decisions).toBeGreaterThan(0);
          expect(player.behavior.ticks).toBeGreaterThan(0);
        }
      }
      const metadata = JSON.parse(readFileSync(join(out, 'metadata.json'), 'utf8'));
      expect(metadata.aiVersionSha256).toMatch(/^[0-9a-f]{64}$/);
      expect(metadata.versusSeats.pValueInterpretation).toContain('descriptive only');
      expect(metadata.versusSeedBlocks).toBe(1);
      expect(metadata.versusSeedAssignments).toEqual([false, true].map(seedSwap =>
        expect.objectContaining({ seedIndex: 0, seedSwap, games: 2, unfinished: 0 })));
      expect(metadata.versusSeedAssignments.reduce((n, row) => n + row.currentWins, 0)).toBe(
        metadata.versusSeedAssignments.reduce((n, row) => n + row.baselineWins, 0));
      const summary = JSON.parse(readFileSync(join(out, 'summary.json'), 'utf8'));
      const current = summary.find(row => row.group === 'versusVersion' && row.key === 'current/perfect');
      const baseline = summary.find(row => row.group === 'versusVersion' && row.key === 'baseline/perfect');
      expect(current.games).toBe(4);
      expect(current.wins).toBe(baseline.wins);
      expect(current.draws).toBe(baseline.draws);
      expect(current.scoreRate).toBe(0.5);

      // Regenerate from matches.jsonl without having recorded inputs during
      // the benchmark. Both false and true seedSwap values must survive.
      for (const row of [rows[0], rows[2]]) {
        const regenerated = await regenerateReplay({ from: out, matchId: row.id, aiVersion: versionSource });
        expect(regenerated.verified).toBe(true);
        const replay = JSON.parse(readFileSync(regenerated.output, 'utf8'));
        expect(replay).toMatchObject({
          matchId: row.id, seedBlock: row.seedBlock, seedSwap: row.seedSwap,
          seedIndex: row.seedIndex, environmentSeed: row.environmentSeed,
          winner: row.winner, ticks: row.ticks,
        });
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 125_000);

  it('loads frozen AI bundle files and rejects bundles with missing exports', async () => {
    const { loadAIVersion } = await import('./ai-benchmark/bundle.mjs');
    const dir = mkdtempSync(join(tmpdir(), 'mat-die-version-'));
    try {
      const stub = join(dir, 'stub.cjs');
      writeFileSync(stub, Object.entries({
        createDifficultySession: '() => ({})', createDifficultyRuntime: '() => ({})',
        stepDifficulty: '() => ({})', decideAI: '() => ({})', prepareAIFrame: '() => ({})',
        createOpponentModel: '() => ({})', observeOpponent: '(m) => m', resetObservation: '(m) => m',
      }).map(([name, body]) => `exports.${name} = ${body};`).join('\n'));
      const version = await loadAIVersion(stub);
      expect(typeof version.api.stepDifficulty).toBe('function');
      expect(version.bundleSha256).toMatch(/^[0-9a-f]{64}$/);
      const incomplete = join(dir, 'incomplete.cjs');
      writeFileSync(incomplete, 'exports.decideAI = () => ({});');
      await expect(loadAIVersion(incomplete)).rejects.toThrow('missing exports');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

});
