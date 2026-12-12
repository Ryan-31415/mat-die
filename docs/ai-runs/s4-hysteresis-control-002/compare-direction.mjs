import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
const root = resolve('docs/ai-runs/s4-hysteresis-control-002');
const prior = resolve('docs/ai-runs/s4-counter-control-003');
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const rows = dir => readdirSync(dir).filter(name => name.startsWith('shard-')).flatMap(name =>
  readFileSync(resolve(dir, name, 'games.jsonl'), 'utf8').trim().split('\n').map(JSON.parse));
const summary = read(resolve(root, 'summary.json')), oldSummary = read(resolve(prior, 'summary.json'));
if (![summary, oldSummary].every(s => s.executionSucceeded && s.coverageComplete) ||
    summary.provenance.manifestSha256 !== oldSummary.provenance.manifestSha256 ||
    summary.provenance.baselineSha256 !== oldSummary.provenance.baselineSha256) throw new Error('Invalid provenance');
const current = rows(root), old = new Map(rows(prior).map(row => [row.id, row]));
if (current.length !== 36 || old.size !== 36) throw new Error('Incomplete panel');
const totals = { before: {}, after: {} }, differences = [];
const fields = ['directionReversals', 'commandedMovementMs', 'commandedNoProgressMs', 'forcedImmobilityMs', 'wallBlockedMs', 'damageDuringAttackCooldown'];
for (const row of current) {
  const previous = old.get(row.id);
  if (!previous || row.effectiveSeed !== previous.effectiveSeed || row.preset !== 'perfect') throw new Error('Unmatched condition');
  for (const [key, sample] of [['before', previous], ['after', row]]) {
    const total = totals[key][row.character] ??= Object.fromEntries(fields.map(field => [field, 0]));
    for (const field of fields) {
      const value = sample.candidateTrace[field];
      if (!Number.isFinite(value)) throw new Error('Missing trace field');
      total[field] += value;
    }
  }
  if (!isDeepStrictEqual(row.candidateTrace, previous.candidateTrace)) differences.push({ id: row.id,
    scoreDelta: row.score - previous.score, reversalDelta: row.candidateTrace.directionReversals - previous.candidateTrace.directionReversals });
}
const report = { totals, differences, note: 'Perfect-only two-seed development control. Trace is post-hoc and never supplied to AI. Concurrent timings are excluded.' };
writeFileSync(resolve(root, 'direction-comparison.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));

