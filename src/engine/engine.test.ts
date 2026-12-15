// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { CHARACTERS } from '@/types/game';
import { EMPTY_INPUT } from './input';
import { createRound, type RoundConfig } from './round';
import { createMatch, scoreRound, initialMatchProgress } from './match';
import { createRealtimeClock } from './realtime';
import { runHeadlessMatch } from './headless';

const base: RoundConfig = { players: [CHARACTERS.gladiator, CHARACTERS.gladiator], roundTimeLimit: 1, seed: 731 };

describe('independent engine', () => {
  it.each([30, 60, 90, 0])('uses 30 seconds in overtime with a %s second regular round', roundTimeLimit => {
    const match = createMatch({ ...base, maxRounds: 1, roundTimeLimit });
    match.round.state.players.forEach(player => { player.health = 0; });
    expect(match.step(EMPTY_INPUT)).toEqual([{ type: 'roundEnded', winner: 'draw' }]);
    expect(match.step(EMPTY_INPUT)).toEqual([]);
    match.advanceRound();
    expect(match.round.state.roundTimeRemaining).toBe(30);
    for (let tick = 0; tick < 1799; tick++) expect(match.step(EMPTY_INPUT)).toEqual([]);
    expect(match.step(EMPTY_INPUT)).toEqual([
      { type: 'roundEnded', winner: 'draw' },
      { type: 'matchEnded', winner: 'draw' },
    ]);
    expect(match.step(EMPTY_INPUT)).toEqual([]);
  });

  it('replays a complete seeded match and reports an exhausted tick budget', () => {
    const config = { ...base, maxRounds: 3, gameMode: 'single' as const };
    const run = () => runHeadlessMatch(config, 2400,
      tick => ({ ...EMPTY_INPUT, d: tick % 120 < 40, f: tick % 120 < 60 }));
    const result = run();
    expect(result.complete).toBe(true);
    expect(run()).toEqual(result);
    expect(runHeadlessMatch({ ...config, roundTimeLimit: 0 }, 2)).toMatchObject({ complete: false, ticks: 2 });
  });

  it('retains the score across a tied series and counts the overtime winner once', () => {
    let progress = initialMatchProgress();
    for (const winner of [1, 2, 'draw', 2] as const) progress = scoreRound(progress, winner, 3);
    expect(progress).toEqual({ scores: [1, 2], roundsCompleted: 3, isOvertime: true, matchWinner: 2 });
    expect(scoreRound(progress, 2, 3)).toBe(progress);
  });

  it('freezes pending windows and scheduled combat events while paused', () => {
    const game = createRound(base);
    game.step({ ...EMPTY_INPUT, f: true });
    game.setPaused(true);
    const paused = game.state;
    for (let step = 0; step < 60; step++) expect(game.step(EMPTY_INPUT)).toBe(paused);
    game.setPaused(false);
    for (let step = 0; step < 13; step++) game.step(EMPTY_INPUT);
    expect(game.state.players[0].isAttacking).toBe(false);
    expect(game.tick).toBe(14);
  });

  it('produces identical state with steady and irregular short frames', () => {
    const replay = (frames: number[]) => {
      const game = createRound({ ...base, roundTimeLimit: 5 });
      const clock = createRealtimeClock(0);
      for (const time of frames) {
        const { ticks, pause } = clock.advance(time);
        expect(pause).toBe(false);
        for (let step = 0; step < ticks; step++) game.step({ ...EMPTY_INPUT, d: game.tick < 10 });
      }
      return game.state;
    };
    expect(replay([15, 33, 83, 116, 150, 200, 250, 500 - 1, 500])).toEqual(
      replay(Array.from({ length: 30 }, (_, i) => (i + 1) * 1000 / 60)));
    expect(createRealtimeClock(0, 250).advance(250)).toMatchObject({ pause: true, ticks: 0 });
  });
});
