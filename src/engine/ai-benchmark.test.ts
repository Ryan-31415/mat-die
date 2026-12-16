// @vitest-environment node

import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const cli = fileURLToPath(new URL('./ai-benchmark.mjs', import.meta.url));
const run = (...args: string[]) => execFileSync(process.execPath, [cli, ...args], {
  encoding: 'utf8', timeout: 120_000,
});

describe('headless AI benchmark', () => {
  it('produces identical outcomes with one and two workers', () => {
    expect(run('--self-test')).toContain('AI benchmark self-test passed');
  }, 125_000);

  it('writes complete, ordered results and metadata', () => {
    const dir = mkdtempSync(join(tmpdir(), 'mat-die-bench-'));
    const out = join(dir, 'results');
    try {
      run('--preset', 'smoke', '--characters', 'archer', '--seconds', '2',
        '--workers', '2', '--out', out);
      const metadata = JSON.parse(readFileSync(join(out, 'metadata.json'), 'utf8'));
      const rows = readFileSync(join(out, 'matches.jsonl'), 'utf8').trim().split('\n').map(line => JSON.parse(line));
      expect(metadata.matches).toBe(6);
      expect(metadata.workers).toBe(2);
      expect(rows.map(row => row.id)).toEqual([0, 1, 2, 3, 4, 5]);
      expect(rows.every(row => [1, 2, 'draw'].includes(row.winner))).toBe(true);
      expect(readFileSync(join(out, 'matches.csv'), 'utf8').trim().split('\n')).toHaveLength(7);
      expect(readFileSync(join(out, 'summary.csv'), 'utf8')).toContain('crossDifficulty');
      expect(() => run('--preset', 'smoke', '--out', out)).toThrow();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 125_000);
});
