import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { closeSync, existsSync, fsyncSync, linkSync, mkdirSync, openSync, readFileSync,
  readdirSync, unlinkSync, writeSync } from 'node:fs';
import { basename, relative, resolve } from 'node:path';
import { decode, digest, encode, sha } from './codec.mjs';

export const TOOL_VERSION = 'stage5-c01-v2';
const canonical = c => [c.panel, c.character, c.enemy, c.map, c.seed, c.side].join('/');
export const score = (winner, side) => winner === 'draw' ? .5 : winner === side ? 1 : 0;
export const rawName = condition => sha(condition.id) + '.raw.json';
export function makeContext(frozen) {
  const core = { toolVersion: TOOL_VERSION, parentSignature: frozen.signature, synthetic: true, officialEvaluation: false,
    bundleHashes: Object.fromEntries(['A', 'S', 'H'].map(p => [p, frozen.audit.bundles[p].sha256])),
    rulesHash: frozen.audit.commonRulesHash, specHash: sha(JSON.stringify(frozen.spec)), conditions: frozen.spec.conditions };
  return { ...core, signature: digest(core) };
}
export function validateContext(ctx) {
  const { signature, ...core } = ctx; assert.equal(signature, digest(core), 'Context signature');
  assert.equal(ctx.toolVersion, TOOL_VERSION); assert.equal(ctx.synthetic, true); assert.equal(ctx.officialEvaluation, false);
  assert.equal(ctx.conditions.length, 160); assert.equal(new Set(ctx.conditions.map(c => c.id)).size, 160);
  for (const c of ctx.conditions) {
    assert.equal(c.pairId, canonical(c)); assert.equal(c.id, canonical(c) + '/' + c.policy); assert.equal(c.opponent, 'A');
    assert([1, 2].includes(c.side)); assert(['A', c.character === 'scientist' ? 'S' : 'H'].includes(c.policy));
  }
}
function pack(ctx, kind, core) {
  const document = { schemaVersion: 2, kind, synthetic: ctx.synthetic, officialEvaluation: ctx.officialEvaluation, core };
  return Buffer.from(JSON.stringify({ ...document, sha256: sha(JSON.stringify(document)) }, null, 2) + '\n');
}
function unpack(bytes, ctx, kind) {
  const document = JSON.parse(bytes.toString('utf8')), { sha256, ...core } = document;
  assert.equal(sha256, sha(JSON.stringify(core)), 'Document checksum'); assert.equal(document.schemaVersion, 2);
  assert.equal(document.kind, kind); assert.equal(document.synthetic, ctx.synthetic);
  assert.equal(document.officialEvaluation, ctx.officialEvaluation); assert.equal(document.core.signature, ctx.signature);
  return document.core;
}
export function checkedDirectory(path) {
  const root = resolve('docs/stage5-c01'), out = resolve(path), offset = relative(root, out);
  assert(offset && !offset.startsWith('..') && !offset.startsWith('/') && !offset.includes(':'), 'Synthetic output must be a child of docs/stage5-c01');
  return out;
}
/** Temp wx + file flush + exclusive hard-link publication; never rename over an existing result.
 * No claim is made about directory metadata flush, power-loss durability or network filesystems.
 */
