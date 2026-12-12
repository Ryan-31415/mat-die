import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { sha } from './codec.mjs';

export const BASE = '04fd3b735e9b549fd24816f8934295fed7022d05';
export const PINNED = {
  'freeze.json': 'c626712d9aaba218665fb6784ba931c53b7184fa2ef9e7b66bc14b6be9476e34',
  'spec.json': '04bbf3a802e45094e23c0bb5ed6d3285e992904dbd654ddd9e9cb16bce25eef3',
  'final-audit-003.json': 'bc3a0ac9b39cfb0fc57d2d3ca68886d32dcd0691975593920c74b774beffebbb',
};
export const read = path => JSON.parse(readFileSync(path, 'utf8'));
export function verifyFrozen(readBytes = path => readFileSync(path)) {
  const json = {};
  for (const [name, expected] of Object.entries(PINNED)) {
    const bytes = readBytes('docs/stage5-c0/' + name); assert.equal(sha(bytes), expected, name);
    json[name] = JSON.parse(bytes.toString('utf8'));
  }
  const audit = json['final-audit-003.json'], freeze = json['freeze.json'], spec = json['spec.json'];
  for (const [path, expected] of Object.entries(freeze.inputs)) assert.equal(sha(readBytes(path)), expected, 'Frozen input: ' + path);
  assert.equal(audit.git, BASE); assert.equal(freeze.head, BASE); assert.equal(spec.head, BASE);
  assert.equal(spec.executionApproval, null);
  assert.equal(spec.developmentSeed, 3969369565); assert.equal(spec.holdoutSeed, 3251556476);
  for (const [name, artifact] of Object.entries(audit.bundles)) assert.equal(sha(readBytes(artifact.path)), artifact.sha256, name);
  for (const [path, expected] of Object.entries(audit.tools)) assert.equal(sha(readBytes(path)), expected, path);
  for (const [path, expected] of Object.entries(audit.sources.A)) assert.equal(sha(readBytes(path)), expected, 'Frozen A source: ' + path);
  assert.equal(sha(JSON.stringify(audit.rules)), 'dcc0e6fbbe6ca53bd89079094cea9125f5f3c41ab9bb77c2cdf948adc1cdf2be');
  for (const [path, expected] of Object.entries(audit.rules)) assert.equal(sha(readBytes(path)), expected, path);
  // Only the candidate-specific source files are required from the historical worktrees.
  // Unrelated root main files have advanced; the frozen engine is never rebuilt from them.
  const root = resolve('../../../..'), hacker = resolve('../../stage5-b/worktree');
  for (const [policy, directory, paths] of [['S', root, ['src/hooks/ai/controller.ts']],
    ['H', hacker, ['src/hooks/ai/controller.ts', 'src/hooks/ai/combat.ts']]])
    for (const path of paths) assert.equal(sha(readBytes(resolve(directory, path))), audit.sources[policy][path], policy + ':' + path);
  return { audit, freeze, spec, signature: sha(JSON.stringify(PINNED)),
    synthetic: false, officialEvaluation: true };
}
export function officialGate(approval, frozen, approvedConfiguration = frozen.spec.executionApproval) {
  assert(approvedConfiguration && approval?.reference && approval.panel === approvedConfiguration.panel,
    'Official execution is not approved');
  assert(approval.cpuGatePassed || approval.explicitStage5Exception, 'No Stage 5 CPU pass/exception');
  assert(approval.reference === approvedConfiguration.reference, 'Approval reference mismatch');
}
