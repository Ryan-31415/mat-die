import { seedFor } from './schedule.mjs';

const keys = ['overallStagnation', 'nonStrategicStagnation', 'timeout', 'repeatedHit', 'recoverySuccess'];
const add = (totals, values) => values.forEach((value, i) => { totals[i] += value; });
function counts(rows, character) {
  const counts = Array(10).fill(0);
  for (const row of rows) {
    const duration = row.simulatedMs;
    const fighters = row.players.filter((_, i) => !character || (i === 0 ? row.p1 : row.p2).character === character);
    const recovery = fighters.map(player => player.behavior.recovery);
    add(counts, [
      row.stagnation.stagnationMs, duration, row.stagnation.nonStrategicMs, duration,
      Number(row.termination === 'timeout'), 1,
      recovery.reduce((sum, p) => sum + p.repeatedHitEpisodes, 0), duration * fighters.length,
      recovery.reduce((sum, p) => sum + p.improved, 0),
      recovery.reduce((sum, p) => sum + p.improved + p.expired + p.interrupted, 0),
    ]);
  }
  return counts;
}

function changes(before, after) {
  return keys.map((_, i) => {
    const j = 2 * i;
    const d = before[j + 1] ? before[j] / before[j + 1] : null;
    const e = after[j + 1] ? after[j] / after[j + 1] : null;
    return {
      before: d, after: e,
      difference: d === null || e === null ? null : e - d,
      relative: d === null || d === 0 || e === null ? null : e / d - 1,
    };
  });
}

/** Keep both seats and versions together and resample within map/mirror strata. */
export function compareRecovery(rows, pairedBase, seed, samples, character) {
  if (!rows.length) return null;
  const blocks = [...Map.groupBy(rows, row => row.block).values()].map(games => ({
    stratum: games[0].map + ':' + (games[0].p1.character === games[0].p2.character),
    before: counts(games.map(pairedBase), character),
    after: counts(games, character),
  }));
  const strata = [...Map.groupBy(blocks, block => block.stratum).values()];
  const sample = choose => {
    const before = Array(10).fill(0), after = Array(10).fill(0);
    for (const stratum of strata) for (let j = 0; j < stratum.length; j++) {
      const block = stratum[choose(stratum, j)];
      add(before, block.before);
      add(after, block.after);
    }
    return changes(before, after);
  };
  const point = sample((_, j) => j);
  let draw = 0;
  const distribution = keys.map(() => []);
  for (let i = 0; i < samples; i++) {
    const estimates = sample(group => seedFor(seed, draw++, 17) % group.length);
    estimates.forEach((x, j) => {
      const value = j === 3 ? x.relative : x.difference;
      if (value !== null) distribution[j].push(value);
    });
  }
  return Object.fromEntries(keys.map((key, i) => {
    const values = distribution[i].sort((a, b) => a - b);
    // An undefined denominator invalidates the interval for adoption.
    const sufficient = values.length === samples && strata.some(s => s.length > 1);
    return [key, { ...point[i], blocks: blocks.length,
      lower95: sufficient ? values[Math.floor(samples * .05)] : null,
      upper95: sufficient ? values[Math.ceil(samples * .95) - 1] : null }];
  }));
}
