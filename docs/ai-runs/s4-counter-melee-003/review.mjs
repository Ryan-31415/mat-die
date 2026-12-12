import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
const root = resolve('docs/ai-runs/s4-counter-melee-003');
const summary = JSON.parse(readFileSync(resolve(root, 'summary.json'), 'utf8'));
const rows = readdirSync(root).filter(name => name.startsWith('shard-')).flatMap(name =>
  readFileSync(resolve(root, name, 'games.jsonl'), 'utf8').trim().split('\n').map(line => JSON.parse(line)));
if (rows.length !== 288 || !summary.executionSucceeded || !summary.coverageComplete) throw new Error('Incomplete panel');
const byId = new Map(rows.map(row => [row.id, row]));
const differences = [];
const totals = {};
for (const row of rows) {
  const key = row.character + '/' + row.version;
  const total = totals[key] ??= { games: 0, score: 0, damage: 0, received: 0, eligible: 0, used: 0, completedSwings: 0, geometricMisses: 0 };
  total.games++; total.score += row.score;
  total.damage += row.metrics.effectiveDamage[row.side - 1]; total.received += row.metrics.receivedDamage[row.side - 1];
  total.eligible += Number(row.meleeOpportunity.eligible); total.used += Number(row.meleeOpportunity.eligible && row.meleeOpportunity.used);
  total.completedSwings += row.metrics.meleeGeometry[row.side - 1].completed;
  total.geometricMisses += row.metrics.meleeGeometry[row.side - 1].misses;
  if (row.version === 'current') {
    const baseline = byId.get(row.id.replace(/\/current$/, '/baseline'));
    if (!baseline) throw new Error('Missing baseline pair');
    const fields = ['winner', 'seconds', 'finalHealth', 'metrics', 'meleeOpportunity'].filter(field => !isDeepStrictEqual(row[field], baseline[field]));
    if (fields.length) differences.push({ id: row.id, fields, scoreDelta: row.score - baseline.score,
      damageDelta: row.metrics.effectiveDamage[row.side - 1] - baseline.metrics.effectiveDamage[row.side - 1],
      receivedDelta: row.metrics.receivedDamage[row.side - 1] - baseline.metrics.receivedDamage[row.side - 1] });
  }
}
const report = { games: rows.length, totals, differences,
  note: 'One development seed, fixed 2s scenes, perfect only; protocol6 current public rules. No broad performance or noninferiority conclusion. Timings excluded.' };
writeFileSync(resolve(root, 'review.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ games: rows.length, changedPairs: differences.length, totals, differences: differences.slice(0, 12) }, null, 2));

const previousRoot = resolve('docs/ai-runs/s4-opportunity-melee-development-001');
const previousSummary = JSON.parse(readFileSync(resolve(previousRoot, 'summary.json'), 'utf8'));
if (!previousSummary.coverageComplete || !previousSummary.executionSucceeded ||
    previousSummary.provenance.baselineSha256 !== summary.provenance.baselineSha256) throw new Error('Invalid previous panel');
const previousById = new Map(readdirSync(previousRoot).filter(name => name.startsWith('shard-')).flatMap(name =>
  readFileSync(resolve(previousRoot, name, 'games.jsonl'), 'utf8').trim().split('\n').map(line => JSON.parse(line))).map(row => [row.id, row]));
const isolatedChanges = rows.flatMap(row => {
  const previous = previousById.get(row.id);
  if (!previous || previous.effectiveSeed !== row.effectiveSeed) throw new Error('Missing previous condition');
  const fields = ['winner', 'seconds', 'finalHealth', 'metrics', 'meleeOpportunity'].filter(key => !isDeepStrictEqual(row[key], previous[key]));
  return fields.length ? [{ id: row.id, fields }] : [];
});
writeFileSync(resolve(root, 'isolated-comparison.json'), JSON.stringify({ matched: rows.length, isolatedChanges }, null, 2) + '\n');
console.log(JSON.stringify({ matched: rows.length, isolatedChanges }, null, 2));








