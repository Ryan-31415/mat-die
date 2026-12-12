import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const root = 'docs/ai-runs/s4-scientist-ablation-001';
const current = readFileSync('src/hooks/ai/combat.ts', 'utf8');
const original = execFileSync('git', ['show', '8263adf:src/hooks/ai/combat.ts'], { encoding: 'utf8' });
const start = original.indexOf('  const canHit = '), end = original.indexOf('  let attack = false;', start);
if (start < 0 || end < 0) throw new Error('Original canHit boundaries missing');
const legacy = original.slice(start, end).replace('const canHit = ', 'const legacyCanHit = ');
const hash = value => createHash('sha256').update(value).digest('hex');
for (const variant of ['legacy-basic', 'legacy-charge']) {
  const output = `${root}/${variant}.cjs`;
  if (existsSync(output)) throw new Error('Ablation artifact already exists: ' + output);
  const condition = variant === 'legacy-basic' ? 'basicPhase' : '!basicPhase';
  let replacement = current.replace('  const canHit = ', '  let basicPhase = true;\n  const correctedCanHit = ');
  replacement = replacement.replace('  let attack = false;', `${legacy}
  const canHit = (speed: number, vertical = 0, gravity = 0, tolerance = 30, range = character.attackRange, breakVine = false, reflectable = true, lifetime = DEFAULT_PROJECTILE_LIFETIME_MS, firstShot?: ProjectileSpawn) =>
    id === 'scientist' && ${condition}
      ? legacyCanHit(speed, vertical, gravity, tolerance, range, breakVine, reflectable, lifetime)
      : correctedCanHit(speed, vertical, gravity, tolerance, range, breakVine, reflectable, lifetime, firstShot);
  let attack = false;`);
  replacement = replacement.replace('  let skill = false, ultimate = false;', '  basicPhase = false;\n  let skill = false, ultimate = false;');
  if (replacement === current || !replacement.includes('const legacyCanHit')) throw new Error('Ablation transform failed');
  writeFileSync(`${root}/${variant}.combat.ts.txt`, replacement);
  const result = await build({ stdin: { contents: `export * from './src/hooks/ai/controller';
    export * from './src/hooks/ai/difficulty'; export * from './src/hooks/ai/perception';
    export * from './src/hooks/ai/world'; export * from './src/hooks/ai/learning';
    export * from './src/types/game'; export * from './src/types/projectile';
    export { useGameEngine } from './src/hooks/useGameEngine';`, resolveDir: process.cwd(), loader: 'ts' },
    bundle: true, platform: 'node', format: 'cjs', external: ['react'], write: false, metafile: true,
    plugins: [{ name: variant, setup(build) {
      build.onLoad({ filter: /[/\\]hooks[/\\]ai[/\\]combat\.ts$/ }, () => ({ contents: replacement, loader: 'ts' }));
    } }] });
  writeFileSync(output, result.outputFiles[0].text);
  writeFileSync(output + '.json', JSON.stringify({ schemaVersion: 1, kind: 'development-ablation-only', variant,
    bundleSha256: hash(result.outputFiles[0].text), currentCombatSha256: hash(current), originalCombatSha256: hash(original),
    sources: Object.keys(result.metafile.inputs).filter(path => path.startsWith('src/')).sort().map(path => ({ path,
      sha256: hash(path === 'src/hooks/ai/combat.ts' ? replacement : readFileSync(path)) })) }, null, 2) + '\n');
}
