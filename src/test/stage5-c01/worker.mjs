import { readFileSync } from 'node:fs';
import { makeContext, openStore } from './store.mjs';

// This child runs synthetic storage fault tests only; it never imports an AI or game runner.
const job = JSON.parse(readFileSync(process.argv[2], 'utf8'));
if (job.synthetic !== true || job.officialEvaluation !== false) throw Error('Not a synthetic worker job');
process.send?.({ type: 'started', pid: process.pid, synthetic: true, officialEvaluation: false });
try {
  const ctx = makeContext(job.frozen), store = await openStore(job.directory, ctx);
  const condition = ctx.conditions.find(c => c.id === job.conditionId);
  const pause = async phase => {
    if (phase === job.pauseAt) {
      process.send?.({ type: 'paused', phase, pid: process.pid });
      // Only the parent test terminates this exact ChildProcess after the persisted failpoint.
      await new Promise(() => { setInterval(() => {}, 1000); });
    }
  };
  await store.commit(condition, { winner: condition.side,
    payload: { synthetic: true, officialEvaluation: false, missing: undefined, infinite: Infinity,
      negativeZero: -0, holes: new Array(2), ordered: { z: 1, a: 2 } } }, { workerMs: 10, resumes: 0 }, pause);
  process.send?.({ type: 'completed', pid: process.pid });
  process.disconnect?.();
} catch (error) {
  process.send?.({ type: 'error', message: error instanceof Error ? error.message : String(error) });
  process.exitCode = 1; process.disconnect?.();
}
