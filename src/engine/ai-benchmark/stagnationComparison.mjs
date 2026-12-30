import { seedFor } from './schedule.mjs';

const percentile = (values, quantile) => values.sort((a, b) => a - b)[Math.ceil(quantile * values.length) - 1];

function metrics(rows) {
  let elapsed = 0, total = 0, unstrategic = 0, unknown = 0, timeouts = 0;
  const longest = [], longestUnstrategic = [];
  for (const row of rows) {
    elapsed += row.simulatedMs;
    total += row.stagnation.stagnationMs;
    unstrategic += row.stagnation.nonStrategicMs;
    unknown += row.stagnation.unknownMs;
    timeouts += Number(row.termination === 'timeout');
    longest.push(row.stagnation.longestStagnationMs);
    longestUnstrategic.push(row.stagnation.longestNonStrategicMs);
  }
  return {
    overallRate: total / elapsed,
    nonStrategicRate: unstrategic / elapsed,
    combinedRate: (unstrategic + unknown) / elapsed,
    timeoutRate: timeouts / rows.length,
    longestP95Ms: percentile(longest, 0.95),
    longestNonStrategicP95Ms: percentile(longestUnstrategic, 0.95),
  };
}

function difference(before, after) {
  const base = metrics(before), current = metrics(after);
  return Object.fromEntries(Object.entries(current).map(([key, value]) => [key, value - base[key]]));
}

/** Recompute rates and quantiles from paired environment blocks. */
export function compareStagnation(rows, pairedBase, seed, samples) {
  if (!rows.length) return null;
  const blocks = [...Map.groupBy(rows, row => row.block).values()]
    .map(after => ({ before: after.map(pairedBase), after }));
  const delta = difference(rows.map(pairedBase), rows);
  if (blocks.length < 2) return { delta, upper95: null };
  const estimates = Object.fromEntries(Object.keys(delta).map(key => [key, []]));
  let draw = 0;
  for (let i = 0; i < samples; i++) {
    const before = [], after = [];
    for (let j = 0; j < blocks.length; j++) {
      const block = blocks[seedFor(seed, draw++, 9) % blocks.length];
      before.push(...block.before);
      after.push(...block.after);
    }
    for (const [key, value] of Object.entries(difference(before, after))) estimates[key].push(value);
  }
  return { delta, upper95: Object.fromEntries(Object.entries(estimates).map(([key, values]) => [key, percentile(values, 0.95)])) };
}
