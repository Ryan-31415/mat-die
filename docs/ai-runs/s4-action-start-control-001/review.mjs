import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve('docs/ai-runs/s4-action-start-control-001');
const oldRoot = resolve('docs/ai-runs/s3-exact-coil-control-001');
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const rows = directory => readdirSync(directory).filter(name => name.startsWith('shard-')).flatMap(name =>
  readFileSync(resolve(directory, name, 'games.jsonl'), 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse));
const summary = read(resolve(root, 'summary.json'));
const historical = read(resolve(oldRoot, 'summary.json'));
if (!summary.executionSucceeded || !summary.coverageComplete || !historical.executionSucceeded || !historical.coverageComplete)
  throw new Error('Incomplete execution');
if (summary.provenance.baselineSha256 !== historical.provenance.baselineSha256) throw new Error('Baseline mismatch');
const current = rows(root), prior = rows(oldRoot).filter(row => row.preset === 'perfect');
if (current.length !== 16 || prior.length !== 16 || current.some(row => row.preset !== 'perfect')) throw new Error('Unexpected coverage');
const byId = new Map(prior.map(row => [row.id, row]));
const fields = ['winner', 'score', 'seconds', 'finalHealth', 'metrics'];
const differences = current.flatMap(row => {
  const old = byId.get(row.id);
  if (!old || row.effectiveSeed !== old.effectiveSeed) throw new Error('Condition mismatch: ' + row.id);
  const changed = fields.filter(field => JSON.stringify(row[field]) !== JSON.stringify(old[field]));
  return changed.length ? [{ id: row.id, changed, beforeScore: old.score, afterScore: row.score }] : [];
});
const report = { games: current.length, matchedHistoricalPerfectGames: prior.length, differences,
  overall: { score: summary.overall.meanScore, score95CI: summary.overall.score95CI },
  note: 'Perfect-only descriptive development control, not statistical acceptance. Compared outcome, duration, final HP and all combat metrics; excluded runtime timings and versioned traces. Historical multi-preset rows outside perfect are not performance evidence.' };
writeFileSync(resolve(root, 'review.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));

