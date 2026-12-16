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
      expect(metadata.schemaVersion).toBe(2);
      expect(metadata.completedMatches).toBe(6);
      expect(metadata.unfinishedMatches).toBe(0);
      expect(metadata.workers).toBe(2);
      expect(rows.map(row => row.id)).toEqual([0, 1, 2, 3, 4, 5]);
      expect(rows.every(row => [1, 2, 'draw'].includes(row.winner))).toBe(true);
      const csv = readFileSync(join(out, 'matches.csv'), 'utf8').trim().split('\n');
      expect(csv).toHaveLength(7);
      expect(csv[0]).toContain('p1_environmentDamage');
      expect(csv[0]).toContain('p1_actions_attack_uses');
      expect(csv[0]).toContain('p2_damageByOrigin_opponent');
      for (const row of rows) {
        for (const p of row.players) {
          expect(p.environmentDamage).toBeCloseTo(p.damageByKind.environment + p.environmentBurnDamage, 8);
          expect(Object.values(p.damageByOrigin as Record<string, number>).reduce((a, b) => a + b, 0)).toBeCloseTo(p.receivedDamage, 8);
        }
      }
      const summary = JSON.parse(readFileSync(join(out, 'summary.json'), 'utf8'));
      expect(summary.every((row: { environmentDamage?: number; actions_attack_uses?: number }) =>
        typeof row.environmentDamage === 'number' && typeof row.actions_attack_uses === 'number')).toBe(true);
      expect(readFileSync(join(out, 'summary.csv'), 'utf8')).toContain('crossDifficulty');
      expect(() => run('--preset', 'smoke', '--out', out)).toThrow();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 125_000);
  it('accepts unlimited rounds without a default cap and rejects finite caps', () => {
    for (const seconds of ['0', 'unlimited']) {
      const plan = JSON.parse(run('--preset', 'smoke', '--seconds', seconds, '--dry-run'));
      expect(plan.config).toMatchObject({ seconds: 0, maxTicks: null });
    }
    expect(() => run('--seconds', '60', '--max-ticks', '120', '--dry-run')).toThrow();
  }, 125_000);

  it('keeps capped unlimited games out of win/loss/draw and reports null rates', () => {
    const dir = mkdtempSync(join(tmpdir(), 'mat-die-bench-'));
    const out = join(dir, 'results');
    try {
      run('--preset', 'smoke', '--characters', 'archer', '--seconds', 'unlimited',
        '--max-ticks', '120', '--workers', '2', '--out', out);
      const rows = readFileSync(join(out, 'matches.jsonl'), 'utf8').trim().split('\n').map(line => JSON.parse(line));
      expect(rows.some(row => row.termination === 'tick_limit')).toBe(true);
      expect(rows.every(row => row.termination === 'ko' ||
        (row.termination === 'tick_limit' && row.winner === null && row.ticks === 120))).toBe(true);
      const metadata = JSON.parse(readFileSync(join(out, 'metadata.json'), 'utf8'));
      expect(metadata.unfinishedMatches).toBe(rows.filter(row => row.winner === null).length);
      const summary = JSON.parse(readFileSync(join(out, 'summary.json'), 'utf8'));
      for (const row of summary) {
        expect(row.games).toBe(row.wins + row.losses + row.draws + row.unfinished);
        if (!row.completedGames) {
          expect(row.winRate).toBeNull();
          expect(row.scoreRate).toBeNull();
        }
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 125_000);

});
