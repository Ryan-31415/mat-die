import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const root = resolve('docs/ai-runs/s3-public-rules-001');
const summary = JSON.parse(readFileSync(resolve(root, 'summary.json'), 'utf8'));
const rows = readdirSync(root).filter(name => name.startsWith('shard-')).flatMap(name =>
  readFileSync(resolve(root, name, 'games.jsonl'), 'utf8').trim().split('\n').map(line => JSON.parse(line)));
if (rows.length !== 64 || !summary.executionSucceeded || !summary.coverageComplete) throw new Error('Incomplete panel');
const estimates = {};
for (const version of ['candidateTrace', 'baselineTrace']) {
  const sums = {};
  for (const row of rows) for (const [field, value] of Object.entries(row[version]?.inferenceErrors ?? {})) {
    if (!field.startsWith('hazard.') && !field.startsWith('projectile.')) continue;
    const sum = sums[field] ??= { samples: 0, absoluteError: 0 };
    sum.samples += value.samples; sum.absoluteError += value.absoluteError;
  }
  estimates[version] = Object.fromEntries(Object.entries(sums).map(([field, value]) =>
    [field, { ...value, mae: value.samples ? value.absoluteError / value.samples : null }]));
}
const report = { games: rows.length, presets: summary.presets, estimates,
  note: 'Different closed-loop trajectories have different samples. MAE is descriptive, not a matched-state accuracy proof; fixed-state tests establish specification correctness. Only two seeds and one map, no gain/noninferiority acceptance.' };
writeFileSync(resolve(root, 'review.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ presets: summary.presets.map(group => ({ preset: group.preset ?? group.key, games: group.games, score: group.meanScore, ci: group.score95CI })), estimates }, null, 2));
