import { mkdirSync, writeFileSync } from 'node:fs';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { CHARACTERS, type CharacterType } from '@/types/game';
import { AI_PRESET_IDS, createAISettings, NEUTRAL_AI_TRAITS } from '@/types/ai';
import { createHazardZone, createProjectile, mageFireballLaunch } from '@/types/projectile';
import { loadFrozenAI, type FrozenAIAPI } from '@/test/aiBaseline';
import { cpuScene } from '@/test/aiCpuScenes';
import { useGameEngine } from '../useGameEngine';
import { chooseCombat } from './combat';
import { decideAI, emptyAIKeys } from './controller';
import { createDifficultyRuntime, createDifficultySession, stepDifficulty } from './difficulty';
import { createOpponentModel } from './learning';
import { mageSkillOutcome } from './mage';
import { prepareAIFrame, type AIWorld } from './world';
import { createPerceptionMemory, perceiveWorld } from './perception';

function assertCombat(api: FrozenAIAPI): asserts api is FrozenAIAPI & { chooseCombat: typeof chooseCombat } {
  if (typeof Reflect.get(api, 'chooseCombat') !== 'function') throw new Error('Missing frozen combat export');
}
const before = loadFrozenAI('docs/stage4-b/A.cjs').api;
assertCombat(before);
const reports: unknown[] = [];
afterAll(() => {
  mkdirSync('docs/stage4-b', { recursive: true });
  writeFileSync('docs/stage4-b/fixed-scenes.json', JSON.stringify(reports, null, 2) + '\n');
});
afterEach(() => { cleanup(); vi.clearAllTimers(); vi.useRealTimers(); vi.restoreAllMocks(); });
const action = { direction: -1 as const, jump: false, drop: false };
function scene(): AIWorld {
  const world = cpuScene(0, 'mage', 'wasteland');
  Object.assign(world.players[0], { x: 400, y: 440, isGrounded: true });
  Object.assign(world.players[1], { x: 150, y: 440, mana: 60, attackCooldownRemaining: 2000 });
  return world;
}
const fixtures = [
  { name: 'stationary', vx: 0, skill: true },
  { name: 'walking right: missed body, useful low pool', vx: 100, skill: true },
  { name: 'walking left: missed body, useful low pool', vx: -100, skill: true },
  { name: 'fast retreat: leaves both body and pool', vx: 350, skill: false },
  { name: 'jumping above the boundary pool', vx: 250, y: 220, vy: -160, skill: false },
  { name: 'falling', vx: 100, y: 200, vy: 300 },
  { name: 'different platform heights', vx: 250, y: 210, skill: false, map: 'default' as const },
  { name: 'already covered by own fire', vx: 100, covered: true, skill: false },
  { name: 'high jungle vine blocks both effects', vx: 100, vineY: 200, skill: false },
  { name: 'low jungle vine: removal is not a direct hit', vx: 100, vineY: 410, skill: true },
  { name: 'volcano landing remains a movement decision', vx: 100, map: 'volcano' as const },
  { name: 'graveyard lightning and soul', vx: 100, map: 'graveyard' as const },
  { name: 'insufficient mana', vx: 100, mana: 39, skill: false },
  { name: 'cooldown', vx: 100, cooldown: 100, skill: false },
  { name: 'silenced', vx: 100, silenced: true, skill: false },
  { name: 'caster stunned', vx: 100, selfStunned: true, skill: false },
  { name: 'caster frozen', vx: 100, selfFrozen: true, skill: false },
  { name: 'frozen', vx: 0, frozen: true, skill: true },
  { name: 'rooted', vx: 0, rooted: true, skill: true },
  { name: 'invulnerable opponent', vx: 100, invulnerable: true, skill: false },
  { name: 'evading opponent', vx: 100, evading: true, skill: false },
  { name: 'ultimate already active', vx: 100, buff: true, skill: true },
  { name: 'ultimate activation retains priority', vx: 100, mana: 100, skill: false },
];

