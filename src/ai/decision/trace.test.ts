import { describe, expect, it } from 'vitest';
import { CHARACTERS, createInitialPlayer } from '@/types/game';
import { createAISettings } from '@/types/ai';
import { MAPS } from '@/types/map';
import { createDifficultyRuntime, createDifficultySession, stepDifficulty } from '@/ai/difficulty/difficulty';
import { createRound } from '@/engine/round';
import { EMPTY_INPUT } from '@/engine/input';
import type { AIWorld } from '@/ai/observation/world';

describe('optional decision evidence', () => {
  it.each(['easy', 'medium', 'hard', 'expert', 'perfect'] as const)('replays a matured %s decision and preserves hidden-field boundaries', tier => {
    for (const side of [1, 2] as const) {
      const fixture: AIWorld = {
        players: [{ ...createInitialPlayer(1, CHARACTERS.gladiator), x: 200, y: 440, mana: 60 },
          { ...createInitialPlayer(2, CHARACTERS.mage), x: 500, y: 440, mana: 60 }],
        now: 10000, deltaTime: 16, platforms: MAPS.wasteland.platforms, mapId: 'wasteland', isOvertime: false,
        roundTimeRemaining: 60, projectiles: [], hazardZones: [], attackHitboxes: [], sandstormActive: false,
        sandstormDirection: 'right', sandstormTimer: 0, lightningStrikes: [], soulZones: [], vineShields: [],
      };
      const settings = createAISettings(tier);
      settings.parameters.information = { ...settings.parameters.information, attackCooldowns: false };
      const [first, second] = fixture.players;
      const changed: AIWorld = { ...fixture, players: side === 1
        ? [first, { ...second, attackCooldownRemaining: 9999 }]
        : [{ ...first, attackCooldownRemaining: 9999 }, second] };
      let replayed = 0;
      const run = (source: AIWorld, collect: boolean) => {
        let state = createDifficultyRuntime(createDifficultySession(731));
        const events: unknown[] = [];
        for (let i = 0; i < 48; i++) {
          state = stepDifficulty({ ...source, now: source.now + i * source.deltaTime }, settings, state, side,
            undefined, undefined, undefined, collect ? (stage, event) => events.push({ stage, event }) : undefined,
            collect ? (replay, expected) => {
              replayed++;
              expect(replay()).toEqual(expected);
            } : undefined);
        }
        return { state, events };
      };
      const traced = run(fixture, true);
      expect(replayed).toBeGreaterThan(0);
      expect(traced.state).toEqual(run(fixture, false).state);
      expect(run(changed, true)).toEqual(traced);
      expect(traced.events).toEqual(expect.arrayContaining([expect.objectContaining({ stage: 'decision' })]));
    }
  });
});

it('captures a decision from a real seeded round and replays it after the round has advanced', () => {
  const settings = createAISettings('perfect');
  const isolated: Array<() => void> = [];
  let steps = 0;
  const game = createRound({
    players: [CHARACTERS.ninja, CHARACTERS.archer], gameMode: 'multi', mapId: 'wasteland',
    seed: 731, startTime: 10000, roundTimeLimit: 12,
    runtime: { controllers: { 2: {
      initial: () => createDifficultyRuntime(createDifficultySession(1931)),
      reset: previous => createDifficultyRuntime(previous.session),
      step(world, previous) {
        steps++;
        const state = stepDifficulty(world, settings, previous, 2, undefined, undefined, undefined, undefined,
          steps === 24 ? (replay, expected) => { isolated.push(() => expect(replay()).toEqual(expected)); } : undefined);
        return { state, keys: state.keys };
      },
    } } },
  });
  for (let tick = 0; tick < 48; tick++) game.step(EMPTY_INPUT);
  expect(isolated).toHaveLength(1);
  isolated[0]();
});
