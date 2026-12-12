import assert from 'node:assert/strict';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import os from 'node:os';
import { sha } from './codec.mjs';
import { verifyFrozen, PINNED } from './integrity.mjs';

const frozen = verifyFrozen(), output = 'docs/stage5-c01';
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const tests = read(output + '/integration-sealed.json'); assert.equal(tests.numFailedTests, 0);
const tools = Object.fromEntries(readdirSync('src/test/stage5-c01').sort().map(name => {
  const path = 'src/test/stage5-c01/' + name; return [path, sha(readFileSync(path))];
}));
const root = resolve('../../../..');
const sourceDrift = Object.entries(frozen.audit.sources.A).flatMap(([path, expected]) => {
  const current = sha(readFileSync(resolve(root, path))); return current === expected ? [] : [{ path, frozen: expected, current }];
});
const runs = readdirSync(output).filter(n => n.startsWith('run-')).map(n => {
  const path = resolve(output, n), observations = read(path + '/observations.json');
  return { path, sha256: sha(readFileSync(path + '/observations.json')), observations };
});
const artifacts = {};
function recordFiles(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) recordFiles(path); else artifacts[path] = sha(readFileSync(path));
  }
}
recordFiles(output);
const manifest = { schemaVersion: 2, toolVersion: 'stage5-c01-v2', synthetic: true, officialEvaluation: false,
  timestamp: new Date().toISOString(), git: frozen.freeze.head, remoteMainObserved: 'cbc6dd1838fdcd09bd78cd1b5caf90a3fba856fb',
  worktree: process.cwd(), branch: 'work/stage5-c0-evaluation-prep', priorDocuments: PINNED,
  bundles: frozen.audit.bundles, rulesHash: frozen.audit.commonRulesHash, frozenInputs: 'all 30 prior freeze inputs verified',
  sourceDrift, tools, artifacts, runs, tests: { passed: tests.numPassedTests, failed: tests.numFailedTests },
  environment: { node: process.version, v8: process.versions.v8, platform: process.platform, release: os.release(),
    filesystemObserved: 'D: NTFS (System.IO.DriveInfo)' },
  executionApproval: frozen.spec.executionApproval, officialGames: 0, officialCpuMeasurements: 0,
  developmentGames: 0, holdoutGames: 0, developmentSeed: frozen.spec.developmentSeed, holdoutSeed: frozen.spec.holdoutSeed,
  cpuStatus: 'unconfirmed; no Stage 5 exception approval',
  publication: 'wx temporary file, complete synchronous writes, fsync(file), exclusive hard-link final publication, unlink own temp; no directory fsync or power-loss durability claim',
  limitations: ['Synthetic terminal fixtures, not natural 60-second games', 'Killed owned Node children, not an OS power-loss/suspend test',
    'Official execution remains disabled; adopting the versioned tools requires a new reviewed tool manifest',
    'Clock-change detection/long-run supervisor behavior and physical storage failure are not established by synthetic tests',
    'A retained worker lock or interrupted time ledger requires manual audit; no automatic approval or raw replay'] };
writeFileSync(output + '/manifest.json', JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify({ tools, tests: manifest.tests, sourceDrift: sourceDrift.map(x => x.path),
  completedOfficialGames: 0, cpu: 0, runs: runs.map(r => r.path) }, null, 2));
