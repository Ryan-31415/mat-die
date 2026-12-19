// Optional AI timing instrumentation used only by the headless benchmark.
// Histogram buckets are mergeable across matches without keeping per-tick samples.
export const AI_TIMING_PHASES = Object.freeze(['step', 'perception', 'learning', 'frame', 'decision', 'input']);
export const AI_INTERNAL_TIMING_PHASES = Object.freeze([
  'goal', 'opponentForecast', 'movementSelection', 'combatSelection', 'combatCoupling', 'finalization',
  'candidateEvaluation', 'candidateMotion', 'candidateThreat', 'candidateProjectile', 'candidateBenefit',
]);
export const AI_TIMING_HISTOGRAM_PHASES = Object.freeze(['step', 'decision', ...AI_INTERNAL_TIMING_PHASES]);
export const AI_TIMING_BUCKET_UPPER_MS = Object.freeze(
  Array.from({ length: 64 }, (_, index) => 0.002 * 1.25 ** index),
);

function bucketIndex(durationMs) {
  let low = 0;
  let high = AI_TIMING_BUCKET_UPPER_MS.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (durationMs <= AI_TIMING_BUCKET_UPPER_MS[middle]) high = middle;
    else low = middle + 1;
  }
  return low; // Overflow bucket; an unbounded percentile is reported as null.
}

function percentileUpperMs(histogram, count, fraction) {
  if (!count) return null;
  const target = Math.ceil(count * fraction);
  let total = 0;
  for (let index = 0; index < histogram.length; index++) {
    total += histogram[index];
    if (total >= target) return AI_TIMING_BUCKET_UPPER_MS[index] ?? null;
  }
  throw new Error('Timing histogram count mismatch');
}

export function rawDecisionPercentiles(samples, summary) {
  samples.sort((a, b) => a - b);
  if (samples.length !== summary.count || samples.length === 0) throw new Error('Decision sample count mismatch');
  const percentile = q => samples[Math.ceil(q * samples.length) - 1];
  const histogram = Array(AI_TIMING_BUCKET_UPPER_MS.length + 1).fill(0);
  for (const sample of samples) histogram[bucketIndex(sample)]++;
  if (histogram.some((count, i) => count !== summary.histogram[i])) throw new Error('Decision sample histogram mismatch');
  return { aiDecisionP95Ms: percentile(0.95), aiDecisionP99Ms: percentile(0.99) };
}

const hasHistogram = phase => AI_TIMING_HISTOGRAM_PHASES.includes(phase);

function emptyPhase(phase) {
  return {
    count: 0, totalMs: 0, maxMs: 0,
    ...(hasHistogram(phase) ? { histogram: Array(AI_TIMING_BUCKET_UPPER_MS.length + 1).fill(0) } : {}),
  };
}

export function createAITimingCollector(internal = false) {
  const names = internal ? [...AI_TIMING_PHASES, ...AI_INTERNAL_TIMING_PHASES] : AI_TIMING_PHASES;
  const phases = Object.fromEntries(names.map(phase => [phase, emptyPhase(phase)]));
  function record(phase, durationMs) {
      const row = phases[phase];
      if (!row) throw new Error('Unknown AI timing phase: ' + phase);
      if (!Number.isFinite(durationMs) || durationMs < 0) throw new Error('Invalid AI timing duration');
      row.count++;
      row.totalMs += durationMs;
      row.maxMs = Math.max(row.maxMs, durationMs);
      if (row.histogram) row.histogram[bucketIndex(durationMs)]++;
  }
  return {
    record,
    internalRecord: internal ? record : undefined,
    snapshot() {
      return Object.fromEntries(names.map(phase => {
        const row = phases[phase];
        return [phase, {
          count: row.count, totalMs: row.totalMs,
          meanMs: row.count ? row.totalMs / row.count : null, maxMs: row.maxMs,
          ...(row.histogram ? {
            p50UpperMs: percentileUpperMs(row.histogram, row.count, 0.5),
            p95UpperMs: percentileUpperMs(row.histogram, row.count, 0.95),
            p99UpperMs: percentileUpperMs(row.histogram, row.count, 0.99),
            histogram: row.histogram,
          } : {}),
        }];
      }));
    },
  };
}

export function mergeAITimingProfile(aggregate, profile) {
  const names = Object.keys(profile);
  const result = aggregate ?? Object.fromEntries(names.map(phase => [phase, emptyPhase(phase)]));
  if (names.length !== Object.keys(result).length || names.some(phase => !Object.hasOwn(result, phase))) {
    throw new Error('Timing phase schema mismatch');
  }
  for (const phase of names) {
    const source = profile[phase];
    const target = result[phase];
    target.count += source.count;
    target.totalMs += source.totalMs;
    target.maxMs = Math.max(target.maxMs, source.maxMs);
    if (target.histogram) {
      if (source.histogram.length !== target.histogram.length) throw new Error('Timing histogram schema mismatch');
      for (let i = 0; i < target.histogram.length; i++) target.histogram[i] += source.histogram[i];
    }
  }
  return result;
}

export function summarizeAITimingProfile(aggregate, simulatedMs) {
  if (!aggregate) return {};
  const result = {};
  for (const phase of Object.keys(aggregate)) {
    const row = aggregate[phase];
    const name = 'ai' + phase[0].toUpperCase() + phase.slice(1);
    result[name + 'Calls'] = row.count;
    result[name + 'TotalMs'] = row.totalMs;
    result[name + 'MeanMs'] = row.count ? row.totalMs / row.count : null;
    result[name + 'MaxMs'] = row.maxMs;
    if (AI_INTERNAL_TIMING_PHASES.includes(phase)) {
      result[name + 'MsPerSimSecond'] = simulatedMs > 0 ? row.totalMs * 1000 / simulatedMs : null;
      result[name + 'CallsPerSimSecond'] = simulatedMs > 0 ? row.count * 1000 / simulatedMs : null;
    }
    if (row.histogram) {
      result[name + 'P50UpperMs'] = percentileUpperMs(row.histogram, row.count, 0.5);
      result[name + 'P95UpperMs'] = percentileUpperMs(row.histogram, row.count, 0.95);
      result[name + 'P99UpperMs'] = percentileUpperMs(row.histogram, row.count, 0.99);
    }
  }
  return result;
}
