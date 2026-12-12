import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';

const root = resolve('docs/ai-runs/s4-hysteresis-resources-002');
const prior = resolve('docs/ai-runs/s4-counter-resources-003');
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const rows = dir => readdirSync(dir).filter(name => name.startsWith('shard-')).flatMap(name =>
  readFileSync(resolve(dir, name, 'games.jsonl'), 'utf8').trim().split('\n').map(JSON.parse));
const summary = read(resolve(root, 'summary.json')), oldSummary = read(resolve(prior, 'summary.json'));
if (![summary, oldSummary].every(s => s.executionSucceeded && s.coverageComplete) ||
    summary.provenance.baselineSha256 !== oldSummary.provenance.baselineSha256 ||
    summary.provenance.manifestSha256 !== oldSummary.provenance.manifestSha256) throw new Error('Invalid provenance');
const current = rows(root), old = new Map(rows(prior).map(row => [row.id, row]));
if (current.length !== 240 || old.size !== 240) throw new Error('Invalid coverage');
const differences = [];
let frozenControls = 0;
for (const row of current) {
  const previous = old.get(row.id);
  if (!previous || row.effectiveSeed !== previous.effectiveSeed || row.preset !== 'perfect') throw new Error('Unmatched condition');
  const fields = ['winner', 'seconds', 'finalHealth', 'metrics', 'meleeOpportunity'].filter(key => !isDeepStrictEqual(row[key], previous[key]));
  if (row.version === 'baseline') {
    if (fields.length) throw new Error('Frozen control changed');
    frozenControls++;
  } else if (fields.length) differences.push({ id: row.id, fields, scoreDelta: row.score - previous.score,
    damageDelta: row.metrics.effectiveDamage[row.side - 1] - previous.metrics.effectiveDamage[row.side - 1],
    receivedDelta: row.metrics.receivedDamage[row.side - 1] - previous.metrics.receivedDamage[row.side - 1] });
}
const report = { matched: current.length, frozenControls, differences,
  note: 'Perfect-only two-seed fixed scenes. Isolated counter/spacing comparison, not final adoption evidence.' };
writeFileSync(resolve(root, 'isolated-comparison.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ matched: current.length, frozenControls, changed: differences.length,
  negatives: differences.filter(row => row.scoreDelta < 0 || row.damageDelta < 0 || row.receivedDelta > 0) }, null, 2));

