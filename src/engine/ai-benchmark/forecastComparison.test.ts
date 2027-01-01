import { describe, expect, it } from 'vitest';
import { compareForecastLoss } from './forecastComparison.mjs';

describe('paired forecast losses', () => {
  it('keeps the observation weights and resamples each block as a unit', () => {
    const blocks = [[[0, 2], [0, 2], [0, 2]], [[4, 2]]];
    const result = compareForecastLoss(blocks, row => row, 73, 256)!;
    expect(result).toEqual({ blocks: 2, cases: 4, delta: -1, reduction: 0.5, deltaUpper95: 2, reductionLower95: -1 });
    expect(compareForecastLoss(blocks, row => row, 73, 256)).toEqual(result);
  });

  it('does not report evidence for absent reference loss or an unsupported event', () => {
    expect(compareForecastLoss([[], []], row => row, 73)).toBeNull();
    const sparse = compareForecastLoss([[[1, 3]], []], row => row, 73)!;
    expect(sparse.deltaUpper95).toBeNull();
    expect(sparse.reductionLower95).toBeNull();
    const zero = compareForecastLoss([[[1, 0]], [[0, 0]]], row => row, 73, 256)!;
    expect(zero.reduction).toBeNull();
    expect(zero.reductionLower95).toBeNull();
  });
});
