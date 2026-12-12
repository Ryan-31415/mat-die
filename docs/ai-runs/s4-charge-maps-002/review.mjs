import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
const root = resolve('docs/ai-runs/s4-charge-maps-002');
const priorRoot = resolve('docs/ai-runs/s4-charge-maps-001');
const controlRoot = resolve('docs/ai-runs/s4-charge-control-002');
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const rows = dir => readdirSync(dir).filter(name => name.startsWith('shard-')).flatMap(name =>
  readFileSync(resolve(dir, name, 'games.jsonl'), 'utf8').trim().split('\n').map(line => JSON.parse(line)));
const summary = read(resolve(root, 'summary.json'));
const priorSummary = read(resolve(priorRoot, 'summary.json'));
const controlSummary = read(resolve(controlRoot, 'summary.json'));
for (const receipt of [summary, priorSummary, controlSummary]) {
  if (!receipt.executionSucceeded || !receipt.coverageComplete ||
      receipt.provenance.baselineSha256 !== summary.provenance.baselineSha256) throw new Error('Invalid provenance');
}
if (summary.provenance.candidateSha256 !== controlSummary.provenance.candidateSha256) throw new Error('Source mismatch');
const current = rows(root), prior = new Map(rows(priorRoot).map(row => [row.id, row]));
const controls = new Map(rows(controlRoot).map(row => [row.id, row]));
if (current.length !== 40 || prior.size !== 40 || current.some(row => row.preset !== 'perfect')) throw new Error('Unexpected panel');
const changed = [], maps = {};
let overlappingControls = 0;
for (const row of current) {
  const old = prior.get(row.id);
  if (!old || old.effectiveSeed !== row.effectiveSeed) throw new Error('Condition mismatch');
  const fields = ['winner', 'seconds', 'finalHealth', 'metrics'].filter(key => !isDeepStrictEqual(row[key], old[key]));
  if (fields.length) changed.push({ id: row.id, fields, scoreDelta: row.score - old.score,
    damageDelta: row.metrics.effectiveDamage[row.side - 1] - old.metrics.effectiveDamage[row.side - 1],
    receivedDelta: row.metrics.receivedDamage[row.side - 1] - old.metrics.receivedDamage[row.side - 1] });
  const control = controls.get(row.id);
  if (control) {
    overlappingControls++;
    if (control.effectiveSeed !== row.effectiveSeed || ['winner', 'seconds', 'finalHealth', 'metrics'].some(key =>
      !isDeepStrictEqual(control[key], row[key]))) throw new Error('Same-source replay mismatch');
  }
  const map = maps[row.map] ??= { games: 0, score: 0, draws: 0 };
  map.games++; map.score += row.score; map.draws += Number(row.score === 0.5);
}
if (overlappingControls !== 4) throw new Error('Expected four overlapping controls');
const report = { games: current.length, overlappingControls, maps, changed,
  overall: { score: summary.overall.meanScore, score95CI: summary.overall.score95CI },
  note: 'Refined versus rejected first-charge variant on identical development conditions; not broad acceptance or a comparison solely against pre-charge. Draws retained as half points.' };
writeFileSync(resolve(root, 'review.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
