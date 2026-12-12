import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
const root = resolve('docs/ai-runs/s5-rocket-coil-control-001');
const priorRoot = resolve('docs/ai-runs/s4-charge-maps-002');
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const rows = dir => readdirSync(dir).filter(name => name.startsWith('shard-')).flatMap(name =>
  readFileSync(resolve(dir, name, 'games.jsonl'), 'utf8').trim().split('\n').map(line => JSON.parse(line)));
const summary = read(resolve(root, 'summary.json')), priorSummary = read(resolve(priorRoot, 'summary.json'));
if (!summary.executionSucceeded || !summary.coverageComplete || !priorSummary.executionSucceeded || !priorSummary.coverageComplete ||
    summary.provenance.baselineSha256 !== priorSummary.provenance.baselineSha256) throw new Error('Invalid provenance');
const current = rows(root), prior = new Map(rows(priorRoot).map(row => [row.id, row]));
if (current.length !== 80 || current.some(row => row.preset !== 'perfect')) throw new Error('Unexpected panel');
const totals = {}, maps = {}, differences = [];
let matched = 0;
for (const row of current) {
  for (const [groups, key] of [[totals, row.character], [maps, row.map]]) {
    const group = groups[key] ??= { games: 0, score: 0, draws: 0, damage: 0, received: 0, skillMana: 0 };
    group.games++; group.score += row.score; group.draws += Number(row.score === 0.5);
    group.damage += row.metrics.effectiveDamage[row.side - 1]; group.received += row.metrics.receivedDamage[row.side - 1];
    group.skillMana += row.metrics.actions[row.side - 1].skill.mana;
  }
  const old = prior.get(row.id);
  if (!old) continue;
  matched++;
  if (old.effectiveSeed !== row.effectiveSeed) throw new Error('Seed mismatch');
  const fields = ['winner', 'seconds', 'finalHealth', 'metrics'].filter(key => !isDeepStrictEqual(old[key], row[key]));
  if (fields.length) differences.push({ id: row.id, fields });
}
if (matched !== 20 || differences.length) throw new Error('Unrelated Scientist mirror controls changed');
const report = { games: current.length, unchangedScientistMirrorControls: matched, totals, maps,
  overall: { score: summary.overall.meanScore, score95CI: summary.overall.score95CI },
  note: 'Default perfect, two existing development seeds, original current-rule baseline. No preceding identical Rocketeer duel panel: this is not an isolated win-rate gain estimate. Skill mana totals do not alone establish efficiency; no CPU acceptance from concurrent runs.' };
writeFileSync(resolve(root, 'review.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
