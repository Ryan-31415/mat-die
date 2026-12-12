import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fork } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { decode, digest, encode, sha } from './codec.mjs';
import { officialGate, verifyFrozen } from './integrity.mjs';
import { makeContext, openStore, publish, rawName } from './store.mjs';
import { executeOfficial, executeSynthetic, recoverSynthetic } from './supervisor.mjs';
import { runFixture, type Terminal } from './engine';
import type { Condition } from '../stage5/protocol';
import { runShortTransition as originalShort } from '../stage5/runner';
import { runApprovedMatch as versionedMatch, runShortTransition as versionedShort } from './runner-v2';
import { confirmRoundEnd } from './completion';

const root = resolve('docs/stage5-c01/run-' + Date.now()), records: unknown[] = [];
let frozen: ReturnType<typeof verifyFrozen>, ctx: ReturnType<typeof makeContext>;
let next = 0;
const folder = (label: string) => resolve(root, String(next++).padStart(3, '0') + '-' + label);
const json = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
const condition = (policy: 'A' | 'S' | 'H', side = 1): Condition => frozen.spec.conditions.find((c: Condition) =>
  c.policy === policy && c.side === side && c.map === 'wasteland' && c.panel === 'development'
  && c.character === (policy === 'H' ? 'hacker' : 'scientist'));
const payload = () => ({ winner: 1 as const, payload: { synthetic: true, officialEvaluation: false,
  missing: undefined, infinity: Infinity, negative: -Infinity, nan: NaN, zero: -0,
  sparse: Object.assign(new Array(3), { 1: undefined }), bytes: new Uint16Array([1, 256]), ordered: { z: 1, a: 2 } } });
beforeAll(() => {
  frozen = verifyFrozen(); ctx = makeContext(frozen); mkdirSync(root, { recursive: true });
  writeFileSync(resolve(root, 'identity.json'), JSON.stringify({ synthetic: true, officialEvaluation: false,
    frozenSignature: frozen.signature, rulesHash: frozen.audit.commonRulesHash, officialGames: 0, cpuMeasurements: 0 }, null, 2), { flag: 'wx' });
});
afterAll(() => {
  verifyFrozen();
  writeFileSync(resolve(root, 'observations.json'), JSON.stringify({ synthetic: true, officialEvaluation: false,
    officialGames: 0, cpuMeasurements: 0, records }, null, 2), { flag: 'wx' });
});

