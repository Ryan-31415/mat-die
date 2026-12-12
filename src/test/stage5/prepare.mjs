import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { build } from 'esbuild';
import { instrument } from './instrument.mjs';

const root = resolve('../../../..'), out = 'docs/stage5-c0';
const head = '04fd3b735e9b549fd24816f8934295fed7022d05';
const sha = value => createHash('sha256').update(value).digest('hex');
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const save = (path, value) => {
  const text = JSON.stringify(value, null, 2) + '\n';
  if (existsSync(path)) assert.equal(readFileSync(path, 'utf8'), text, 'Existing preparation artifact differs: ' + path);
  else writeFileSync(path, text, { flag: 'wx' });
};
export function sourceInputs() {
  const s = read(root + '/docs/ai-runs/stage5-a-001/validation.json');
  const hDir = root + '/docs/ai-runs/stage5-b/worktree';
  const h = read(hDir + '/src/test/stage5HackerManifest.json');
  assert.equal(execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(), head);
  const files = execFileSync('git', ['ls-files', 'src'], { encoding: 'utf8' }).trim().split('\n')
    .filter(p => /\.tsx?$/.test(p) && !p.startsWith('src/test/') && !/\.(test|spec)\.tsx?$/.test(p));
  const base = Object.fromEntries(files.map(p => [p, readFileSync(p, 'utf8')]));
  const sources = { A: base, S: { ...base }, H: { ...base } };
  for (const path of ['src/hooks/ai/controller.ts']) sources.S[path] = readFileSync(root + '/' + path, 'utf8');
  for (const path of ['src/hooks/ai/controller.ts', 'src/hooks/ai/combat.ts']) sources.H[path] = readFileSync(hDir + '/' + path, 'utf8');
  for (const [path, hash] of Object.entries(s.changedFiles)) assert.equal(sha(readFileSync(root + '/' + path)), hash, path);
  for (const [path, hash] of Object.entries(h.sourceHashes)) assert.equal(sha(readFileSync(hDir + '/' + path)), hash, path);
  const inputs = {};
  for (const [path, expected] of [
    [root + '/docs/ai-runs/stage5-a-001/before.cjs', s.beforeBundle],
    [root + '/docs/ai-runs/stage5-a-001/after.cjs', s.afterBundle],
    [hDir + '/docs/stage5-b/before.cjs', h.beforeBundle], [hDir + '/docs/stage5-b/after.cjs', h.candidateBundle],
  ]) { assert.equal(sha(readFileSync(path)), expected); inputs[path] = expected; }
  const normalized = value => value.replaceAll('\r\n', '\n');
  for (const policy of ['S', 'H']) {
    const differences = files.filter(p => normalized(sources[policy][p]) !== normalized(base[p]));
    assert.deepEqual(differences.sort(), policy === 'S' ? ['src/hooks/ai/controller.ts'] : ['src/hooks/ai/combat.ts', 'src/hooks/ai/controller.ts']);
    // Every other candidate source must still be the same current rules, not only the overlaid files.
    const directory = policy === 'S' ? root : hDir;
    for (const path of files.filter(p => !differences.includes(p)))
      assert.equal(normalized(readFileSync(directory + '/' + path, 'utf8')), normalized(base[path]), path);
  }
  assert(!sources.S['src/hooks/ai/combat.ts'].includes('HackerSwapDecision'));
  assert(!sources.H['src/hooks/ai/controller.ts'].includes('let safeHit: typeof selected'));
  return { sources, inputs, files };
}

export function verify() {
  const freeze = read(out + '/freeze.json');
  const { sources, inputs } = sourceInputs();
  for (const [path, hash] of Object.entries(freeze.inputs)) assert.equal(sha(readFileSync(path)), hash, path);
  for (const [path, hash] of Object.entries(inputs)) assert.equal(freeze.inputs[path], hash);
  for (const policy of ['A', 'S', 'H']) for (const [path, text] of Object.entries(sources[policy]))
    assert.equal(sha(text), freeze.sources[policy][path], `${policy}:${path}`);
  return freeze;
}

