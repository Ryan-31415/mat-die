import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const output = 'docs/ai-runs/s4-scientist-trace-001/pre-launch.cjs';
if (existsSync(output)) throw new Error('Diagnostic artifact already exists');
const oldCombat = execFileSync('git', ['show', '8263adf:src/hooks/ai/combat.ts'], { encoding: 'utf8' });
const bundle = await build({ stdin: { contents: `export * from './src/hooks/ai/controller';
  export * from './src/hooks/ai/difficulty'; export * from './src/hooks/ai/perception';
  export * from './src/hooks/ai/world'; export * from './src/hooks/ai/learning';
  export * from './src/types/game'; export * from './src/types/projectile';
  export { useGameEngine } from './src/hooks/useGameEngine';`, resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, platform: 'node', format: 'cjs', external: ['react'], write: false, metafile: true,
  plugins: [{ name: 'pre-launch-combat-only', setup(build) {
    build.onLoad({ filter: /[/\\]hooks[/\\]ai[/\\]combat\.ts$/ }, () => ({ contents: oldCombat, loader: 'ts' }));
  } }] });
const hash = value => createHash('sha256').update(value).digest('hex');
writeFileSync(output, bundle.outputFiles[0].text);
writeFileSync(output + '.json', JSON.stringify({ schemaVersion: 1, kind: 'development-ablation-only',
  bundleSha256: hash(bundle.outputFiles[0].text), replacedCombatCommit: '8263adf', replacedCombatSha256: hash(oldCombat),
  sources: Object.keys(bundle.metafile.inputs).filter(path => path.startsWith('src/')).sort().map(path => ({ path,
    sha256: hash(path === 'src/hooks/ai/combat.ts' ? oldCombat : readFileSync(path)) })) }, null, 2) + '\n');
