import { readFileSync, writeFileSync } from 'node:fs';
const root = 'docs/ai-runs/s7-final-001/cpu';
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const checkpoint = read(`${root}/checkpoint.json`);
if (checkpoint.expected !== 15 || checkpoint.completed.length !== 15) throw new Error('Incomplete CPU panel');
const median = values => [...values].sort((a, b) => a - b)[2];
const records = checkpoint.completed.map(entry => ({ ...entry, data: read(entry.receipt) }));
if (new Set(records.map(row => `${row.character}/${row.run}`)).size !== 15) throw new Error('Repeated CPU run');
const compiled = records[0].data.candidateBundleSha256, cpu = records[0].data.cpu, node = records[0].data.node;
for (const row of records) if (row.data.character !== row.character || row.data.stageOrder !== row.order ||
    row.data.baselineSha256 !== checkpoint.baselineSha256 || row.data.benchmarkSha256 !== checkpoint.benchmarkSha256 ||
    row.data.candidateBundleSha256 !== compiled || row.data.cpu !== cpu || row.data.node !== node)
  throw new Error('CPU provenance mismatch');
const pipelines = [], sharedClones = [];
for (const character of ['mage', 'scientist', 'hunter']) for (const projectiles of [0, 20, 60, 120]) {
  const group = records.filter(row => row.character === character);
  const measurements = group.map(row => {
    const stage = row.data.dynamicStages.find(stage => stage.projectiles === projectiles);
    if (stage?.current?.wholePipeline.samples !== 600 || stage?.frozen?.wholePipeline.samples !== 600)
      throw new Error('Missing full pipeline samples');
    const before = stage.frozen.wholePipeline.p95Ms, after = stage.current.wholePipeline.p95Ms;
    if (!Number.isFinite(before) || before <= 0 || !Number.isFinite(after) || after <= 0) throw new Error('Invalid cost');
    return { run: row.run, order: row.order, before, after, ratio: after / before };
  });
  const before = median(measurements.map(row => row.before)), after = median(measurements.map(row => row.after));
  pipelines.push({ character, projectiles, beforeMedianP95Ms: before, afterMedianP95Ms: after,
    medianP95Ratio: after / before, allFiveAtMost10PercentSlower: measurements.every(row => row.ratio <= 1.1), measurements });
  sharedClones.push({ character, projectiles, currentMedianP95Ms: median(group.map(row =>
    row.data.results.find(result => result.projectiles === projectiles).sharedWithThreeClones.p95Ms)) });
}
const report = { candidateSha256: checkpoint.candidateSha256, baselineSha256: checkpoint.baselineSha256,
  benchmarkSha256: checkpoint.benchmarkSha256, compiledBenchmarkCandidateSha256: compiled, cpu, node,
  completedRuns: records.length, pipelines, sharedClones,
  measuredPipelineCostTargetMet: pipelines.every(row => row.allFiveAtMost10PercentSlower),
  limitations: ['Synthetic uninstrumented default-perfect whole controller pipeline; three characters and four projectile loads.',
    'Five p95 values per group are reported with measurement order; this is not a confidence interval on all gameplay costs.',
    '800ms/neutral-trait diagnostic routes are excluded from adoption comparisons.',
    'Shared-clone values are current combined diagnostic costs without a frozen combined comparator; no clone noninferiority claim.',
    'Browser rendering and actual complete engine-tick p95 are not measured by this script.'] };
writeFileSync('docs/ai-runs/s7-final-001/cpu-summary.json', JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ completedRuns: report.completedRuns, measuredPipelineCostTargetMet: report.measuredPipelineCostTargetMet,
  pipelines: pipelines.map(({ measurements, ...row }) => row), limitations: report.limitations }, null, 2));
