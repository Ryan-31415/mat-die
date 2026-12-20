// Export the public AI interface from a pinned source tree, never the mutable working tree.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { build } from 'esbuild';

const directory = resolve(process.argv[2] || 'benchmark-results/ml-72f3769');
const revision = '72f37694ff2e6e03e2e0efd1b977b163fabe9997';
const destination = join(directory, 'baseline.cjs');
assert(!existsSync(destination) && !existsSync(destination + '.json'), 'Preserve the previous baseline');
mkdirSync(directory, { recursive: true });
if (!existsSync(join(directory, 'src'))) {
  const archive = join(directory, 'src.tar');
  assert(!existsSync(archive), 'Choose an empty baseline directory');
  execFileSync('git', ['archive', '--format=tar', '--output=' + archive, revision, 'src']);
  execFileSync('tar', ['-xf', archive, '-C', directory]);
}
const files = execFileSync('git', ['ls-tree', '-r', '--name-only', revision, 'src'], { encoding: 'utf8' }).trim().split('\n');
const sources = {};
const hash = data => createHash('sha256').update(data).digest('hex');
const entry = ['hooks/ai/controller', 'hooks/ai/world', 'hooks/ai/difficulty', 'hooks/ai/perception',
  'hooks/ai/learning', 'hooks/useGameEngine', 'types/game', 'types/map', 'types/ai', 'types/projectile',
  'types/combatPhysics'].map(path => "export * from './src/" + path + "';").join('\n');
const result = await build({
  stdin: { contents: entry, resolveDir: directory, loader: 'ts' },
  alias: { '@': join(directory, 'src') }, define: { 'import.meta.env.MODE': '"production"' },
  bundle: true, platform: 'node', format: 'cjs', packages: 'external', write: false, metafile: true,
});
for (const path of Object.keys(result.metafile.inputs)) {
  if (path === '<stdin>') continue;
  const source = 'src/' + path.replaceAll('\\', '/').split('/src/').at(-1);
  assert(files.includes(source), 'Unexpected baseline dependency: ' + path);
  const bytes = readFileSync(path);
  const normalize = data => data.toString('utf8').replaceAll('\r\n', '\n');
  assert.equal(normalize(bytes), normalize(execFileSync('git', ['show', revision + ':' + source])), 'Changed baseline source: ' + source);
  sources[source] = hash(bytes);
}
const code = result.outputFiles[0].text;
const metadata = { schemaVersion: 1, phase: 'baseline', head: revision, node: process.version, sources, bundleSha256: hash(code) };
writeFileSync(destination, code, { flag: 'wx' });
writeFileSync(destination + '.json', JSON.stringify(metadata, null, 2), { flag: 'wx' });
console.log('Frozen', revision, metadata.bundleSha256);
