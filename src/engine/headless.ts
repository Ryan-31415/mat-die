import { createMatch } from './match';
import { EMPTY_INPUT, type KeyboardState } from './input';
import type { RoundConfig } from './round';

export function runHeadlessMatch(
  config: RoundConfig & { maxRounds: number },
  maxTicks: number,
  input: (tick: number) => KeyboardState = () => EMPTY_INPUT,
) {
  const match = createMatch(config);
  let ticks = 0;
  for (; ticks < maxTicks && match.progress.matchWinner === null; ticks++) {
    match.step(input(ticks));
    match.advanceRound();
  }
  return { ...match.progress, ticks, complete: match.progress.matchWinner !== null };
}
