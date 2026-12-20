import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { dataset } from './data.mjs';
import { adam, checkExport, extendedReport, network, predictionReport, step, stumps, trainTiming } from './fit.mjs';

export function matchBonuses(game, components, cap) {
  const scores = new Map();
  if (!cap || !components.length) return scores;
  for (const record of game.recordings) {
    const decisions = record.observations.filter(s => s.strategy && s.applied);
    if (!decisions.length) continue;
    const roundScore = record.end === 'match' || record.winner === 'draw'
      ? 0 : (record.winner === game.side ? 1 : -1) / decisions.length;
    for (const sample of decisions) {
      const key = record.round + '/' + sample.tick;
      const metrics = game.auxiliary?.[key] ?? {};
      const score = components.reduce((sum, name) => sum + (name === 'round' ? roundScore : metrics[name] ?? 0), 0);
      scores.set(key, score);
    }
  }
  const total = [...scores.values()].reduce((sum, score) => sum + Math.abs(score), 0);
  if (total > cap) for (const [key, score] of scores) scores.set(key, score * cap / total);
  return scores;
}

export async function run({ arena, batch, schedule, options, values, out, save, read, digest, metadata }) {
  assert(options.split === 'train' && values.train, 'Provide --train PATH_TO_RECORDS_JSONL');
  const paths = [values.train, ...(values.validation ? [values.validation] : []), ...(values.human ? values.human.split(',') : [])];
  const data = dataset(arena, paths, digest, options.humanPlan);
  save('dataset.json', { files: data.files, ...data.summary });
  assert(data.train.some(row => row.mode === 'auto'), 'No complete automated training samples');
  if (values.validation) assert(data.development.some(row => row.mode === 'auto'), 'Missing development samples');
  const signature = digest(JSON.stringify([data.files, metadata.engineHash, metadata.baselineHash, metadata.runnerHash,
    metadata.protocol, options.seed, options.pairs, options.seconds, options.rounds, options.preset,
    options.opponent, options.epochs, options.maxTicks, options.timingFormat,
    options.drawReward, options.auxiliary, options.rewardCap, metadata.humanPlanHash, options.humanPlan?.fold]));
  const resume = values.resume && read(values.resume);
  if (resume) {
    assert.equal(resume.signature, signature, 'Incompatible checkpoint');
    assert(arena.loadNetwork(resume.timing, 'timing') && arena.loadNetwork(resume.strategy, 'strategy') &&
      arena.loadNetwork(resume.imitation, 'strategy') && resume.optimizer?.t === resume.history.length &&
      resume.history.length <= options.epochs, 'Malformed checkpoint');
  }
  const start = performance.now();
  const fit = (rows, hidden = [32, 16], format = options.timingFormat) =>
    trainTiming(arena, rows, options.seed, Math.max(8, options.epochs), hidden, format);
  const timing = resume?.timing ?? fit(data.train);
  const linear = fit(data.train, [], 'windows');
  const trees = stumps(data.train);
  const subsets = {};
  if (data.train.some(r => r.mode !== 'auto')) {
    subsets.automatic = fit(data.train.filter(r => r.mode === 'auto'));
    if (data.train.some(r => r.mode === 'single')) subsets.withSingle = data.train.some(r => r.mode === 'multi')
      ? fit(data.train.filter(r => r.mode !== 'multi')) : timing;
  }
  const fitSeconds = (performance.now() - start) / 1000;
  const validation = {};
  for (const mode of ['auto','single','multi']) {
    const rows = data.development.filter(row => row.mode === mode);
    if (rows.length) validation[mode] = {
      timing: predictionReport(rows, x => arena.infer(timing, x)),
      extended: extendedReport(rows, x => arena.infer(timing, x), timing.timingFormat),
      linear: predictionReport(rows, x => arena.infer(linear, x)),
      stumps: predictionReport(rows, x => trees.map(t => x[t.i] < t.cut ? t.low : t.high)),
      ...Object.fromEntries(Object.entries(subsets).map(([key, net]) => [key, predictionReport(rows, x => arena.infer(net, x))])),
    };
  }
  save('validation.json', validation);
  // Each action must qualify independently. Do not borrow support from the
  // longer horizon, training records or the final evaluation partition.
  if (validation.auto) timing.evidence = [0, 2, 4].map(i => ({
    high: validation.auto.timing[i].high, hits: validation.auto.timing[i].highHits,
  }));
  const strategy = resume?.strategy ?? network(arena, 'strategy', options.seed + 1, [16]);
  const optimizer = resume?.optimizer ?? adam(strategy);
  // A supervised comparator that imitates executed moves from won matches.
  const imitation = resume?.imitation ?? network(arena, 'strategy', options.seed + 1, [16]);
  imitation.name = 'imitation-' + options.seed;
  const baseline = resume?.values ?? {};
  const history = resume?.history ?? [];
  const names = ['approach', 'pressure', 'kite'];
  for (let epoch = history.length; epoch < options.epochs; epoch++) {
    const measureResponse = options.rewardCap > 0 && options.auxiliary.includes('response');
    const jobs = schedule('policy', measureResponse ? { strategy, timing } : { strategy }, epoch + 1);
    for (const job of jobs) job.measureResponse = measureResponse;
    for (const job of jobs) job.measureRewards = options.rewardCap > 0 && options.auxiliary.some(name => name !== 'round');
    const matchStart = performance.now();
    const games = await batch(jobs);
    if (measureResponse) {
      const controls = await batch(jobs.map(job => ({ ...job, models: { strategy } })));
      for (const [index, game] of games.entries()) {
        const control = controls[index];
        assert(!control.error, 'Incomplete prediction-response control');
        if (game.error) continue;
        const divergence = game.responseTrace.findIndex((point, i) => point.keys !== control.responseTrace[i]?.keys);
        if (divergence < 0) continue;
        const start = game.responseTrace[divergence], other = control.responseTrace[divergence];
        if (!other || !start.decision) continue;
        const end = Math.min(divergence + 24, game.responseTrace.length - 1, control.responseTrace.length - 1);
        const a = game.responseTrace[end], b = control.responseTrace[end];
        if (end <= divergence || a.round !== start.round || b.round !== start.round) continue;
        const score = (x, y) => x.damage - y.damage - (x.mana - y.mana) / 100;
        game.auxiliary[start.decision] ??= {};
        game.auxiliary[start.decision].response = score(a, start) - score(b, other);
      }
    }
    const simulationSeconds = (performance.now() - matchStart) / 1000;
    const counts = [0, 0, 0], updates = [], transitions = [];
    let overridden = 0;
    const completed = games.filter(g => !g.error && g.winner !== null);
    if (completed.length !== jobs.length) {
      save('incomplete-' + epoch + '.json', games.filter(g => g.error || g.winner === null).map(g => [g.group, g.side, g.error]));
      throw new Error('Incomplete policy batch; retain prior checkpoint for investigation');
    }
    for (const g of completed) {
      const won = g.winner === g.side;
      const matchReward = won ? 1 : g.winner === 'draw' ? options.drawReward : 0;
      const bonus = matchBonuses(g, options.auxiliary, options.rewardCap);
      for (const record of g.recordings) {
        const decisions = record.observations.filter(s => s.strategy);
        for (let i = 0; i < decisions.length; i++) {
          const s = decisions[i], next = decisions[i + 1];
          const bucket = [s.features[22] > s.features[23], s.features[27] < 0.4, s.features[6]].join('/');
          const action = names.indexOf(s.choice);
          const auxiliaryReward = bonus.get(record.round + '/' + s.tick) ?? 0;
          const reward = matchReward + auxiliaryReward;
          const advantage = reward - (baseline[bucket] ?? 0.5);
          transitions.push({ group: g.group, side: g.side, round: record.round, tick: s.tick, features: s.features,
            legal: names.filter((_, j) => s.legal[j]), probabilities: s.strategy, choice: s.choice, applied: s.applied ? s.choice : null,
            override: s.applied ? null : 'rule-priority', duration: (next?.tick ?? record.ticks) - s.tick,
            next: next?.features ?? null, terminal: !next, matchTerminal: !next && record.end === 'match',
            reward, matchReward, auxiliaryReward, won });
          if (!s.applied) { overridden++; continue; }
          assert(action >= 0 && s.strategy[action] > 0);
          counts[action]++;
          updates.push({ features: s.features, probabilities: s.strategy, action, advantage, bucket, reward, won });
        }
      }
    }
    assert(updates.length, 'No admitted strategy choices');
    // One on-policy update per batch. The control variate uses earlier batches only.
    const updateStart = performance.now();
    step(strategy, updates, 0.01, optimizer);
    const wins = updates.filter(u => u.won).map(({ features, action }) => ({ features, action, advantage: 1 }));
    if (wins.length) step(imitation, wins, 0.2);
    for (const { bucket, reward } of updates) baseline[bucket] = (baseline[bucket] ?? 0.5) * 0.97 + reward * 0.03;
    checkExport(arena, strategy, updates.slice(0, 32).map(row => row.features));
    const stats = { epoch, games: completed.length, wins: completed.filter(g => g.winner === g.side).length,
      updateMs: performance.now() - updateStart, simulationSeconds, matchesPerSecond: completed.length / simulationSeconds,
      decisionsPerSecond: updates.length / simulationSeconds,
      draws: completed.filter(g => g.winner === 'draw').length, counts, overridden };
    history.push(stats);
    save('transitions-' + epoch + '.json', transitions);
    save('epoch-' + epoch + '.json', { signature, values: baseline, timing, strategy, history, optimizer, imitation });
    console.log(stats);
  }
  save('comparators.json', { linear, trees, imitation, ...subsets });
  save('models.json', { timing, strategy, protocol: metadata.protocol, humanPlanHash: metadata.humanPlanHash });
  save('summary.json', { signature, history, fitSeconds, counts: data.summary.counts,
    models: digest(readFileSync(join(out, 'models.json'))), adoption: 'experimental' });
}
