import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const root = 'docs/ai-runs/s4-charge-risk-replay-001';
if (existsSync(root)) throw new Error('Refusing to overwrite experiment');
const review = JSON.parse(readFileSync('docs/ai-runs/s4-charge-start-control-001/review.json', 'utf8'));
const cases = review.differences.map(row => {
  const [, enemy, map, preset, seed, side] = row.id.split('/');
  if (preset !== 'perfect') throw new Error('Only default perfect development conditions');
  return { enemy, map, seed: Number(seed), side: Number(side), scoreDelta: row.delta.score };
});
let source = readFileSync('docs/ai-runs/s4-charge-start-divergence-001/divergence.test.tsx', 'utf8');
function replace(before, after) {
  if (!source.includes(before)) throw new Error('Missing source anchor: ' + before);
  source = source.replace(before, after);
}
replace("docs/ai-runs/s5-world-coil-control-001/candidate.cjs", "docs/ai-runs/s5-coil-joint-control-001/candidate.cjs");
replace("docs/ai-runs/s5-coil-clear-control-001/candidate.cjs", "docs/ai-runs/s4-charge-start-control-001/candidate.cjs");
const first = source.indexOf('const cases = ['), last = source.indexOf('] as const;', first);
if (first < 0 || last < first || cases.length !== 8) throw new Error('Unexpected replay cases');
source = source.slice(0, first) + 'const cases = ' + JSON.stringify(cases, null, 2) + ' as const;' + source.slice(last + '] as const;'.length);
replace("evaluationSeed(seed, 'scientist', enemy, 'graveyard', 'perfect')", "evaluationSeed(seed, 'scientist', enemy, condition.map, 'perfect')");
replace("false, 1, 'graveyard',", "false, 1, condition.map,");
replace('shadowState = after.state;', 'shadowState = after.state;\n      expect(current.keys).toEqual(after.keys);');
replace("import { isDeepStrictEqual } from 'node:util';", "import { isDeepStrictEqual } from 'node:util';\nimport { setImmediate } from 'node:timers/promises';");
replace("it.each(cases)('$enemy/$seed/P$side', condition => {", "it.each(cases)('$enemy/$seed/P$side', async condition => {");
replace('tick++)\n      act(() => { vi.advanceTimersByTime(17); });', 'tick++) {\n      act(() => { vi.advanceTimersByTime(17); });\n      if (tick % 120 === 119) await setImmediate();\n    }');
replace('first Scientist input divergence on an identical observed engine trajectory', 'first fresh-charge risk veto on the identical pre-trial engine trajectory');
source = source.replaceAll('s4-charge-start-divergence-001', 's4-charge-risk-replay-001');
replace('${enemy}-${seed}-p${side}.json', '${enemy}-${condition.map}-${seed}-p${side}.json');
mkdirSync(root);
writeFileSync(root + '/divergence.test.tsx', source);
writeFileSync(root + '/vitest.config.ts', readFileSync('docs/ai-runs/s4-charge-start-divergence-001/vitest.config.ts', 'utf8')
  .replaceAll('s4-charge-start-divergence-001', 's4-charge-risk-replay-001'));
