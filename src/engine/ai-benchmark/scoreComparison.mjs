import { seedFor } from './schedule.mjs';

const points = (row, side) => row.winner === side ? 1 : row.winner === 'draw' ? 0.5 : 0;
// For a nonmirror score the matched D seat controls for roster strength.
// Direct comparisons and mirrors have a neutral point of one half.
export function compareScores(rows, pairedBase, seed, draws, stratified = false) {
  const delta = row => points(row, row.candidateSide) - (row.group.startsWith('mirror') || row.group.endsWith('vs-e') ? 0.5
    : points(pairedBase(row), row.candidateSide));
  if (!rows.length) return null;
  const byBlock = Map.groupBy(rows, row => row.block);
  const blocks = [...byBlock.values()];
  const blockSums = blocks.map(block => block.reduce((n, row) => n + delta(row), 0));
  const rawSums = blocks.map(block => block.reduce((n, row) => n + points(row, row.candidateSide), 0));
  const n = blocks.length;
  const average = blockSums.reduce((a, b) => a + b, 0) / rows.length;
  const scoreRate = rows.reduce((sum, row) => sum + points(row, row.candidateSide), 0) / rows.length;
  const winRate = rows.filter(row => row.winner === row.candidateSide).length / rows.length;
  const drawRate = rows.filter(row => row.winner === 'draw').length / rows.length;
  const comparison = { winRate, drawRate, games: rows.length, blocks: n, baselineScoreRate: scoreRate - average, scoreRate, adjustedScoreRate: .5 + average, delta: average };
  if (n < 2) return { ...comparison, interval95: null };
  const strata = stratified ? [...Map.groupBy(blocks.map((_, index) => index), index =>
    blocks[index][0].map + ':' + (blocks[index][0].p1.character === blocks[index][0].p2.character)).values()]
    : [blocks.map((_, index) => index)];
  if (strata.every(group => group.length === 1)) return { ...comparison, interval95: null };
  let draw = 0;
  const rawSamples = [];
  const resamples = Array.from({ length: draws }, () => {
    let sum = 0, raw = 0, count = 0;
    for (const stratum of strata) for (let i = 0; i < stratum.length; i++) {
      const index = stratum[seedFor(seed, draw++, 3) % stratum.length];
      sum += blockSums[index];
      raw += rawSums[index];
      count += blocks[index].length;
    }
    rawSamples.push(raw / count);
    return sum / count;
  }).sort((a, b) => a - b);
  rawSamples.sort((a, b) => a - b);
  return { ...comparison, interval95: [resamples[Math.floor(draws * .025)], resamples[Math.ceil(draws * .975) - 1]], lower95: resamples[Math.floor(draws * .05)], absoluteLower95: rawSamples[Math.floor(draws * .05)] };
}
