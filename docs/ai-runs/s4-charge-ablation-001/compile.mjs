import { build } from 'esbuild';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
const output = resolve('docs/ai-runs/s4-charge-ablation-001/speed-only.cjs');
if (existsSync(output)) throw new Error('Refusing to overwrite snapshot');
const sha256 = value => createHash('sha256').update(value).digest('hex');
const entry = `export * from './src/hooks/gameAI';
export * from './src/hooks/ai/difficulty'; export * from './src/hooks/ai/perception';
export * from './src/hooks/ai/learning'; export * from './src/hooks/ai/state';
export * from './src/types/ai'; export * from './src/types/game';
export * from './src/types/map'; export * from './src/types/projectile';
export { useGameEngine } from './src/hooks/useGameEngine';`;
const transforms = [];
const result = await build({ stdin: { contents: entry, resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, platform: 'node', format: 'cjs', external: ['react'], write: false, metafile: true,
  plugins: [{ name: 'remove-charge-alternatives-only', setup(builder) {
    builder.onLoad({ filter: /[\\/]ai[\\/]combat\.ts$/ }, args => {
      const original = readFileSync(args.path, 'utf8');
      const begin = original.indexOf("  if (id === 'scientist' && player.isChargingSkill && canCast && player.mana >= character.skill.manaCost) {");
      const end = original.indexOf('  return { attack, skill, ultimate, action, alternatives };', begin);
      if (begin < 0 || end < 0) throw new Error('Missing exact ablation block');
      const contents = original.slice(0, begin) + original.slice(end);
      transforms.push({ path: 'src/hooks/ai/combat.ts', originalSha256: sha256(original), transformedSha256: sha256(contents),
        removed: original.slice(begin, end) });
      return { contents, loader: 'ts' };
    });
  } }] });
const text = result.outputFiles[0].text;
writeFileSync(output, text);
writeFileSync(output + '.json', JSON.stringify({ schemaVersion: 1, createdAt: new Date().toISOString(), bundleSha256: sha256(text),
  purpose: 'Diagnostic speed-only ablation; charge movement/controller reconciliation retained; Scientist alternatives removed. Not the original baseline or a final candidate.',
  transforms, sources: Object.keys(result.metafile.inputs).filter(path => path.startsWith('src/')).sort().map(path =>
    ({ path, sha256: sha256(readFileSync(path)) })) }, null, 2) + '\n');
console.log(JSON.stringify({ output, bundleSha256: sha256(text), transforms: transforms.length }));
