// Regenerate a single recorded benchmark match without recording the whole run.
import assert from 'node:assert/strict';
import { createReadStream } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { bundleEngine, loadEngine, loadAIVersion, sha256 } from './ai-benchmark/bundle.mjs';
import { MATCH_START_TIME, runMatch } from './ai-benchmark/match.mjs';
import { createDetail, MAX_DETAIL_TICKS } from './ai-benchmark/detail.mjs';
import { resimulateMatch } from './ai-benchmark/replay.mjs';

async function findMatch(directory, id) {
  const input = createReadStream(join(directory, 'matches.jsonl'), { encoding: 'utf8' });
  const lines = createInterface({ input, crlfDelay: Infinity });
  let found;
  try {
    for await (const line of lines) {
      if (!line.trim()) continue;
      const row = JSON.parse(line);
      if (row.id !== id) continue;
      assert(!found, 'Duplicate match ID: ' + id);
      found = row;
    }
  } finally {
    lines.close();
    input.destroy();
  }
  assert(found, 'Match ID not found: ' + id);
  return found;
}

export function verifyOutcome(expected, actual) {
  for (const key of ['winner', 'termination', 'ticks']) {
    assert.equal(actual[key], expected[key], 'Replay mismatch: ' + key);
  }
  assert.deepEqual(actual.finalHealth, expected.finalHealth, 'Replay mismatch: final health');
}

