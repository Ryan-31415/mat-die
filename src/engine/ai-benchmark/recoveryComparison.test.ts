import { describe, expect, it } from 'vitest';
import { compareRecovery } from './recoveryComparison.mjs';

function match(block: number, simulatedMs: number, repeatedHitEpisodes: number, improved: number) {
  return {
    block, map: 'default', simulatedMs, termination: 'ko',
    p1: { character: 'ninja' }, p2: { character: 'scientist' },
    stagnation: { stagnationMs: 0, nonStrategicMs: 0 },
    players: [
      { behavior: { recovery: { repeatedHitEpisodes, improved, expired: 1, interrupted: 0 } } },
      { behavior: { recovery: { repeatedHitEpisodes: 99, improved: 0, expired: 1, interrupted: 0 } } },
    ],
  };
}

describe('paired recovery statistics', () => {
  it('normalizes the selected fighter by exposure and uses completed trials', () => {
    const old = [match(0, 1_000, 2, 1), match(1, 1_000, 2, 1)];
    const next = [match(0, 2_000, 2, 0), match(1, 2_000, 2, 0)];
    const stats = compareRecovery(next, row => old[row.block], 19, 32, 'ninja')!;
    expect(stats.repeatedHit.relative).toBe(-0.5);
    expect(stats.repeatedHit.upper95).toBe(-0.5);
    expect(stats.recoverySuccess.difference).toBe(-0.5);
  });

  it('leaves relative change unscored when the baseline had no failures', () => {
    const rows = [match(0, 1_000, 0, 0), match(1, 1_000, 0, 0)];
    const stats = compareRecovery(rows, row => row, 19, 32, 'ninja')!;
    expect(stats.repeatedHit.relative).toBeNull();
    expect(stats.repeatedHit.upper95).toBeNull();
  });
});
