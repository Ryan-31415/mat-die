import { describe, expect, it } from 'vitest';
import { compareScores } from './scoreComparison.mjs';

const game = (block: number, winner: number | 'draw', map = 'default') => ({
  block, map, winner, group: 'nonmirror', candidateSide: 1,
  p1: { character: 'hunter' }, p2: { character: 'mage' },
});

describe('paired score comparison', () => {
  it('weights scores by games and separates the paired change from the absolute lower bound', () => {
    const rows = [game(0, 1), game(0, 1), game(0, 1), game(1, 'draw')];
    const result = compareScores(rows, row => game(row.block, 2), 13, 1000, true)!;
    expect(result.blocks).toBe(2);
    expect(result.scoreRate).toBe(0.875);
    expect(result.absoluteLower95).toBe(0.5);
    const againstWins = compareScores(rows, row => game(row.block, 1), 13, 1000, true)!;
    expect(againstWins.delta).toBe(-0.125);
    expect(againstWins.lower95).toBe(-0.5);
    expect(againstWins.absoluteLower95).toBe(result.absoluteLower95);
  });

  it('counts draws in mirrors and does not infer precision from singleton strata', () => {
    const rows = [game(0, 'draw'), game(1, 1, 'jungle')].map(r => ({ ...r, group: 'mirror', p2: r.p1 }));
    const result = compareScores(rows, () => { throw Error('No paired seat'); }, 19, 100, true)!;
    expect(result.scoreRate).toBe(0.75);
    expect(result.adjustedScoreRate).toBe(0.75);
    expect(result.interval95).toBeNull();
    expect(result.absoluteLower95).toBeUndefined();
  });
});
