import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHARACTERS, createInitialPlayer } from '@/types/game';
import { createAISettings, NEUTRAL_AI_TRAITS } from '@/types/ai';
import { MAPS } from '@/types/map';
import * as projectiles from '@/types/projectile';
import { useGameEngine } from '../useGameEngine';
import { decideAI } from './controller';
import { createOpponentModel } from './learning';
import { prepareAIFrame, type AIWorld } from './world';
import { chooseCombat } from './combat';
import { predictActionStart } from './actionStart';

afterEach(() => { cleanup(); vi.clearAllTimers(); vi.useRealTimers(); vi.restoreAllMocks(); });
function world(side: 1 | 2, hacked = false): AIWorld {
  const direction = side === 1 ? 1 : -1;
  const self = { ...createInitialPlayer(side, CHARACTERS.scientist), x: 400, y: 440, mana: 60,
    facingRight: side === 1, attackCooldownRemaining: 5000, isChargingSkill: true, skillChargeStartTime: 8500,
    knockbackVelocityX: direction * 1500, isHacked: hacked, hackedDuration: hacked ? 1000 : 0 };
  const enemy = { ...createInitialPlayer(side === 1 ? 2 : 1, CHARACTERS.archer), x: 400 + direction * 30, y: 440, mana: 0 };
  return { players: side === 1 ? [self, enemy] : [enemy, self], platforms: MAPS.wasteland.platforms,
    projectiles: [], attackHitboxes: [], hazardZones: [], now: 10000, deltaTime: 100, mapId: 'wasteland',
    roundTimeRemaining: 60, isOvertime: false, sandstormActive: false, sandstormDirection: 'right', sandstormTimer: 0,
    lightningStrikes: [], soulZones: [], vineShields: [] };
}

function retreatWorld(side: 1 | 2, toward: -1 | 1, charge = 1600): AIWorld {
  const w = world(side), self = w.players[side - 1], enemy = w.players[side === 1 ? 1 : 0];
  w.deltaTime = 16;
  Object.assign(self, { x: toward < 0 ? 500 : 260, y: 440, isGrounded: true, lastGroundedTime: w.now,
    facingRight: toward < 0, knockbackVelocityX: 0, skillChargeStartTime: w.now - charge });
  Object.assign(enemy, { x: self.x + toward * 250, y: 440, isGrounded: true, lastGroundedTime: w.now });
  return w;
}

function decide(world: AIWorld, side: 1 | 2) {
  const parameters = createAISettings('perfect').parameters, random = vi.fn(() => .5);
  const before = structuredClone(world);
  const result = decideAI(prepareAIFrame(world, { forecasts: parameters.forecasts, random }), world.players[side - 1],
    createOpponentModel(), undefined, { parameters, traits: NEUTRAL_AI_TRAITS, random });
  expect(random).not.toHaveBeenCalled();
  expect(world).toEqual(before);
  return result;
}