describe('synthetic real-engine terminal callback integration', () => {
  for (const side of [1, 2]) for (const terminal of ['evaluated-win', 'evaluated-loss', 'draw', 'timeout-win', 'timeout-draw', 'clone-death'] as Terminal[])
    it(`${terminal}/P${side} uses actual engine end path`, async () => {
      const c = condition(side === 1 ? 'S' : 'H', side), result = runFixture(c, true, terminal);
      expect(result.roles.find(r => r.side !== side)?.policy).toBe('A');
      if (terminal === 'clone-death') {
        expect(result.final.roundWinner).toBeNull(); expect(result.final.isRoundActive).toBe(true);
        expect(result.callbackCount).toBe(0);
      } else {
        const winner = terminal.includes('draw') ? 'draw' : terminal === 'evaluated-loss' ? side === 1 ? 2 : 1 : side;
        expect(result.callbackWinner).toBe(winner); expect(result.callbackCount).toBe(1);
        const store = await openStore(folder('engine-' + terminal), ctx);
        const committed = await store.commit(c, { winner, payload: result }, { workerMs: 10, resumes: 0 });
        expect(committed.latest.rows[0].score).toBe(winner === 'draw' ? .5 : winner === side ? 1 : 0);
        expect(digest(decode(committed.raw[0].raw.encoded))).toBe(digest(result));
      }
      records.push({ terminal, side, callbackCount: result.callbackCount, winner: result.final.roundWinner,
        rolePolicies: result.roles, actualCallbacks: result.actualCallbacks, synthetic: true });
    });
  for (const policy of ['S', 'H'] as const) it(`${policy} same-character opponent stays A`, () => {
    const c = condition(policy), result = runFixture(c, true, 'draw');
    expect(c.character).toBe(c.enemy); expect(result.roles).toEqual([{ side: 1, policy }, { side: 2, policy: 'A' }]);
  });
  for (const side of [1, 2]) it(`P${side} scheduler -> actual engine callback -> raw -> checkpoint`, async () => {
    const c = condition(side === 1 ? 'S' : 'H', side), directory = folder('supervised-terminal-P' + side);
    let executions = 0;
    const saved = await executeSynthetic({ directory, frozen, conditionIds: [c.id], execute: async (condition: Condition) => {
      executions++; const actual = runFixture(condition, true, 'timeout-win');
      return { winner: actual.callbackWinner, payload: actual };
    } });
    expect(executions).toBe(1); expect(saved.latest.rows).toHaveLength(1);
    expect(saved.latest.rows[0].winner).toBe(side); expect(saved.latest.rows[0].score).toBe(1);
    expect(saved.raw[0].raw.condition.policy).toBe(c.policy);
    records.push({ kind: 'supervised-real-terminal', side, directory, executions, synthetic: true, officialEvaluation: false });
  });
  for (const policy of ['A', 'S', 'H'] as const) it(`${policy} 80 callbacks: tap OFF/ON state/RNG equality`, () => {
    const c = condition(policy), off = runFixture(c, false), on = runFixture(c, true);
    for (const key of ['initialHash', 'finalHash', 'commandsHash', 'drawsHash'] as const) expect(on[key]).toBe(off[key]);
    expect(on.final.roundWinner).toBeNull(); expect(on.callbackCount).toBe(0);
    if (policy === 'S') expect(on.observed.scientist.protectedHits).toBeGreaterThan(0);
    if (policy === 'H') expect(on.observed.confirmedSwaps).toBeGreaterThan(0);
    const bytes = Buffer.from(JSON.stringify(encode(on)));
    writeFileSync(resolve(root, `extended-${policy}.json`), bytes, { flag: 'wx' });
    records.push({ policy, callbacks: 80, stateHash: on.finalHash, commandCount: on.commands.length,
      eventCount: on.events.length, serializedBytes: bytes.length, synthetic: true, officialEvaluation: false });
  });
});

