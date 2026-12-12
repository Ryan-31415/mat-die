import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
const root = 'docs/ai-runs/s5-coil-clear-control-001';
const priorRoot = 'docs/ai-runs/s5-direct-shot-control-001';
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const rows = dir => readdirSync(dir).filter(name => name.startsWith('shard-')).flatMap(name =>
  readFileSync(`${dir}/${name}/games.jsonl`, 'utf8').trim().split('\n').map(line => JSON.parse(line)));
const summary = read(root + '/summary.json'), previous = read(priorRoot + '/summary.json');
if (!summary.coverageComplete || !summary.executionSucceeded || !previous.coverageComplete ||
    !previous.executionSucceeded || summary.provenance.baselineSha256 !== previous.provenance.baselineSha256)
  throw new Error('Incomplete panel or mismatched original baseline');
const current = rows(root), old = new Map(rows(priorRoot).map(row => [row.id, row]));
if (current.length !== 80 || current.some(row => row.preset !== 'perfect')) throw new Error('Unexpected panel');
let controls = 0;
const characters = {}, maps = {};
for (const row of current) {
  if (row.character === 'scientist' && row.enemy === 'scientist') {
    const before = old.get(row.id);
    if (!before || row.effectiveSeed !== before.effectiveSeed ||
        ['winner', 'seconds', 'finalHealth', 'metrics'].some(key => !isDeepStrictEqual(row[key], before[key])))
      throw new Error('Unrelated Scientist mirror control changed: ' + row.id);
    controls++;
  }
  for (const [groups, name] of [[characters, row.character], [maps, row.map]]) {
    const group = groups[name] ??= { games: 0, score: 0, draws: 0, damage: 0, received: 0, skillMana: 0 };
    group.games++; group.score += row.score; group.draws += Number(row.score === 0.5);
    group.damage += row.metrics.effectiveDamage[row.side - 1];
    group.received += row.metrics.receivedDamage[row.side - 1];
    group.skillMana += row.metrics.actions[row.side - 1].skill.mana;
  }
}
if (controls !== 20) throw new Error('Missing Scientist mirror controls');
const report = { games: current.length, unchangedScientistMirrorControls: controls,
  overall: { score: summary.overall.meanScore, score95CI: summary.overall.score95CI }, characters, maps,
  provenance: summary.provenance,
  note: 'Whole current candidate versus original current-rule baseline. No preceding matched Hunter panel: cannot attribute a duel win-rate gain to the rooted rescue. Only2development master seeds/2characters. Matched adaptive48-scene rescue experiment is separate. No broad adoption/NI or CPU acceptance. Preserve all losses/draws in games.jsonl.' };
writeFileSync(root + '/review.json', JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ games: report.games, controls, overall: report.overall, characters, maps }, null, 2));
