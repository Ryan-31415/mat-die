// Freeze and compare fixed observations only; never runs matches or CPU timings.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { build } from 'esbuild';

const directory = 'docs/stage5-b', phase = process.argv[2];
assert(['before', 'after'].includes(phase));
mkdirSync(directory, { recursive: true });
const hash = value => createHash('sha256').update(value).digest('hex'), sources = {};
function collect(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = `${directory}/${entry.name}`;
    if (entry.isDirectory()) { if (path !== 'src/test') collect(path); }
    else if (/\.tsx?$/.test(path) && !/\.(test|spec)\.tsx?$/.test(path)) sources[path] = hash(readFileSync(path));
  }
}
collect('src');
const entry = ['hooks/ai/controller', 'hooks/ai/world', 'hooks/ai/difficulty', 'hooks/ai/perception',
  'hooks/ai/learning', 'hooks/ai/random', 'hooks/ai/combat', 'hooks/ai/actionStart',
  'types/game', 'types/map', 'types/ai', 'types/projectile', 'types/combatPhysics']
  .map(path => `export * from './src/${path}';`).join('\n');
const built = await build({ stdin: { contents: entry, resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, platform: 'node', format: 'cjs', external: ['react'], write: false });
const code = built.outputFiles[0].text;
const metadata = { phase, head: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  node: process.version, bundleSha256: hash(code), sources };
writeFileSync(`${directory}/${phase}.cjs`, code, { flag: 'wx' });
writeFileSync(`${directory}/${phase}.json`, JSON.stringify(metadata, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify({ phase, bundleSha256: metadata.bundleSha256 }));
if (phase === 'before') process.exit(0);
const previous = JSON.parse(readFileSync(`${directory}/before.json`, 'utf8'));
assert.equal(hash(readFileSync(`${directory}/before.cjs`)), previous.bundleSha256);
const changes = Object.keys(sources).filter(path => sources[path] !== previous.sources[path]);
assert.deepEqual(changes.sort(), ['src/hooks/ai/combat.ts', 'src/hooks/ai/controller.ts']);
const require = createRequire(import.meta.url);
const before = require(resolve(`${directory}/before.cjs`)), after = require(resolve(`${directory}/after.cjs`));
const oldNow = Date.now; Date.now = () => 10000;
let checks = 0;
try {
  for (const id of Object.keys(after.CHARACTERS).filter(id => id !== 'hacker')) {
    for (const mapId of Object.keys(after.MAPS)) for (const side of [1, 2]) {
      for (const preset of ['easy', 'medium', 'hard', 'expert', 'perfect']) {
        const self = { ...after.createInitialPlayer(side, after.CHARACTERS[id]), x: 500, y: 440,
          isGrounded: true, lastGroundedTime: 10000, mana: 60, facingRight: false };
        const enemy = { ...after.createInitialPlayer(side === 1 ? 2 : 1, after.CHARACTERS.archer),
          x: 250, y: 440, isGrounded: true, lastGroundedTime: 10000, mana: 0 };
        const world = { players: side === 1 ? [self, enemy] : [enemy, self], platforms: after.MAPS[mapId].platforms,
          projectiles: [], attackHitboxes: [], hazardZones: [], now: 10000, deltaTime: 250, mapId,
          roundTimeRemaining: 60, isOvertime: false, sandstormActive: false, sandstormDirection: 'right',
          sandstormTimer: 0, lightningStrikes: [], soulZones: [], vineShields: [] };
        const source = structuredClone(world), settings = after.createAISettings(preset);
        let a = before.createDifficultyRuntime(before.createDifficultySession(731));
        let b = after.createDifficultyRuntime(after.createDifficultySession(731));
        for (let step = 0; step < 3; step++) {
          world.now = 10000 + step * world.deltaTime;
          a = before.stepDifficulty(world, settings, a, side);
          b = after.stepDifficulty(world, settings, b, side);
          assert.deepEqual(b, a, `${id}/${mapId}/${side}/${preset}/${step}`);
          assert.deepEqual(world, { ...source, now: world.now }); checks++;
        }
      }
    }
  }
} finally { Date.now = oldNow; }
writeFileSync(`${directory}/non-target.json`, JSON.stringify({ checks, changes }, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify({ checks, changes }));
