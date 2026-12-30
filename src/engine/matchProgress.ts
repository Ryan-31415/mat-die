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

/** Public score at the start of the current round. */
export interface PublicMatchContext {
  readonly scores: readonly [number, number];
  readonly roundsCompleted: number;
  readonly isOvertime: boolean;
  readonly maxRounds: number;
}
