import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
const root = resolve('docs/ai-runs/s4-orb-control-001');
const priorRoot = resolve('docs/ai-runs/s4-opportunity-control-002');
const read = name => JSON.parse(readFileSync(name, 'utf8'));
const rows = dir => readdirSync(dir).filter(name => name.startsWith('shard-')).flatMap(name =>
  readFileSync(resolve(dir, name, 'games.jsonl'), 'utf8').trim().split('\n').map(line => JSON.parse(line)));
const summary = read(resolve(root, 'summary.json')), priorSummary = read(resolve(priorRoot, 'summary.json'));
if (!summary.executionSucceeded || !summary.coverageComplete || !priorSummary.executionSucceeded || !priorSummary.coverageComplete ||
    summary.provenance.baselineSha256 !== priorSummary.provenance.baselineSha256) throw new Error('Invalid control provenance');
const current = rows(root), prior = rows(priorRoot), priorById = new Map(prior.map(row => [row.id, row]));
if (current.length !== 36 || prior.length !== 36 || current.some(row => row.preset !== 'perfect')) throw new Error('Unexpected panel');
const matched = current.filter(row => priorById.has(row.id));
if (matched.length !== 36) throw new Error('Historical subset coverage mismatch');
const differences = matched.flatMap(row => {
  const old = priorById.get(row.id);
  if (row.effectiveSeed !== old.effectiveSeed) throw new Error('Seed mismatch');
  const fields = ['winner', 'seconds', 'finalHealth', 'metrics'].filter(key => !isDeepStrictEqual(row[key], old[key]));
  return fields.length ? [{ id: row.id, fields, scoreDelta: row.score - old.score,
    damageDelta: row.metrics.effectiveDamage[row.side - 1] - old.metrics.effectiveDamage[row.side - 1],
    receivedDelta: row.metrics.receivedDamage[row.side - 1] - old.metrics.receivedDamage[row.side - 1] }] : [];
});
const totals = {};
for (const row of current) {
  const total = totals[row.character] ??= { games: 0, score: 0, damage: 0, received: 0 };
  total.games++; total.score += row.score;
  total.damage += row.metrics.effectiveDamage[row.side - 1]; total.received += row.metrics.receivedDamage[row.side - 1];
}
const report = { games: current.length, historicalMatchedGames: matched.length, differences, totals,
  overall: { score: summary.overall.meanScore, score95CI: summary.overall.score95CI },
  note: 'Default perfect only; descriptive two-seed development control, not acceptance. All36conditions match the previous corrected opportunity panel; descriptive only. Runtime costs excluded.' };
writeFileSync(resolve(root, 'review.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));