describe('transactional storage and recovery', () => {
  it('lossless disk round trip, actual file hashes, canonical IDs and wx collision', async () => {
    const store = await openStore(folder('round-trip'), ctx), c = condition('A'), result = payload();
    const state = await store.commit(c, result, { workerMs: 42, resumes: 0 }), raw = state.raw[0];
    expect(sha(readFileSync(resolve(store.directory, raw.file)))).toBe(state.latest.rows[0].fileSha256);
    const back = decode(raw.raw.encoded); expect(digest(back)).toBe(digest(result.payload));
    expect(Object.keys(back.ordered)).toEqual(['z', 'a']); expect(Object.is(back.zero, -0)).toBe(true);
    expect(0 in back.sparse).toBe(false); expect(1 in back.sparse).toBe(true); expect(back.missing).toBeUndefined();
    expect(raw.raw.condition).toEqual(c); expect(state.remaining).toHaveLength(159);
    await expect(store.commit(c, result)).rejects.toThrow('never rerun');
    await expect(publish(resolve(store.directory, raw.file), Buffer.from('replacement'))).rejects.toThrow();
    expect(sha(readFileSync(resolve(store.directory, raw.file)))).toBe(raw.fileSha256);
  });
  it('F corrupt raw refuses recovery', async () => {
    const store = await openStore(folder('corrupt-raw'), ctx), c = condition('A'); await store.commit(c, payload());
    writeFileSync(resolve(store.directory, rawName(c)), '{partial');
    await expect(recoverSynthetic(store.directory, frozen)).rejects.toThrow();
  });
  it('G checkpoint/raw score mismatch and checksum alteration refuse recovery', async () => {
    const store = await openStore(folder('checkpoint-mismatch'), ctx); await store.commit(condition('A'), payload());
    const path = resolve(store.directory, 'checkpoint-000000.json'), data = json(path);
    data.core.rows[0].score = .5;
    const { sha256: ignored, ...document } = data; data.sha256 = sha(JSON.stringify(document));
    writeFileSync(path, JSON.stringify(data));
    await expect(recoverSynthetic(store.directory, frozen)).rejects.toThrow('score mismatch');
  });
  it('checkpoint without raw refuses recovery', async () => {
    const store = await openStore(folder('missing-raw'), ctx); await store.commit(condition('A'), payload());
    // Preserve the original file in another synthetic directory instead of deleting it.
    const { renameSync } = await import('node:fs');
    renameSync(resolve(store.directory, rawName(condition('A'))), resolve(root, 'preserved-raw-' + randomUUID() + '.json'));
    await expect(recoverSynthetic(store.directory, frozen)).rejects.toThrow('raw missing');
  });
  it('H duplicate condition IDs and wrong spec never start a worker', async () => {
    let calls = 0; const c = condition('A');
    await expect(executeSynthetic({ directory: folder('duplicate-request'), frozen, conditionIds: [c.id, c.id],
      execute: async () => { calls++; return payload(); } })).rejects.toThrow('Duplicate'); expect(calls).toBe(0);
    const store = await openStore(folder('wrong-map'), ctx);
    await expect(store.commit({ ...c, map: 'volcano' }, payload())).rejects.toThrow('frozen spec');
  });
  it('I actual write failure and output collision preserve existing files', async () => {
    const dir = folder('write-failure'); mkdirSync(dir); const file = resolve(dir, 'not-directory'); writeFileSync(file, 'keep');
    await expect(publish(resolve(file, 'result.json'), Buffer.from('no'))).rejects.toThrow(); expect(readFileSync(file, 'utf8')).toBe('keep');
    await expect(openStore(dir, ctx)).rejects.toThrow('collision');
  });
  it('refuses bundle/rules/seed/tool signature mixing and malformed checkpoint', async () => {
    const store = await openStore(folder('different-provenance'), ctx); await store.commit(condition('A'), payload());
    for (const field of ['signature', 'rulesHash', 'specHash', 'toolVersion']) {
      const changed = { ...ctx, [field]: 'different' }; await expect(openStore(store.directory, changed)).rejects.toThrow();
    }
    const duplicateDir = folder('duplicate-raw'), other = await openStore(duplicateDir, ctx); await other.commit(condition('A'), payload());
    writeFileSync(resolve(duplicateDir, 'duplicate.raw.json'), readFileSync(resolve(duplicateDir, rawName(condition('A')))));
    await expect(recoverSynthetic(duplicateDir, frozen)).rejects.toThrow();
  });
});

