import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { predictionReport } from './fit.mjs';

const percentile = (xs, p) => !xs.length ? null : p === 0.5
  ? (xs[(xs.length - 1) >> 1] + xs[xs.length >> 1]) / 2 : xs[Math.ceil(xs.length * p) - 1];
const sorted = xs => xs.sort((a, b) => a - b);
const ratio = (n, d) => d ? n / d : null;
const primary = ['lateLead', 'height', 'special', 'skill'];
const thresholds = { minOpportunities: 30, winMargin: 0.02, maxRegression: 0.05, primary };
const variants = ['rules', 'timing', 'strategy', 'both'];

function summarize(rows, domains) {
  const valid = rows.filter(g => !g.error && g.winner !== null);
  const wins = valid.filter(g => g.winner === g.side).length;
  const draws = valid.filter(g => g.winner === 'draw').length;
  const metrics = {};
  for (const key of domains) {
    let opportunities = 0, mistakes = 0;
    for (const g of valid) {
      opportunities += g.metrics[key].opportunities;
      mistakes += g.metrics[key].mistakes;
    }
    metrics[key] = { opportunities, mistakes, rate: ratio(mistakes, opportunities) };
  }
  const macro = primary.every(k => metrics[k]?.rate != null)
    ? primary.reduce((n, k) => n + metrics[k].rate, 0) / primary.length : null;
  return { completed: valid.length, incomplete: rows.length - valid.length, wins, draws,
    winRate: ratio(wins, valid.length), scoreRate: ratio(wins + draws / 2, valid.length), macro, metrics };
}

// Whole mirrored match pairs (including all rounds) are resampled together.
export function compare(arena, base, variant) {
  assert.equal(base.length, variant.length);
  assert(base.every((g, i) => g.group === variant[i].group && g.side === variant[i].side));
  const n = base.length / 2;
  assert(Number.isInteger(n) && base.every((g, i) => g.group === base[i ^ 1].group && g.side !== base[i ^ 1].side));
  if ([...base, ...variant].some(g => g.error || g.winner === null)) return { status: 'incomplete' };
  const before = summarize(base, arena.domains), after = summarize(variant, arena.domains);
  const rng = arena.seededRandom(10171);
  const fields = ['winRate', 'macro', ...arena.domains];
  const deltas = Object.fromEntries(fields.map(key => [key, []]));
  const get = (summary, key) => summary.metrics[key] ? summary.metrics[key].rate : summary[key];
  for (let i = 0; i < 2000; i++) {
    const a = [], b = [];
    for (let j = 0; j < n; j++) {
      const id = Math.floor(rng.next() * n) * 2;
      a.push(base[id], base[id + 1]); b.push(variant[id], variant[id + 1]);
    }
    const left = summarize(a, arena.domains), right = summarize(b, arena.domains);
    for (const key of fields) {
      const v = get(right, key), u = get(left, key);
      if (v != null && u != null) deltas[key].push(v - u);
    }
  }
  const intervals = {};
  for (const key of fields) {
    const diffs = sorted(deltas[key]);
    const enough = k => [before, after].every(s => s.metrics[k].opportunities >= thresholds.minOpportunities);
    const supported = n >= 30 && diffs.length === 2000 &&
      (key === 'winRate' || (key === 'macro' ? primary.every(enough) : enough(key)));
    const u = get(before, key), v = get(after, key);
    intervals[key] = { diff: u == null || v == null ? null : v - u,
      lower: supported ? percentile(diffs, 0.025) : null, upper: supported ? percentile(diffs, 0.975) : null };
  }
  const quality = intervals.winRate.lower > 0 && intervals.macro.upper != null && intervals.macro.upper < 0 &&
    primary.every(key => intervals[key].upper != null && intervals[key].upper <= thresholds.maxRegression);
  const nonInferior = intervals.winRate.lower != null && intervals.winRate.lower > -thresholds.winMargin;
  const improved = arena.domains.filter(key => intervals[key].upper != null && intervals[key].upper < 0);
  return { intervals, quality, nonInferior, improved, status: quality ? 'needs-independent-confirmation' : 'hold' };
}

function timingStats(rows) {
  const decisions = sorted(rows.flatMap(r => r.decisions)), costs = sorted(rows.flatMap(r => r.costs));
  const seconds = rows.reduce((n, r) => n + r.ticks, 0) / 60;
  const sum = key => rows.reduce((n, r) => n + r.calls[key], 0);
  return { matches: rows.length, decisions: decisions.length, seconds, calls: costs.length,
    timing: sum('timing'), strategy: sum('strategy'), simultaneous: sum('both'),
    callsPerSecond: costs.length / seconds, stepMsPerSecond: sum('allStepsMs') / seconds,
    decisionP50: percentile(decisions, 0.5), decisionP95: percentile(decisions, 0.95), decisionP99: percentile(decisions, 0.99),
    addedP95: percentile(costs, 0.95), addedMax: costs.at(-1) ?? null, firstMs: rows.find(r => r.costs.length)?.costs[0] ?? null,
    simultaneousP95: percentile(sorted(rows.flatMap(r => r.simultaneous)), 0.95) };
}

