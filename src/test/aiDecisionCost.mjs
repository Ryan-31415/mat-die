// Run from the repository root with an idle machine:
// node src/test/stage4Baseline.mjs before  (at the baseline revision)
// node src/test/aiDecisionCost.mjs docs/stage4-a/before.cjs
import { performance } from 'node:perf_hooks';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const baselinePath = process.argv[2];
if (!baselinePath) throw new Error('Pass the frozen baseline bundle path');
const baseline = require(resolve(baselinePath));
const input = [
  'test/aiCpuScenes', 'types/ai', 'types/game', 'hooks/ai/difficulty', 'hooks/ai/ml/network',
].map(path => `export * from './src/${path}';`).join('\n');
const result = await build({ stdin: { contents: input, resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, platform: 'node', format: 'cjs', write: false });
const candidateModule = { exports: {} };
new Function('module', 'require', result.outputFiles[0].text)(candidateModule, require);
const candidate = candidateModule.exports;
const condition = process.env.AI_MODEL_CONDITION ?? 'rules';
const models = condition === 'rules' ? undefined : candidate.selectModels(
  candidate.loadModels(JSON.parse(readFileSync(process.env.AI_MODEL_FILE, 'utf8'))) ?? {}, condition);
if (condition !== 'rules' && !models) throw new Error('Missing or incompatible model');

const prepare = api => {
  const jobs = [];
  for (const preset of ['medium', 'hard', 'perfect']) {
    for (const id of Object.keys(candidate.CHARACTERS)) {
      for (const dense of [0, 1]) {
        const world = candidate.cpuScene(dense ? 8 : 0, id, 'wasteland', dense);
        world.players[1].mana = 80;
        if (id === 'scientist' && dense) world.players[1].skillChargeStartTime = 8000;
        const settings = candidate.createAISettings(preset);
        let prior = api.createDifficultyRuntime(api.createDifficultySession(731));
        for (let i = 0; i < 32; i++) {
          const next = api.stepDifficulty(world, settings, prior);
          if (next.decisionsMade > prior.decisionsMade) {
            jobs.push([world, settings, prior]);
            break;
          }
          prior = next;
          world.now += world.deltaTime;
        }
      }
    }
  }
  if (jobs.length !== 60) throw new Error('Expected 60 decision scenes');
  return jobs;
};

const measure = (api, jobs) => {
  const times = [];
  for (let repeat = 0; repeat < 20; repeat++) {
    for (const job of jobs) {
      const start = performance.now();
      const next = api.stepDifficulty(...job, 2, undefined, undefined, undefined, api === candidate ? models : undefined);
      times.push(performance.now() - start);
      if (next.decisionsMade <= job[2].decisionsMade) throw new Error('Expected a decision');
    }
  }
  times.sort((a, b) => a - b);
  return { samples: times.length, p50: times[Math.floor(times.length * 0.5)], p95: times[Math.floor(times.length * 0.95)] };
};

const oldJobs = prepare(baseline);
const newJobs = prepare(candidate);
for (let i = -2; i < 5; i++) {
  let before, after;
  if (i % 2 === 0) {
    before = measure(baseline, oldJobs);
    after = measure(candidate, newJobs);
  } else {
    after = measure(candidate, newJobs);
    before = measure(baseline, oldJobs);
  }
  if (i >= 0) console.log(JSON.stringify({ condition, before, after }));
}
