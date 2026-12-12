// A/B fixed snapshots and diagnostics noninterference; no match runner or timing.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { build } from 'esbuild';

const directory = 'docs/stage5-b', require = createRequire(import.meta.url);
const a = require(resolve(`${directory}/before.cjs`)), b = require(resolve(`${directory}/after.cjs`));
const collectorCode = await build({ entryPoints: ['src/test/stage5HackerDiagnostics.ts'], bundle: true,
  platform: 'node', format: 'esm', write: false });
const collector = await import('data:text/javascript;base64,' + Buffer.from(collectorCode.outputFiles[0].text).toString('base64'));
const trace = collector.createHackerSwapTrace(), rows = [], oldNow = Date.now, oldRandom = Math.random;
Date.now = () => 10000; Math.random = () => .5;
try {
  for (const side of [1, 2]) for (const direction of [-1, 1]) {
    for (const state of ['enter', 'exit', 'inside', 'outside', 'vine', 'coil']) {
      const mirror = (x, width = 40) => direction > 0 ? x : 800 - x - width;
      const self = { ...b.createInitialPlayer(side, b.CHARACTERS.hacker), x: mirror(200), y: 440,
        isGrounded: true, lastGroundedTime: 10000, facingRight: direction > 0, mana: 0 };
      const enemy = { ...b.createInitialPlayer(side === 1 ? 2 : 1, b.CHARACTERS.mage), x: mirror(450), y: 440,
        isGrounded: true, lastGroundedTime: 10000, mana: 0, attackCooldownRemaining: 5000, rootDuration: 5000 };
      const zoneX = { enter: 242, exit: -48, inside: 160, outside: -52, vine: 160, coil: 160 }[state];
      const world = { players: side === 1 ? [self, enemy] : [enemy, self], platforms: b.MAPS.wasteland.platforms,
        projectiles: [], attackHitboxes: [], hazardZones: [
          { ...b.createHazardZone('packet-block-zone', side, mirror(zoneX, 250), 400, 0, 5000), width: 250, height: 100 },
          { ...b.createHazardZone('fire-pool', enemy.id, mirror(420, 120), 420, 10, 5000), width: 120, height: 80 }],
        now: 10000, deltaTime: 16, mapId: state === 'vine' ? 'jungle' : 'wasteland',
        roundTimeRemaining: 60, isOvertime: false, sandstormActive: false, sandstormDirection: 'right', sandstormTimer: 0,
        lightningStrikes: [], soulZones: [], vineShields: [] };
      const blockerX = direction > 0 ? 330 : 800 - 330 - 30;
      if (state === 'vine') world.vineShields.push({ id: 'vine', x: blockerX, y: 400, width: 30, height: 80, hp: 100, createdAt: 9500, duration: 5000 });
      if (state === 'coil') world.hazardZones.push({ ...b.createHazardZone('tesla-coil', enemy.id, blockerX, 420, 1.4, 5000), isGrounded: true });
      const source = structuredClone(world), results = [];
      let diagnostic;
      for (const [api, instrument] of [[a, false], [b, false], [b, true]]) {
        const rng = api.seededRandom(731), parameters = api.createAISettings('perfect').parameters;
        const result = api.chooseCombat(api.prepareAIFrame(world, { forecasts: parameters.forecasts, random: rng.next }),
          self, enemy, api.createOpponentModel(), { direction, jump: false, drop: false }, true, false, 'pressure', () => enemy,
          false, { parameters, traits: api.NEUTRAL_AI_TRAITS, random: rng.next }, undefined, instrument ? value => {
            diagnostic = value; collector.recordHackerSwapDecision(trace, value);
          } : undefined);
        assert.deepEqual(world, source);
        results.push({ result, randomState: rng.state() });
      }
      assert.deepEqual(results[2], results[1]);
      assert.equal(diagnostic.legacyAttack, results[0].result.attack);
      assert.equal(diagnostic.finalAttack, results[1].result.attack);
      assert.equal(results[0].result.skill, results[1].result.skill);
      assert.equal(results[0].result.ultimate, results[1].result.ultimate);
      rows.push({ side, direction, state, input: world, results, diagnostic });
    }
  }
} finally { Date.now = oldNow; Math.random = oldRandom; }
const before = JSON.parse(readFileSync(`${directory}/before.json`, 'utf8'));
const after = JSON.parse(readFileSync(`${directory}/after.json`, 'utf8'));
writeFileSync(`${directory}/fixed-scenes.json`, JSON.stringify({ before: before.bundleSha256, after: after.bundleSha256,
  semantics: 'synthetic fixed geometry; guard decisions are not measured combat frequency; actual engine outcomes in tests only',
  trace, rows }, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify({ scenes: rows.length, trace }));