describe('one current-rule Mage candidate', () => {
  it.each(fixtures)('$name', fixture => {
    const world = scene();
    if ('map' in fixture && fixture.map) { const other = cpuScene(0, 'mage', fixture.map); world.mapId = other.mapId; world.platforms = other.platforms; }
    const enemy = world.players[0], self = world.players[1];
    Object.assign(enemy, { y: 'y' in fixture ? fixture.y : 440, velocityX: fixture.vx,
      isFrozen: 'frozen' in fixture, rootDuration: 'rooted' in fixture ? 1000 : 0,
      isInvulnerable: 'invulnerable' in fixture, isEvading: 'evading' in fixture });
    Object.assign(self, { mana: 'mana' in fixture ? fixture.mana : 60, skillCooldownRemaining: 'cooldown' in fixture ? fixture.cooldown : 0,
      isSilenced: 'silenced' in fixture, mageUltimateDuration: 'buff' in fixture ? 3000 : 0, damageBoost: 'buff' in fixture ? .3 : 0 });
    Object.assign(self, { isStunned: 'selfStunned' in fixture, stunDuration: 'selfStunned' in fixture ? 1000 : 0,
      isFrozen: 'selfFrozen' in fixture, frozenDuration: 'selfFrozen' in fixture ? 1000 : 0 });
    if ('covered' in fixture) world.hazardZones = [{ ...createHazardZone('fire-pool', 2, 300, 400, 1, 4000), createdAt: world.now }];
    if ('vineY' in fixture) {
      world.mapId = 'jungle'; world.vineShields = [{ id: 'observed-vine', x: 390, y: fixture.vineY!, width: 40, height: 20, hp: 1, createdAt: world.now, duration: 5000 }];
    }
    if (world.mapId === 'graveyard') {
      world.lightningStrikes = [{ x: 420, warningStart: 9500, struck: false }];
      world.soulZones = [{ id: 'soul', x: 350, y: 400, width: 100, height: 80, createdAt: world.now, duration: 5000 }];
    }
    const snapshot = structuredClone(world), parameters = createAISettings('perfect').parameters;
    const targetAt = (time: number) => ({ x: enemy.x + fixture.vx * time, y: enemy.y + ('vy' in fixture ? fixture.vy! * time : 0) });
    const frame = prepareAIFrame(world, { forecasts: parameters.forecasts, random: () => .5 });
    const randomA = vi.fn(() => .5), randomB = vi.fn(() => .5);
    const a = before.chooseCombat(frame, self, enemy, createOpponentModel(), action, true, false, 'pressure', targetAt, false,
      { parameters, traits: NEUTRAL_AI_TRAITS, random: randomA });
    const b = chooseCombat(frame, self, enemy, createOpponentModel(), action, true, false, 'pressure', targetAt, false,
      { parameters, traits: NEUTRAL_AI_TRAITS, random: randomB });
    const effect = mageSkillOutcome(frame, self, enemy, targetAt);
    if ('skill' in fixture) expect(b.skill).toBe(fixture.skill);
    expect(b.action).toEqual(a.action); expect(b.attack).toBe(a.attack); expect(b.ultimate).toBe(a.ultimate);
    expect(randomB.mock.calls.length).toBe(randomA.mock.calls.length);
    expect(world).toEqual(snapshot);
    const runtimeA = before.decideAI(frame, self, createOpponentModel(), undefined, { parameters, traits: NEUTRAL_AI_TRAITS, random: () => .5 });
    const runtimeB = decideAI(frame, self, createOpponentModel(), undefined, { parameters, traits: NEUTRAL_AI_TRAITS, random: () => .5 });
    for (const key of ['a', 'd', 'w', 's', 'arrowLeft', 'arrowRight', 'arrowUp', 'arrowDown'] as const)
      expect(runtimeB.keys[key]).toBe(runtimeA.keys[key]);
    reports.push({ scene: fixture.name, mana: self.mana, cooldown: self.skillCooldownRemaining, effect,
      A: { skill: a.skill, attack: a.attack, ultimate: a.ultimate, action: a.action, randomDraws: randomA.mock.calls.length, memory: runtimeA.memory },
      B: { skill: b.skill, attack: b.attack, ultimate: b.ultimate, action: b.action, randomDraws: randomB.mock.calls.length, memory: runtimeB.memory },
      changedBecause: a.skill === b.skill ? 'same admission' : 'missed body; at least two consecutive uncovered forecast pool contacts' });
  });
  it('does not forecast past any permitted horizon, or draw RNG in effect prediction', () => {
    const world = scene(), settings = createAISettings('perfect');
    settings.parameters.forecasts.environment.horizonMs = 200;
    const target = vi.fn((time: number) => ({ x: 400 + time * 100, y: 440 }));
    const frame = prepareAIFrame(world, { forecasts: settings.parameters.forecasts, random: () => .5 });
    const random = vi.spyOn(Math, 'random');
    expect(mageSkillOutcome(frame, world.players[1], world.players[0], target).pool).toBeUndefined();
    expect(Math.max(...target.mock.calls.map(call => call[0]))).toBeLessThanOrEqual(.2 + 1e-9);
    expect(random).not.toHaveBeenCalled();
  });
  it('retains recovery reserves, disabled prediction and low character understanding', () => {
    for (const constraint of ['recovery', 'prediction', 'understanding', 'personality'] as const) {
      const world = scene(), parameters = createAISettings('perfect').parameters;
      const traits = { ...NEUTRAL_AI_TRAITS, recovery: constraint === 'recovery' ? 2 : 1 };
      if (constraint === 'personality') { traits.skill = .5; world.players[1].mana = 90; }
      if (constraint === 'prediction') parameters.prediction = 0;
      if (constraint === 'understanding') parameters.character = 0;
      const decision = chooseCombat(prepareAIFrame(world), world.players[1], world.players[0], createOpponentModel(), action,
        true, false, 'pressure', t => ({ x: 400 + 100 * t, y: 440 }), false, { parameters, traits, random: () => .5 });
      expect(decision.skill).toBe(false);
    }
  });
  it('a shield contact creates no conditional pool', () => {
    const world = scene(); world.players[0].isShielding = true; world.players[0].facingRight = true;
    const outcome = mageSkillOutcome(prepareAIFrame(world), world.players[1], world.players[0], () => ({ x: 390, y: 440 }));
    expect(outcome.impact).toBe('shield'); expect(outcome.pool).toBeUndefined();
  });
  it('a hidden existing pool cannot change the effect forecast', () => {
    const world = scene(), parameters = createAISettings('perfect').parameters;
    parameters.information.hazards = false;
    const empty = structuredClone(world);
    world.hazardZones = [{ ...createHazardZone('fire-pool', 2, 300, 400, 1, 4000), createdAt: world.now }];
    const effects = [empty, world].map(raw => {
      const observed = perceiveWorld(raw, parameters, createPerceptionMemory(), raw.now, () => .5, 2).world;
      return mageSkillOutcome(prepareAIFrame(observed), observed.players[1], observed.players[0], t => ({ x: 400 + 100 * t, y: 440 }));
    });
    expect(effects[1]).toEqual(effects[0]);
  });
});