describe('Scientist safe charged hits versus retreat travel cost', () => {
  for (const side of [1, 2] as const) for (const toward of [-1, 1] as const) {
    it.each(['ground', 'platform'] as const)(`P${side}/toward${toward}/%s turns and releases a safe hit with 1900ms left before overcharge`, surface => {
      vi.useFakeTimers(); vi.setSystemTime(9984); vi.spyOn(Math, 'random').mockReturnValue(.5);
      const w = retreatWorld(side, toward), self = w.players[side - 1];
      if (surface === 'platform') {
        w.platforms = [...w.platforms, { id: 'release-platform', x: 200, y: 350, width: 400, height: 15, type: 'one-way' }];
        w.players[0].y = 310; w.players[1].y = 310;
      }
      const decision = decide(w, side);
      expect(side === 1 ? decision.keys.d : decision.keys.arrowRight).toBe(toward > 0);
      expect(side === 1 ? decision.keys.a : decision.keys.arrowLeft).toBe(toward < 0);
      expect(side === 1 ? decision.keys.g : decision.keys.enter).toBe(false);
      expect(decision.risk).toBe(0);
      const launch = predictActionStart(w, self, { left: toward < 0, right: toward > 0, jump: false, down: false }, false);
      const created = vi.spyOn(projectiles, 'createProjectile');
      const game = renderHook(() => useGameEngine(w.players[0].character!, w.players[1].character!,
        60, () => {}, 'multi', false, 1, 'wasteland'));
      game.result.current.gameState.players = [structuredClone(w.players[0]), structuredClone(w.players[1])];
      game.result.current.gameState.platforms = [...w.platforms];
      act(() => game.result.current.setKeysRef({ current: decision.keys }));
      act(() => { vi.advanceTimersByTime(16); });
      const actual = game.result.current.gameState.players[side - 1];
      const orbs = created.mock.calls.filter(args => args[0] === 'electric-orb');
      expect(orbs).toHaveLength(1);
      expect(orbs[0][2]).toBeCloseTo(launch.x + 20, 9);
      expect(orbs[0][4]).toBe(toward * 850);
      expect(Math.sign(actual.x - self.x)).toBe(toward);
      expect(actual.facingRight).toBe(toward > 0);
      expect(actual.isChargingSkill).toBe(false);
      expect(actual.health).toBe(self.health);
      expect(actual.mana).toBe(60 - CHARACTERS.scientist.skill.manaCost);
      expect(actual.skillCooldownRemaining).toBe(CHARACTERS.scientist.skill.cooldown);
    });

    it(`P${side}/toward${toward} preserves holding at the full-charge boundary`, () => {
      vi.useFakeTimers(); vi.setSystemTime(10000);
      const result = decide(retreatWorld(side, toward, 1500), side);
      expect(side === 1 ? result.keys.g : result.keys.enter).toBe(true);
      expect(side === 1 ? result.keys.d : result.keys.arrowRight).toBe(toward < 0);
      expect(side === 1 ? result.keys.a : result.keys.arrowLeft).toBe(toward > 0);
    });

    it(`P${side}/toward${toward} does not invent a hit against an invulnerable or front-shielded target`, () => {
      vi.useFakeTimers(); vi.setSystemTime(10000);
      for (const defense of ['invulnerable', 'shield'] as const) {
        const w = retreatWorld(side, toward), enemy = w.players[side === 1 ? 1 : 0];
        Object.assign(enemy, defense === 'invulnerable' ? { isInvulnerable: true, invulnerableDuration: 1000 }
          : { isShielding: true, facingRight: toward < 0 });
        const result = decide(w, side);
        expect(side === 1 ? result.keys.g : result.keys.enter).toBe(false);
        expect(side === 1 ? result.keys.d : result.keys.arrowRight).toBe(toward < 0);
        expect(side === 1 ? result.keys.a : result.keys.arrowLeft).toBe(toward > 0);
      }
    });

    it(`P${side}/toward${toward} preserves escape when a hittable re-aim would cross a fire pool`, () => {
      vi.useFakeTimers(); vi.setSystemTime(10000);
      const w = retreatWorld(side, toward), self = w.players[side - 1], enemy = w.players[side === 1 ? 1 : 0];
      w.hazardZones = [{ ...projectiles.createHazardZone('fire-pool', enemy.id,
        toward < 0 ? self.x - 100 : self.x + 80, 420, 10, 5000), width: 60, height: 60 }];
      const parameters = createAISettings('perfect').parameters;
      const proposals = chooseCombat(prepareAIFrame(w, { forecasts: parameters.forecasts, random: () => .5 }),
        self, enemy, createOpponentModel(), { direction: toward === 1 ? -1 : 1, jump: false, drop: false },
        false, true, 'pressure', () => enemy, false, { parameters, traits: NEUTRAL_AI_TRAITS, random: () => .5 });
      expect(proposals.alternatives.some(p => !p.skill && p.castValue > 0 && p.action.direction === toward)).toBe(true);
      const result = decide(w, side);
      expect(result.risk).toBe(0);
      expect(side === 1 ? result.keys.g : result.keys.enter).toBe(false);
      expect(side === 1 ? result.keys.d : result.keys.arrowRight).toBe(toward < 0);
      expect(side === 1 ? result.keys.a : result.keys.arrowLeft).toBe(toward > 0);
    });

    it(`P${side}/toward${toward} does not force a re-aim through a jungle vine or from an unreachable airborne shot`, () => {
      vi.useFakeTimers(); vi.setSystemTime(10000);
      for (const blocked of ['vine', 'air'] as const) {
        const w = retreatWorld(side, toward), self = w.players[side - 1], enemy = w.players[side === 1 ? 1 : 0];
        if (blocked === 'vine') {
          w.mapId = 'jungle'; w.platforms = MAPS.jungle.platforms;
          w.vineShields = [{ id: 'release-vine', x: Math.min(self.x, enemy.x) + 130, y: 400,
            width: 30, height: 80, hp: 100, createdAt: 9500, duration: 10000 }];
        } else {
          Object.assign(self, { y: 300, isGrounded: false, isJumping: true, lastGroundedTime: 9000, velocityY: 100 });
          Object.assign(enemy, { y: 300, isGrounded: false, velocityY: 100 });
        }
        const result = decide(w, side);
        expect(side === 1 ? result.keys.g : result.keys.enter).toBe(false);
        expect(side === 1 ? result.keys.d : result.keys.arrowRight).toBe(toward < 0);
        expect(side === 1 ? result.keys.a : result.keys.arrowLeft).toBe(toward > 0);
      }
    });
  }
});

