import { performance } from 'node:perf_hooks';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { conditionSchema, validateConditions, validateCheckpoint, type CompletedRow } from './protocol';
import { runApprovedMatch, type ExecutionApproval } from './runner';
import { encode } from './lossless';

/** No automatic entry point. Invocation requires a separately recorded Stage 5 approval. */
export function executeApprovedPanel(approval: ExecutionApproval, outputDirectory: string, resumeFile?: string) {
  if (!approval.reference.trim() || (!approval.cpuGatePassed && !approval.explicitStage5Exception)) throw Error('No Stage 5 execution approval');
  const specBytes = readFileSync('docs/stage5-c0/spec.json'), spec = JSON.parse(specBytes.toString('utf8'));
  const conditions = spec.conditions.map((c: unknown) => conditionSchema.parse(c)); validateConditions(conditions);
  const auditBytes = readFileSync('docs/stage5-c0/final-audit-003.json'), audit = JSON.parse(auditBytes.toString('utf8'));
  const signature = createHash('sha256').update(readFileSync('docs/stage5-c0/freeze.json')).update(specBytes).update(auditBytes).digest('hex');
  const verifyTools = () => {
    for (const [path, expected] of Object.entries(audit.tools))
      if (createHash('sha256').update(readFileSync(path)).digest('hex') !== expected) throw Error('Frozen evaluation tool changed: ' + path);
    if (JSON.parse(readFileSync('docs/stage5-c0/freeze.json', 'utf8')).node !== process.version) throw Error('Node version changed');
  };
  verifyTools();
  let rows: CompletedRow[] = [], workerMs = 0, resumes = 0;
  if (resumeFile) {
    const previous = JSON.parse(readFileSync(resumeFile, 'utf8'));
    if (previous.signature !== signature) throw Error('Checkpoint signature mismatch');
    rows = previous.rows; workerMs = previous.workerMs; resumes = previous.resumes + 1;
  }
  const remaining = validateCheckpoint(conditions, signature, rows, workerMs, resumes).filter(c => c.panel === approval.panel);
  // Approval is checked before creating any output or entering the engine.
  const out = resolve(outputDirectory); mkdirSync(out, { recursive: true });
  const start = performance.now(), wallNow = Date.now, epoch = wallNow();
  let checkpointIndex = 0, activeCondition: string | undefined;
  const totalMs = () => workerMs + performance.now() - start;
  const checkBudget = () => {
    if (totalMs() >= 1200000) throw Error('20 minute cumulative worker limit reached');
    if (Math.abs(wallNow() - epoch - (performance.now() - start)) > 1000) throw Error('Clock discontinuity/suspend suspected');
  };
  const checkpoint = (interrupted?: string) => writeFileSync(resolve(out, `checkpoint-${epoch}-${checkpointIndex++}.json`),
    JSON.stringify({ signature, rows, workerMs: totalMs(), resumes, approval, interrupted,
      unfinishedCondition: interrupted ? activeCondition : undefined }, null, 2), { flag: 'wx' });
  try {
    for (const condition of remaining) {
      activeCondition = condition.id;
      checkBudget();
      verifyTools();
      const filename = createHash('sha256').update(condition.id).digest('hex') + '.json';
      if (existsSync(resolve(out, filename))) throw Error('Existing raw game requires checkpoint audit; never rerun it');
      execFileSync(process.execPath, ['src/test/stage5/prepare.mjs', 'verify'], { stdio: 'pipe' });
      const result = runApprovedMatch(condition, approval, checkBudget); checkBudget();
      writeFileSync(resolve(out, filename), JSON.stringify({ signature, approval, condition, status: 'complete',
        winner: result.winner, score: result.score, lossless: encode(result) }), { flag: 'wx' });
      rows.push({ id: condition.id, signature, status: 'complete', winner: result.winner, score: result.score });
      validateCheckpoint(conditions, signature, rows, totalMs(), resumes); checkpoint();
    }
  } catch (error) {
    checkpoint(error instanceof Error ? error.message : String(error)); throw error;
  }
  return { signature, completed: rows.length, workerMs: totalMs(), resumes };
}
