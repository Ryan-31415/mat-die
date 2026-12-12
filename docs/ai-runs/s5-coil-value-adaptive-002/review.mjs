import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
const root = 'docs/ai-runs/';
const read = path => JSON.parse(readFileSync(root + path, 'utf8'));
const prior = read('s5-coil-value-adaptive-001/results.json');
const current = read('s5-coil-value-adaptive-002/results.json');
for (const name of ['s5-coil-value-adaptive-001', 's5-coil-value-adaptive-002']) {
  const receipt = read(name + '/vitest.json');
  if (!receipt.success || receipt.numPassedTests !== 48 || receipt.numFailedTests !== 0) throw new Error('Missing48-condition receipt');
}
const key = row => `${row.side}/${row.scene}/${row.variant}`;
const old = new Map(prior.map(row => [key(row), row]));
if (old.size !== 48 || new Set(current.map(key)).size !== 48) throw new Error('Duplicate/missing condition');
const report = {
  note: 'Actual adaptive engine, fixed development seed1476252826, eight prespecified scenes×two sides×three input policies,2seconds. Current AI compares before/after; forced/held alternatives retain each AI movement. Four local rescues do not prove match win-rate improvement or global optimality. Mana differences include different survival/regeneration durations. Nonzero mana expenditure is not by itself waste; ordinary net can hit the enemy after a coil expires or a basic clears it.',
  beforeBundleSha256: read('s5-direct-shot-control-001/candidate.cjs.json').bundleSha256,
  afterBundleSha256: read('s5-coil-clear-control-001/candidate.cjs.json').bundleSha256,
  sourceHashes: ['src/hooks/ai/coilClear.ts', 'src/hooks/ai/combat.ts'].map(path => ({ path,
    sha256: createHash('sha256').update(readFileSync(path)).digest('hex') })),
  cases: current.map(row => {
    const previous = old.get(key(row));
    if (!previous) throw new Error('Unmatched condition');
    const own = row.side - 1;
    return { side: row.side, scene: row.scene, variant: row.variant,
      beforeHealth: previous.health, afterHealth: row.health, beforeMana: previous.mana, afterMana: row.mana,
      beforeSkillUses: previous.diagnostics.actions[own].skill.uses, afterSkillUses: row.diagnostics.actions[own].skill.uses,
      beforeSkillDamage: previous.diagnostics.actions[own].skill.damage, afterSkillDamage: row.diagnostics.actions[own].skill.damage,
      initialKeysChanged: !isDeepStrictEqual(previous.firstKeys, row.firstKeys) };
  }),
};
writeFileSync(root + 's5-coil-value-adaptive-002/review.json', JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ cases: report.cases.length,
  rescues: report.cases.filter(row => row.variant === 'current' && row.beforeHealth <= 0 && row.afterHealth > 0),
  newDeaths: report.cases.filter(row => row.beforeHealth > 0 && row.afterHealth <= 0) }, null, 2));
