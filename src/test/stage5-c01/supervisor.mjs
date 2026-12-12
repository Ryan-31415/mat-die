import assert from 'node:assert/strict';
import { closeSync, existsSync, openSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { officialGate, verifyFrozen } from './integrity.mjs';
import { makeContext, openStore } from './store.mjs';

/** Real entry point stays blocked by the unchanged frozen executionApproval:null. */
export async function executeOfficial(approval, directory, execute) {
  const frozen = verifyFrozen(); officialGate(approval, frozen);
  throw Error('Official driver is not enabled by Stage 5-C.0.1'); // No real evaluation was authorized.
}
/** Same transaction/validation path used for terminal-engine and worker fault fixtures. */
export async function executeSynthetic({ directory, frozen, conditionIds, execute, resume = false,
  failpoint, now = () => performance.now(), priorWorkerMs, budgetMs = 1200000, verify = () => verifyFrozen() }) {
  assert(budgetMs > 0 && budgetMs <= 1200000, 'Cannot expand worker budget');
  verify(); const context = makeContext(frozen), store = await openStore(directory, context), before = store.audit();
  const cp = before.latest, resumes = cp.resumes + Number(resume);
  assert(resumes <= 1, 'Resume budget');
  assert(resume || cp.rows.length === 0, 'Existing checkpoint requires explicit resume');
  const used = priorWorkerMs ?? cp.workerMs; assert(Number.isFinite(used) && used >= cp.workerMs, 'Time accounting');
  assert(used < budgetMs, 'Worker budget exhausted before start');
  const selected = context.conditions.filter(c => conditionIds.includes(c.id));
  assert.equal(new Set(conditionIds).size, conditionIds.length, 'Duplicate condition request');
  assert.equal(selected.length, conditionIds.length, 'Unknown condition');
  const lock = resolve(store.directory, 'worker.lock');
  let fd, start;
  try {
    fd = openSync(lock, 'wx'); writeFileSync(fd, JSON.stringify({ pid: process.pid, synthetic: true }));
    await store.saveProgress({ workerMs: used, resumes });
    start = now(); const check = () => {
      const elapsed = now() - start; assert(Number.isFinite(elapsed) && elapsed >= 0, 'Clock anomaly');
      assert(used + elapsed < budgetMs, 'Worker budget exhausted'); return used + elapsed;
    };
    for (const c of selected) {
      if (before.latest.rows.some(r => r.id === c.id)) continue; // Completed raw is never re-executed.
      check(); verify(); const result = await execute(c, check); const workerMs = check();
      await store.commit(c, result, { workerMs, resumes }, failpoint);
    }
    return store.audit();
  } catch (error) {
    if (fd !== undefined) writeFileSync(resolve(store.directory, `interrupted-${randomUUID()}.json`), JSON.stringify({
      synthetic: true, officialEvaluation: false, signature: context.signature, message: String(error),
      workerMsEstimate: start === undefined ? used : used + now() - start,
      recovery: 'manual integrity/time accounting audit required; never auto-rerun' }), { flag: 'wx' });
    throw error;
  } finally {
    if (fd !== undefined) { closeSync(fd); unlinkSync(lock); }
  }
}
export async function recoverSynthetic(directory, frozen) {
  const context = makeContext(frozen), lock = resolve(directory, 'worker.lock');
  // Do not guess whether an external writer is alive, or remove a crash lock automatically.
  assert(!existsSync(lock), 'MANUAL_AUDIT: worker lock present');
  return (await openStore(directory, context)).audit();
}
