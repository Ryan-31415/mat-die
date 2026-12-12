import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const root = 'docs/ai-runs/s4-charge-start-divergence-001';
if (existsSync(root)) throw new Error('Refusing to overwrite experiment');
mkdirSync(root);
let source = readFileSync('docs/ai-runs/s4-orb-divergence-001/divergence.test.tsx', 'utf8')
  .replaceAll('s4-orb-divergence-001', 's4-charge-start-divergence-001')
  .replace('deterministicEngineRandom, evaluationCloneController', 'CURRENT_AI, deterministicEngineRandom, evaluationCloneController')
  .replace('let shadowState = shadow.initial();',
    'let shadowState = shadow.initial();\n    const experimental = evaluationController(CURRENT_AI, settings, effectiveSeed, side);\n    let experimentalState = experimental.initial();')
  .replace('const before = primary.step(world, previous), after = shadow.step(world, shadowState);',
    'const priorExperimental = experimentalState, priorCorrected = shadowState;\n      const before = primary.step(world, previous), after = shadow.step(world, shadowState);\n      const current = experimental.step(world, experimentalState); experimentalState = current.state;')
  .replace('!isDeepStrictEqual(before.keys, after.keys)',
    '(!isDeepStrictEqual(before.keys, after.keys) || !isDeepStrictEqual(after.keys, current.keys))')
  .replace('beforeRuntime: before.state, afterRuntime: after.state,',
    'beforeRuntime: before.state, afterRuntime: after.state, experimentalKeys: current.keys, priorExperimental, priorCorrected,');
writeFileSync(root + '/divergence.test.tsx', source);
writeFileSync(root + '/vitest.config.ts', readFileSync('docs/ai-runs/s4-orb-divergence-001/vitest.config.ts', 'utf8')
  .replaceAll('s4-orb-divergence-001', 's4-charge-start-divergence-001'));
