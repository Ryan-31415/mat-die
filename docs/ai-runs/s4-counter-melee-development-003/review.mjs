import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
const root = resolve('docs/ai-runs/s4-counter-melee-development-003');
const summary = JSON.parse(readFileSync(resolve(root, 'summary.json'), 'utf8'));
const rows = readdirSync(root).filter(name => name.startsWith('shard-')).flatMap(name =>
  readFileSync(resolve(root, name, 'games.jsonl'), 'utf8').trim().split('\n').map(line => JSON.parse(line)));
if (rows.length !== 2352 || !summary.executionSucceeded || !summary.coverageComplete) throw new Error('Incomplete panel');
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
  note: 'Four development seeds, two maps, fixed 2s scenes, perfect only; protocol6 current public rules. No broad performance or noninferiority conclusion. Timings excluded.' };
writeFileSync(resolve(root, 'review.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ games: rows.length, changedPairs: differences.length, totals, differences: differences.slice(0, 12) }, null, 2));

const missedCases = rows.filter(row => row.version === 'current').flatMap(row => {
  const baseline = byId.get(row.id.replace(/\/current$/, '/baseline'));
  const current = row.metrics.meleeGeometry[row.side - 1], old = baseline.metrics.meleeGeometry[row.side - 1];
  return current.misses > old.misses || row.score < baseline.score
    ? [{ id: row.id, old, current, scoreDelta: row.score - baseline.score,
      damageDelta: row.metrics.effectiveDamage[row.side - 1] - baseline.metrics.effectiveDamage[row.side - 1] }] : [];
});
const sum = version => Object.entries(totals).filter(([key]) => key.endsWith('/' + version)).reduce((acc, [, total]) => {
  for (const key of ['eligible', 'used', 'completedSwings', 'geometricMisses']) acc[key] += total[key];
  return acc;
}, { eligible: 0, used: 0, completedSwings: 0, geometricMisses: 0 });
const gateReview = { baseline: sum('baseline'), current: sum('current'), missedCases,
  note: 'Development evidence only. Opportunity improvement does not waive the geometric miss gate or baseline-zero preservation.' };
writeFileSync(resolve(root, 'gate-review.json'), JSON.stringify(gateReview, null, 2) + '\n');
console.log(JSON.stringify(gateReview, null, 2));

const previousRoot = resolve('docs/ai-runs/s4-opportunity-melee-development-001');
const previousSummary = JSON.parse(readFileSync(resolve(previousRoot, 'summary.json'), 'utf8'));
if (!previousSummary.executionSucceeded || !previousSummary.coverageComplete ||
    previousSummary.provenance.baselineSha256 !== summary.provenance.baselineSha256 ||
    previousSummary.provenance.manifestSha256 !== summary.provenance.manifestSha256) throw new Error('Incompatible before/after panel');
const previousRows = readdirSync(previousRoot).filter(name => name.startsWith('shard-')).flatMap(name =>
  readFileSync(resolve(previousRoot, name, 'games.jsonl'), 'utf8').trim().split('\n').map(line => JSON.parse(line)));
const previousById = new Map(previousRows.map(row => [row.id, row]));
if (previousRows.length !== rows.length) throw new Error('Incomplete previous panel');
const isolatedChanges = [];
for (const row of rows) {
  const previous = previousById.get(row.id);
  if (!previous) throw new Error('Missing paired condition');
  if (row.effectiveSeed !== previous.effectiveSeed || row.preset !== 'perfect') throw new Error('Incompatible paired seed or preset');
  const fields = ['winner', 'seconds', 'finalHealth', 'metrics', 'meleeOpportunity'].filter(field => !isDeepStrictEqual(row[field], previous[field]));
  if (row.version === 'baseline' && fields.length) throw new Error('Frozen control changed: ' + row.id);
  if (fields.length) isolatedChanges.push({ id: row.id, fields, scoreDelta: row.score - previous.score,
    damageDelta: row.metrics.effectiveDamage[row.side - 1] - previous.metrics.effectiveDamage[row.side - 1],
    receivedDelta: row.metrics.receivedDamage[row.side - 1] - previous.metrics.receivedDamage[row.side - 1],
    missDelta: row.metrics.meleeGeometry[row.side - 1].misses - previous.metrics.meleeGeometry[row.side - 1].misses });
}
writeFileSync(resolve(root, 'isolated-comparison.json'), JSON.stringify({ controlPairsUnchanged: rows.length / 2,
  previous: previousRoot, isolatedChanges }, null, 2) + '\n');
console.log(JSON.stringify({ controlPairsUnchanged: rows.length / 2, isolatedChanges }, null, 2));








