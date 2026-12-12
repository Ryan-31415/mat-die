import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { CHARACTERS, createInitialPlayer, type CharacterType } from '@/types/game';
import { createAISettings } from '@/types/ai';
import { MAPS } from '@/types/map';
import { createHazardZone, createProjectile } from '@/types/projectile';
import { createDifficultyRuntime, createDifficultySession, stepDifficulty } from '@/hooks/ai/difficulty';
import { emptyAIKeys } from '@/hooks/ai/controller';
import type { AIWorld } from '@/hooks/ai/world';
import { useGameEngine } from '@/hooks/useGameEngine';
import { loadFrozenAI } from '@/test/aiBaseline';

afterEach(() => { cleanup(); vi.clearAllTimers(); vi.useRealTimers(); vi.restoreAllMocks(); });
const seeds = [731, 1907, 3571, 6229, 7919, 104729, 130363, 155921];
type Scene = 'control' | 'knockback-crossing' | 'charge-threat' | 'charge-expiry' | 'coil-retreat';
function scene(character: CharacterType, direction: number, kind: Scene): AIWorld {
  const self = { ...createInitialPlayer(2, CHARACTERS[character]), x: 400, y: 440, mana: 60,
    facingRight: direction > 0, rootDuration: 5000, lastGroundedTime: 10000 };
  const enemy = { ...createInitialPlayer(1, CHARACTERS.gladiator), x: 400 + direction * (kind === 'knockback-crossing' ? 30 : 250),
    y: 440, mana: 0, rootDuration: 5000, lastGroundedTime: 10000 };
  if (kind === 'knockback-crossing') self.knockbackVelocityX = direction * 1500;
  if (character === 'scientist') Object.assign(self, { isChargingSkill: true,
    skillChargeStartTime: kind === 'charge-expiry' ? 6510 : 8400 });
  const projectiles = [], hazardZones = [];
  if (kind === 'charge-threat') {
    self.rootDuration = 0; self.health = 20;
    projectiles.push(createProjectile('arrow', 1, self.x + 20 + direction * 55, 460, -direction * 1000, 0, 16));
  }
  if (kind === 'charge-expiry') self.facingRight = direction < 0;
  if (kind === 'coil-retreat') {
    self.rootDuration = 0; self.health = 20;
    hazardZones.push({ ...createHazardZone('tesla-coil', 1, self.x + direction * 100, 420, 1.4, 30000), isGrounded: true });
  }
  return { players: [enemy, self], projectiles, hazardZones, attackHitboxes: [],
    platforms: MAPS.wasteland.platforms, mapId: 'wasteland', now: 10000, deltaTime: kind === 'knockback-crossing' ? 100 : 16,
    isOvertime: false, roundTimeRemaining: 60, sandstormActive: false, sandstormDirection: 'right',
    sandstormTimer: 0, lightningStrikes: [], soulZones: [], vineShields: [] };
}

it('records actual perfect skill launch directions and compares original engine replay', () => {
  const rows = [];
  for (const character of ['hunter', 'scientist', 'ice-mage', 'reaper', 'rocketeer'] as const) {
    for (const direction of [1, -1]) for (const kind of ['control', 'knockback-crossing', ...(character === 'scientist' ? ['charge-threat', 'charge-expiry', 'coil-retreat'] as const : [])] as Scene[]) {
      vi.useFakeTimers(); vi.setSystemTime(10000); vi.spyOn(Math, 'random').mockReturnValue(0.3);
      const world = scene(character, direction, kind);
      const decisions = seeds.map(seed => {
        const state = stepDifficulty(world, createAISettings('perfect'), createDifficultyRuntime(createDifficultySession(seed)));
        return { seed, keys: state.keys };
      });
      vi.restoreAllMocks(); vi.useRealTimers();
      for (const decision of decisions.slice(0, 1)) {
        function run(engine: typeof useGameEngine) {
          vi.useFakeTimers(); vi.setSystemTime(world.now - world.deltaTime); vi.spyOn(Math, 'random').mockReturnValue(0.3);
          vi.spyOn(console, 'log').mockImplementation(() => {});
          const fixture = structuredClone(world);
          const game = renderHook(() => engine(CHARACTERS.gladiator, CHARACTERS[character], 60, () => {}, 'multi', false, 1, 'wasteland'));
          Object.assign(game.result.current.gameState.players[0], fixture.players[0]);
          Object.assign(game.result.current.gameState.players[1], fixture.players[1]);
          game.result.current.gameState.projectiles.push(...fixture.projectiles);
          game.result.current.gameState.hazardZones.push(...fixture.hazardZones);
          const input = { current: { ...decision.keys } };
          act(() => game.result.current.setKeysRef(input));
          const states = [];
          for (let tick = 0; tick < 120; tick++) {
            // A delayed browser frame is represented by wall-clock drift, not 100ms of extra game ticks.
            if (kind === 'knockback-crossing' && tick === 0) vi.setSystemTime(9984);
            if (tick === 3) input.current = emptyAIKeys();
            act(() => { vi.advanceTimersByTime(17); });
            states.push(structuredClone(game.result.current.gameState));
          }
          game.unmount(); vi.clearAllTimers(); vi.restoreAllMocks(); vi.useRealTimers();
          return states;
        }
        const original = run(loadFrozenAI().api.useGameEngine);
        const current = run(useGameEngine);
        if (JSON.stringify(current) !== JSON.stringify(original)) {
          writeFileSync('docs/ai-runs/direction-review-001/parity-failure.json', JSON.stringify({ character, direction, kind, current, original }, null, 2));
        }
        expect(current, character + '/' + direction + '/' + kind).toEqual(original);
        const initialLaunch = current.slice(0, 3).find(state => state.projectiles.some(projectile => projectile.ownerId === 2 &&
          ['net', 'electric-orb', 'large-snowball', 'bat', 'homing-rocket'].includes(projectile.type)));
        const shot = initialLaunch?.projectiles.find(projectile => projectile.ownerId === 2 &&
          ['net', 'electric-orb', 'large-snowball', 'bat', 'homing-rocket'].includes(projectile.type));
        rows.push({ character, direction, kind, decisions,
          start: { selfX: world.players[1].x, enemyX: world.players[0].x, knockbackX: world.players[1].knockbackVelocityX, charging: world.players[1].isChargingSkill, deltaTime: world.deltaTime },
          shot: shot && { type: shot.type, x: shot.x, velocityX: shot.velocityX,
            selfX: initialLaunch!.players[1].x, enemyX: initialLaunch!.players[0].x,
            facingRight: initialLaunch!.players[1].facingRight,
            horizontalDirectionAway: Math.sign(shot.velocityX) !== Math.sign(initialLaunch!.players[0].x - initialLaunch!.players[1].x) },
          enemyHealthLostAfterWindow: world.players[0].health - current.at(-1)!.players[0].health,
        });
      }
    }
  }
  const files = ['src/hooks/ai/combat.ts', 'src/hooks/ai/controller.ts', 'src/hooks/ai/difficulty.ts', 'src/hooks/useGameEngine.ts'];
  writeFileSync('docs/ai-runs/direction-review-001/results.json', JSON.stringify({
    purpose: 'Perfect first-decision keys replayed for three samples then idle for 120 x 17ms total. First engine tick matches the decision time and delta. Crossing uses existing large-snowball 1500 knockback and a 100ms delayed browser tick. No gameplay frequency is measured. Away initial velocity is not always a miss (homing/bat).',
    sourceHashes: Object.fromEntries(files.map(file => [file, createHash('sha256').update(readFileSync(file)).digest('hex')])), rows,
  }, null, 2));
}, 15000);
