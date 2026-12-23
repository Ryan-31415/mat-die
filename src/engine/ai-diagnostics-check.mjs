import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { parseArgs } from 'node:util';
import { resolve } from 'node:path';
import { bundleEngine, loadEngine, sha256 } from './ai-benchmark/bundle.mjs';
import { compareMatch } from './ai-decision-parity.mjs';
import { createDetail } from './ai-benchmark/detail.mjs';
import { runMatch } from './ai-benchmark/match.mjs';

const { values } = parseArgs({ options: { baseline: { type: 'string' }, out: { type: 'string' }, pairs: { type: 'string' }, job: { type: 'string' } } });
assert(values.baseline && values.out, 'Provide --baseline DIR --out FILE [--pairs 8|16] [--job ID]');
const pairs = Number(values.pairs ?? 8);
assert(pairs === 8 || pairs === 16);
const [original, modified] = await Promise.all([bundleEngine(resolve(values.baseline)), bundleEngine()]);
const baseline = loadEngine(original), candidate = loadEngine(modified);
const jobs = [
  ['volcano', 'scientist', 'hacker', 'easy', 'perfect', 731],
  ['wasteland', 'ninja', 'archer', 'perfect', 'hard', 1931],
].flatMap(([map, character1, character2, difficulty1, difficulty2, seed], id) => {
  const p1 = { character: character1, difficulty: difficulty1, seed: seed + 1 };
  const p2 = { character: character2, difficulty: difficulty2, seed: seed + 2 };
  return [{ id: id * 2, map, p1, p2, environmentSeed: seed, seconds: 12 },
    { id: id * 2 + 1, map, p1: p2, p2: p1, environmentSeed: seed, seconds: 12 }];
});

function measure(engine, job, enabled, profileAI) {
  const detail = enabled ? createDetail(1, 600) : undefined;
  const result = runMatch(engine, { ...job, diagnostics: enabled, profileAI, rawDecision: profileAI }, undefined, detail);
  const raw = result.players.flatMap(player => player.decisionSamplesMs ?? []).sort((a, b) => a - b);
  const timings = result.players.map(player => player.aiTiming);
  const decisions = result.players.reduce((sum, p) => sum + p.decisions, 0);
  const observations = result.players.reduce((sum, p) => sum + p.observations, 0);
  const perSecond = key => timings.reduce((sum, value) => sum + value[key].totalMs, 0) * 1000 / result.simulatedMs;
  const report = detail?.report({});
  return { decisions, observations, elapsedMs: result.elapsedMs, msPerSimSecond: result.elapsedMs * 1000 / result.simulatedMs,
    ...(report && { bytes: Buffer.byteLength(JSON.stringify(report)) + 1, omitted: report.omitted }),
    ...(profileAI && { stepMsPerSimSecond: perSecond('step'), decisionMsPerSimSecond: perSecond('decision'),
      msPerDecision: timings.reduce((sum, value) => sum + value.decision.totalMs, 0) / decisions,
      p95: raw[Math.ceil(raw.length * .95) - 1], p99: raw[Math.ceil(raw.length * .99) - 1] }) };
}

const reports = [];
const selected = values.job === undefined ? jobs : jobs.filter(job => String(job.id) === values.job);
assert(selected.length > 0, 'Unknown job ID');
for (const job of selected) {
  const baselineTicks = compareMatch(baseline, candidate, { ...job, diagnostics: false });
  const detailTicks = compareMatch(candidate, candidate, { ...job, diagnostics: true }, createDetail(1, 600), true);
  const samples = [];
  for (const profileAI of [false, true]) {
    const run = name => measure(name === 'baseline' ? baseline : candidate, job, name === 'on', profileAI);
    for (let i = 0; i < 2; i++) for (const name of ['baseline', 'off', 'on']) run(name);
    for (let i = 0; i < pairs; i++) {
      const order = i % 2 ? ['on', 'off', 'baseline'] : ['baseline', 'off', 'on'];
      samples.push({ profileAI, ...Object.fromEntries(order.map(name => [name, run(name)])) });
    }
  }
  reports.push({ job, baselineTicks, detailTicks, samples });
  console.log(JSON.stringify({ job: job.id, baselineTicks, detailTicks }));
}
writeFileSync(values.out, JSON.stringify({ node: process.version, cpu: cpus()[0]?.model, pairs,
  baseline: sha256(original), candidate: sha256(modified), reports }, null, 2) + '\n', { flag: 'wx' });
