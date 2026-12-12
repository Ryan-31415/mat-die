import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
const root = 'docs/ai-runs/s7-final-001';
const hash = path => createHash('sha256').update(readFileSync(path)).digest('hex');
const candidate = JSON.parse(readFileSync(`${root}/candidate.cjs.json`, 'utf8'));
const benchmarkSha256 = hash('scripts/benchmark-ai.mjs');
const baselineSha256 = hash('scripts/fixtures/ai-baseline-8263adf.cjs');
const completed = [];
let compiledBenchmarkCandidate;
for (const character of ['mage', 'scientist', 'hunter']) for (let run = 1; run <= 5; run++) {
  for (const source of candidate.sources) if (hash(source.path) !== source.sha256) throw new Error('Final source changed: ' + source.path);
  const order = run % 2 === 0 ? 'baseline-first' : 'current-first';
  const stem = `${root}/cpu/${character}-${run}`;
  if (!existsSync(stem + '.json')) {
    console.log(`CPU ${character} ${run}/5 ${order}`);
    const result = spawnSync(process.execPath, ['scripts/benchmark-ai.mjs', 'scripts/fixtures/ai-baseline-8263adf.cjs'], {
      env: { ...process.env, AI_BENCH_CHARACTER: character, AI_BENCH_ORDER: order, AI_BENCH_OUTPUT: stem + '.json' },
      encoding: 'utf8', maxBuffer: 16 * 1024 * 1024,
    });
    writeFileSync(stem + '.log', (result.stdout ?? '') + (result.stderr ?? ''));
    if (result.status !== 0 || result.error) throw new Error(`CPU benchmark failed: ${stem}: ${result.error ?? result.status}`);
  }
  const receipt = JSON.parse(readFileSync(stem + '.json', 'utf8'));
  compiledBenchmarkCandidate ??= receipt.candidateBundleSha256;
  if (receipt.character !== character || receipt.stageOrder !== order || receipt.baselineSha256 !== baselineSha256 ||
      receipt.benchmarkSha256 !== benchmarkSha256 || receipt.candidateBundleSha256 !== compiledBenchmarkCandidate)
    throw new Error('CPU receipt mismatch: ' + stem);
  completed.push({ character, run, order, receipt: stem + '.json' });
  writeFileSync(`${root}/cpu/checkpoint.json`, JSON.stringify({ candidateSha256: candidate.bundleSha256,
    baselineSha256, benchmarkSha256, completed, expected: 15 }, null, 2) + '\n');
}
console.log('CPU completed15/15');
