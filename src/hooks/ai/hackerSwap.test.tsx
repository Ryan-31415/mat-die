import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHARACTERS, createInitialPlayer } from '@/types/game';
import { createAISettings, NEUTRAL_AI_TRAITS } from '@/types/ai';
import { MAPS } from '@/types/map';
import * as projectiles from '@/types/projectile';
import { createHackerSwapTrace, recordHackerSwapDecision, recordHackerSwapOutcome } from '@/test/stage5HackerDiagnostics';
import { useGameEngine } from '../useGameEngine';
import { chooseCombat, type HackerSwapDecision } from './combat';
import { decideAI, emptyAIKeys } from './controller';
import type { Point } from './navigation';
import { predictActionStart } from './actionStart';
import { createDifficultyRuntime, createDifficultySession, stepDifficulty } from './difficulty';
import { createOpponentModel } from './learning';
import { seededRandom } from './random';
import { prepareAIFrame, type AIWorld } from './world';

afterEach(() => { cleanup(); vi.clearAllTimers(); vi.useRealTimers(); vi.restoreAllMocks(); });
type ZoneState = 'enter' | 'exit' | 'inside' | 'outside';
function scene(side: 1 | 2, direction: -1 | 1, state: ZoneState = 'inside', dangerous = true): AIWorld {
  const mirror = (x: number, width = 40) => direction > 0 ? x : 800 - x - width;
  const self = { ...createInitialPlayer(side, CHARACTERS.hacker), x: mirror(200), y: 440,
    isGrounded: true, lastGroundedTime: 10000, facingRight: direction > 0, mana: 0 };
  const enemy = { ...createInitialPlayer(side === 1 ? 2 : 1, CHARACTERS.mage), x: mirror(450), y: 440,
    isGrounded: true, lastGroundedTime: 10000, mana: 0, attackCooldownRemaining: 5000, rootDuration: 5000 };
  const bounds = { enter: [242, 250], exit: [-48, 250], inside: [160, 250], outside: [-52, 250] }[state];
  const own = { ...projectiles.createHazardZone('packet-block-zone', side, mirror(bounds[0], bounds[1]), 400, 0, 5000),
    width: bounds[1], height: 100 };
  const hazardZones = [own];
  if (dangerous) hazardZones.push({ ...projectiles.createHazardZone('fire-pool', enemy.id, mirror(420, 120), 420, 10, 5000),
    width: 120, height: 80 });
  return { players: side === 1 ? [self, enemy] : [enemy, self], platforms: MAPS.wasteland.platforms,
    projectiles: [], attackHitboxes: [], hazardZones, now: 10000, deltaTime: 16, mapId: 'wasteland',
    roundTimeRemaining: 60, isOvertime: false, sandstormActive: false, sandstormDirection: 'right',
    sandstormTimer: 0, lightningStrikes: [], soulZones: [], vineShields: [] };
}
function combat(w: AIWorld, side: 1 | 2, direction: -1 | 1, targetAt: (time: number) => Point = () => w.players[side === 1 ? 1 : 0],
  parameters = createAISettings('perfect').parameters, instrument = true) {
  const self = w.players[side - 1], enemy = w.players[side === 1 ? 1 : 0];
  const rng = seededRandom(731), before = structuredClone(w), trace = createHackerSwapTrace();
  let diagnostic: HackerSwapDecision | undefined;
  const result = chooseCombat(prepareAIFrame(w, { forecasts: parameters.forecasts, random: rng.next }), self, enemy,
    createOpponentModel(), { direction, jump: false, drop: false }, true, false, 'pressure', targetAt, false,
    { parameters, traits: NEUTRAL_AI_TRAITS, random: rng.next }, undefined, instrument ? value => {
      diagnostic = value; recordHackerSwapDecision(trace, value);
    } : undefined);
  expect(w).toEqual(before);
  return { result, diagnostic, randomState: rng.state(), trace };
}
function tick(w: AIWorld, side: 1 | 2, direction: -1 | 1, attack: boolean, overrideKeys?: ReturnType<typeof emptyAIKeys>) {
  const self = w.players[side - 1];
  const rawDirection = self.isHacked ? -direction : direction;
  const keys = overrideKeys ?? { ...emptyAIKeys(), a: side === 1 && rawDirection < 0, d: side === 1 && rawDirection > 0,
    arrowLeft: side === 2 && rawDirection < 0, arrowRight: side === 2 && rawDirection > 0,
    f: side === 1 && attack, shift: side === 2 && attack };
  const game = renderHook(() => useGameEngine(w.players[0].character!, w.players[1].character!,
    60, () => {}, 'multi', false, 1, w.mapId, undefined, true));
  Object.assign(game.result.current.gameState, { players: [structuredClone(w.players[0]), structuredClone(w.players[1])],
    platforms: [...w.platforms], hazardZones: structuredClone(w.hazardZones),
    vineShields: structuredClone(w.vineShields), attackHitboxes: structuredClone(w.attackHitboxes) });
  act(() => game.result.current.setKeysRef({ current: keys }));
  act(() => { vi.advanceTimersByTime(16); });
  return game;
}

