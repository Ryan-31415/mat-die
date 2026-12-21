// @vitest-environment node
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const bench = fileURLToPath(new URL('./ai-benchmark.mjs', import.meta.url));
const replay = fileURLToPath(new URL('./ai-replay.mjs', import.meta.url));
const root = fileURLToPath(new URL('../../', import.meta.url));
const run = (cli: string, ...args: string[]) => execFileSync(process.execPath, [cli, ...args], {
  encoding: 'utf8', timeout: 120_000, stdio: ['ignore', 'pipe', 'pipe'],
});
const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));

describe('on-demand benchmark replay', () => {
  it('regenerates a single unrecorded match, verifies its result and refuses overwrite or mismatches', () => {
    const dir = mkdtempSync(join(tmpdir(), 'mat-die-replay-'));
    const out = join(dir, 'results');
    try {
      run(bench, '--preset', 'quick', '--characters', 'archer', '--difficulties', 'perfect',
        '--maps', 'default', '--seconds', '2', '--workers', '1', '--out', out);
      const path = join(out, 'matches.jsonl');
      const rows = readFileSync(path, 'utf8').trim().split('\n').map(line => JSON.parse(line));
      const args = ['--from', out, '--match-id', '1'];
      expect(existsSync(join(out, 'replays'))).toBe(false);
      expect(JSON.parse(run(replay, ...args)).verified).toBe(true);
      const file = join(out, 'replays', '1.json');
      const recorded = read(file);
      expect(recorded).toMatchObject({
        schemaVersion: 1, matchId: 1, ticks: rows[1].ticks, winner: rows[1].winner,
        termination: rows[1].termination, finalHealth: rows[1].players.map((p: { health: number }) => p.health),
      });
      expect(recorded.p1Inputs).toBeTruthy();
      expect(recorded.p2Inputs).toBeTruthy();
      expect(() => run(replay, ...args)).toThrow('EEXIST');
      expect(() => run(replay, '--from', out, '--match-id', '999')).toThrow('Match ID not found');
      const bad = join(dir, 'bad.json');
      rows[1].players[0].health += 1;
      writeFileSync(path, rows.map(row => JSON.stringify(row)).join('\n') + '\n');
      expect(() => run(replay, ...args, '--out', bad)).toThrow('Replay mismatch: final health');
      expect(existsSync(bad)).toBe(false);
      const metadataPath = join(out, 'metadata.json');
      const metadata = read(metadataPath);
      metadata.engineBundleSha256 = 'invalid';
      writeFileSync(metadataPath, JSON.stringify(metadata));
      expect(() => run(replay, ...args, '--out', bad)).toThrow('Engine bundle hash mismatch');
      expect(existsSync(bad)).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 125_000);

  it('verifies the original baseline for swapped versus matches and supports capped rounds', () => {
    const dir = mkdtempSync(join(tmpdir(), 'mat-die-versus-replay-'));
    const out = join(dir, 'results');
    try {
      run(bench, '--preset', 'versus', '--ai-version', root, '--characters', 'gladiator',
        '--difficulties', 'perfect', '--maps', 'default', '--seeds', '1',
        '--seconds', '0', '--max-ticks', '120', '--workers', '1', '--out', out);
      const args = ['--from', out, '--match-id', '1'];
      expect(() => run(replay, ...args)).toThrow('Versus replay requires --ai-version');
      expect(JSON.parse(run(replay, ...args, '--ai-version', root))).toMatchObject({
        verified: true, termination: 'tick_limit', winner: null, ticks: 120,
      });
      const recorded = read(join(out, 'replays', '1.json'));
      expect(recorded.p1.version).toBe('baseline');
      expect(recorded.p2.version).toBe('current');
      const metadataPath = join(out, 'metadata.json');
      const metadata = read(metadataPath);
      metadata.aiVersionSha256 = 'invalid';
      writeFileSync(metadataPath, JSON.stringify(metadata));
      expect(() => run(replay, ...args, '--ai-version', root, '--out', join(dir, 'bad.json')))
        .toThrow('Baseline AI bundle hash mismatch');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 125_000);
});
