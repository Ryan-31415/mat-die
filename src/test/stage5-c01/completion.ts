/** Used by the synthetic engine adapter and the versioned future match runner.
 * The engine schedules onRoundEnd 500ms after recording its terminal state.
 */
export function confirmRoundEnd(winner: 1 | 2 | 'draw', calls: () => readonly (readonly unknown[])[], advance: (ms: number) => void) {
  advance(499);
  if (calls().length) throw Error('Round-end callback fired before 500ms');
  advance(1);
  if (calls().length !== 1 || calls()[0][0] !== winner) throw Error('Missing/duplicate/wrong engine completion callback');
  advance(600);
  if (calls().length !== 1) throw Error('Duplicate engine completion callback');
}