describe('Hacker launch and first-contact alignment', () => {
  for (const side of [1, 2] as const) for (const direction of [-1, 1] as const) {
    it.each(['enter', 'exit', 'inside', 'outside'] as const)(`P${side}/dir${direction}/%s uses post-movement overlap`, state => {
      vi.useFakeTimers(); vi.setSystemTime(9984); vi.spyOn(Math, 'random').mockReturnValue(.5);
      const w = scene(side, direction, state), { result, diagnostic } = combat(w, side, direction);
      const swapBefore = state === 'exit' || state === 'inside', swapAfter = state === 'enter' || state === 'inside';
      expect(diagnostic).toMatchObject({ swapBeforeMovement: swapBefore, swapAtLaunch: swapAfter,
        legacyAttack: !swapBefore, attackAfterGuard: !swapAfter, contact: { kind: 'enemy', swap: 'possible' } });
      expect(result.attack).toBe(!swapAfter);
      // Force the same legal attack to verify the engine's tag even if AI vetoed it.
      const game = tick(w, side, direction, true), actual = game.result.current.gameState;
      const shot = actual.projectiles.find(p => p.ownerId === side && p.type === 'hacker-missile');
      expect(shot).toMatchObject({ isSwapMissile: swapAfter, width: 24, height: 24, velocityX: direction * 840 });
      expect(shot!.x).toBeCloseTo(diagnostic!.launch.x + 8 + direction * 840 * .016, 8);
      expect(shot!.y).toBeCloseTo(diagnostic!.launch.y + 8, 8);
      expect(actual.players[side - 1].x).toBeCloseTo(diagnostic!.launch.x, 9);
    });

    it(`P${side}/dir${direction} keeps strict overlap at the launch boundary`, () => {
      vi.useFakeTimers(); vi.setSystemTime(10000);
      const w = scene(side, direction, 'outside');
      const start = predictActionStart(w, w.players[side - 1], { left: direction < 0, right: direction > 0, jump: false, down: false }, false);
      const own = w.hazardZones[0];
      w.hazardZones = [{ ...own, x: direction > 0 ? start.x + 40 : start.x - own.width }];
      const { result, diagnostic } = combat(w, side, direction);
      expect(diagnostic!.swapAtLaunch).toBe(false); expect(result.attack).toBe(true);
    });

    it.each(['vine', 'coil'] as const)(`P${side}/dir${direction}/%s allows a terminating blocker shot without a swap veto`, kind => {
      vi.useFakeTimers(); vi.setSystemTime(9984); vi.spyOn(Math, 'random').mockReturnValue(.5);
      const w = scene(side, direction), self = w.players[side - 1], enemy = w.players[side === 1 ? 1 : 0];
      const x = direction > 0 ? 330 : 800 - 330 - 30;
      if (kind === 'vine') { w.mapId = 'jungle'; w.vineShields = [{ id: 'blocker', x, y: 400, width: 30, height: 80, hp: 100, createdAt: 9500, duration: 5000 }]; }
      else w.hazardZones = [...w.hazardZones, { ...projectiles.createHazardZone('tesla-coil', enemy.id, x, 420, 1.4, 5000), isGrounded: true }];
      const { result, diagnostic } = combat(w, side, direction);
      expect(projectiles.projectilePierces({ type: 'hacker-missile' }, kind)).toBe(false);
      expect(diagnostic).toMatchObject({ legacyAttack: false, attackAfterGuard: true,
        contact: { kind, swap: 'none', piercing: false } });
      expect(result.attack).toBe(true); expect(self.character!.id).toBe('hacker');
      const game = tick(w, side, direction, result.attack);
      expect(game.result.current.gameState.projectiles.some(p => p.type === 'hacker-missile' && p.isSwapMissile)).toBe(true);
      act(() => game.result.current.setKeysRef({ current: emptyAIKeys() }));
      for (let i = 0; i < 24; i++) act(() => { vi.advanceTimersByTime(16); });
      expect(game.result.current.gameState.players[enemy.id - 1].x).toBe(enemy.x);
      expect(game.result.current.gameState.projectiles.some(p => p.type === 'hacker-missile')).toBe(false);
    });

    it(`P${side}/dir${direction} keeps a dangerous swap veto and confirms a safe swap in the engine`, () => {
      vi.useFakeTimers(); vi.setSystemTime(9984); vi.spyOn(Math, 'random').mockReturnValue(.5);
      const dangerous = combat(scene(side, direction), side, direction);
      expect(dangerous.result.attack).toBe(false);
      const w = scene(side, direction, 'inside', false), observed = combat(w, side, direction);
      expect(observed.result.attack).toBe(true);
      const game = tick(w, side, direction, observed.result.attack);
      const origin = game.result.current.gameState.players[side - 1].x;
      act(() => game.result.current.setKeysRef({ current: emptyAIKeys() }));
      for (let i = 0; i < 24; i++) act(() => { vi.advanceTimersByTime(16); });
      const state = game.result.current.gameState, enemyIndex = side === 1 ? 1 : 0;
      expect(state.players[side - 1].x).toBeCloseTo(w.players[enemyIndex].x, 5);
      expect(state.players[enemyIndex].health).toBeLessThan(w.players[enemyIndex].health);
      expect(state.players[enemyIndex].x).not.toBeCloseTo(w.players[enemyIndex].x, 0);
      expect(Math.abs(state.players[enemyIndex].x - origin)).toBeLessThan(100);
      recordHackerSwapOutcome(observed.trace, { swapMissile: true, swapped: true,
        damage: w.players[enemyIndex].health - state.players[enemyIndex].health });
      expect(observed.trace.actual.confirmedSwaps).toBe(1);
      expect(observed.trace.actual.hazardOutcomeUnknown).toBe(1);
    });
  }

  it('keeps conservative suppression for a synthetic penetrating first contact', () => {
    vi.useFakeTimers(); vi.setSystemTime(10000);
    const w = scene(2, 1); w.mapId = 'jungle';
    w.vineShields = [{ id: 'vine', x: 330, y: 400, width: 30, height: 80, hp: 100, createdAt: 9500, duration: 5000 }];
    // Current Hacker missiles do not pierce. This contract test guards a future rule change.
    vi.spyOn(projectiles, 'projectilePierces').mockReturnValue(true);
    const { result, diagnostic } = combat(w, 2, 1);
    expect(diagnostic!.contact).toMatchObject({ kind: 'vine', swap: 'uncertain', piercing: true });
    expect(result.attack).toBe(false);
  });

  it('does not use a target sample beyond the opponent prediction horizon to remove a veto', () => {
    vi.useFakeTimers(); vi.setSystemTime(10000);
    const w = scene(2, 1), parameters = createAISettings('perfect').parameters;
    parameters.forecasts.opponent.horizonMs = 50;
    const { result, diagnostic } = combat(w, 2, 1, undefined, parameters);
    expect(diagnostic!.contact!.swap).toBe('uncertain'); expect(result.attack).toBe(false);
  });

  it('keeps the conservative veto when a blocker lies beyond the environment prediction horizon', () => {
    vi.useFakeTimers(); vi.setSystemTime(10000);
    const w = scene(2, 1), parameters = createAISettings('perfect').parameters; w.mapId = 'jungle';
    w.vineShields = [{ id: 'unknown-vine', x: 330, y: 400, width: 30, height: 80, hp: 100, createdAt: 9500, duration: 5000 }];
    parameters.forecasts.environment.horizonMs = 20;
    const { result, diagnostic } = combat(w, 2, 1, undefined, parameters);
    expect(diagnostic!.contact).toMatchObject({ kind: 'vine', swap: 'uncertain' }); expect(result.attack).toBe(false);
  });

  it.each([-120, 0, 120])('reuses the actual target sample for a horizontally moving target (%i px/s)', velocity => {
    vi.useFakeTimers(); vi.setSystemTime(10000);
    const w = scene(2, 1, 'inside', false), enemy = w.players[0];
    const targetAt = (time: number) => ({ x: enemy.x + velocity * time, y: enemy.y });
    const { result, diagnostic } = combat(w, 2, 1, targetAt);
    expect(result.attack).toBe(true);
    expect(diagnostic!.contact).toMatchObject({ kind: 'enemy', swap: 'possible' });
    expect(diagnostic!.contact!.target).toMatchObject(targetAt(diagnostic!.contact!.forecastTimeMs / 1000));
  });

  it.each([-600, 600])('does not invent an airborne direct hit from vertical motion (%i px/s)', velocity => {
    vi.useFakeTimers(); vi.setSystemTime(10000);
    const w = scene(2, 1, 'inside', false), enemy = w.players[0];
    Object.assign(enemy, { y: 250, isGrounded: false, velocityY: velocity });
    const { result, diagnostic } = combat(w, 2, 1, time => ({ x: enemy.x, y: enemy.y + velocity * time }));
    if (result.attack) {
      expect(diagnostic!.contact!.kind).toBe('enemy');
      const y = diagnostic!.contact!.target!.y;
      expect(y + 40).toBeGreaterThanOrEqual(448); expect(y).toBeLessThanOrEqual(472);
    } else expect(diagnostic!.contact!.swap).not.toBe('possible');
  });

  it.each(['isInvulnerable', 'isEvading', 'isShielding'] as const)('preserves basic rejection against %s', defense => {
    vi.useFakeTimers(); vi.setSystemTime(10000);
    const w = scene(2, 1, 'inside', false);
    Object.assign(w.players[0], { [defense]: true, facingRight: false });
    const { result, diagnostic } = combat(w, 2, 1);
    expect(result.attack).toBe(false); expect(diagnostic!.guardReached).toBe(false);
  });

  it.each(['lightning', 'volcano', 'blizzard-inside', 'blizzard-corner', 'blizzard-tangent', 'blizzard-outside'] as const)('keeps existing %s swap risk rules', danger => {
    vi.useFakeTimers(); vi.setSystemTime(10000);
    const w = scene(2, 1, 'inside', false), enemy = w.players[0];
    if (danger === 'lightning') { w.mapId = 'graveyard'; w.lightningStrikes = [{ x: enemy.x + 20, warningStart: 10000, struck: false }]; }
    if (danger === 'volcano') w.mapId = 'volcano';
    if (danger.startsWith('blizzard')) {
      const boundary = danger === 'blizzard-tangent' || danger === 'blizzard-outside';
      const radius = projectiles.hazardProperties('blizzard').width / 2;
      w.hazardZones = [...w.hazardZones, { ...projectiles.createHazardZone('blizzard', enemy.id,
        boundary ? enemy.x + 40 + (danger === 'blizzard-outside' ? .001 : 0) : danger === 'blizzard-inside' ? enemy.x - 80 : enemy.x + 39,
        boundary ? 460 - radius : danger === 'blizzard-inside' ? 360 : 479, 1, 5000) }];
    }
    const { result } = combat(w, 2, 1);
    expect(result.attack).toBe(danger === 'blizzard-corner' || danger === 'blizzard-outside');
  });

  it('preserves the existing silence value instead of changing its weight', () => {
    vi.useFakeTimers(); vi.setSystemTime(10000);
    const w = scene(2, 1, 'inside', false), self = w.players[1], enemy = w.players[0];
    // An own packet zone contributes the existing 65 enemy-risk credit; a real
    // enemy packet zone costs 65, so silence value does not need a new weight.
    w.hazardZones = [...w.hazardZones, { ...projectiles.createHazardZone('packet-block-zone', enemy.id, enemy.x - 20, 400, 0, 5000), width: 100, height: 100 }];
    enemy.mana = 100;
    const active = combat(w, 2, 1).result.attack;
    enemy.isSilenced = true;
    const silenced = combat(w, 2, 1).result.attack;
    expect(active).toBe(true); expect(silenced).toBe(true); expect(self.mana).toBe(0);
  });

  it('labels the closer coil before a vine in the same sweep and verifies terminating contact in the engine', () => {
    vi.useFakeTimers(); vi.setSystemTime(9984); vi.spyOn(Math, 'random').mockReturnValue(.5);
    const w = scene(2, 1, 'inside', false); w.mapId = 'jungle';
    w.hazardZones = [...w.hazardZones, { ...projectiles.createHazardZone('tesla-coil', 1, 245, 420, 1.4, 5000), id: 'coil-first', isGrounded: true }];
    w.vineShields = [{ id: 'vine-second', x: 250, y: 400, width: 30, height: 80, hp: 100, createdAt: 9500, duration: 5000 }];
    const { diagnostic, result } = combat(w, 2, 1);
    expect(diagnostic!.contact).toMatchObject({ kind: 'coil', swap: 'none' });
    const game = tick(w, 2, 1, result.attack), state = game.result.current.gameState;
    expect(state.projectiles.some(p => p.type === 'hacker-missile')).toBe(false);
    expect(state.hazardZones.find(z => z.id === 'coil-first')!.health).toBeLessThan(175);
    expect(state.vineShields[0].hp).toBe(100);
  });

  it('preserves the engine body priority when body, vine and sword contact times tie', () => {
    vi.useFakeTimers(); vi.setSystemTime(9984); vi.spyOn(Math, 'random').mockReturnValue(.5);
    const w = scene(2, 1, 'inside', false); w.mapId = 'jungle'; w.players[0].x = 238;
    w.vineShields = [{ id: 'tie-vine', x: 238, y: 440, width: 40, height: 40, hp: 100, createdAt: 9500, duration: 5000 }];
    w.attackHitboxes = [projectiles.createAttackHitbox(1, 238, 440, 40, 40, 1, 1000, true)];
    const { diagnostic, result } = combat(w, 2, 1);
    expect(diagnostic!.contact!.kind).toBe('enemy');
    const game = tick(w, 2, 1, result.attack);
    expect(game.result.current.gameState.players[0].health).toBeLessThan(w.players[0].health);
    expect(game.result.current.gameState.vineShields[0].hp).toBe(100);
  });

  it('rejects an earlier sword reflection without assuming the later path cannot swap', () => {
    vi.useFakeTimers(); vi.setSystemTime(10000);
    const w = scene(2, 1, 'inside', false);
    w.attackHitboxes = [projectiles.createAttackHitbox(1, 300, 430, 40, 60, 1, 1000, true)];
    const { diagnostic, result } = combat(w, 2, 1);
    expect(diagnostic!.contact).toMatchObject({ kind: 'sword', swap: 'uncertain' }); expect(result.attack).toBe(false);
  });

  it('keeps diagnostics noninterfering through the final controller and an actual engine callback', () => {
    vi.useFakeTimers(); vi.setSystemTime(9984); vi.spyOn(Math, 'random').mockReturnValue(.5);
    const w = scene(2, 1, 'exit'), source = structuredClone(w), parameters = createAISettings('perfect').parameters;
    const run = (instrument: boolean) => {
      const rng = seededRandom(731), trace = createHackerSwapTrace();
      const result = decideAI(prepareAIFrame(w, { forecasts: parameters.forecasts, random: rng.next }), w.players[1],
        createOpponentModel(), undefined, { parameters, traits: NEUTRAL_AI_TRAITS, random: rng.next }, instrument ? value => {
          if (value.hackerSwap) recordHackerSwapDecision(trace, value.hackerSwap);
        } : undefined);
      const direction = result.keys.arrowLeft ? -1 : 1;
      const game = tick(w, 2, direction, result.keys.shift, result.keys);
      const state = structuredClone(game.result.current.gameState); game.unmount();
      return { result, state, randomState: rng.state() };
    };
    const off = run(false); vi.setSystemTime(9984); const on = run(true);
    expect(on).toEqual(off); expect(w).toEqual(source);
  });

  it.each([false, true])('respects zero prediction and inverted movement (hacked=%s)', hacked => {
    vi.useFakeTimers(); vi.setSystemTime(10000);
    const w = scene(2, 1, 'enter', false), parameters = createAISettings('perfect').parameters;
    Object.assign(w.players[1], { isHacked: hacked, hackedDuration: hacked ? 1000 : 0 });
    parameters.prediction = 0;
    for (const forecast of Object.values(parameters.forecasts)) forecast.horizonMs = 0;
    const { result, diagnostic } = combat(w, 2, 1, undefined, parameters);
    expect(diagnostic!.swapAtLaunch).toBe(true); expect(result.attack).toBe(false);
  });

  for (const side of [1, 2] as const) it.each([-1, 1] as const)(`P${side}/hacked dir%i keeps the same physical launch overlap in the engine`, direction => {
    vi.useFakeTimers(); vi.setSystemTime(9984); vi.spyOn(Math, 'random').mockReturnValue(.5);
    const w = scene(side, direction, 'enter', false);
    Object.assign(w.players[side - 1], { isHacked: true, hackedDuration: 1000 });
    const { result, diagnostic } = combat(w, side, direction);
    expect(diagnostic!.swapAtLaunch).toBe(true); expect(result.attack).toBe(true);
    const game = tick(w, side, direction, result.attack);
    expect(game.result.current.gameState.players[side - 1].x).toBeCloseTo(diagnostic!.launch.x, 8);
    expect(game.result.current.gameState.projectiles.some(p => p.type === 'hacker-missile' && p.isSwapMissile && Math.sign(p.velocityX) === direction)).toBe(true);
  });

  it.each(['shield', 'sword'] as const)('preserves the swap tag after actual %s reflection', defense => {
    vi.useFakeTimers(); vi.setSystemTime(9984); vi.spyOn(Math, 'random').mockReturnValue(.5);
    const w = scene(2, 1, 'inside', false);
    if (defense === 'shield') Object.assign(w.players[0], { character: CHARACTERS.gladiator, isShielding: true, facingRight: false, mana: 60 });
    else w.attackHitboxes = [projectiles.createAttackHitbox(1, 300, 430, 40, 60, 1, 1000, true)];
    const game = tick(w, 2, 1, true);
    // Keep a real defender's shield held; the attack itself is a forced legal
    // control, not a claim that AI would admit it.
    act(() => game.result.current.setKeysRef({ current: { ...emptyAIKeys(), g: defense === 'shield' } }));
    let reflected = false;
    for (let i = 0; i < (defense === 'shield' ? 19 : 7); i++) {
      act(() => { vi.advanceTimersByTime(16); });
      reflected ||= game.result.current.gameState.projectiles.some(p => p.type === 'hacker-missile' && p.ownerId === 1 && p.isSwapMissile === true);
    }
    expect(reflected).toBe(true);
  });

  it.each(['easy', 'medium', 'perfect'] as const)('%s diagnostics preserve inputs, memory and RNG through observation and input queues', preset => {
    vi.useFakeTimers(); vi.setSystemTime(10000);
    const w = scene(2, -1), settings = createAISettings(preset), trace = createHackerSwapTrace();
    w.deltaTime = 100;
    let a = createDifficultyRuntime(createDifficultySession(731)), b = createDifficultyRuntime(createDifficultySession(731));
    for (let step = 0; step < 8; step++) {
      w.now = 10000 + step * 100;
      a = stepDifficulty(w, settings, a);
      b = stepDifficulty(w, settings, b, 2, position => { if (position.hackerSwap) recordHackerSwapDecision(trace, position.hackerSwap); });
      expect(b).toEqual(a);
    }
    expect(trace.observations).toBeGreaterThan(0);
  });
});