describe('bounded Scientist hold/release/re-aim proposals', () => {
  it.each([1, 2] as const)('P%i preserves the admitted approach while building an early charge', side => {
    const w = world(side), self = w.players[side - 1], enemy = w.players[side === 1 ? 1 : 0];
    self.knockbackVelocityX = 0; self.skillChargeStartTime = 9700; self.facingRight = side === 1;
    enemy.x = side === 1 ? 650 : 150;
    const direction = side === 1 ? 1 : -1;
    const parameters = createAISettings('perfect').parameters;
    const proposal = chooseCombat(prepareAIFrame(w, { forecasts: parameters.forecasts, random: () => .5 }), self, enemy,
      createOpponentModel(), { direction, jump: false, drop: false }, true, false, 'approach', () => enemy,
      false, { parameters, traits: NEUTRAL_AI_TRAITS, random: () => .5 });
    expect(proposal.skill).toBe(true);
    expect(proposal.alternatives.every(p => p.skill && p.action.direction === direction)).toBe(true);
  });

  for (const side of [1, 2] as const) it.each([false, true])(`P${side}/hacked=%s re-aims a full orb after crossing`, hacked => {
    vi.useFakeTimers(); vi.setSystemTime(9900); vi.spyOn(Math, 'random').mockReturnValue(.5);
    const w = world(side, hacked), self = w.players[side - 1], enemy = w.players[side === 1 ? 1 : 0];
    const parameters = createAISettings('perfect').parameters, random = vi.fn(() => .5);
    const frame = prepareAIFrame(w, { forecasts: parameters.forecasts, random: () => .5 });
    const proposal = chooseCombat(frame, self, enemy, createOpponentModel(),
      { direction: side === 1 ? 1 : -1, jump: false, drop: false }, true, false, 'pressure', () => enemy,
      false, { parameters, traits: NEUTRAL_AI_TRAITS, random });
    expect(proposal.alternatives.length).toBeLessThanOrEqual(6);
    expect(random).not.toHaveBeenCalled();
    expect(proposal.alternatives.some(p => !p.skill && p.castValue > 0 && p.action.direction === (side === 1 ? -1 : 1))).toBe(true);
    const chosen = decideAI(frame, self, createOpponentModel(), undefined,
      { parameters, traits: NEUTRAL_AI_TRAITS, random });
    expect(side === 1 ? chosen.keys.g : chosen.keys.enter).toBe(false);
    const created = vi.spyOn(projectiles, 'createProjectile');
    const game = renderHook(() => useGameEngine(w.players[0].character!, w.players[1].character!, 60, () => {}, 'multi', false, 1, 'wasteland'));
    game.result.current.gameState.players = [{ ...w.players[0] }, { ...w.players[1] }];
    act(() => game.result.current.setKeysRef({ current: chosen.keys }));
    vi.setSystemTime(9984);
    act(() => { vi.advanceTimersByTime(16); });
    const orb = created.mock.calls.find(args => args[0] === 'electric-orb');
    expect(orb).toBeDefined();
    expect(Math.sign(orb![4])).toBe(side === 1 ? -1 : 1);
    expect(game.result.current.gameState.players[side - 1].mana).toBe(self.mana - CHARACTERS.scientist.skill.manaCost);
    act(() => { vi.advanceTimersByTime(500); });
    expect(game.result.current.gameState.players[side === 1 ? 1 : 0].health).toBeLessThan(enemy.health);
  });

  it.each([1, 2] as const)('P%i can release away from an unreachable target to avoid imminent overcharge', side => {
    vi.useFakeTimers(); vi.setSystemTime(9900); vi.spyOn(Math, 'random').mockReturnValue(.5);
    const w = world(side), self = w.players[side - 1], enemy = w.players[side === 1 ? 1 : 0];
    self.knockbackVelocityX = 0; self.skillChargeStartTime = 6501; enemy.y = 40;
    const parameters = createAISettings('perfect').parameters;
    const result = decideAI(prepareAIFrame(w, { forecasts: parameters.forecasts, random: () => .5 }), self,
      createOpponentModel(), undefined, { parameters, traits: NEUTRAL_AI_TRAITS, random: () => .5 });
    expect(side === 1 ? result.keys.g : result.keys.enter).toBe(false);
    const game = renderHook(() => useGameEngine(w.players[0].character!, w.players[1].character!, 60, () => {}, 'multi', false, 1, 'wasteland'));
    game.result.current.gameState.players = [{ ...w.players[0] }, { ...w.players[1] }];
    act(() => game.result.current.setKeysRef({ current: result.keys }));
    vi.setSystemTime(9984);
    act(() => { vi.advanceTimersByTime(16); });
    const actual = game.result.current.gameState.players[side - 1];
    expect(actual.health).toBe(self.health);
    expect(actual.isChargingSkill).toBe(false);
    expect(actual.isStunned).toBe(false);
    expect(actual.mana).toBe(self.mana - CHARACTERS.scientist.skill.manaCost);
  });
});