export async function publish(path, bytes, failpoint = async () => {}, label = 'raw') {
  const temp = path + '.tmp-' + randomUUID(); let fd;
  const writeRange = (start, end) => {
    for (let offset = start; offset < end;) {
      const count = writeSync(fd, bytes, offset, end - offset); assert(count > 0, 'Short write made no progress'); offset += count;
    }
  };
  try {
    fd = openSync(temp, 'wx'); const split = Math.max(1, Math.floor(bytes.length / 2));
    writeRange(0, split); await failpoint(label + ':partial', { temp, path });
    writeRange(split, bytes.length); fsyncSync(fd); closeSync(fd); fd = undefined;
    await failpoint(label + ':flushed', { temp, path });
    linkSync(temp, path); // Windows local filesystem: fails EEXIST instead of replacing path.
    unlinkSync(temp); await failpoint(label + ':published', { path });
  } finally { if (fd !== undefined) closeSync(fd); }
}
export async function openStore(directory, ctx) {
  validateContext(ctx); const out = checkedDirectory(directory); mkdirSync(out, { recursive: true });
  const manifest = resolve(out, 'run.json');
  if (existsSync(manifest)) assert.deepEqual(unpack(readFileSync(manifest), ctx, 'run'), { signature: ctx.signature, context: ctx });
  else {
    assert.equal(readdirSync(out).length, 0, 'Unowned output collision');
    await publish(manifest, pack(ctx, 'run', { signature: ctx.signature, context: ctx }), undefined, 'run');
  }
  function rawResult(path) {
    const bytes = readFileSync(path), raw = unpack(bytes, ctx, 'result');
    const condition = ctx.conditions.find(c => c.id === raw.condition?.id); assert(condition, 'Unknown condition');
    assert.deepEqual(raw.condition, condition, 'Condition/spec mismatch'); assert.equal(basename(path), rawName(condition));
    assert.equal(raw.status, 'complete'); assert([1, 2, 'draw'].includes(raw.winner));
    assert.equal(raw.score, score(raw.winner, condition.side), 'Wrong score');
    assert.equal(raw.payloadHash, sha(JSON.stringify(raw.encoded)), 'Payload checksum');
    assert.deepEqual(encode(decode(raw.encoded)), raw.encoded, 'Lossless round trip');
    return { raw, file: basename(path), fileSha256: sha(bytes) };
  }
  function audit() {
    const files = readdirSync(out);
    assert(!files.some(name => name.includes('.tmp-')), 'MANUAL_AUDIT: partial/uncommitted temporary file');
    assert(!files.some(name => name.startsWith('interrupted-')), 'MANUAL_AUDIT: interrupted worker/time ledger');
    const raw = files.filter(n => n.endsWith('.raw.json')).map(n => rawResult(resolve(out, n)));
    assert.equal(new Set(raw.map(r => r.raw.condition.id)).size, raw.length, 'Duplicate raw condition');
    const checkpoints = files.filter(n => /^checkpoint-\d+\.json$/.test(n)).sort();
    let latest = { signature: ctx.signature, rows: [], workerMs: 0, resumes: 0, sequence: -1, interrupted: false };
    for (const file of checkpoints) {
      const cp = unpack(readFileSync(resolve(out, file)), ctx, 'checkpoint');
      assert.equal(file, `checkpoint-${String(cp.sequence).padStart(6, '0')}.json`);
      assert.equal(cp.sequence, latest.sequence + 1, 'Checkpoint sequence gap');
      assert(Number.isFinite(cp.workerMs) && cp.workerMs >= latest.workerMs && cp.workerMs <= 1200000, 'Time budget');
      assert(Number.isInteger(cp.resumes) && cp.resumes >= latest.resumes && cp.resumes <= 1, 'Resume budget');
      assert(cp.rows.length <= 160 && cp.rows.length >= latest.rows.length);
      assert.equal(new Set(cp.rows.map(row => row.id)).size, cp.rows.length, 'Duplicate checkpoint condition');
      for (const row of cp.rows) {
        const actual = raw.find(r => r.raw.condition.id === row.id); assert(actual, 'Checkpoint raw missing');
        assert.equal(row.file, actual.file); assert.equal(row.fileSha256, actual.fileSha256, 'Raw/checkpoint hash mismatch');
        assert.equal(row.winner, actual.raw.winner); assert.equal(row.score, actual.raw.score, 'Raw/checkpoint score mismatch');
      }
      for (const row of latest.rows) assert.deepEqual(cp.rows.find(r => r.id === row.id), row, 'Completed row changed');
      latest = cp;
    }
    assert.equal(raw.length, latest.rows.length, 'MANUAL_AUDIT: valid orphan raw; never rerun');
    return { latest, remaining: ctx.conditions.filter(c => !latest.rows.some(r => r.id === c.id)), raw };
  }
  async function commit(condition, result, budget = { workerMs: 0, resumes: 0 }, failpoint = async () => {}) {
    const before = audit(); assert(!before.latest.rows.some(r => r.id === condition.id), 'Completed condition; never rerun');
    assert.deepEqual(ctx.conditions.find(c => c.id === condition.id), condition, 'Condition outside frozen spec');
    assert([1, 2, 'draw'].includes(result.winner));
    assert(Number.isFinite(budget.workerMs) && budget.workerMs >= before.latest.workerMs && budget.workerMs <= 1200000, 'Time budget');
    assert(Number.isInteger(budget.resumes) && budget.resumes >= before.latest.resumes && budget.resumes <= 1, 'Resume budget');
    await failpoint('before-raw', {});
    const encoded = encode(result.payload), raw = { signature: ctx.signature, condition, status: 'complete',
      winner: result.winner, score: score(result.winner, condition.side), encoded, payloadHash: sha(JSON.stringify(encoded)) };
    const name = rawName(condition), rawPath = resolve(out, name);
    await publish(rawPath, pack(ctx, 'result', raw), failpoint, 'raw'); rawResult(rawPath);
    await failpoint('before-checkpoint', {});
    const row = { id: condition.id, file: name, fileSha256: sha(readFileSync(rawPath)), winner: raw.winner, score: raw.score };
    const cp = { signature: ctx.signature, rows: [...before.latest.rows, row], workerMs: budget.workerMs,
      resumes: budget.resumes, sequence: before.latest.sequence + 1, interrupted: false };
    await publish(resolve(out, `checkpoint-${String(cp.sequence).padStart(6, '0')}.json`), pack(ctx, 'checkpoint', cp), failpoint, 'checkpoint');
    return audit();
  }
  async function saveProgress(budget) {
    const before = audit(), cp = { ...before.latest, sequence: before.latest.sequence + 1,
      workerMs: budget.workerMs, resumes: budget.resumes };
    assert(Number.isFinite(cp.workerMs) && cp.workerMs >= before.latest.workerMs && cp.workerMs <= 1200000, 'Time budget');
    assert(Number.isInteger(cp.resumes) && cp.resumes >= before.latest.resumes && cp.resumes <= 1, 'Resume budget');
    await publish(resolve(out, `checkpoint-${String(cp.sequence).padStart(6, '0')}.json`), pack(ctx, 'checkpoint', cp), undefined, 'checkpoint');
    return audit();
  }
  return { directory: out, audit, commit, saveProgress, readRaw: path => rawResult(path) };
}
