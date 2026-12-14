import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { CHARACTERS, type CharacterType } from '@/types/game';
import { createHazardZone, createProjectile } from '@/types/projectile';
import { createAISettings } from '@/types/ai';
import { useGameEngine } from '../useGameEngine';
import { emptyAIKeys } from './controller';
import { createDifficultyRuntime, createDifficultySession } from './difficulty';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function match(enemy: CharacterType, direction: number, gap = 300, seconds = 60, proficiency = 100) {
  vi.useFakeTimers();
  vi.setSystemTime(9984);
  const settings = createAISettings('perfect');
  settings.parameters.character = proficiency;
  for (const trait of Object.values(settings.traits)) {
    trait.automatic = false;
    trait.value = 1;
  }
  const game = renderHook(() => useGameEngine(CHARACTERS[enemy], CHARACTERS.ninja, seconds, () => {},
    'single', false, 1, 'wasteland', undefined, true, settings));
  const state = game.result.current.gameState;
  const [opponent, ninja] = state.players;
  Object.assign(opponent, { x: 400 + direction * gap, y: 440, mana: 0, lastGroundedTime: 9984 });
  Object.assign(ninja, { x: 400, y: 440, mana: 75, facingRight: direction > 0, lastGroundedTime: 9984 });
  state.aiState.difficulty = createDifficultyRuntime(createDifficultySession(731));
  act(() => game.result.current.setKeysRef({ current: emptyAIKeys() }));
  return { opponent, ninja, game, tick: (ms = 16) => act(() => vi.advanceTimersByTime(ms)) };
}

it.each([-1, 1])('walks toward a ready mirror without spending dash (direction %i)', direction => {
  const { game, opponent, tick } = match('ninja', direction);
  tick(160);
  const state = game.result.current.gameState;
  expect(state.diagnostics!.actions[1].skill.uses).toBe(0);
  expect(Math.abs(opponent.x - state.players[1].x)).toBeLessThan(300);
  expect(Math.abs(opponent.x - state.players[1].x)).toBeGreaterThan(190);
});

it('keeps its distance while the opposing Ninja has ultimate dodges', () => {
  const { game, opponent, tick } = match('ninja', 1);
  Object.assign(opponent, { isInvisible: true, invisibleDuration: 4000,
    dodgesRemaining: 2, speedBoost: 0.5, damageBoost: 0.3, attackCooldownRemaining: 500 });
  tick(500);
  const state = game.result.current.gameState;
  expect(state.diagnostics!.actions[1].skill.uses).toBe(0);
  expect(state.diagnostics!.actions[1].attack.uses).toBe(0);
});

it('dashes into a recovering Ninja and can finish on a later callback', () => {
  const { game, opponent, tick } = match('ninja', 1);
  Object.assign(opponent, { health: 6, attackCooldownRemaining: 500, skillCooldownRemaining: 500 });
  tick();
  expect(game.result.current.gameState.diagnostics!.actions[1].skill.uses).toBe(1);
  expect(game.result.current.gameState.diagnostics!.actions[1].attack.uses).toBe(0);
  tick(48);
  expect(game.result.current.gameState.roundWinner).toBe(2);
});

it('keeps a dash entry against a ranged opponent', () => {
  const { game, tick } = match('archer', 1);
  tick();
  expect(game.result.current.gameState.diagnostics!.actions[1].skill.uses).toBe(1);
});

it('can retreat from an incoming projectile with a defensive dash', () => {
  const { game, ninja, tick } = match('archer', 1, 100);
  ninja.health = 20;
  game.result.current.gameState.projectiles.push(createProjectile(
    'arrow', 1, 500, 460, -1000, 0, 20, { now: 9984, random: () => 0.5 },
  ));
  tick();
  const state = game.result.current.gameState;
  expect(state.diagnostics!.actions[1].skill.uses).toBe(1);
  expect(state.players[1].x).toBeLessThan(160);
  expect(state.players[1].health).toBe(20);
});

it('does not spend an entry dash while protecting a late lead', () => {
  const { game, opponent, tick } = match('archer', 1, 300, 8);
  opponent.health = 55;
  tick(160);
  expect(game.result.current.gameState.diagnostics!.actions[1].skill.uses).toBe(0);
});

it('waits outside a ready mirror’s reach and steps in once it can strike first', () => {
  const { game, tick } = match('ninja', 1, 122);
  tick(160);
  const state = game.result.current.gameState;
  expect(state.players[0].x - state.players[1].x).toBeGreaterThan(CHARACTERS.ninja.attackRange);
  expect(state.diagnostics!.actions[1].attack.uses).toBe(0);
  state.players[0].attackCooldownRemaining = 650;
  tick(220);
  expect(game.result.current.gameState.diagnostics!.actions[1].attack.hits).toBeGreaterThan(0);
});

it('rejects a punish dash that would land in a hostile zone', () => {
  const { game, opponent, tick } = match('ninja', 1);
  opponent.attackCooldownRemaining = 500;
  game.result.current.gameState.hazardZones.push(createHazardZone(
    'toxic-pool', 1, 640, 400, 10, 5000, { now: 9984, random: () => 0.5 },
  ));
  tick();
  expect(game.result.current.gameState.diagnostics!.actions[1].skill.uses).toBe(0);
});

it('keeps ordinary footwork below the advanced tactic threshold', () => {
  const { game, tick } = match('ninja', 1, 122, 60, 60);
  tick(320);
  const state = game.result.current.gameState;
  expect(state.diagnostics!.actions[1].attack.hits).toBeGreaterThan(0);
  expect(state.diagnostics!.actions[1].skill.uses).toBe(0);
});
