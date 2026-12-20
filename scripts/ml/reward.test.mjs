import assert from 'node:assert/strict';
import test from 'node:test';
import { matchBonuses } from './train.mjs';

test('bounds per-match rewards without rewarding overridden or match-ending decisions twice', () => {
  const observations = [
    { tick: 10, strategy: [1, 0, 0], applied: true },
    { tick: 15, strategy: [1, 0, 0], applied: false },
  ];
  const game = { side: 1, recordings: [
    { round: 1, end: 'round', winner: 1, observations },
    { round: 2, end: 'match', winner: 2, observations },
  ], auxiliary: { '2/10': { damage: -1 }, '1/15': { damage: 100 } } };
  assert.deepEqual([...matchBonuses(game, ['round', 'damage'], 0)], []);
  for (const cap of [0.05, 0.1, 0.2]) {
    assert.deepEqual([...matchBonuses(game, ['round', 'damage'], cap)], [
      ['1/10', cap / 2], ['2/10', -cap / 2],
    ]);
  }
});