function summarizeSamples(arena, rows) {
  return rows.filter(row => !row.error).flatMap(row => row.recordings.flatMap(record =>
    arena.labelSamples(record.observations, record.actions, record.ticks).map(({ sample, ...rest }) => ({ features: sample.features, ...rest }))));
}

function policyCounts(rows) {
  const counts = { decisions: 0, applied: 0, forecasts: 0, imminent: 0, spacingOnly: 0 };
  for (const game of rows) for (const record of game.recordings) for (const s of record.observations) {
    if (s.strategy) counts.decisions++;
    if (s.applied) counts.applied++;
    if (s.probabilities) counts.forecasts++;
    if (s.imminent) counts.imminent++;
    else if (s.caution > 0) counts.spacingOnly++;
  }
  return counts;
}

function outcomes(rows) {
  const valid = rows.filter(r => !r.error);
  return Object.fromEntries(Object.keys(valid[0]?.outcomes ?? {}).map(key =>
    [key, valid.reduce((sum, r) => sum + r.outcomes[key], 0) / valid.length]));
}

// One real onset counts at most once, even with several overlapping forecasts.
// Precision is measured separately on uncensored windows by predictionReport.
export function eventCoverage(arena, games, preset) {
  const params = arena.createAISettings(preset).parameters;
  const delay = Math.max(...Object.values(params.inputs).map(input =>
    input.useCommonDelay ? params.inputDelayMaxMs : input.delayMaxMs));
  const result = ['attack', 'skill', 'ultimate'].map(kind => ({ kind, onsets: 0, covered: 0, detected: 0,
    actionable: 0, leadTicks: 0, high: 0 }));
  for (const game of games) for (const r of game.recordings) {
    let first = 0;
    for (const a of r.actions) {
      const k = arena.actionClass(a.kind);
      if (a.side === game.side || k < 0) continue;
      const h = result[k];
      h.onsets++;
      while (first < r.observations.length && r.observations[first].tick < a.tick - 24) first++;
      let lead = 0, covered = false, high = false;
      for (let i = first; i < r.observations.length; i++) {
        const s = r.observations[i], dt = a.tick - s.tick;
        if (dt <= 0) break;
        const windowEnd = dt > 9 ? 24 : 9;
        if (!s.probabilities || r.ticks - s.tick < windowEnd ||
          (dt > 9 && params.forecasts.opponent.horizonMs - s.observationAge < 400)) continue;
        covered = true;
        const p = s.probabilities[2 * k + Number(dt > 9)];
        if (p >= 0.5) lead = Math.max(lead, dt);
        if (p >= 0.75) high = true;
      }
      h.covered += +covered;
      h.detected += +(lead > 0);
      h.high += +high;
      h.actionable += +(lead * 1000 / 60 > delay);
      h.leadTicks += lead;
    }
  }
  return result.map(r => ({ ...r, recall: ratio(r.detected, r.onsets), meanLeadMs: ratio(r.leadTicks * 1000 / 60, r.detected) }));
}

