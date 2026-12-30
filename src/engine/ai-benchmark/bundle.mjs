// Engine and AI version bundling. The harness bundles its own engine once and
// optionally loads a second AI pipeline (any checkout directory or a frozen
// CommonJS bundle) for direct cross-version matches.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { build } from 'esbuild';

const root = resolve(import.meta.dirname, '../../..');
const require = createRequire(import.meta.url);

const ENGINE_ENTRY = [
  "export { createMatch } from './src/engine/match';",
  "export { createRound, LOGIC_TICK_MS } from './src/engine/round';",
  "export { EMPTY_INPUT } from './src/engine/input';",
  "export { createSeededEngineRandom } from './src/engine/random';",
  "export { CHARACTERS } from './src/types/game';",
  "export { MAPS } from './src/types/map';",
  "export { AI_PRESET_IDS, createAISettings } from './src/types/ai';",
  "export { createDifficultySession, createDifficultyRuntime, stepDifficulty } from './src/hooks/ai/difficulty';",
  // The current AI pipeline doubles as the 'current' version for versus clone controllers.
  "export { decideAI, emptyAIKeys } from './src/hooks/ai/controller';",
  "export { prepareAIFrame } from './src/hooks/ai/world';",
  "export { createOpponentModel, observeOpponent, resetObservation } from './src/hooks/ai/learning';",
].join('\n');

// The opponent version only needs the AI pipeline; difficulty settings keep
// coming from the shared engine so both sides interpret the same presets.
const AI_ENTRY = [
  "export { createDifficultySession, createDifficultyRuntime, stepDifficulty } from './src/hooks/ai/difficulty';",
  "export { decideAI, emptyAIKeys } from './src/hooks/ai/controller';",
  "export { prepareAIFrame } from './src/hooks/ai/world';",
  "export { createOpponentModel, observeOpponent, resetObservation } from './src/hooks/ai/learning';",
].join('\n');

const sha256 = value => createHash('sha256').update(value).digest('hex');

async function esbuildBundle(contents, sourceRoot) {
  const output = await build({
    stdin: { contents, resolveDir: sourceRoot, loader: 'ts' },
    bundle: true, write: false, platform: 'node', format: 'cjs',
    alias: { '@': resolve(sourceRoot, 'src') }, external: ['react'],
  });
  return output.outputFiles[0].text;
}

function loadCjs(source) {
  const module = { exports: {} };
  new Function('require', 'module', 'exports', source)(require, module, module.exports);
  return module.exports;
}

const AI_EXPORTS = ['createDifficultySession', 'createDifficultyRuntime', 'stepDifficulty',
  'decideAI', 'prepareAIFrame', 'createOpponentModel', 'observeOpponent', 'resetObservation'];

function assertAIApi(api, label) {
  const missing = AI_EXPORTS.filter(name => typeof api[name] !== 'function');
  if (missing.length) throw new Error('AI version ' + label + ' is missing exports: ' + missing.join(', '));
  return api;
}

export async function bundleEngine(sourceRoot = root) {
  const positionExport = existsSync(resolve(sourceRoot, 'src/engine/ai-benchmark/position.ts'))
    ? "\nexport { benchmarkPosition } from './src/engine/ai-benchmark/position';" : '';
  return esbuildBundle(ENGINE_ENTRY + positionExport, sourceRoot);
}

export function loadEngine(source) {
  return loadCjs(source);
}

/**
 * Load an opponent AI version from a checkout directory (bundled on demand) or
 * a frozen CommonJS bundle file (validated exports only).
 */
export async function loadAIVersion(reference) {
  const resolved = resolve(reference);
  let stats;
  try { stats = statSync(resolved); } catch {
    throw new Error('AI version not found: ' + reference);
  }
  if (stats.isFile()) {
    const source = readFileSync(resolved, 'utf8');
    const api = assertAIApi(loadCjs(source), reference);
    return { name: reference.replaceAll('\\', '/').split('/').pop(), api, source, bundleSha256: sha256(source), sourceRoot: null };
  }
  const source = await esbuildBundle(AI_ENTRY, resolved);
  const api = assertAIApi(loadCjs(source), reference);
  return { name: reference.replaceAll('\\', '/').split('/').pop(), api, source, bundleSha256: sha256(source), sourceRoot: resolved };
}

/** Build a worker-side API from a pre-bundled AI version source. */
export function loadAIVersionSource(source, label = 'version') {
  return assertAIApi(loadCjs(source), label);
}

export { root, sha256 };
