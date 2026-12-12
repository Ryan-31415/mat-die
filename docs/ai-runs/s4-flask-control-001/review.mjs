import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const root = 'docs/ai-runs/s4-flask-control-001';
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const rows = directory => readdirSync(directory).filter(name => name.startsWith('shard-')).flatMap(name =>
  readFileSync(resolve(directory, name, 'games.jsonl'), 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse));
const current = read(root + '/summary.json'), games = rows(root);
if (!current.executionSucceeded || !current.coverageComplete || current.completed !== 16) throw new Error('Incomplete candidate');
const report = { note: 'Perfect-only exploratory development panel; reused development seeds; no statistical adoption or CPU-cost claim.',
  candidate: { score: current.overall.meanScore, score95CI: current.overall.score95CI,
    characters: current.characters.map(row => ({ character: row.character, games: row.games, score: row.meanScore,
      damage: row.effectiveDamage, received: row.receivedDamage })) }, comparisons: [] };
for (const name of ['s4-current-rules-control-001', 's4-launch-control-001']) {
  const path = 'docs/ai-runs/' + name, summary = read(path + '/summary.json'), prior = rows(path);
  if (!summary.executionSucceeded || !summary.coverageComplete || prior.length !== 16 ||
    summary.provenance.baselineSha256 !== current.provenance.baselineSha256 ||
    summary.provenance.manifestSha256 !== current.provenance.manifestSha256) throw new Error('Unmatched control');
  const byId = new Map(prior.map(row => [row.id, row]));
  const differences = games.flatMap(row => {
    const old = byId.get(row.id);
    if (!old || row.effectiveSeed !== old.effectiveSeed || row.preset !== 'perfect') throw new Error('Unmatched condition');
    const changed = ['winner', 'score', 'seconds', 'finalHealth', 'metrics'].filter(field => JSON.stringify(row[field]) !== JSON.stringify(old[field]));
    return changed.length ? [{ id: row.id, changed, beforeScore: old.score, afterScore: row.score }] : [];
  });
  report.comparisons.push({ control: name, beforeScore: summary.overall.meanScore, differences });
}
writeFileSync(root + '/review.json', JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ ...report, comparisons: report.comparisons.map(row => ({ control: row.control, beforeScore: row.beforeScore, changedGames: row.differences.length })) }, null, 2));
