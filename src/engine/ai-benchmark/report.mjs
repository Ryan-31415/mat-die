// Output writing: matches.jsonl/csv, summary, metadata and replay files. The
// metadata file is written last; its presence marks a complete run.
import { createWriteStream, mkdirSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { availableParallelism, cpus } from 'node:os';
import { AI_TIMING_BUCKET_UPPER_MS, AI_TIMING_PHASES, AI_INTERNAL_TIMING_PHASES } from './profile.mjs';
import { csv, matchCsvRow, mcnemarSeats } from './aggregate.mjs';

import { aggregateMatchStagnation } from './stagnation.mjs';

export function buildMetadata(config, engine, run, sources) {
  const ticks = run.results.reduce((n, row) => n + row.ticks, 0);
  return {
    schemaVersion: 5,
    commit: sources.commit ?? null,
    dirty: sources.dirty ?? null,
    ...(sources.sourceRoot && { sourceRoot: sources.sourceRoot, harnessCommit: sources.harnessCommit ?? null }),
    engineBundleSha256: sources.engineSha256,
    aiVersionSha256: sources.aiVersionSha256 ?? null,
    aiVersionName: sources.aiVersionName ?? null,
    completedAt: new Date().toISOString(), node: process.version, cpu: cpus()[0]?.model,
    availableParallelism: availableParallelism(), config,
    aiTiming: { enabled: config.profileAI, internalEnabled: config.profileAIInternal, rawDecisionEnabled: config.rawDecision,
      phases: config.profileAIInternal ? [...AI_TIMING_PHASES, ...AI_INTERNAL_TIMING_PHASES] : AI_TIMING_PHASES,
      percentileMethod: 'mergeable log histogram; approximate upper bound in milliseconds; null on overflow',
      histogramBucketUpperMs: AI_TIMING_BUCKET_UPPER_MS },
    settings: Object.fromEntries(config.difficulties.map(id => [id, engine.createAISettings(id)])),
    matches: run.results.length, completedMatches: run.results.filter(row => row.winner !== null).length,
    unfinishedMatches: run.results.filter(row => row.winner === null).length,
    workers: run.workers, ticks, wallMs: run.wallMs,
    matchLoopMs: run.results.reduce((n, row) => n + row.elapsedMs, 0),
    simulatedMs: run.results.reduce((n, row) => n + row.simulatedMs, 0),
    matchesPerSecond: run.results.length * 1000 / run.wallMs,
    ticksPerSecond: ticks * 1000 / run.wallMs,
  };
}

export async function writeOutputs(out, results, summary, metadata, config, matchups) {
  await pipeline(Readable.from((function* () {
    for (const row of results) {
      const { replay, ...rowWithoutReplay } = row;
      yield JSON.stringify(replay ? { ...rowWithoutReplay, replayFile: 'replays/' + row.id + '.json' } : rowWithoutReplay) + '\n';
    }
  })()), createWriteStream(join(out, 'matches.jsonl'), { flags: 'wx' }));
  await pipeline(Readable.from((function* () {
    const columns = new Set();
    for (const match of results) {
      for (const key of Object.keys(matchCsvRow(match))) columns.add(key);
    }
    const keys = [...columns];
    const cell = value => '"' + String(value ?? '').replaceAll('"', '""') + '"';
    yield keys.map(cell).join(',') + '\n';
    for (const match of results) {
      const row = matchCsvRow(match);
      yield keys.map(key => cell(row[key])).join(',') + '\n';
    }
  })()), createWriteStream(join(out, 'matches.csv'), { flags: 'wx' }));
  if (config.replay) {
    mkdirSync(join(out, 'replays'), { recursive: true });
    for (const row of results) {
      if (!row.replay) continue;
      const { p1, p2, replay, ...rest } = row;
      const file = {
        schemaVersion: 1, matchId: row.id, map: row.map, swap: row.swap, seedIndex: row.seedIndex,
        environmentSeed: row.environmentSeed, seconds: row.seconds, maxTicks: row.maxTicks,
        startTime: 10_000, ticks: replay.ticks, engineBundleSha256: metadata.engineBundleSha256,
        p1: { difficulty: p1.difficulty, character: p1.character, seed: p1.seed, version: p1.version ?? 'current' },
        p2: { difficulty: p2.difficulty, character: p2.character, seed: p2.seed, version: p2.version ?? 'current' },
        winner: row.winner, termination: row.termination,
        finalHealth: row.players.map(player => player.health),
        p1Inputs: replay.p1Inputs, p2Inputs: replay.p2Inputs,
        ...rest,
      };
      delete file.players; delete file.elapsedMs; delete file.replay;
      await writeFile(join(out, 'replays', row.id + '.json'), JSON.stringify(file) + '\n');
    }
  }
  await writeFile(join(out, 'summary.csv'), csv(summary));
  await writeFile(join(out, 'summary.json'), JSON.stringify(summary, null, 2) + '\n');
  const stagnation = aggregateMatchStagnation(results);
  if (stagnation) metadata.stagnation = stagnation;
  if (matchups === 'versus') {
    metadata.versusSeats = mcnemarSeats(results);
    if (config.versusSeedDesign === 'crossed-v1') {
      // Two seat pairs in each seed block are correlated, not independent.
      metadata.versusSeats.pValueInterpretation = 'descriptive only; crossed pairs share seeds and environment';
      metadata.versusSeedBlocks = new Set(results.map(row => row.seedBlock)).size;
      const counts = new Map();
      for (const row of results) {
        const key = row.seedIndex + ':' + row.seedSwap;
        const group = counts.get(key) ?? { seedIndex: row.seedIndex, seedSwap: row.seedSwap,
          games: 0, currentWins: 0, baselineWins: 0, draws: 0, unfinished: 0 };
        group.games++;
        if (row.winner === null) group.unfinished++;
        else if (row.winner === 'draw') group.draws++;
        else if ((row.winner === 1) === (row.swap === false)) group.currentWins++;
        else group.baselineWins++;
        counts.set(key, group);
      }
      metadata.versusSeedAssignments = [...counts.values()].sort((a, b) =>
        a.seedIndex - b.seedIndex || Number(a.seedSwap) - Number(b.seedSwap));
    }
  }
  // Written last: its presence marks a complete run.
  await writeFile(join(out, 'metadata.json'), JSON.stringify(metadata, null, 2) + '\n');
}
