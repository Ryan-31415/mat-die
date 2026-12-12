import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const root = 'docs/ai-runs/s5-coil-value-moving-001';
if (existsSync(root)) throw new Error('Refusing to overwrite experiment');
mkdirSync(root);
let source = readFileSync('docs/ai-runs/s5-coil-value-adaptive-002/value.test.tsx', 'utf8')
  .replaceAll('s5-coil-value-adaptive-002', 's5-coil-value-moving-001')
  .replace('for (const scene of scenes)', "for (const scene of scenes.filter(s => ['can-move', 'high-coil-health', 'unsafe-explosion'].includes(s.name)))")
  .replace("['current', 'force-first-net', 'hold-net'] as const", "['current', 'stationary-first-net', 'face-coil-first-net'] as const")
  .replace("if (variant === 'hold-net') { keys.g = false; keys.enter = false; }", '')
  .replace("variant === 'force-first-net' && frames === 0", "variant !== 'current' && frames === 0")
  .replace('if (side === 1) keys.g = true; else keys.enter = true;',
    "if (side === 1) { keys.g = true; keys.a = false; keys.d = variant === 'face-coil-first-net'; } else { keys.enter = true; keys.arrowRight = false; keys.arrowLeft = variant === 'face-coil-first-net'; }");
writeFileSync(root + '/value.test.tsx', source);
writeFileSync(root + '/vitest.config.ts', readFileSync('docs/ai-runs/s5-coil-value-adaptive-002/vitest.config.ts', 'utf8')
  .replaceAll('s5-coil-value-adaptive-002', 's5-coil-value-moving-001'));
