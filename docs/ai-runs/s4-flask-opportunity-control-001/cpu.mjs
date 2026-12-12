import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { cpus } from 'node:os';
const require = createRequire(import.meta.url);
const root = 'docs/ai-runs/s4-flask-opportunity-control-001';
const implementations = Object.fromEntries(['before', 'candidate'].map(name => {
  const path = `${root}/${name}.cjs`;
  const metadata = JSON.parse(readFileSync(path + '.json', 'utf8'));
  if (metadata.bundleSha256 !== createHash('sha256').update(readFileSync(path)).digest('hex')) throw new Error('Frozen bundle mismatch');
  return [name, { api: require(`./${name}.cjs`), metadata }];
}));
if (JSON.stringify(implementations.before.metadata.rules) !== JSON.stringify(implementations.candidate.metadata.rules))
  throw new Error('Game rules changed');
const results = [];
for (const scene of ['clear', 'wall', 'coil']) for (const order of [['before', 'candidate'], ['candidate', 'before']]) {
  const measurements = {};
  for (const name of order) {
    const { api } = implementations[name], settings = api.createAISettings('perfect');
    const self = { ...api.createInitialPlayer(2, api.CHARACTERS.scientist), x: 500, y: 440, mana: 60, facingRight: false };
    const enemy = { ...api.createInitialPlayer(1, api.CHARACTERS.archer), x: 200, y: 440, mana: 60 };
    const platforms = [...api.MAPS.wasteland.platforms];
    if (scene === 'wall') platforms.push({ id: 'cpu-wall', x: 400, y: 360, width: 20, height: 120, type: 'solid' });
    const hazards = scene === 'coil' ? [{ ...api.createHazardZone('tesla-coil', 1, 350, 420, 3, 30000),
      createdAt: 9000, isGrounded: true, id: 'cpu-coil' }] : [];
    const world = { players: [enemy, self], projectiles: [], hazardZones: hazards, attackHitboxes: [], platforms,
      now: 10000, deltaTime: 16, mapId: 'wasteland', roundTimeRemaining: 60, isOvertime: false,
      sandstormActive: false, sandstormDirection: 'right', sandstormTimer: 0, lightningStrikes: [], soulZones: [], vineShields: [] };
    const initial = api.createDifficultyRuntime(api.createDifficultySession(731));
    const samples = [];
    for (let i = 0; i < 150; i++) {
      const start = performance.now();
      api.stepDifficulty(world, settings, initial);
      if (i >= 50) samples.push(performance.now() - start);
    }
    samples.sort((a, b) => a - b);
    measurements[name] = { samples: samples.length, meanMs: samples.reduce((a, b) => a + b) / samples.length,
      p50Ms: samples[50], p95Ms: samples[95], p99Ms: samples[99] };
  }
  results.push({ scene, order, ...measurements });
}
const report = { cpu: cpus()[0]?.model, node: process.version,
  beforeSha256: implementations.before.metadata.bundleSha256, candidateSha256: implementations.candidate.metadata.bundleSha256,
  results, limitations: ['Development cost diagnostic, not the final five-run gate.',
    'Uninstrumented default-perfect complete pipeline with reset initial runtime on each sample; three fixed Scientist scenes.',
    'Run without concurrent tests/evaluation; this does not cover learned matches, clones or all characters/maps.'] };
writeFileSync(`${root}/cpu.json`, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
