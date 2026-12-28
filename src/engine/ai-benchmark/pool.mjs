// Dynamic worker pool: small batches keep workers busy without per-tick IPC.
import assert from 'node:assert/strict';
import { Worker } from 'node:worker_threads';
import { performance } from 'node:perf_hooks';

export async function runPool(source, jobs, workerCount, {
  versions = null, warmupCount = 0, progress = () => {}, workerUrl, onBatch = () => {},
} = {}) {
  const count = Math.min(workerCount, jobs.length);
  const results = new Array(jobs.length);
  const workers = [];
  let next = 0;
  let completed = 0;
  const started = performance.now();
  // Include the final workload, which is the highest tier in the standard matrix.
  const warmup = Array.from({ length: warmupCount }, (_, i) =>
    jobs[Math.floor((i + 1) * (jobs.length - 1) / warmupCount)]);
  try {
    await new Promise((done, fail) => {
      const assign = worker => {
        if (next >= jobs.length) return;
        // Dynamic, small batches keep workers busy without per-tick IPC.
        const batch = jobs.slice(next, next + 4);
        next += batch.length;
        worker.postMessage(batch);
      };
      for (let i = 0; i < count; i++) {
        const worker = new Worker(workerUrl, { workerData: { source, versions, warmup }, execArgv: [] });
        workers.push(worker);
        worker.on('error', fail);
        worker.on('exit', code => {
          if (completed !== jobs.length) fail(new Error('Worker exited before all results: ' + code));
        });
        worker.on('message', message => {
          try {
            if (message.error) throw new Error(message.error);
            for (const row of message.rows) {
              assert(Number.isInteger(row.id) && row.id >= 0 && row.id < jobs.length && !results[row.id],
                'Invalid or duplicate match: ' + row.id);
              results[row.id] = row;
              completed++;
            }
            onBatch(message.rows);
            progress(completed, jobs.length);
            if (completed === jobs.length) done();
            else assign(worker);
          } catch (error) { fail(error); }
        });
        worker.once('online', () => assign(worker));
      }
    });
    assert.equal(completed, jobs.length);
    return { results, wallMs: performance.now() - started, workers: count };
  } finally {
    await Promise.all(workers.map(worker => worker.terminate()));
  }
}
