// Worker thread entry: loads the engine (and optional opponent AI versions)
// once, then executes batches of matches. Failures abort the whole run.
import { isMainThread, parentPort, workerData } from 'node:worker_threads';
import { loadAIVersionSource, loadEngine } from './bundle.mjs';
import { runMatch } from './match.mjs';

if (!isMainThread && parentPort) {
  const engine = loadEngine(workerData.source);
  const versions = workerData.versions
    ? Object.fromEntries(Object.entries(workerData.versions).map(([name, source]) => [name, loadAIVersionSource(source, name)]))
    : null;
  let warmed = false;
  parentPort.on('message', jobs => {
    try {
      if (!warmed) {
        for (const job of workerData.warmup) runMatch(engine, job, versions);
        warmed = true;
      }
      parentPort.postMessage({ rows: jobs.map(job => runMatch(engine, job, versions)) });
    } catch (error) { parentPort.postMessage({ error: error.stack ?? String(error) }); }
  });
}
