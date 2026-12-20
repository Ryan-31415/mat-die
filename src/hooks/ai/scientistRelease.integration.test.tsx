import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { CHARACTERS } from '@/types/game';
import { createAISettings } from '@/types/ai';
import { useGameEngine } from '../useGameEngine';
import { emptyAIKeys } from './controller';
import { createDifficultyRuntime, createDifficultySession } from './difficulty';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it.each([-1, 1])('releases toward the opponent (side %i) through the single-player controls', side => {
  vi.useFakeTimers();
  vi.setSystemTime(9984);
  const settings = createAISettings('perfect');
  for (const trait of Object.values(settings.traits)) {
    trait.automatic = false;
    trait.value = 1;
  }
  const game = renderHook(() => useGameEngine(CHARACTERS.gladiator, CHARACTERS.scientist, 60, () => {},
    'single', false, 1, 'wasteland', undefined, true, settings));
  const state = game.result.current.gameState;
  const [opponent, scientist] = state.players;
  Object.assign(opponent, { x: 400 + side * 100, y: 440, mana: 0, lastGroundedTime: 10000 });
  Object.assign(scientist, { x: 400, y: 440, mana: 60, isChargingSkill: true,
    skillChargeStartTime: 8000, facingRight: side > 0, lastGroundedTime: 10000, attackCooldownRemaining: 600 });
  state.aiState.difficulty = createDifficultyRuntime(createDifficultySession(731));
  state.aiState.difficulty.keys.enter = true;
  act(() => game.result.current.setKeysRef({ current: emptyAIKeys() }));
  let released = false;
  for (let i = 0; i < 15 && !released; i++) {
    act(() => vi.advanceTimersByTime(16));
    const next = game.result.current.gameState;
    const orb = next.projectiles.find(shot => shot.type === 'electric-orb' && shot.ownerId === 2);
    if (orb) {
      expect(Math.sign(orb.velocityX)).toBe(side);
      expect(next.players[1].mana).toBe(60 - CHARACTERS.scientist.skill.manaCost);
      released = true;
    }
  }
  expect(released).toBe(true);
  act(() => vi.advanceTimersByTime(240));
  expect(game.result.current.gameState.diagnostics!.actions[1].skill.hits).toBe(1);
});
