// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createAISettings } from '@/types/ai';
import { MAPS } from '@/types/map';
import { seededRandom } from '@/hooks/ai/random';
import { characterOrder, FEATURES, FEATURE_VERSION, infer, loadNetwork } from '@/hooks/ai/ml/network';
import { actionClass, RULES, RECORD_VERSION, labelSamples } from '@/hooks/ai/ml/records';
import { dataset } from '../../scripts/ml/data.mjs';
import { compare, eventCoverage } from '../../scripts/ml/evaluate.mjs';
import { network, step, checkExport } from '../../scripts/ml/fit.mjs';
import { createSchedule, protocol } from '../../scripts/ml/protocol.mjs';
import { domains } from '../../scripts/ml/screen';

const arena = { characterOrder, MAPS, FEATURES, FEATURE_VERSION, infer, loadNetwork, labelSamples, createAISettings,
  RULES, RECORD_VERSION, seededRandom, domains, actionClass };
const hash = (value: string) => createHash('sha256').update(value).digest('hex');

describe('independent learning and evaluation', () => {
  it('reserves opponent-map combinations and non-overlapping seeds across epochs and both seats', () => {
    const { heldOut } = protocol(arena);
    const jobs = (split: string, epoch = 1) => createSchedule(arena, { pairs: 100, seed: 89, split }, 'evaluate', {}, epoch);
    const seen = new Set();
    for (const split of ['train', 'development', 'final']) {
      const rows = jobs(split, split === 'train' ? 103 : 1);
      expect(rows).toHaveLength(200);
      for (let i = 0; i < rows.length; i += 2) {
        const r = rows[i];
        expect(rows[i + 1]).toEqual({ ...r, side: 2 });
        expect(r.side).toBe(1);
        expect(seen.has(r.seed)).toBe(false);
        seen.add(r.seed);
        expect(r.map === heldOut[r.opponent]).toBe(split === 'final');
      }
      expect(new Set(rows.map(r => r.character + '/' + r.opponent)).size).toBe(100);
    }
  });

  it('joins chunks before labeling, groups both perspectives and rematches, and excludes interrupted matches', () => {
    const dir = mkdtempSync(join(tmpdir(), 'mat-die-samples-'));
    const file = join(dir, 'fixtures.jsonl');
    const record = { schema: RECORD_VERSION, rules: RULES, group: 'series', match: 'game', round: 1, part: 0,
      characters: ['ninja','archer'], mode: 'multi', map: 'default', ticks: 600, end: 'chunk', winner: null,
      actions: [], models: [], observations: [1,2].map(side => ({ side, tick: 600, observedTick: 600, observationAge: 0,
        features: Array(FEATURES.length).fill(0), timing: true })) };
    const finish = { ...record, part: 1, ticks: 630, end: 'match', winner: 1, observations: [],
      actions: [{ side: 2, tick: 608, kind: 'attack' }] };
    const rows = [finish, record, { ...record, match: 'rematch' }, { ...finish, match: 'rematch' },
      { ...record, match: 'partial' }, { ...finish, match: 'partial', end: 'round' },
      { ...record, match: 'partial', round: 2, end: 'interrupted' },
      { ...record, match: 'damaged', schema: -1 }];
    try {
      writeFileSync(file, rows.map(r => JSON.stringify(r)).join('\n'), { flag: 'wx' });
      const data = dataset(arena, [file, file], hash);
      expect(data.summary).toMatchObject({ complete: 2, matches: 2, duplicates: 7, interrupted: 1, invalid: 2 });
      const parts = [data.train, data.development, data.final].filter(t => t.length);
      expect(parts).toHaveLength(1);
      expect(parts[0].map(r => r.labels[0])).toEqual([1,0,1,0]);
    } finally {
      unlinkSync(file);
      rmdirSync(dir);
    }
  });

  it('does not count overlapping or same-tick predictions twice or treat a charge release as a second cast', () => {
    const observations = [1, 2, 3].map(tick => ({ tick, observationAge: 0, probabilities: [1,0,1,0,0,0] }));
    const events = eventCoverage(arena, [{ side: 1, recordings: [{ observations, actions: [
      { kind: 'attack', tick: 1, side: 2 }, { kind: 'attack', tick: 4, side: 2 },
      { kind: 'charge', tick: 4, side: 2 }, { kind: 'release', tick: 95, side: 2 },
    ] }] }], 'perfect');
    expect(events[0]).toMatchObject({ onsets: 2, detected: 1, leadTicks: 3 });
    expect(events[1]).toMatchObject({ onsets: 1, detected: 1, actionable: 1 });
    expect(events[2].recall).toBeNull();
  });

  it('learns from positive advantage without changing a masked option and exports identical inference', () => {
    const net = network(arena, 'strategy', 120, []);
    const features = Array(FEATURES.length).fill(0);
    step(net, [{ features, action: 1, advantage: 1, probabilities: [0.5, 0.5, 0] }], 0.1);
    expect(net.layers[0].bias[2]).toBe(0);
    expect(infer(net, features)![1]).toBeGreaterThan(1/3);
    checkExport(arena, net, [features]);
  });

  it('holds on a missing primary situation, rejects incomplete games, and enforces matched seats', () => {
    const pair = (i: number, winner: number) => ({ group: String(i >> 1), side: i % 2 + 1, winner,
      metrics: Object.fromEntries(domains.map(k => [k, { opportunities: k === 'special' ? 0 : 2, mistakes: 1 }])) });
    const rules = Array.from({ length: 60 }, (_, i) => pair(i, 1));
    const other = rules.map(r => ({ ...r, winner: r.side }));
    const comparison = compare(arena, rules, other);
    expect(comparison.quality).toBe(false);
    expect(comparison.intervals.macro.upper).toBeNull();
    expect(comparison.intervals.winRate.lower).toBe(0.5);
    expect(compare(arena, rules, other.map(g => ({ ...g, error: 'tick_limit' }))).status).toBe('incomplete');
    expect(() => compare(arena, rules, [...other].reverse())).toThrow();
  });
});