export async function regenerateReplay({ from, matchId, sourceRoot, aiVersion, out, ticks }) {
  assert(Number.isSafeInteger(matchId) && matchId >= 0, 'Match ID must be a nonnegative integer');
  const directory = resolve(from);
  const metadata = JSON.parse(await readFile(join(directory, 'metadata.json'), 'utf8'));
  assert.equal(metadata.schemaVersion, 5, 'Only benchmark schema 5 is supported');
  assert(typeof metadata.engineBundleSha256 === 'string', 'Missing engine bundle hash');
  const row = await findMatch(directory, matchId);
  assert(Number.isSafeInteger(row.ticks) && row.ticks > 0, 'Invalid original tick count');
  assert(Number.isInteger(row.seconds) && row.seconds >= 0 && row.seconds <= 600, 'Invalid round time limit');
  assert(Array.isArray(row.players) && row.players.length === 2 &&
    row.players.every(player => Number.isFinite(player.health)), 'Missing original final health');

  const source = await bundleEngine(sourceRoot ? resolve(sourceRoot) : undefined);
  assert.equal(sha256(source), metadata.engineBundleSha256,
    'Engine bundle hash mismatch; use --source-root with the original checkout and dependencies');
  const engine = loadEngine(source);
  const versus = metadata.config.matchups === 'versus';
  const tactical = metadata.config.matchups === 'tactical-comparison';
  for (const agent of [row.p1, row.p2]) {
    assert(Object.hasOwn(engine.CHARACTERS, agent.character), 'Unknown character');
    assert(engine.AI_PRESET_IDS.includes(agent.difficulty), 'Unknown difficulty');
    assert(Number.isInteger(agent.seed) && agent.seed >= 0 && agent.seed <= 0xffffffff, 'Invalid AI seed');
    assert(agent.version === undefined || ((versus || tactical) && agent.version === 'baseline'), 'Unknown AI version');
  }
  assert(Object.hasOwn(engine.MAPS, row.map), 'Unknown map');
  assert(Number.isInteger(row.environmentSeed) && row.environmentSeed >= 0 &&
    row.environmentSeed <= 0xffffffff, 'Invalid environment seed');
  assert(!versus || Number(row.p1.version === 'baseline') + Number(row.p2.version === 'baseline') === 1,
    'Versus match must contain exactly one baseline agent');
  let versions;
  if (versus || tactical && (row.p1.version === 'baseline' || row.p2.version === 'baseline')) {
    assert(aiVersion, versus ? 'Versus replay requires --ai-version with the original baseline checkout or bundle'
      : 'Tactical comparison replay requires --ai-version for a baseline agent');
    assert(typeof metadata.aiVersionSha256 === 'string', 'Missing baseline bundle hash');
    const baseline = await loadAIVersion(aiVersion);
    assert.equal(baseline.bundleSha256, metadata.aiVersionSha256, 'Baseline AI bundle hash mismatch');
    versions = { baseline: baseline.api };
  } else {
    assert(!aiVersion, '--ai-version is only valid when the selected match uses a baseline AI');
  }

  // The original tick count also bounds an originally unlimited round, so a
  // divergent regeneration cannot hang indefinitely.
  const job = {
    id: row.id, pair: row.pair, swap: row.swap, seedIndex: row.seedIndex,
    map: row.map, environmentSeed: row.environmentSeed, p1: row.p1, p2: row.p2,
    seconds: row.seconds, maxTicks: row.seconds === 0 ? row.ticks : null,
    diagnostics: row.diagnostics, profileAI: false, profileAIInternal: false,
    rawDecision: false, replay: true,
  };
  const expected = {
    winner: row.winner, termination: row.termination, ticks: row.ticks,
    finalHealth: row.players.map(player => player.health),
  };
  let detail;
  if (ticks !== undefined) {
    assert(/^\d+:\d+$/.test(ticks), 'Diagnostic ticks must be FIRST:LAST (inclusive, one-based)');
    const [first, last] = ticks.split(':').map(Number);
    assert(first >= 1 && last >= first && last <= row.ticks && last - first < MAX_DETAIL_TICKS, 'Invalid diagnostic tick range');
    job.diagnostics = true;
    detail = createDetail(first, last);
  }
  const result = runMatch(engine, job, versions, detail);
  verifyOutcome(expected, { ...result, finalHealth: result.players.map(player => player.health) });
  assert.equal(result.replay.ticks, row.ticks, 'Incomplete replay input log');
  const file = {
    schemaVersion: 1, matchId: row.id, map: row.map, swap: row.swap, seedIndex: row.seedIndex,
    ...(row.seedBlock !== undefined && { seedBlock: row.seedBlock }),
    ...(row.seedSwap !== undefined && { seedSwap: row.seedSwap }),
    environmentSeed: row.environmentSeed, seconds: row.seconds, maxTicks: row.maxTicks,
    startTime: MATCH_START_TIME, engineBundleSha256: metadata.engineBundleSha256,
    p1: { ...row.p1, version: row.p1.version ?? 'current' },
    p2: { ...row.p2, version: row.p2.version ?? 'current' },
    ...expected, p1Inputs: result.replay.p1Inputs, p2Inputs: result.replay.p2Inputs,
    ...(detail && { cloneInputs: result.replay.cloneInputs }),
  };
  const playback = resimulateMatch(engine, file, detail && ((tick, state, combatEvents) => {
    const record = detail.rowAt(tick);
    if (!record) return;
    assert.deepEqual(state.players.map(p => [p.x, p.y, p.health, p.mana]),
      record.players.map(p => [p.x, p.y, p.hp, p.mana]), 'Playback state mismatch at tick ' + tick);
    assert.deepEqual(combatEvents, record.combatEvents, 'Playback combat event mismatch at tick ' + tick);
  }));
  // The input-only player labels an active, capped round as timeout.
  if (row.termination === 'tick_limit' && playback.winner === null) playback.termination = 'tick_limit';
  verifyOutcome(expected, playback);

  const output = resolve(out ?? join(directory, 'replays', matchId + '.json'));
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, JSON.stringify(file) + '\n', { flag: 'wx' });
  if (!detail) return { output, matchId, verified: true, ...expected };
  const diagnostics = output + '.diagnostics.json';
  const capture = detail.report({ matchId, map: file.map, seed: file.environmentSeed, engine: file.engineBundleSha256,
    baseline: metadata.aiVersionSha256, p1: file.p1, p2: file.p2, seconds: file.seconds, ticks: file.ticks, round: 1,
    replay: sha256(JSON.stringify(file)) });
  await writeFile(diagnostics, JSON.stringify(capture) + '\n', { flag: 'wx' });
  return { output, diagnostics, matchId, verified: true, ...expected };
}

async function main() {
  const { values: args } = parseArgs({ options: {
    help: { type: 'boolean', short: 'h' }, from: { type: 'string' },
    'match-id': { type: 'string' }, 'source-root': { type: 'string' },
    'ai-version': { type: 'string' }, out: { type: 'string' }, ticks: { type: 'string' },
  } });
  if (args.help) {
    console.log('npm run bench:replay -- --from DIR --match-id ID [--source-root DIR] [--ai-version DIR|FILE] [--out FILE] [--ticks FIRST:LAST]');
    return;
  }
  assert(args.from && /^\d+$/.test(args['match-id'] ?? ''), '--from and --match-id are required');
  const result = await regenerateReplay({
    from: args.from, matchId: Number(args['match-id']), sourceRoot: args['source-root'],
    aiVersion: args['ai-version'], out: args.out, ticks: args.ticks,
  });
  console.log(JSON.stringify(result, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => { console.error(error); process.exitCode = 1; });
}
