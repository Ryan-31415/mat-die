import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const cli = fileURLToPath(new URL('./ai-benchmark.mjs', import.meta.url));
const conditions = [
  ['volcano', 'scientist'], ['wasteland', 'ninja'], ['wasteland', 'archer'],
];
const metrics = {
  '--profile-ai': ['aiStepMsPerSimSecond', 'aiDecisionMsPerSimSecond'],
  '--raw-decision': ['aiDecisionP95Ms', 'aiDecisionP99Ms'],
};

export function assess(pairs, field) {
  assert(pairs.length === 8 || pairs.length === 16);
  const values = pairs.map(({ baseline, candidate }) => {
    assert(Number.isFinite(baseline[field]) && baseline[field] > 0 && Number.isFinite(candidate[field]),
      'Missing timing value: ' + field);
    return 100 * (1 - candidate[field] / baseline[field]);
  }).sort((a, b) => a - b);
  const midpoint = values.length / 2;
  const trim = values.length === 8 ? 0 : 3;
  const low = values[trim];
  const high = values[values.length - 1 - trim];
  return {
    median: (values[midpoint - 1] + values[midpoint]) / 2, low, high,
    status: low >= 0 ? 'pass' : high < 0 ? 'regression' : 'uncertain',
  };
}

function run() {
  const { values: args } = parseArgs({ options: {
    baseline: { type: 'string' }, candidate: { type: 'string' }, out: { type: 'string' },
    warmup: { type: 'string' },
  } });
  assert(args.baseline && args.out && args.warmup !== undefined,
    'Provide --baseline DIR --out DIR --warmup N. Optional --candidate DIR defaults to the current source tree.');
  assert(/^\d+$/.test(args.warmup) && Number(args.warmup) >= 1 && Number(args.warmup) <= 100,
    '--warmup must be between 1 and 100');
  const out = resolve(args.out);
  const sources = { baseline: resolve(args.baseline), candidate: args.candidate && resolve(args.candidate) };
  mkdirSync(resolve(out, '..'), { recursive: true });
  mkdirSync(out);
  const bundleHashes = {};
  const results = [];
  for (const [map, character] of conditions) {
    for (const [mode, fields] of Object.entries(metrics)) {
      const pairs = [];
      let assessment;
      for (let i = 0; i < 16; i++) {
        const pair = {};
        const order = i % 2 ? ['candidate', 'baseline'] : ['baseline', 'candidate'];
        for (const version of order) {
          const dir = join(out, map + '-' + character + '-' + mode.slice(2) + '-' + (i + 1) + '-' + version);
          const source = sources[version];
          execFileSync(process.execPath, [cli, '--preset', 'standard',
            '--difficulties', 'easy,medium,hard,expert,perfect', '--maps', map, '--characters', character,
            '--seed', '731', '--seeds', '2', '--seconds', '30', '--workers', '1',
            '--warmup', args.warmup, mode, '--out', dir, ...(source ? ['--source-root', source] : []),
          ], { stdio: ['ignore', 'ignore', 'inherit'] });
          const { engineBundleSha256 } = JSON.parse(readFileSync(join(dir, 'metadata.json'), 'utf8'));
          assert(engineBundleSha256, 'Missing engine bundle digest in ' + dir);
          bundleHashes[version] ??= engineBundleSha256;
          assert.equal(engineBundleSha256, bundleHashes[version], 'Source changed during comparison: ' + version);
          pair[version] = JSON.parse(readFileSync(join(dir, 'summary.json'), 'utf8'))
            .find(row => row.group === 'all' && row.key === 'perfect');
          assert(pair[version]?.games === 24, 'Unexpected perfect workload in ' + dir);
        }
        for (const field of ['decisions', 'observations', 'simulatedMs', 'games', 'wins', 'losses', 'draws']) {
          assert.equal(pair.baseline[field], pair.candidate[field], 'Workload or outcome mismatch: ' + field);
        }
        pairs.push(pair);
        if (pairs.length === 8 || pairs.length === 16) {
          assessment = Object.fromEntries(fields.map(field => [field, assess(pairs, field)]));
          const statuses = Object.values(assessment).map(value => value.status);
          if (!statuses.includes('uncertain') || statuses.includes('regression')) break;
        }
      }
      results.push({ map, character, mode, pairs: pairs.length, metrics: assessment });
      writeFileSync(join(out, 'conditions.json'), JSON.stringify(results, null, 2) + '\n');
    }
  }
  const averageImprovement = Object.fromEntries(metrics['--profile-ai'].map(field => [
    field, results.filter(row => row.mode === '--profile-ai').reduce((sum, row) => sum + row.metrics[field].median, 0) / conditions.length,
  ]));
  const statuses = results.flatMap(row => Object.values(row.metrics).map(value => value.status));
  const report = {
    bundleHashes, averageImprovement,
    meetsTargets: averageImprovement.aiStepMsPerSimSecond >= 15 &&
      averageImprovement.aiDecisionMsPerSimSecond >= 20,
    regressionStatus: statuses.includes('regression') ? 'regression' :
      statuses.includes('uncertain') ? 'uncertain' : 'pass',
    conditions: results,
  };
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
  console.log(JSON.stringify(report, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) run();