describe('current engine fixed projectile contacts', () => {
  it('a newly created fire pool waits for its first 100ms damage tick', () => {
    vi.useFakeTimers(); vi.setSystemTime(10000); vi.spyOn(Math, 'random').mockReturnValue(.3);
    const game = renderHook(() => useGameEngine(CHARACTERS.mage, CHARACTERS.mage, 60, () => {}, 'multi', false, 1, 'wasteland'));
    const state = game.result.current.gameState;
    Object.assign(state.players[0], { x: 400, y: 440, rootDuration: 10000 }); state.players[1].x = 100;
    state.hazardZones = [createHazardZone('fire-pool', 2, 300, 400, .945, 4000)];
    act(() => game.result.current.setKeysRef({ current: emptyAIKeys() }));
    act(() => { vi.advanceTimersByTime(96); });
    expect(game.result.current.gameState.players[0].health).toBe(100);
    act(() => { vi.advanceTimersByTime(16); });
    expect(game.result.current.gameState.players[0].health).toBeCloseTo(99.055);
    game.unmount();
  });
  it.each(['target', 'vine', 'boundary'] as const)('%s generates the actual pool, not a platform pool or explosion-radius hit', kind => {
    vi.useFakeTimers(); vi.setSystemTime(10000); vi.spyOn(Math, 'random').mockReturnValue(.3);
    const world = scene();
    world.deltaTime = 16;
    world.mapId = kind === 'vine' ? 'jungle' : 'default';
    const game = renderHook(() => useGameEngine(CHARACTERS.mage, CHARACTERS.mage, 60, () => {}, 'multi', false, 1, world.mapId));
    const state = game.result.current.gameState;
    Object.assign(state.players[0], { x: kind === 'target' ? 400 : 500, y: 440, rootDuration: 10000 });
    state.players[1].x = 100;
    if (kind === 'vine') state.vineShields = [{ id: 'vine', x: 390, y: 200, width: 40, height: 20, hp: 1, createdAt: 10000, duration: 5000 }];
    const spawn = mageFireballLaunch({ x: 400 }, CHARACTERS.mage.attackDamage);
    state.projectiles = [createProjectile(spawn.type, 2, spawn.x, spawn.y, spawn.velocityX, spawn.velocityY, spawn.damage)];
    world.platforms = state.platforms; world.vineShields = state.vineShields;
    const targetAt = () => ({ x: state.players[0].x, y: 440 });
    const expected = mageSkillOutcome(prepareAIFrame(world), world.players[1], world.players[0], targetAt);
    act(() => game.result.current.setKeysRef({ current: emptyAIKeys() }));
    act(() => { vi.advanceTimersByTime(700); });
    const pools = game.result.current.gameState.hazardZones.filter(zone => zone.type === 'fire-pool');
    expect(pools).toHaveLength(1); expect(expected.impact).toBe(kind); expect(expected.pool).toBeDefined();
    const pool = pools[0];
    expect(pool).toMatchObject({ x: expected.pool!.x, width: 235, height: 235, duration: 4000, damage: spawn.damage * .03 });
    // Future callback quantization is uncertain; a boundary exit can shift by one forecast step.
    expect(Math.abs(pool.y - expected.pool!.y)).toBeLessThanOrEqual(spawn.velocityY / 60 + 1e-6);
    if (kind === 'target') expect(game.result.current.gameState.projectiles.filter(shot => shot.type === 'meteor')).toHaveLength(5);
    if (kind === 'vine') expect(game.result.current.gameState.vineShields[0].destroyedAt).toBeDefined();
    game.unmount();
  });
});

describe('same-rule runtime preservation', () => {
  it('preserves nine other characters and Mage with skill unavailable: keys, memory, session RNG', () => {
    let other = 0, mage = 0;
    for (const character of Object.keys(CHARACTERS) as CharacterType[])
      for (const map of ['default', 'wasteland', 'graveyard', 'jungle', 'volcano'] as const)
        for (const preset of AI_PRESET_IDS) for (const variant of [0, 1]) {
          const world = cpuScene(variant ? 6 : 0, character, map, variant), settings = createAISettings(preset);
          if (character === 'mage') world.players[1].mana = 0;
          let a = before.createDifficultyRuntime(before.createDifficultySession(731));
          let b = createDifficultyRuntime(createDifficultySession(731));
          for (const offset of [0, 500, 1000]) {
            const observation = { ...world, now: world.now + offset, deltaTime: offset ? 500 : world.deltaTime };
            a = before.stepDifficulty(observation, settings, a); b = stepDifficulty(observation, settings, b);
            expect(b, `${character}/${map}/${preset}/${variant}/${offset}`).toEqual(a);
            if (character === 'mage') mage++; else other++;
          }
        }
    expect(other).toBe(1350); expect(mage).toBe(150);
  }, 60000);
});