export async function run({ arena, batch, schedule, options, values, out, save, read, digest, metadata }) {
  const artifact = read(values.models);
  if (options.split === 'final') assert.deepEqual(artifact.protocol, metadata.protocol, 'Unverified holdout partition');
  const timing = arena.loadNetwork(artifact.timing, 'timing'), strategy = arena.loadNetwork(artifact.strategy, 'strategy');
  assert(timing && strategy, 'Invalid model file');
  const versions = { rules: {}, timing: { timing }, strategy: { strategy }, both: { timing, strategy } };
  const { command } = options;
  const mode = command === 'replay' ? 'policy' : command === 'compare' ? 'evaluate' : command;
  const jobs = schedule(mode);
  save('schedule.json', jobs);
  const conditions = command === 'profile' ? ['frozen', ...variants] : command === 'compare'
    ? ['rules', 'heuristic', 'imitation', 'strategy'] : variants;
  if (command === 'compare') {
    const imitation = arena.loadNetwork(read(join(dirname(values.models), 'comparators.json')).imitation, 'strategy');
    assert(imitation);
    versions.imitation = { strategy: imitation };
    versions.heuristic = { strategy };
  }
  save('protocol.json', { thresholds, variants: conditions, modelHash: digest(JSON.stringify(artifact)),
    comparatorHash: versions.imitation && digest(JSON.stringify(versions.imitation)), mode });
  const run = (name, list = jobs) => batch(list.map(job => ({ ...job, frozen: name === 'frozen',
    heuristic: name === 'heuristic', models: versions[name] ?? {} })));
  if (command === 'replay') {
    const arms = [0, 1, 2, 0], results = [];
    for (const job of jobs) {
      const rows = await batch(arms.map(choice => ({ ...job, models: { strategy }, force: [choice] })));
      assert(rows.every(g => !g.error));
      assert.deepEqual(rows[0], rows[3], 'Same seed and policy changed output');
      const first = rows.map(r => r.recordings[0].observations.find(s => s.strategy));
      if (!first[0]) continue;
      const tick = first[0].tick;
      for (const [index, s] of first.entries()) {
        assert(s && s.tick === tick);
        assert.deepEqual(s.features, first[0].features);
        assert.deepEqual(rows[index].trajectory.slice(0, tick - 1), rows[0].trajectory.slice(0, tick - 1));
      }
      // Stop at the next free policy choice, or the first round's end.
      const end = Math.min(...rows.map(g => g.recordings[0].observations.find(s => s.strategy && s.tick > tick)?.tick - 1 ||
        g.recordings[0].ticks));
      const choices = rows.slice(0, 3).map((g, i) => ({ strategy: first[i].choice, applied: first[i].applied,
        winner: g.winner, endPosition: g.trajectory[end - 1], path: digest(JSON.stringify(g.trajectory.slice(tick - 1, end))) }));
      results.push({ group: job.group, side: job.side, tick, end, choices });
      if (new Set(choices.filter(c => c.applied).map(c => c.path)).size === 3) break;
    }
    save('replay.json', results);
    console.log(results.at(-1));
    assert(results.some(r => new Set(r.choices.filter(c => c.applied).map(c => c.path)).size >= 2),
      'No admitted alternatives changed movement before the next decision');
    return;
  }
  if (command === 'profile') {
    const history = [];
    for (const name of conditions) await run(name, jobs.slice(0, options.warmup));
    for (let i = 0; i < options.repeat; i++) {
      const row = {};
      for (const name of (i % 2 ? conditions.slice().reverse() : conditions)) {
        const result = await run(name);
        assert(result.every(g => !g.error && g.winner !== null));
        row[name] = timingStats(result);
        save('profile-' + i + '-' + name + '.json', result);
      }
      history.push(row);
    }
    const summary = {};
    for (const name of conditions) {
      const median = fn => percentile(sorted(history.map(row => fn(row[name], row.frozen))), 0.5);
      const q50 = median((x, r) => x.decisionP50 / r.decisionP50 - 1);
      const q95 = median((x, r) => x.decisionP95 / r.decisionP95 - 1);
      const extra = median(x => x.addedP95);
      const costOk = name === 'rules' || name === 'frozen' || history.every(row => {
        const s = row[name];
        return s.addedP95 != null && s.addedP95 <= 0.5 && (name !== 'both' || s.simultaneous > 0);
      });
      summary[name] = { p50: median(s => s.decisionP50), p95: median(s => s.decisionP95),
        q50, q95, extra, meetsNodeLimits: q50 <= 0.05 && q95 <= 0.10 && costOk };
    }
    save('summary.json', { history, summary }); console.log(summary);
    return;
  }
  if (command === 'shadow') {
    const base = await run('rules'), observed = await run('both');
    assert(base.every((row, i) => row.winner === observed[i].winner && row.ticks === observed[i].ticks &&
      JSON.stringify(row.metrics) === JSON.stringify(observed[i].metrics) && !row.error && !observed[i].error));
    const { linear, trees } = read(join(dirname(values.models), 'comparators.json'));
    assert(arena.loadNetwork(linear, 'timing'));
    const rows = summarizeSamples(arena, observed);
    assert(rows.length);
    const summary = { events: eventCoverage(arena, observed, options.preset),
      timing: predictionReport(rows, x => arena.infer(timing, x)),
      linear: predictionReport(rows, x => arena.infer(linear, x)),
      trees: predictionReport(rows, x => trees.map(t => x[t.i] < t.cut ? t.low : t.high)),
      readyOnly: predictionReport(rows, x => [
        +(x[9] >= 0 && x[9] <= 0.3), +(x[9] > 0.3 && x[9] <= 0.8),
        +(x[35] === 1 && x[11] >= 0 && x[11] <= 0.15), +(x[35] === 1 && x[11] > 0.15 && x[11] <= 0.4),
        +(x[13] === 1), 0,
      ]) };
    save('summary.json', summary);
    console.table(summary.timing);
    return;
  }
  let base;
  const report = {};
  for (const name of conditions) {
    const games = await run(name);
    const compact = games.map(({ recordings, decisions, costs, calls, simultaneous, trajectory, ...row }) => row);
    if (!base) base = compact;
    writeFileSync(join(out, name + '.jsonl'), compact.map(row => JSON.stringify(row)).join('\n') + '\n', { flag: 'wx' });
    report[name] = { ...summarize(compact, arena.domains), usage: policyCounts(games), perMatch: outcomes(compact),
      comparison: name === 'rules' ? null : compare(arena, base, compact) };
    save(name + '.json', report[name]);
    console.log(name, report[name].completed, 'wins', report[name].wins, 'macro', report[name].macro);
  }
  save('summary.json', report);
  assert(Object.values(report).every(r => r.incomplete === 0), 'Inspect incomplete games');
}
