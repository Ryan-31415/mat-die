import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { pairedBlocks, interval, boundedInterval } from '../../../scripts/summarize-ai-evaluation.mjs';
const root = resolve('docs/ai-runs/s4-flask-opportunity-control-001');
const priorRoot = resolve('docs/ai-runs/s4-charge-start-control-001');
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const rows = dir => readdirSync(dir).filter(name => name.startsWith('shard-')).flatMap(name =>
  readFileSync(resolve(dir, name, 'games.jsonl'), 'utf8').trim().split('\n').map(line => JSON.parse(line)));
const summary = read(resolve(root, 'summary.json')), priorSummary = read(resolve(priorRoot, 'summary.json'));
const beforeMetadata = read(resolve(root, 'before.cjs.json')), candidateMetadata = read(resolve(root, 'candidate.cjs.json'));
if (!isDeepStrictEqual(beforeMetadata.rules, candidateMetadata.rules)) throw new Error('Changed gameplay rules');
for (const receipt of [summary, priorSummary]) if (!receipt.executionSucceeded || !receipt.coverageComplete ||
  receipt.provenance.baselineSha256 !== summary.provenance.baselineSha256 ||
  receipt.provenance.baselineBundleSha256 !== summary.provenance.baselineBundleSha256 ||
  receipt.provenance.baselineCharacterRulesSha256 !== summary.provenance.baselineCharacterRulesSha256 ||
  receipt.provenance.manifestSha256 !== summary.provenance.manifestSha256) throw new Error('Invalid matched provenance');
const current = rows(root), prior = new Map(rows(priorRoot).map(row => [row.id, row]));
if (current.length !== 80 || prior.size !== 80 || current.some(row => row.preset !== 'perfect')) throw new Error('Unexpected panel');
const totals = {}, maps = {}, differences = [], deltaRows = [];
for (const row of current) {
  const old = prior.get(row.id);
  if (!old || row.effectiveSeed !== old.effectiveSeed) throw new Error('Condition mismatch');
  const delta = { score: row.score - old.score,
    damage: row.metrics.effectiveDamage[row.side - 1] - old.metrics.effectiveDamage[row.side - 1],
    received: row.metrics.receivedDamage[row.side - 1] - old.metrics.receivedDamage[row.side - 1],
    skillMana: row.metrics.actions[row.side - 1].skill.mana - old.metrics.actions[row.side - 1].skill.mana };
  deltaRows.push({ ...row, score: delta.score });
  const fields = ['winner', 'seconds', 'finalHealth', 'metrics'].filter(key => !isDeepStrictEqual(old[key], row[key]));
  if (fields.length) differences.push({ id: row.id, fields, delta });
  for (const [groups, key] of [[totals, row.character], [maps, row.map]]) {
    const group = groups[key] ??= { games: 0, score: 0, draws: 0, delta: { score: 0, damage: 0, received: 0, skillMana: 0 } };
    group.games++; group.score += row.score; group.draws += Number(row.score === 0.5);
    for (const name of Object.keys(delta)) group.delta[name] += delta[name];
  }
}
const blocks = pairedBlocks(deltaRows);
const rocketeerRows = current.filter(row => row.character === 'rocketeer');
if (rocketeerRows.length !== 40 || rocketeerRows.some(row =>
  ['winner', 'seconds', 'finalHealth', 'metrics'].some(key => !isDeepStrictEqual(row[key], prior.get(row.id)?.[key]))))
  throw new Error('Unrelated Rocketeer controls changed');
const report = { games: current.length, matchedGames: prior.size, totals, maps, differences,
  unchangedRocketeerControls: rocketeerRows.length,
  overall: { score: summary.overall.meanScore, score95CI: summary.overall.score95CI },
  pairedBeforeAfter: { blocks: blocks.length, meanScoreDifference: blocks.reduce((sum, value) => sum + value, 0) / blocks.length,
    scoreDifference95CI: blocks.every(value => value === blocks[0]) ? boundedInterval(blocks, -1, 1) : interval(blocks) },
  note: 'Same80default-perfect development conditions versus preceding shared-path candidate; original current-rule opponent unchanged. Scientist trajectory/cooldown movement reward versus retained risk-only policy; optional H1 tracing is observational and absent diagnostics in old rows are unknown. Only2master seeds/2characters; Hunter is absent and tested functionally only here. No broad adoption or NI proof. All condition regressions retained; no CPU acceptance from concurrent runs.' };
writeFileSync(resolve(root, 'review.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));

