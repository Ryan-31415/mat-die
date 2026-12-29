import { initialMatchProgress, scoreRound, type Winner } from './matchProgress';
export { initialMatchProgress, scoreRound, type MatchProgress, type Winner } from './matchProgress';
import { createRound, type RoundConfig } from './round';
import type { KeyboardState } from './input';

export const ROUND_RESULT_TICKS = 150;
export const MATCH_RESULT_TICKS = 30;

export type MatchEvent = { type: 'roundEnded' | 'matchEnded'; winner: Winner };
export function createMatch(config: RoundConfig & { maxRounds: number }) {
  let progress = initialMatchProgress();
  const publicProgress = () => ({
    scores: [...progress.scores] as [number, number], roundsCompleted: progress.roundsCompleted,
    isOvertime: progress.isOvertime, maxRounds: config.maxRounds,
  });
  const round = createRound({ ...config, matchContext: publicProgress() });
  let waiting = false;

  return {
    round,
    get progress() { return progress; },
    get waitingForRound() { return waiting; },
    snapshot() { return { ...structuredClone(progress), round: round.snapshot() }; },
    step(keys: KeyboardState): MatchEvent[] {
      if (waiting || progress.matchWinner !== null || round.state.isPaused) return [];
      const { roundWinner } = round.step(keys);
      if (roundWinner === null) return [];
      progress = scoreRound(progress, roundWinner, config.maxRounds);
      waiting = progress.matchWinner === null;
      const events: MatchEvent[] = [{ type: 'roundEnded', winner: roundWinner }];
      if (progress.matchWinner !== null) events.push({ type: 'matchEnded', winner: progress.matchWinner });
      return events;
    },
    advanceRound() {
      if (!waiting || round.state.isPaused) return;
      round.reset(progress.isOvertime, publicProgress());
      waiting = false;
    },
    rematch() {
      progress = initialMatchProgress();
      round.reset(false, publicProgress());
      waiting = false;
    },
  };
}
