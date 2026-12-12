import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const root = 'docs/ai-runs/s5-charge-direction-diagnostic-001';
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const data = read(`${root}/review.json`), test = read(`${root}/test-report-003.json`);
const frozen = read('docs/ai-runs/s4-flask-opportunity-control-001/before.cjs.json');
if (!test.success || test.numPassedTests !== 20 || test.numFailedTests !== 0 || data.completed !== 20 ||
    data.expected !== 20 || data.preset !== 'perfect' || data.candidateSha256 !== frozen.bundleSha256)
  throw new Error('Incomplete or inconsistent diagnostic');
const hash = path => createHash('sha256').update(readFileSync(path)).digest('hex');
for (const source of [...frozen.rules, frozen.sources.find(source => source.path === 'src/hooks/useGameEngine.ts')])
  if (!source || hash(source.path) !== source.sha256) throw new Error('Engine/rule mismatch');
const ids = data.rows.map(row => `${row.side}/${row.scene}/${row.variant}`);
if (new Set(ids).size !== 20) throw new Error('Repeated scene');
const observed = data.rows.filter(row => row.variant === 'policy');
if (observed.length !== 12 || data.rows.some(row => row.frames.length !== 125 || row.releases.length !== 1))
  throw new Error('Unexpected frame/release coverage');
const pairs = [];
for (const side of [1, 2]) for (const scene of ['early-coil-retreat', 'full-coil-retreat']) {
  const group = data.rows.filter(row => row.side === side && row.scene === scene);
  if (group.length !== 3) throw new Error('Missing counterfactual');
  pairs.push({ side, scene, variants: group.map(row => ({
    variant: row.variant, receivedDamage: row.metrics.receivedDamage[side - 1],
    effectiveEnemyDamage: row.damage[side - 1], skillMana: row.metrics.actions[side - 1].skill.mana,
    finalHealth: row.final[side - 1].health, finalMana: row.final[side - 1].mana,
    coilHealth: row.coils[0]?.health, chargeMs: row.releases[0].chargeMs, reverse: row.releases[0].reverse,
  })) });
}
const report = { candidateSha256: data.candidateSha256, preset: data.preset, seed: data.seed,
  cases: data.completed, observedPolicyCases: observed.length,
  observedReverseReleases: observed.filter(row => row.releases[0].reverse).length,
  controlReleases: observed.filter(row => !row.scene.includes('coil')).map(row => ({
    side: row.side, scene: row.scene, chargeMs: row.releases[0].chargeMs, reverse: row.releases[0].reverse })),
  counterfactuals: pairs,
  sourceSha256: Object.fromEntries(['review.test.tsx', 'vitest.config.ts'].map(name => [name, hash(`${root}/${name}`)])),
  findings: [
    'Normal front/behind scenes re-aim and release toward the enemy; reverse release is reproduced in four controlled coil-retreat policy cases.',
    'Over two seconds the observed retreat-release receives less damage than turn-release or holding while retreating until outside coil range.',
    'Turn-release deals additional coil damage (21 early /35 full) but does not destroy it or damage the enemy in this window; the survival/clearing tradeoff is real.',
    'This supports preserving emergency-release alternatives. It does not certify the policy globally optimal or classify all user-reported reverse releases as justified.',
    'No adoption or strength claim; charged-release reason/value diagnostics and independent policy comparison remain necessary.',
  ], limitations: data.limitations };
writeFileSync(`${root}/summary.json`, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ cases: report.cases, observedReverseReleases: report.observedReverseReleases,
  findings: report.findings }, null, 2));
