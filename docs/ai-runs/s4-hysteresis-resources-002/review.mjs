import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const root = resolve('docs/ai-runs/s4-hysteresis-resources-002');
const summary = JSON.parse(readFileSync(resolve(root, 'summary.json'), 'utf8'));
const rows = readdirSync(root).filter(name => name.startsWith('shard-')).flatMap(name =>
  readFileSync(resolve(root, name, 'games.jsonl'), 'utf8').trim().split('\n').map(line => JSON.parse(line)));
if (!summary.executionSucceeded || !summary.coverageComplete || rows.length !== 240 ||
  rows.some(row => row.preset !== 'perfect' || !row.scene.startsWith('armed-'))) throw new Error('Invalid resource panel');
const totals = {}, differences = [], byId = new Map(rows.map(row => [row.id, row]));
for (const row of rows) {
  const key = row.character + '/' + row.version;
  const total = totals[key] ??= { games: 0, score: 0, damage: 0, received: 0, skills: 0, skillMana: 0, defenses: 0, defenseMana: 0 };
  const own = row.side - 1, actions = row.metrics.actions[own];
  total.games++; total.score += row.score; total.damage += row.metrics.effectiveDamage[own];
  total.received += row.metrics.receivedDamage[own]; total.skills += actions.skill.uses; total.skillMana += actions.skill.mana;
  total.defenses += actions.defense.uses; total.defenseMana += actions.defense.mana;
  if (row.version === 'current') {
    const old = byId.get(row.id.replace(/\/current$/, '/baseline'));
    if (!old || old.effectiveSeed !== row.effectiveSeed) throw new Error('Missing matched resource control');
    const delta = { id: row.id, score: row.score - old.score, damage: row.metrics.effectiveDamage[own] - old.metrics.effectiveDamage[own],
      received: row.metrics.receivedDamage[own] - old.metrics.receivedDamage[own] };
    if (delta.score || delta.damage || delta.received) differences.push(delta);
  }
}
const report = { games: rows.length, totals, differences,
  note: 'Perfect development only, scripted opponents and two reused seeds. Resource skills isolated; no broad win-rate/NI or cost claim.' };
writeFileSync(resolve(root, 'review.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ games: rows.length, totals, negative: differences.filter(d => d.score < 0 || d.received > 0) }, null, 2));