if (process.argv[1] && resolve(process.argv[1]) === resolve('src/test/stage5/prepare.mjs')) {
  if (process.argv[2] === 'verify') { verify(); console.log('Frozen Stage 5 inputs verified'); process.exit(0); }
  assert.equal(process.argv[2], 'prepare'); assert(!existsSync(out + '/freeze.json'));
  mkdirSync(out, { recursive: true });
  const { sources, inputs, files } = sourceInputs();
  const dependencies = [];
  for (const path of ['scripts/summarize-ai-evaluation.mjs', 'scripts/fixtures/ai-baseline-8263adf.cjs',
    'scripts/fixtures/ai-baseline-8263adf.cjs.json', ...['smoke', 'development', 'final', 'paired-smoke', 'session-smoke',
      'melee-smoke', 'melee-development', 's4-resources'].map(name => `scripts/fixtures/ai-eval-${name}.json`)]) {
    assert(existsSync(root + '/' + path), `Missing genuine support file: ${path}`);
    mkdirSync(resolve(path, '..'), { recursive: true });
    if (!existsSync(path)) copyFileSync(root + '/' + path, path);
    const hash = sha(readFileSync(path));
    assert.equal(hash, sha(readFileSync(root + '/' + path))); dependencies.push({ path, source: root + '/' + path, hash });
    inputs[resolve(path)] = hash;
  }
  save(out + '/dependencies.json', dependencies);
  const entry = ['hooks/ai/controller', 'hooks/ai/world', 'hooks/ai/difficulty', 'hooks/ai/perception',
    'hooks/ai/learning', 'hooks/ai/random', 'hooks/ai/combat', 'hooks/ai/actionStart', 'hooks/useGameEngine',
    'types/game', 'types/map', 'types/ai', 'types/projectile', 'types/combatPhysics',
    'test/aiEvaluation', 'test/stage5/observer'].map(p => `export * from './src/${p}';`).join('\n');
  const bundles = {}, anchors = {};
  for (const policy of ['A', 'S', 'H']) for (const observed of [false, true]) {
    const key = policy + (observed ? '' : '-pristine'), counts = [];
    const result = await build({ stdin: { contents: entry, resolveDir: process.cwd(), loader: 'ts' },
      bundle: true, platform: 'node', format: 'cjs', external: ['react'], write: false,
      plugins: [{ name: 'frozen-policy-and-evaluation-observers', setup(builder) {
        builder.onLoad({ filter: /[\\/]src[\\/].*\.tsx?$/ }, args => {
          const path = relative(process.cwd(), args.path).replaceAll('\\', '/');
          if (!(path in sources[policy])) return;
          const raw = sources[policy][path];
          return { contents: observed ? instrument(path, raw, counts) : raw, loader: path.endsWith('.tsx') ? 'tsx' : 'ts' };
        });
      } }],
    });
    const path = `${out}/${key}.cjs`, code = result.outputFiles[0].text;
    if (existsSync(path)) assert.equal(readFileSync(path, 'utf8'), code, 'Existing bundle differs');
    else writeFileSync(path, code, { flag: 'wx' });
    bundles[key] = { path: resolve(path), sha256: sha(code) };
    inputs[resolve(path)] = sha(code); anchors[key] = counts;
  }
  // Scan seed metadata only, never games, match results, or historical raw logs.
  const metadataPaths = execFileSync(process.env.STAGE5_RG || 'rg', ['--files', '--hidden', '--no-ignore', '-g', '*[Mm]anifest*.json',
    '-g', '*[Ss]pec*.json', '-g', '*[Ss]eed*.json', '-g', 'freeze.json', '-g', 'run.json',
    '-g', '!**/node_modules/**', '-g', '!**/.git/**', '-g', '!**/dist/**', root + '/docs/ai-runs', root + '/src/test', root + '/scripts/fixtures'],
  { encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 }).trim().split('\n').filter(Boolean);
  const used = new Set([2387916401, 1573068927, 589941701, 3909090742, 2556266201, 427014717, 2865739403, 1648032917]);
  const seedMetadata = [];
  function collect(value, seedField = false) {
    if (typeof value === 'number' && seedField && Number.isInteger(value) && value >= 0 && value <= 0xffffffff) used.add(value);
    else if (Array.isArray(value)) value.forEach(v => collect(v, seedField));
    else if (value && typeof value === 'object') for (const [key, entry] of Object.entries(value)) collect(entry, seedField || /seed/i.test(key));
  }
  for (const path of metadataPaths) { const buffer = readFileSync(path); collect(JSON.parse(buffer.toString('utf8').replace(/^\uFEFF/, ''))); seedMetadata.push({ path, sha256: sha(buffer) }); }
  const seeds = [];
  for (let attempt = 0; seeds.length < 2 && attempt < 10; attempt++) {
    const seed = randomBytes(4).readUInt32LE(); if (!used.has(seed) && !seeds.includes(seed)) seeds.push(seed);
  }
  assert.equal(seeds.length, 2);
  const conditions = [];
  for (const [panel, seed] of [['development', seeds[0]], ['holdout', seeds[1]]])
    for (const [character, enemy, candidate] of [['scientist', 'scientist', 'S'], ['scientist', 'ninja', 'S'], ['hacker', 'hacker', 'H'], ['hacker', 'reaper', 'H']])
      for (const map of ['default', 'wasteland', 'graveyard', 'jungle', 'volcano']) for (const side of [1, 2]) for (const policy of ['A', candidate]) {
        const pairId = [panel, character, enemy, map, seed, side].join('/');
        conditions.push({ id: pairId + '/' + policy, pairId, panel, seed, character, enemy, map, side, policy, opponent: 'A', preset: 'perfect' });
      }
  assert.equal(conditions.length, 160); assert.equal(new Set(conditions.map(c => c.id)).size, 160);
  const frozenAPI = (await import('node:module')).createRequire(import.meta.url)(bundles['A-pristine'].path);
  const settings = frozenAPI.createAISettings('perfect');
  const spec = { schemaVersion: 1, settings, head, startTime: 1000000, frameMs: 16, roundSeconds: 60, maximumGames: 160,
    developmentGames: 80, holdoutGames: 80, developmentSeed: seeds[0], holdoutSeed: seeds[1], excludedSeeds: [...used],
    workers: 1, maxWorkerMs: 1200000, maxResumes: 1, freshSessionPerCondition: true, opponent: 'A',
    cpu: { status: 'unconfirmed', aP95MaxMin: 1.35, pairedRangePp: 20, medianIncreasePercent: 10,
      separateExplicitApprovalRequiredForDevelopmentException: true },
    executionApproval: null, conditions };
  save(out + '/spec.json', spec); save(out + '/seed-audit.json', { metadataFiles: seedMetadata, scanned: seedMetadata.length, used: [...used], selected: seeds });
  inputs[resolve(out + '/spec.json')] = sha(readFileSync(out + '/spec.json'));
  const tools = ['src/test/stage5/prepare.mjs', 'src/test/stage5/instrument.mjs', 'src/test/stage5/observer.ts'];
  for (const path of [...tools, 'src/test/aiEvaluation.ts', 'src/test/setup.ts', 'package-lock.json', 'package.json', 'tsconfig.json']) inputs[resolve(path)] = sha(readFileSync(path));
  save(out + '/freeze.json', { schemaVersion: 1, head, node: process.version, bundles, inputs, anchors,
    sources: Object.fromEntries(Object.entries(sources).map(([p, sources]) => [p, Object.fromEntries(files.map(path => [path, sha(sources[path])]))])),
    observer: 'Only generated evaluation copies have read-only taps; original sources untouched. Verify pristine/off/on equality.',
    spec: resolve(out + '/spec.json'), finishedGames: 0 });
  console.log(JSON.stringify({ bundles, developmentSeed: seeds[0], holdoutSeed: seeds[1], seedMetadataFiles: seedMetadata.length, games: 0 }));
}
