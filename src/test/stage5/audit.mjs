import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { verify } from './prepare.mjs';
const sha = v => createHash('sha256').update(v).digest('hex');
const read = p => JSON.parse(readFileSync(p, 'utf8'));
const out = 'docs/stage5-c0', freeze = verify(), spec = read(out + '/spec.json');
const failures = report => report.testResults.flatMap(file => file.assertionResults.filter(t => t.status === 'failed')
  .map(t => ({ title: t.fullName, error: t.failureMessages[0].split('\n').slice(0, 2).join('\n') })));
const tests = {};
for (const policy of ['A', 'S', 'H']) {
  const r = read(out + '/common-final-' + policy + '.json');
  tests[policy] = { passed: r.numPassedTests, failed: r.numFailedTests, failures: failures(r) };
}
assert.deepEqual(tests.S, tests.A); assert.deepEqual(tests.H, tests.A);
const sBefore = readFileSync('../../../../docs/ai-runs/stage5-a-001/before.cjs', 'utf8');
const hBefore = readFileSync('../../stage5-b/worktree/docs/stage5-b/before.cjs', 'utf8');
assert.equal(sBefore, hBefore.replaceAll('../../../../node_modules/', 'node_modules/'));
const commonPaths = Object.keys(freeze.sources.A).filter(p => p === 'src/hooks/useGameEngine.ts' || p.startsWith('src/types/')
  || /src\/hooks\/ai\/(perception|difficulty|random|learning|world|actionStart)\.ts$/.test(p));
const rules = Object.fromEntries(commonPaths.sort().map(path => {
  assert.equal(freeze.sources.A[path], freeze.sources.S[path]); assert.equal(freeze.sources.A[path], freeze.sources.H[path]);
  return [path, freeze.sources.A[path]];
}));
const tools = Object.fromEntries(readdirSync('src/test/stage5').map(name => ['src/test/stage5/' + name,
  sha(readFileSync('src/test/stage5/' + name))]));
const preflight = read(out + '/preflight-final.json'), scoped = read(out + '/preflight-scoped.json');
assert.equal(preflight.numFailedTests, 0); assert.equal(scoped.numFailedTests, 0);
const driverSafety = read(out + '/preflight-driver-safety.json'); assert.equal(driverSafety.numFailedTests, 0);
const manifest = { status: 'preparation-with-disclosed-limits', git: freeze.head, branch: 'work/stage5-c0-evaluation-prep',
  worktree: process.cwd(), bundles: freeze.bundles, sources: freeze.sources, rules,
  commonRulesHash: sha(JSON.stringify(rules)), commonRulesHashDefinition: 'SHA256(JSON.stringify(sorted path-to-source-SHA256 map)); distinct from past export configurations',
  sameBaselinePolicies: 'Old A bundles are text-identical after dependency-relative path normalization only',
  tests, preflight: { passed: preflight.numPassedTests, failed: preflight.numFailedTests },
  scopedFollowup: { passed: scoped.numPassedTests, failed: scoped.numFailedTests },
  driverSafety: { passed: driverSafety.numPassedTests, failed: driverSafety.numFailedTests },
  tools, dependencies: read(out + '/dependencies.json'), specPath: resolve(out + '/spec.json'),
  specHash: sha(readFileSync(out + '/spec.json')), seeds: { development: spec.developmentSeed, holdout: spec.holdoutSeed },
  completedGames: 0, officialCpuMeasurements: 0, cpu: spec.cpu, executionApproval: null,
  limitations: [
    'No completed game executed; full round termination/checkpoint persistence/suspend recovery are not end-to-end validated.',
    'Full match/supervisor entry points are approval-gated and were not executed; only short engine transitions and checkpoint/score validation were tested.',
    'Counterfactual unshot damage, causal opportunity loss, necessity of emergency release and survival benefit remain unmeasured.',
    'Observer payload copying and hashing add diagnostic cost; these bundles are not formal CPU evidence.',
    'Historical rule/seed metadata scan is scoped to available local metadata; inaccessible records cannot be excluded.',
  ] };
writeFileSync(out + '/final-audit-003.json', JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify({ tests, preflight: manifest.preflight, scoped: manifest.scopedFollowup,
  rulesHash: manifest.commonRulesHash, seeds: manifest.seeds, completedGames: 0 }, null, 2));
