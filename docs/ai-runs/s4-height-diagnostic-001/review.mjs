import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const root = resolve('docs/ai-runs/s4-height-diagnostic-001');
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const summary = read(resolve(root, 'summary.json'));
if (!summary.executionSucceeded || !summary.coverageComplete || summary.completed !== 48) throw new Error('Incomplete diagnostic');
const rows = readdirSync(root).filter(name => name.startsWith('shard-')).flatMap(name =>
  readFileSync(resolve(root, name, 'games.jsonl'), 'utf8').trim().split('\n').map(line => JSON.parse(line)));
const current = rows.filter(row => row.version === 'current'), old = rows.filter(row => row.version === 'baseline');
if (current.length !== 24 || old.length !== 24 || rows.some(row => row.preset !== 'perfect')) throw new Error('Unexpected panel');
if (current.some(row => !row.candidateTrace.positioning?.decisions) || old.some(row => row.candidateTrace.positioning !== undefined))
  throw new Error('Missing current diagnostics or fabricated frozen-controller diagnostics');
const fields = ['decisions', 'heightGapSum', 'goalHeightGapSum', 'higherGoalDecisions', 'lowerGoalDecisions',
  'sameHeightGoalDecisions', 'goalPlatformChanges', 'forecastLandings', 'observedPatternDecisions'];
for (const row of current) {
  const trace = row.candidateTrace.positioning;
  if (trace.definitionVersion !== 1 || fields.some(field => !Number.isFinite(trace[field]) || trace[field] < 0) ||
      trace.higherGoalDecisions + trace.lowerGoalDecisions + trace.sameHeightGoalDecisions !== trace.decisions ||
      !Array.isArray(trace.examples) || trace.examples.length < 1 || trace.examples.length > 12)
    throw new Error('Invalid position trace: ' + row.id);
  for (const example of trace.examples) {
    if (![example.now, example.self.x, example.self.y, example.opponent.x, example.opponent.y,
      example.goal.x, example.goal.y, example.executed.risk].every(Number.isFinite) ||
      example.movementCandidates.some(candidate => ![candidate.risk, candidate.benefit, candidate.score].every(Number.isFinite)))
      throw new Error('Invalid bounded position example: ' + row.id);
  }
}
function describe(group) {
  const totals = Object.fromEntries(fields.map(field => [field, group.reduce((sum, row) => sum + row.candidateTrace.positioning[field], 0)]));
  return { games: group.length, ...totals,
    meanObservedHeightGap: totals.heightGapSum / totals.decisions,
    meanGoalHeightTravel: totals.goalHeightGapSum / totals.decisions,
    damage: group.reduce((sum, row) => sum + row.metrics.effectiveDamage[row.side - 1], 0),
    received: group.reduce((sum, row) => sum + row.metrics.receivedDamage[row.side - 1], 0) };
}
const report = { provenance: summary.provenance, current: describe(current),
  characters: Object.fromEntries(['gladiator', 'archer', 'scientist', 'hunter'].map(name => [name, describe(current.filter(row => row.character === name))])),
  maps: Object.fromEntries(['default', 'graveyard', 'volcano'].map(name => [name, describe(current.filter(row => row.map === name))])),
  examples: current.flatMap(row => row.candidateTrace.positioning.examples.map(example => ({ condition: row.id, ...example }))),
  limitations: ['10-second local diagnostic with one development master and a scripted jumping opponent; not strength/adoption evidence.',
    'Frozen baseline lacks this optional callback; absent height diagnostics are unknown, never zero.',
    'Examples are bounded goal-platform transition samples, not an unbiased sample of decisions.',
    'Forecast landing means first sample matching existing support tolerance, not exact engine collision time.',
    'Movement scores include current goal assumptions; alternative height-goal values and strategic crossing are not implemented.',
    'Instrumented evaluation timing includes diagnostic construction; use uninstrumented benchmarks for CPU adoption.'] };
writeFileSync(resolve(root, 'review.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ current: report.current, characters: report.characters, maps: report.maps,
  examples: report.examples.length, limitations: report.limitations }, null, 2));
