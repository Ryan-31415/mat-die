import { act, cleanup, renderHook } from '@testing-library/react';
import { writeFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHARACTERS, createInitialPlayer } from '@/types/game';
import { stepPlayerCrowdControl } from '@/types/combatPhysics';
import { createHazardZone, createProjectile } from '@/types/projectile';
import type { EngineRandomStream } from '@/types/engineRuntime';
import { useGameEngine } from '../useGameEngine';
import { emptyAIKeys } from './controller';

afterEach(() => { cleanup(); vi.clearAllTimers(); vi.useRealTimers(); vi.restoreAllMocks(); });

describe('current freeze sequencing in bounded engine scenes', () => {
  it('an avalanche can consume the frozen bonus before a simultaneous basic snowball', () => {
    const hits: { skill: boolean; firstDamage: number; at: number; skillHits: number; attackHits: number; firstDamagingProjectiles: number }[] = [];
    const runtime = { random: (stream: EngineRandomStream, scope: string, now: number, index: number) => {
      if (stream !== 'id') return .9;
      let seed = 731;
      for (const character of scope) seed = (Math.imul(seed, 31) + character.charCodeAt(0)) >>> 0;
      return ((seed + now + index) >>> 0) / 2 ** 32;
    } };
    for (const skill of [true, false]) {
      vi.useFakeTimers(); vi.setSystemTime(10000); vi.spyOn(Math, 'random').mockReturnValue(.9);
      const game = renderHook(() => useGameEngine(CHARACTERS['ice-mage'], CHARACTERS.mage, 60, () => {}, 'multi', false, 1, 'wasteland', undefined, true, undefined, runtime));
      const state = game.result.current.gameState;
      Object.assign(state.players[0], { x: 150, y: 440, mana: 60, facingRight: true });
      Object.assign(state.players[1], { x: 450, y: 440, isFrozen: true, frozenDuration: 1000 });
      act(() => game.result.current.setKeysRef({ current: { ...emptyAIKeys(), f: true, g: skill } }));
      act(() => { vi.advanceTimersByTime(17); });
      act(() => game.result.current.setKeysRef({ current: emptyAIKeys() }));
      let firstDamage = 0;
      for (let i = 0; i < 40 && !firstDamage; i++) {
        act(() => { vi.advanceTimersByTime(16); });
        const ids = game.result.current.gameState.projectiles.map(shot => shot.id);
        expect(new Set(ids).size).toBe(ids.length);
        firstDamage = 100 - game.result.current.gameState.players[1].health;
      }
      const metrics = game.result.current.gameState.diagnostics!;
      hits.push({ skill, firstDamage, at: Date.now() - 10000,
        skillHits: metrics.actions[0].skill.hits, attackHits: metrics.actions[0].attack.hits,
        firstDamagingProjectiles: metrics.hits[0] });
      expect(game.result.current.gameState.players[1].isFrozen).toBe(false);
      game.unmount(); vi.clearAllTimers(); vi.restoreAllMocks(); vi.useRealTimers();
    }
    // Several simultaneous avalanche contacts may resolve in the same callback.
    // Exactly one consumes the 0.8 * .25 bonus; the rest are ordinary 0.8 hits.
    // actions.skill.hits counts successful casts; hits counts unique damaging
    // projectiles cumulatively. At the first damaging callback there are no repeats yet.
    const avalancheContacts = hits[0].firstDamagingProjectiles;
    expect(avalancheContacts).toBeGreaterThan(0); expect(avalancheContacts).toBeLessThanOrEqual(4);
    expect(hits[0].firstDamage).toBeCloseTo(avalancheContacts * .8 + .2);
    expect(hits[0].attackHits).toBe(0); expect(hits[1].attackHits).toBe(1);
    expect(hits[1].firstDamage).toBeCloseTo(16 * 1.25);
    expect(hits[0].at).toBeLessThan(hits[1].at);
    writeFileSync('docs/stage4-c/freeze-engine-proof-final.json', JSON.stringify({ hits, avalancheContacts, preservedBonus: 4 - .2 }, null, 2) + '\n');
  });
  it.each([.24, .25])('a large snowball breaks freeze before its 25%% stack roll (%s)', roll => {
    vi.useFakeTimers(); vi.setSystemTime(10000); vi.spyOn(Math, 'random').mockReturnValue(roll);
    const game = renderHook(() => useGameEngine(CHARACTERS['ice-mage'], CHARACTERS.mage, 60, () => {}, 'multi', false, 1, 'wasteland'));
    const state = game.result.current.gameState;
    Object.assign(state.players[0], { x: 100, y: 440 });
    Object.assign(state.players[1], { x: 450, y: 440, isFrozen: true, frozenDuration: 1000, freezeGauge: 4 });
    state.projectiles = [createProjectile('large-snowball', 1, 470, 460, 0, 0, .8)];
    act(() => game.result.current.setKeysRef({ current: emptyAIKeys() }));
    act(() => { vi.advanceTimersByTime(16); });
    expect(game.result.current.gameState.players[1]).toMatchObject({ health: 99, isFrozen: false, freezeGauge: roll < .25 ? 1 : 0 });
    game.unmount();
  });
  it('a basic snowball breaks freeze and then adds its guaranteed new stack', () => {
    vi.useFakeTimers(); vi.setSystemTime(10000); vi.spyOn(Math, 'random').mockReturnValue(.9);
    const game = renderHook(() => useGameEngine(CHARACTERS['ice-mage'], CHARACTERS.mage, 60, () => {}, 'multi', false, 1, 'wasteland'));
    const state = game.result.current.gameState;
    state.players[0].x = 100;
    Object.assign(state.players[1], { x: 450, y: 440, isFrozen: true, frozenDuration: 1000, freezeGauge: 4 });
    state.projectiles = [createProjectile('snowball', 1, 470, 460, 0, 0, 16)];
    act(() => game.result.current.setKeysRef({ current: emptyAIKeys() }));
    act(() => { vi.advanceTimersByTime(16); });
    expect(game.result.current.gameState.players[1]).toMatchObject({ health: 80, isFrozen: false, freezeGauge: 1 });
    game.unmount();
  });
  it('five stacks freeze on the next pre-movement update, with circular Blizzard duration', () => {
    const enemy = createInitialPlayer(1, CHARACTERS['ice-mage']);
    const zone = { ...createHazardZone('blizzard', 1, 100, 100, .32, 6000), createdAt: 10000 };
    for (const inside of [false, true]) {
      const target = { ...createInitialPlayer(2, CHARACTERS.mage), x: inside ? 280 : 100, y: inside ? 280 : 100, freezeGauge: 5 };
      stepPlayerCrowdControl(target, enemy, [zone], 10016, 16);
      expect(target).toMatchObject({ isFrozen: true, freezeGauge: 0, frozenDuration: inside ? 1500 : 1000 });
      stepPlayerCrowdControl(target, enemy, [], 12000, 1600);
      expect(target).toMatchObject({ isFrozen: false, frozenDuration: 0 });
    }
  });
  it('stack decay requires more than 4s without contact and more than 1.5s since decay', () => {
    const enemy = createInitialPlayer(1, CHARACTERS['ice-mage']);
    const target = { ...createInitialPlayer(2, CHARACTERS.mage), freezeGauge: 4, lastHitByIceMage: 10000, lastFreezeGaugeDecay: 12000 };
    stepPlayerCrowdControl(target, enemy, [], 14000, 16); expect(target.freezeGauge).toBe(4);
    stepPlayerCrowdControl(target, enemy, [], 14001, 16); expect(target.freezeGauge).toBe(3);
    stepPlayerCrowdControl(target, enemy, [], 15501, 16); expect(target.freezeGauge).toBe(3);
    stepPlayerCrowdControl(target, enemy, [], 15502, 16); expect(target.freezeGauge).toBe(2);
  });
  it('known volcano floor contact clears freeze before a later basic followup', () => {
    vi.useFakeTimers(); vi.setSystemTime(10000); vi.spyOn(Math, 'random').mockReturnValue(.9);
    const game = renderHook(() => useGameEngine(CHARACTERS['ice-mage'], CHARACTERS.mage, 60, () => {}, 'multi', false, 1, 'volcano'));
    const state = game.result.current.gameState;
    Object.assign(state.players[1], { x: 450, y: 440, isFrozen: true, frozenDuration: 1000 });
    act(() => game.result.current.setKeysRef({ current: emptyAIKeys() }));
    act(() => { vi.advanceTimersByTime(16); });
    expect(game.result.current.gameState.players[1].isFrozen).toBe(false);
    game.unmount();
  });
  it('Blizzard stacks are not universally blocked by damage invulnerability', () => {
    vi.useFakeTimers(); vi.setSystemTime(10000); vi.spyOn(Math, 'random').mockReturnValue(.05);
    const game = renderHook(() => useGameEngine(CHARACTERS['ice-mage'], CHARACTERS.reaper, 60, () => {}, 'multi', false, 1, 'wasteland'));
    const state = game.result.current.gameState, health = state.players[1].health;
    state.players[0].x = 100;
    Object.assign(state.players[1], {x:450,y:440,isInvulnerable:true,invulnerableDuration:1000,isFlying:true});
    state.hazardZones = [createHazardZone('blizzard',1,300,300,.32,6000)];
    act(() => game.result.current.setKeysRef({ current: emptyAIKeys() }));
    act(() => { vi.advanceTimersByTime(112); });
    expect(game.result.current.gameState.players[1]).toMatchObject({health,isInvulnerable:true,freezeGauge:1});
    game.unmount();
  });
});
