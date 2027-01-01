import assert from 'node:assert/strict';
import { seedFor } from './schedule.mjs';

// Sample whole seed blocks (both seats and all their dependent ticks).
// Recompute the ratio of totals so the bound describes the same mean
// loss as the point estimate even for games of very different lengths.
export function compareForecastLoss(blocks, losses, seed, samples = 10_000) {
  const pairs = blocks.map(rows => {
    let candidate = 0, reference = 0, count = 0;
    for (const row of rows) {
      const pair = losses(row);
      if (!pair) continue;
      assert(pair.length === 2 && pair.every(x => Number.isFinite(x) && x >= 0));
      candidate += pair[0];
      reference += pair[1];
      count++;
    }
    return { candidate, reference, count };
  });
  const active = pairs.filter(x => x.count);
  if (!active.length) return null;
  const count = active.reduce((n, x) => n + x.count, 0);
  const before = active.reduce((n, x) => n + x.reference, 0);
  const after = active.reduce((n, x) => n + x.candidate, 0);
  const deltas = [], reductions = [];
  if (active.length >= 2) {
    for (let i = 0; i < samples; i++) {
      let n = 0, control = 0, trial = 0;
      for (let j = 0; j < pairs.length; j++) {
        const x = pairs[seedFor(seed, i * pairs.length + j, 3) % pairs.length];
        n += x.count;
        control += x.reference;
        trial += x.candidate;
      }
      if (n) deltas.push((trial - control) / n);
      if (control) reductions.push(1 - trial / control);
    }
  }
  const quantile = (values, index) => values.length === samples ? values.sort((a, b) => a - b)[index] : null;
  return { blocks: active.length, cases: count, delta: (after - before) / count,
    reduction: before ? 1 - after / before : null,
    deltaUpper95: quantile(deltas, Math.ceil(samples * 0.95) - 1),
    reductionLower95: quantile(reductions, Math.floor(samples * 0.05)) };
}
