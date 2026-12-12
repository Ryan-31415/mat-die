import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { CHARACTERS, createInitialPlayer, type CharacterType } from '@/types/game';
import { createAISettings, NEUTRAL_AI_TRAITS } from '@/types/ai';
import { MAPS } from '@/types/map';
import { createHazardZone, createProjectile } from '@/types/projectile';
import { chooseCombat } from '@/hooks/ai/combat';
import { emptyAIKeys } from '@/hooks/ai/controller';
import { createDifficultyRuntime, createDifficultySession, stepDifficulty } from '@/hooks/ai/difficulty';
import { createOpponentModel } from '@/hooks/ai/learning';
import { prepareAIFrame, type AIWorld } from '@/hooks/ai/world';
import { useGameEngine } from '@/hooks/useGameEngine';
import { loadFrozenAI } from '@/test/aiBaseline';

afterEach(() => { cleanup(); vi.clearAllTimers(); vi.useRealTimers(); vi.restoreAllMocks(); });
const root = 'docs/ai-runs/coil-review-001/';
const seeds = [731, 1907, 3571, 6229, 7919, 104729, 130363, 155921];
const ids = Object.keys(CHARACTERS) as CharacterType[];

function scene(character: CharacterType, direction = 1, coilHealth = 175, blocked = true): AIWorld {
  const ai = { ...createInitialPlayer(2, CHARACTERS[character]), x: direction > 0 ? 200 : 500,
    y: 440, facingRight: direction > 0, mana: 60, rootDuration: 5000, lastGroundedTime: 10000 };
  const enemy = { ...createInitialPlayer(1, CHARACTERS.scientist), x: direction > 0 ? 500 : 200,
    y: 440, mana: 0, rootDuration: 5000, lastGroundedTime: 10000 };
  const coil = { ...createHazardZone('tesla-coil', 1, 350, 420, 1.4, 30000), id: 'audit-coil',
    health: coilHealth, isGrounded: true, lastSelfDamage: 10000 };
  return { players: [enemy, ai], projectiles: [], hazardZones: blocked ? [coil] : [], attackHitboxes: [],
    platforms: MAPS.wasteland.platforms, mapId: 'wasteland', now: 10000, deltaTime: 17,
    isOvertime: false, roundTimeRemaining: 60, sandstormActive: false, sandstormDirection: 'right',
    sandstormTimer: 0, lightningStrikes: [], soulZones: [], vineShields: [] };
}

it('records coil-sensitive decisions without changing any AI rules', () => {
  vi.useFakeTimers(); vi.setSystemTime(10000); vi.spyOn(Math, 'random').mockReturnValue(0.3);
  const rows = [];
  for (const character of ids) for (const direction of [1, -1]) for (const coilHealth of [175, 5]) {
    const decisions = [];
    for (const blocked of [false, true]) {
      const world = scene(character, direction, coilHealth, blocked);
      const frame = prepareAIFrame(world);
      const direct = chooseCombat(frame, world.players[1], world.players[0], createOpponentModel(),
        { direction: 0, jump: false, drop: false }, true, false, 'pressure', () => world.players[0], false,
        { parameters: createAISettings('perfect').parameters, traits: NEUTRAL_AI_TRAITS, random: () => 0 });
      const full = seeds.map(seed => {
        const runtime = stepDifficulty(world, createAISettings('perfect'), createDifficultyRuntime(createDifficultySession(seed)));
        return { seed, keys: runtime.keys, visibleCoilHealth: runtime.perception.last?.hazardZones[0]?.health };
      });
      decisions.push({ blocked, direct, full });
    }
    rows.push({ character, direction, coilHealth, decisions });
  }
  // A trajectory-only probe distinguishes the missing blocker from tactical preferences.
  const world = scene('rocketeer');
  world.projectiles = [createProjectile('arrow', 2, 220, 460, 1000, 0, 16)];
  const frame = prepareAIFrame(world);
  const path = frame.paths[0];
  expect(Array.from(path.x).some(x => x > 390)).toBe(true);
  const files = ['src/hooks/ai/combat.ts', 'src/hooks/ai/rocketeer.ts', 'src/hooks/ai/world.ts',
    'src/hooks/ai/perception.ts', 'src/hooks/ai/controller.ts', 'src/hooks/useGameEngine.ts', 'src/types/ai.ts'];
  writeFileSync(root + 'decisions.json', JSON.stringify({
    purpose: 'Diagnostic sample, not a win-rate or optimality proof. Rooted stationary scene; 60 mana; perfect defaults including automatic traits.',
    sourceHashes: Object.fromEntries(files.map(file => [file, createHash('sha256').update(readFileSync(file)).digest('hex')])),
    seeds, rows, pathProbe: { endStep: path.endStep, maximumX: Math.max(...path.x), coilX: 350, coilRight: 390 },
  }, null, 2));
});

it('compares one fixed skill with the original engine, with and without the coil', () => {
  const rows = [];
  for (const character of ['hunter', 'rocketeer', 'reaper', 'ice-mage'] as const) {
    for (const blocked of [false, true]) {
      function run(engine: typeof useGameEngine) {
        vi.useFakeTimers(); vi.setSystemTime(10000); vi.spyOn(Math, 'random').mockReturnValue(0.3);
        vi.spyOn(console, 'log').mockImplementation(() => {});
        const world = scene(character, 1, 175, blocked);
        const game = renderHook(() => engine(CHARACTERS.scientist, CHARACTERS[character], 3, () => {}, 'multi', false, 1, 'wasteland'));
        Object.assign(game.result.current.gameState.players[0], world.players[0]);
        Object.assign(game.result.current.gameState.players[1], world.players[1]);
        game.result.current.gameState.hazardZones.push(...world.hazardZones);
        const input = { current: { ...emptyAIKeys(), enter: true } };
        act(() => game.result.current.setKeysRef(input));
        const states = [];
        const initialCoilHealth = 175;
        let largestCoilLoss = 0;
        for (let tick = 0; tick < 120; tick++) {
          input.current.enter = tick === 0;
          act(() => { vi.advanceTimersByTime(17); });
          const state = structuredClone(game.result.current.gameState);
          const coil = state.hazardZones.find(zone => zone.id === 'audit-coil');
          if (coil) largestCoilLoss = Math.max(largestCoilLoss, initialCoilHealth - coil.health!);
          states.push(state);
        }
        const last = states.at(-1)!;
        const outcome = { character, blocked, enemyHealthLost: world.players[0].health - last.players[0].health,
          manaSpentNetOfRegen: 60 - last.players[1].mana, largestCoilLossIncludingSelfDecay: largestCoilLoss,
          marked: last.players[0].isMarked, playerHealthLost: world.players[1].health - last.players[1].health };
        game.unmount(); vi.clearAllTimers(); vi.restoreAllMocks(); vi.useRealTimers();
        return { states, outcome };
      }
      const original = run(loadFrozenAI().api.useGameEngine);
      const current = run(useGameEngine);
      expect(current).toEqual(original);
      rows.push(current.outcome);
    }
  }
  writeFileSync(root + 'fixed-skill-oracle.json', JSON.stringify({
    purpose: 'One skill input then idle for 120 x 17ms in the actual engine, not an unrestricted optimal-policy comparison. No basic attacks.', rows,
  }, null, 2));
});
