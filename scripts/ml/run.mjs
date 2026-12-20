import { build } from 'esbuild';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { createHash } from 'node:crypto';
import { resolve, join } from 'node:path';
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { parseArgs } from 'node:util';
import assert from 'node:assert/strict';
import { loadEngine } from '../../src/engine/ai-benchmark.mjs';
import { createSchedule, protocol } from './protocol.mjs';

const digest = value => createHash('sha256').update(value).digest('hex');
const revision = '72f37694ff2e6e03e2e0efd1b977b163fabe9997';

if (!isMainThread) {
  const arena = loadEngine(workerData.code);
  const baseline = arena.loadEvaluationBaseline(workerData.baseline);
  assert.equal(baseline.hash, workerData.expected);
  parentPort.on('message', ({ index, job }) => parentPort.postMessage({ index, row: arena.play(job, baseline) }));
} else {
  await main();
}

async function main() {
  const { values, positionals: [command] } = parseArgs({ allowPositionals: true,
    options: Object.fromEntries(['out', 'baseline', 'workers', 'pairs', 'seed', 'seconds', 'rounds', 'train', 'epochs',
      'models', 'human', 'validation', 'preset', 'repeat', 'resume', 'split', 'warmup', 'max-ticks', 'opponent',
      'human-plan', 'fold', 'timing-format', 'draw-reward', 'auxiliary', 'reward-cap'].map(key => [key, { type: 'string' }])) });
  assert(values.out && ['collect','inspect','train','timing-study','evaluate','profile','shadow','replay','compare'].includes(command),
    'npm run ml -- collect|inspect|train|timing-study|evaluate|profile|shadow|replay|compare --out NEW_DIRECTORY');
  const number = (key, fallback, max) => {
    const n = Number(values[key] ?? fallback);
    assert(Number.isInteger(n) && n >= 1 && n <= max, 'Invalid --' + key);
    return n;
  };
  const options = {
    command, pairs: number('pairs', 20, 20000), seconds: number('seconds', 16, 120), rounds: number('rounds', 1, 5),
    workers: number('workers', command === 'profile' ? 1 : 4, 12), seed: number('seed', 731, 0x7fffffff),
    epochs: number('epochs', 4, 500), repeat: number('repeat', 4, 20), warmup: number('warmup', 2, 30),
    preset: values.preset ?? 'perfect', split: values.split ?? (command === 'collect' || command === 'train' ? 'train' : 'development'),
    maxTicks: values['max-ticks'] ? number('max-ticks', 1, 1000000) : undefined,
    opponent: values.opponent ?? (command === 'collect' ? 'mixed' : 'rules'),
    timingFormat: values['timing-format'] ?? 'windows',
    drawReward: Number(values['draw-reward'] ?? 0),
    auxiliary: values.auxiliary?.split(',') ?? [],
    rewardCap: Number(values['reward-cap'] ?? 0),
  };
  assert(['windows', 'fine', 'lead'].includes(options.timingFormat));
  assert([0, 0.2, 0.5].includes(options.drawReward));
  assert([0, 0.05, 0.1, 0.2].includes(options.rewardCap));
  assert(options.auxiliary.every(name => ['round', 'damage', 'position', 'mana', 'response'].includes(name)));
  assert(new Set(options.auxiliary).size === options.auxiliary.length);
  const manifest = values['human-plan'] && readFileSync(values['human-plan'], 'utf8');
  if (manifest) {
    const rows = JSON.parse(manifest);
    const matches = new Map(), groups = new Map();
    for (const row of rows) {
      assert(typeof row.match === 'string' && typeof row.group === 'string' && !matches.has(row.match));
      assert(row.fold === null || Number.isInteger(row.fold) && row.fold >= 1 && row.fold <= 5);
      assert(!groups.has(row.group) || groups.get(row.group) === row.fold, 'Human group crosses partitions');
      groups.set(row.group, row.fold);
      matches.set(row.match, row);
    }
    options.humanPlan = { matches, fold: number('fold', 1, 5), finalOnly: options.split === 'final' };
  }
  assert(['rules','mixed'].includes(options.opponent));
  assert([1, 3, 5].includes(options.rounds));
  assert(['train','development','final'].includes(options.split));
  assert(['easy','medium','hard','expert','perfect'].includes(options.preset));
  if (options.split === 'final') assert(options.preset === 'perfect' && ['evaluate','profile','shadow','inspect'].includes(command));
  if (command === 'profile') assert.equal(options.workers, 1);
  const out = resolve(values.out);
  const baseline = resolve(values.baseline ?? 'benchmark-results/ml-72f3769/baseline.cjs');
  const built = await build({ entryPoints: ['scripts/ml/arena.ts'], alias: { '@': resolve('src') },
    bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external',
    define: { 'import.meta.env.MODE': '"production"', 'import.meta.url': JSON.stringify(import.meta.url) } });
  const code = built.outputFiles[0].text;
  const arena = loadEngine(code);
  const frozen = arena.loadEvaluationBaseline(baseline);
  assert.equal(frozen.metadata.head, revision, 'Unexpected baseline commit');
  const directory = join(out, '..');
  mkdirSync(directory, { recursive: true });
  mkdirSync(out);
  const save = (file, value) => writeFileSync(join(out, file), JSON.stringify(value) + '\n', { flag: 'wx' });
  const read = file => JSON.parse(readFileSync(file, 'utf8'));
  const runnerHash = digest(['run', 'protocol', 'fit', 'train', 'evaluate', 'data'].map(name =>
    digest(readFileSync(new URL('./' + name + '.mjs', import.meta.url)))).join('/'));
  const metadata = { options, revision, baselineHash: frozen.hash, engineHash: digest(code), protocol: protocol(arena),
    node: process.version, cpu: cpus()[0]?.model, started: new Date().toISOString(),
    runnerHash, featureVersion: arena.FEATURE_VERSION, humanPlanHash: manifest ? digest(manifest) : undefined };
  save('run.json', metadata);
  const pool = [];
  async function batch(jobs) {
    const results = Array(jobs.length);
    let sent = 0, received = 0;
    return new Promise((ok, fail) => {
      for (let i = 0; i < Math.min(options.workers, jobs.length); i++) {
        const worker = pool[i] ??= new Worker(new URL(import.meta.url), { workerData: { code, baseline, expected: frozen.hash } });
        const send = () => {
          if (sent < jobs.length) worker.postMessage({ job: jobs[sent], index: sent++ });
        };
        worker.removeAllListeners('message');
        worker.removeAllListeners('error');
        worker.once('error', fail);
        worker.on('message', ({ index, row }) => {
          results[index] = row;
          received++;
          if (received % 40 === 0 || received === jobs.length) console.log(command, received, '/', jobs.length);
          if (received === jobs.length) ok(results);
          else send();
        });
        send();
      }
    });
  }
  function schedule(mode, models = {}, epoch = 0) {
    return createSchedule(arena, options, mode, models, epoch);
  }
  try {
    if (command === 'inspect') {
      const { dataset } = await import('./data.mjs');
      const paths = [values.train, values.validation, ...(values.human?.split(',') ?? [])].filter(Boolean);
      assert(paths.length, 'Provide exported --human or --train recordings');
      const data = dataset(arena, paths, digest, options.humanPlan);
      save('dataset.json', { files: data.files, ...data.summary });
      console.log(data.summary);
      assert(data.summary.matches > 0 && !data.summary.invalid, 'Invalid or incomplete data');
      if (values.models) {
        const { predictionReport, extendedReport } = await import('./fit.mjs');
        const artifact = read(values.models);
        if (options.split === 'final') assert(metadata.humanPlanHash &&
          artifact.humanPlanHash === metadata.humanPlanHash, 'Unverified human holdout partition');
        const model = arena.loadNetwork(artifact.timing, 'timing');
        assert(model, 'Invalid timing model');
        const rows = data[options.split];
        const predict = features => arena.infer(model, features);
        save('predictions.json', { model: predictionReport(rows, predict),
          extended: extendedReport(rows, predict, model.timingFormat),
          recorded: predictionReport(rows.filter(row => row.probabilities), (_features, row) => row.probabilities) });
      }
    } else if (command === 'timing-study') {
      assert(options.humanPlan && values.train && values.human, 'Provide --human-plan, --train and --human');
      const { dataset } = await import('./data.mjs');
      const { extendedReport, predictionReport, trainTiming } = await import('./fit.mjs');
      const paths = [values.train, ...values.human.split(',')];
      for (const fold of [1, 2, 3, 4, 5]) {
        const data = dataset(arena, paths, digest, { ...options.humanPlan, fold });
        assert(data.train.some(r => r.mode === 'auto') && data.development.some(r => r.mode !== 'auto'));
        const reports = {};
        for (const format of ['windows', 'fine', 'lead']) {
          const model = trainTiming(arena, data.train, options.seed, options.epochs, [32, 16], format);
          const predict = features => arena.infer(model, features);
          reports[format] = {};
          for (const mode of ['single', 'multi']) {
            const rows = data.development.filter(row => row.mode === mode);
            if (rows.length) reports[format][mode] = {
              timing: predictionReport(rows, predict), extended: extendedReport(rows, predict, model.timingFormat),
            };
          }
        }
        save('fold-' + fold + '.json', { reports, counts: data.summary.counts });
        console.log('Timing study fold', fold, '/ 5');
      }
    } else if (command === 'collect') {
      const jobs = schedule('collect');
      save('schedule.json', jobs);
      const start = performance.now();
      const rows = await batch(jobs);
      const elapsed = (performance.now() - start) / 1000;
      const completed = rows.filter(row => !row.error);
      const records = completed.flatMap(row => row.recordings);
      writeFileSync(join(out, 'records.jsonl'), records.map(r => JSON.stringify(r)).join('\n') + '\n', { flag: 'wx' });
      const summary = { matches: rows.length, completed: completed.length, rejected: rows.filter(row => row.error).map(row => [row.group, row.side, row.error]),
        seconds: elapsed, matchesPerSecond: completed.length / elapsed,
        usablePerSecond: records.reduce((n, r) => n + arena.labelSamples(r.observations, r.actions, r.ticks).length, 0) / elapsed,
        rounds: records.length, samples: records.reduce((n, r) => n + r.observations.length, 0), actions: records.reduce((n, r) => n + r.actions.length, 0) };
      save('summary.json', summary);
      console.log(summary);
      assert.equal(completed.length, rows.length, 'Investigate incomplete games');
    } else {
      const module = await import(command === 'train' ? './train.mjs' : './evaluate.mjs');
      await module.run({ arena, batch, schedule, options, values, out, save, read, digest, metadata });
    }
  } finally {
    await Promise.all(pool.map(worker => worker.terminate()));
  }
}
