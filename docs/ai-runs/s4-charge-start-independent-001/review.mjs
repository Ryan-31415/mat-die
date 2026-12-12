import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pairedBlocks, interval, boundedInterval } from '../../../scripts/summarize-ai-evaluation.mjs';
const roots = ['s4-charge-start-control-001', 's4-charge-start-independent-001'].map(name => resolve('docs/ai-runs', name));
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const summaries = roots.map(root => read(resolve(root, 'summary.json')));
for (const summary of summaries) {
  if (!summary.executionSucceeded || !summary.coverageComplete || summary.completed !== 80) throw new Error('Incomplete panel');
  for (const key of ['candidateSha256', 'baselineSha256', 'baselineBundleSha256', 'baselineCharacterRulesSha256', 'baselineAdapterVersion'])
    if (summary.provenance[key] !== summaries[0].provenance[key]) throw new Error('Provenance mismatch: ' + key);
}
const rows = roots.flatMap(root => readdirSync(root).filter(name => name.startsWith('shard-')).flatMap(name =>
  readFileSync(resolve(root, name, 'games.jsonl'), 'utf8').trim().split('\n').map(line => JSON.parse(line))));
if (rows.length !== 160 || new Set(rows.map(row => row.id)).size !== 160 || rows.some(row => row.preset !== 'perfect'))
  throw new Error('Unexpected combined panel');
function describe(group) {
  const blocks = pairedBlocks(group);
  return { games: group.length, wins: group.filter(row => row.score === 1).length,
    draws: group.filter(row => row.score === .5).length,
    score: group.reduce((sum, row) => sum + row.score, 0),
    meanScore: group.reduce((sum, row) => sum + row.score, 0) / group.length,
    score95CI: blocks.every(value => value === blocks[0]) ? boundedInterval(blocks) : interval(blocks),
    damage: group.reduce((sum, row) => sum + row.metrics.effectiveDamage[row.side - 1], 0),
    received: group.reduce((sum, row) => sum + row.metrics.receivedDamage[row.side - 1], 0) };
}
const { manifestSha256: firstManifest, ...sharedProvenance } = summaries[0].provenance;
const report = { provenance: sharedProvenance,
  panels: summaries.map((summary, index) => ({ directory: roots[index], manifestSha256: summary.provenance.manifestSha256 })), independent: {
  overall: describe(rows.slice(80)),
  characters: Object.fromEntries(['rocketeer', 'scientist'].map(name => [name, describe(rows.slice(80).filter(row => row.character === name))])) },
  combined: { overall: describe(rows), characters: Object.fromEntries(['rocketeer', 'scientist'].map(name => [name, describe(rows.filter(row => row.character === name))])),
    maps: Object.fromEntries(['default', 'wasteland', 'graveyard', 'jungle', 'volcano'].map(name => [name, describe(rows.filter(row => row.map === name))])) },
  note: 'Same frozen candidate versus the original current-rule baseline on four development masters. New80 is not an isolated risk-trial ablation. Both-side blocks assume independence; four master seeds and two characters cannot establish broad noninferiority or final strength. CPU samples from these runs are not acceptance measurements.' };
writeFileSync(resolve(roots[1], 'review.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
