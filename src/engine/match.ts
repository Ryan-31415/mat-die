import { createRound, type RoundConfig } from './round';
import type { KeyboardState } from './input';

export const ROUND_RESULT_TICKS = 150;
export const MATCH_RESULT_TICKS = 30;

export type Winner = 1 | 2 | 'draw';
export interface MatchProgress {
  scores: [number, number];
  roundsCompleted: number;
  isOvertime: boolean;
  matchWinner: Winner | null;
}

export function initialMatchProgress(): MatchProgress {
  return { scores: [0, 0], roundsCompleted: 0, isOvertime: false, matchWinner: null };
}

export function scoreRound(progress: MatchProgress, winner: Winner, maxRounds: number): MatchProgress {
  if (progress.matchWinner !== null) return progress;
  const scores: [number, number] = [...progress.scores];
  if (winner !== 'draw') scores[winner - 1]++;
  if (progress.isOvertime) return { ...progress, scores, matchWinner: winner };

  const roundsCompleted = progress.roundsCompleted + 1;
  if (winner !== 'draw' && scores[winner - 1] >= Math.ceil(maxRounds / 2)) {
    return { ...progress, scores, roundsCompleted, matchWinner: winner };
  }
  if (roundsCompleted < maxRounds) return { ...progress, scores, roundsCompleted };
  if (scores[0] === scores[1]) return { ...progress, scores, roundsCompleted, isOvertime: true };
  return { ...progress, scores, roundsCompleted, matchWinner: scores[0] > scores[1] ? 1 : 2 };
}

export type MatchEvent = { type: 'roundEnded' | 'matchEnded'; winner: Winner };
export function createMatch(config: RoundConfig & { maxRounds: number }) {
  const round = createRound(config);
  let progress = initialMatchProgress();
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
      round.reset(progress.isOvertime);
      waiting = false;
    },
    rematch() {
      progress = initialMatchProgress();
      round.reset(false);
      waiting = false;
    },
  };
}