async function crashAt(phase: string) {
  const dir = folder('fail-' + phase.split(':').join('-')), run = resolve(dir, 'data'); mkdirSync(dir);
  const job = resolve(dir, 'job.json'); writeFileSync(job, JSON.stringify({ synthetic: true, officialEvaluation: false,
    directory: run, frozen, conditionId: condition('A').id, pauseAt: phase }), { flag: 'wx' });
  const messages: unknown[] = [];
  const lifecycle = await new Promise<{ code: number | null; signal: string | null }>((resolveExit, reject) => {
    const child = fork(resolve('src/test/stage5-c01/worker.mjs'), [job], { execArgv: [], stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
    const timeout = setTimeout(() => { child.kill(); reject(Error('Synthetic child timeout')); }, 15000);
    let paused = false, stderr = '';
    child.stderr?.on('data', data => { stderr += data.toString(); });
    child.on('message', value => {
      messages.push(value);
      if (value && typeof value === 'object' && Reflect.get(value, 'type') === 'paused') { paused = true; child.kill('SIGTERM'); }
    });
    child.on('error', reject);
    child.on('exit', (code, signal) => { clearTimeout(timeout); if (!paused) reject(Error('No failpoint reached: ' + stderr + JSON.stringify(messages))); else resolveExit({ code, signal }); });
  });
  const entry = { phase, directory: run, messages, lifecycle, synthetic: true, officialEvaluation: false };
  records.push(entry); writeFileSync(resolve(dir, 'worker-lifecycle.json'), JSON.stringify(entry, null, 2), { flag: 'wx' });
  return run;
}
describe('owned child-process crash failpoints', () => {
  it('normal owned worker emits started/completed and exits zero', async () => {
    const dir = folder('normal-child'), directory = resolve(dir, 'data'); mkdirSync(dir);
    const job = resolve(dir, 'job.json'); writeFileSync(job, JSON.stringify({ synthetic: true, officialEvaluation: false,
      directory, frozen, conditionId: condition('A').id }));
    const messages: unknown[] = [];
    const code = await new Promise<number | null>((resolveExit, reject) => {
      const child = fork(resolve('src/test/stage5-c01/worker.mjs'), [job], { execArgv: [], stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
      const timeout = setTimeout(() => { child.kill(); reject(Error('Owned worker timeout')); }, 15000);
      child.on('message', value => messages.push(value)); child.on('error', reject);
      child.on('exit', value => { clearTimeout(timeout); resolveExit(value); });
    });
    expect(code).toBe(0); expect(messages.map(m => Reflect.get(m as object, 'type'))).toEqual(['started', 'completed']);
    expect((await recoverSynthetic(directory, frozen)).latest.rows).toHaveLength(1);
    records.push({ kind: 'normal-owned-child', code, messages, directory, synthetic: true });
  });
  for (const [label, phase, expected] of [['A', 'before-raw', 'incomplete'], ['B', 'raw:partial', 'manual'],
    ['C', 'raw:published', 'manual'], ['D', 'checkpoint:partial', 'manual'], ['E', 'checkpoint:published', 'complete']])
    it(`${label} terminate child at ${phase}`, async () => {
      const dir = await crashAt(phase);
      if (expected === 'manual') await expect(recoverSynthetic(dir, frozen)).rejects.toThrow('MANUAL_AUDIT');
      else {
        const state = await recoverSynthetic(dir, frozen); expect(state.latest.rows).toHaveLength(expected === 'complete' ? 1 : 0);
        if (expected === 'complete') {
          let executions = 0;
          await executeSynthetic({ directory: dir, frozen, resume: true, conditionIds: [condition('A').id],
            execute: async () => { executions++; return payload(); } }); expect(executions).toBe(0);
          await expect(executeSynthetic({ directory: dir, frozen, resume: true, conditionIds: [condition('A').id],
            execute: async () => payload() })).rejects.toThrow('Resume budget');
        }
      }
    });
});

describe('approval, integrity and budget gates', () => {
  it('versioned runner preserves short state/RNG and refuses an unapproved complete match', () => {
    const c = condition('S'), before = originalShort(c, 'on', 'scientist-release', 24), after = versionedShort(c, 'on', 'scientist-release', 24);
    expect(after.finalHash).toBe(before.finalHash); expect(after.inputHash).toBe(before.inputHash); expect(after.drawHash).toBe(before.drawHash);
    expect(() => versionedMatch(c, { panel: 'development', reference: 'TEST-ONLY', cpuGatePassed: true,
      explicitStage5Exception: false }, () => {})).toThrow('not approved');
    expect(() => confirmRoundEnd(1, () => [], () => {})).toThrow('Missing');
    expect(() => confirmRoundEnd(1, () => [[1], [1]], () => {})).toThrow('before');
  });
  it('no approval and no CPU exception block official execution; valid mocks never alter spec', async () => {
    const out = folder('forbidden-official'); let calls = 0;
    await expect(executeOfficial(undefined, out, () => { calls++; })).rejects.toThrow('not approved');
    const mock = { panel: 'development', reference: 'TEST-ONLY-NOT-AN-APPROVAL', cpuGatePassed: false, explicitStage5Exception: false };
    expect(() => officialGate(mock, frozen, mock)).toThrow('CPU');
    expect(() => officialGate({ ...mock, explicitStage5Exception: true }, frozen, mock)).not.toThrow();
    await expect(executeOfficial({ ...mock, explicitStage5Exception: true }, out, () => { calls++; })).rejects.toThrow('not approved');
    expect(calls).toBe(0); expect(existsSync(out)).toBe(false); expect(verifyFrozen().spec.executionApproval).toBeNull();
  });
  it('hash faults in baseline/candidate/engine/tool/spec block before execution', () => {
    const paths = [frozen.audit.bundles.A.path, frozen.audit.bundles.S.path, frozen.audit.bundles.H.path,
      'src/hooks/useGameEngine.ts', 'src/types/projectile.ts', 'src/test/stage5/runner.tsx', 'docs/stage5-c0/spec.json'];
    for (const bad of paths) expect(() => verifyFrozen((path: string) => resolve(path) === resolve(bad)
      ? Buffer.from('in-memory-read-fault-only') : readFileSync(path))).toThrow();
  });
  it('J exhausted cumulative budget refuses execution; limit cannot expand', async () => {
    let calls = 0; const execute = async () => { calls++; return payload(); };
    await expect(executeSynthetic({ directory: folder('budget'), frozen, conditionIds: [condition('A').id],
      execute, priorWorkerMs: 1200000 })).rejects.toThrow('budget'); expect(calls).toBe(0);
    await expect(executeSynthetic({ directory: folder('expanded-budget'), frozen, conditionIds: [], execute, budgetMs: 1200001 })).rejects.toThrow('expand');
    const store = await openStore(folder('resume-budget'), ctx);
    await expect(store.saveProgress({ workerMs: 0, resumes: 2 })).rejects.toThrow('Resume');
    await expect(store.saveProgress({ workerMs: NaN, resumes: 0 })).rejects.toThrow('Time');
  });
  it('J mid-worker deadline records interruption and blocks automatic recovery', async () => {
    const directory = folder('mid-worker-budget'); let clock = 0, executions = 0;
    await expect(executeSynthetic({ directory, frozen, conditionIds: [condition('A').id], now: () => clock,
      execute: async (_condition: Condition, check: () => void) => {
        executions++; clock = 1200001; check(); return payload();
      } })).rejects.toThrow('budget');
    expect(executions).toBe(1); expect(readdirSync(directory).filter(p => p.endsWith('.raw.json'))).toHaveLength(0);
    const journal = readdirSync(directory).find(p => p.startsWith('interrupted-'))!;
    expect(json(resolve(directory, journal)).workerMsEstimate).toBe(1200001);
    await expect(recoverSynthetic(directory, frozen)).rejects.toThrow('MANUAL_AUDIT');
  });
  it('only one worker lock; source integrity callback failure starts no engine', async () => {
    const dir = folder('lock'), store = await openStore(dir, ctx); writeFileSync(resolve(dir, 'worker.lock'), 'synthetic existing lock');
    let calls = 0;
    await expect(executeSynthetic({ directory: dir, frozen, conditionIds: [condition('A').id], execute: async () => { calls++; return payload(); } })).rejects.toThrow();
    await expect(executeSynthetic({ directory: folder('verification-failure'), frozen, conditionIds: [condition('A').id],
      execute: async () => { calls++; return payload(); }, verify: () => { throw Error('Integrity'); } })).rejects.toThrow('Integrity');
    expect(calls).toBe(0); expect(readFileSync(resolve(dir, 'worker.lock'), 'utf8')).toBe('synthetic existing lock');
    expect(readdirSync(root).length).toBeGreaterThan(0);
  });
});
