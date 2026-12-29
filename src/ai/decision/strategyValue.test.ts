import { selectGoal } from '@/ai/navigation/navigation';
import { prepareAIFrame } from '@/ai/observation/world';
import { describe, expect, it } from 'vitest';
import { combatStrategyValue, drawPreference } from './strategyValue';
import { createMatch } from '@/engine/match';
import { EMPTY_INPUT } from '@/engine/input';
import { CHARACTERS } from '@/types/game';
import type { AIWorld } from '@/ai/observation/world';

describe('combat strategy and public score', () => {
  it('values a final-round draw according to the actual match outcome', () => {
    const context = { scores: [1, 0] as const, roundsCompleted: 2, maxRounds: 3, isOvertime: false };
    expect(drawPreference(context, 1)).toBe(1);
    expect(drawPreference(context, 2)).toBe(-1);
    expect(drawPreference({ ...context, roundsCompleted: 1 }, 1)).toBe(0);
    expect(drawPreference({ ...context, isOvertime: true }, 1)).toBe(0);
    expect(drawPreference({ ...context, scores: [1, 1] }, 1)).toBe(0);
  });

  it('delivers the same public score to both seats and clears it on rematch', () => {
    const seen: Array<AIWorld['matchContext']> = [];
    const controller = (world: AIWorld) => {
      seen.push(world.matchContext);
      return EMPTY_INPUT;
    };
    const match = createMatch({
      players: [CHARACTERS.gladiator, CHARACTERS.gladiator], maxRounds: 3,
      roundTimeLimit: 60, seed: 714, runtime: { controllers: { 1: controller, 2: controller } },
    });
    match.round.state.players[1].health = 0;
    match.step(EMPTY_INPUT);
    match.advanceRound();
    match.step(EMPTY_INPUT);
    expect(seen.slice(-2).map(c => c?.scores)).toEqual([[1, 0], [1, 0]]);
    match.rematch();
    match.step(EMPTY_INPUT);
    expect(seen.slice(-2).map(c => c?.scores)).toEqual([[0, 0], [0, 0]]);
  });

  it('suppresses clock pressure in unlimited rounds and with unknown opponent health', () => {
    const match = createMatch({
      players: [CHARACTERS.gladiator, CHARACTERS.gladiator], maxRounds: 1,
      roundTimeLimit: 0, seed: 714,
    });
    const [self, opponent] = match.round.state.players;
    opponent.health *= 0.5;
    const world = { ...match.round.state, mapId: 'default', deltaTime: 1000 / 60, roundTimeRemaining: 1 } as AIWorld;
    expect(combatStrategyValue(world, self, opponent).hold).toBe(0);
    expect(combatStrategyValue({ ...world, hasTimeLimit: true }, self, opponent).hold).toBeGreaterThan(0);
    const masked: AIWorld['knowledge'] = {
      observerId: 1, health: 'unknown', effects: 'unknown', timers: 'unknown',
      mana: 'unknown', attack: 'unknown', skill: 'unknown',
    };
    expect(combatStrategyValue({ ...world, hasTimeLimit: true, knowledge: masked }, self, opponent).hold).toBe(0);
  });
});

it('stages a ready low-health melee fighter without sacrificing a clock lead', () => {
  const match = createMatch({ players: [CHARACTERS.ninja, CHARACTERS.ninja], maxRounds: 1,
    roundTimeLimit: 60, seed: 714 });
  const [self, opponent] = match.round.state.players;
  Object.assign(self, { x: 100, y: 440, health: 19, mana: 100 });
  Object.assign(opponent, { x: 410, y: 440, health: 19, mana: 100 });
  const goal = (roundTimeRemaining: number) => selectGoal(self, opponent, prepareAIFrame({
    ...match.round.state, mapId: 'wasteland', deltaTime: 1000 / 60, roundTimeRemaining,
  }));
  expect(goal(40).strategy).toBe('approach');
  opponent.health = 10;
  expect(goal(2).strategy).toBe('kite');
});
