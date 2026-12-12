import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';

const root = resolve('docs/ai-runs/s2-melee-smoke-001');
function rows(directory) {
  return readdirSync(directory).filter(name => name.startsWith('shard-')).flatMap(name =>
    readFileSync(resolve(directory, name, 'games.jsonl'), 'utf8').trim().split('\n').map(line => JSON.parse(line)));
}
const before = rows(resolve('docs/ai-runs/s1-melee-smoke-001'));
const after = rows(root);
const previous = new Map(before.map(row => [row.id, row]));
const physicalFields = ['status', 'winner', 'score', 'seconds', 'finalHealth', 'ledgerErrors', 'metrics', 'meleeOpportunity'];
const changed = [];
const traceChanges = [];
const pairChanges = [];
for (const row of after) {
  const old = previous.get(row.id);
  if (!old) throw new Error('Unknown condition: ' + row.id);
  for (const field of physicalFields) if (!isDeepStrictEqual(row[field], old[field])) changed.push({ id: row.id, field });
  for (const field of ['candidateTrace', 'baselineTrace']) if (!isDeepStrictEqual(row[field], old[field])) traceChanges.push({ id: row.id, field, before: old[field], after: row[field] });
  if (row.version === 'current') {
    const original = after.find(other => other.id === row.id.replace(/\/current$/, '/baseline'));
    if (!original) throw new Error('Missing version pair: ' + row.id);
    for (const field of physicalFields) if (!isDeepStrictEqual(row[field], original[field])) pairChanges.push({ id: row.id, field });
  }
}
const summary = JSON.parse(readFileSync(resolve(root, 'summary.json'), 'utf8'));
if (after.length !== 288 || previous.size !== 288 || new Set(after.map(row => row.id)).size !== 288 ||
    !summary.executionSucceeded || !summary.coverageComplete) throw new Error('Incomplete control');
const traceFieldChanges = {};
for (const row of traceChanges) for (const field of Object.keys(row.after ?? {})) {
  if (!isDeepStrictEqual(row.before?.[field], row.after?.[field])) traceFieldChanges[field] = (traceFieldChanges[field] ?? 0) + 1;
}
const unexpectedTraceFields = Object.keys(traceFieldChanges).filter(field => !['forcedImmobilityMs', 'damageDuringAttackCooldown'].includes(field));
const report = { games: after.length, versionPairs: 144, physicalFields, priorRunMismatches: changed,
  currentFrozenMismatches: pairChanges, traceChanges, traceFieldChanges, unexpectedTraceFields, timingCompared: false,
  note: 'Timing is excluded. Prior trace definition was 1; current is 2. Neither run establishes tactical improvement.' };
writeFileSync(resolve(root, 'control-audit.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ games: after.length, priorRunMismatches: changed.length, currentFrozenMismatches: pairChanges.length, traceChanges: traceChanges.length, traceFieldChanges, unexpectedTraceFields }));
if (changed.length || pairChanges.length || unexpectedTraceFields.length) process.exitCode = 1;
