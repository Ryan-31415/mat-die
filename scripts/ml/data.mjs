import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

import { protocol } from './protocol.mjs';

// A match is indivisible. Never salvage early rounds if storage stopped
// halfway through the match, even when a preceding round was complete.
export function completeMatch(parts) {
  const first = parts[0], last = parts.at(-1);
  if (first.round !== 1 || first.part !== 0 || last.end !== 'match') return false;
  return parts.every((r, i) => {
    if (r.group !== first.group || r.mode !== first.mode || r.map !== first.map ||
        r.characters.join() !== first.characters.join() || r.difficulty !== first.difficulty ||
        JSON.stringify(r.models) !== JSON.stringify(first.models)) return false;
    if (!i) return true;
    const prev = parts[i - 1];
    if (prev.end === 'round') return r.round === prev.round + 1 && r.part === 0;
    return prev.end === 'chunk' && r.round === prev.round && r.part === prev.part + 1 &&
      r.ticks > prev.ticks && r.actions.every(a => a.tick > prev.ticks) && r.observations.every(a => a.tick > prev.ticks);
  });
}

export function dataset(arena, paths, digest, humanPlan) {
  const matches = new Map(), files = [], invalid = new Set();
  const { heldOut } = protocol(arena);
  const summary = { duplicates: 0, interrupted: 0, invalid: 0, complete: 0, matches: 0, counts: {}, byCharacter: {}, byOpponent: {} };
  const actions = new Set(['attack', 'skill', 'shield', 'charge', 'release', 'cancel', 'overcharge', 'ultimate']);
  const id = x => typeof x === 'string' && x.length > 0 && x.length < 256;
  const int = x => Number.isSafeInteger(x) && x >= 0;
  const seat = x => x === 1 || x === 2;
  const valid = r => r && r.schema === arena.RECORD_VERSION && r.rules === arena.RULES &&
    id(r.group) && id(r.match) && int(r.round) && r.round > 0 && int(r.part) && int(r.ticks) && r.ticks > 0 &&
    Array.isArray(r.models) && r.models.every(id) &&
    (r.mode === 'multi' || ['easy','medium','hard','expert','perfect','custom'].includes(r.difficulty)) &&
    ['single', 'multi', 'auto'].includes(r.mode) && Object.hasOwn(arena.MAPS, r.map) &&
    Array.isArray(r.characters) && r.characters.length === 2 && r.characters.every(x => arena.characterOrder.includes(x)) &&
    ['chunk', 'interrupted', 'round', 'match'].includes(r.end) &&
    (r.end === 'chunk' || r.end === 'interrupted' ? r.winner === null : seat(r.winner) || r.winner === 'draw') &&
    Array.isArray(r.observations) && Array.isArray(r.actions) &&
    r.actions.every(a => a && seat(a.side) && actions.has(a.kind)) &&
    r.observations.every(s => s && seat(s.side) && (r.mode !== 'single' || s.side === 2) && int(s.observedTick) &&
      s.observedTick <= s.tick && Number.isFinite(s.observationAge) && s.observationAge >= 0 &&
      Math.max(0, s.tick - Math.round(s.observationAge * 0.06)) === s.observedTick &&
      (s.probabilities === undefined || Array.isArray(s.probabilities) && s.probabilities.length === 6 &&
        s.probabilities.every(p => Number.isFinite(p) && p >= 0 && p <= 1)) && typeof s.timing === 'boolean' && Array.isArray(s.features) &&
      s.features.length === arena.FEATURES.length && s.features.every(v => Number.isFinite(v) && Math.abs(v) <= 1)) &&
    [r.actions, r.observations].every(list => list.every((a, i) => int(a.tick) && a.tick >= 1 && a.tick <= r.ticks && (!i || a.tick >= list[i - 1].tick)));

  for (const path of paths) {
    const text = readFileSync(path, 'utf8');
    files.push(digest(text));
    for (const line of text.split(/\r?\n/)) {
      if (!line.trim()) continue;
      let r;
      try { r = JSON.parse(line); } catch { summary.invalid++; continue; }
      const assigned = humanPlan?.matches.get(r?.match);
      if (assigned && (humanPlan.finalOnly ? assigned.fold !== null : assigned.fold === null)) {
        assert.equal(r.group, assigned.group, 'Human group differs from frozen partition');
        continue;
      }
      if (!valid(r)) {
        if (id(r?.match)) invalid.add(r.match);
        summary.invalid++;
        continue;
      }
      if (!matches.has(r.match)) matches.set(r.match, new Map());
      const parts = matches.get(r.match);
      const key = r.round + '/' + r.part;
      if (parts.has(key)) {
        assert.deepEqual(parts.get(key), r, 'Conflicting record with duplicate ID');
        summary.duplicates++;
      } else parts.set(key, r);
    }
  }
  const rows = { train: [], development: [], final: [] };
  const groups = new Map();
  const humanMatches = new Set();
  const count = (table, k) => { table[k] = (table[k] ?? 0) + 1; };
  for (const [match, parts] of matches) {
    const chunks = [...parts.values()].sort((a, b) => a.round - b.round || a.part - b.part);
    if (invalid.has(match) || !completeMatch(chunks)) {
      summary.interrupted++;
      continue;
    }
    const { mode, group, map, characters } = chunks[0];
    const partition = parseInt(digest(group).slice(0, 8), 16) % 10;
    let split = mode === 'auto' ? group.split('/')[0] : partition < 8 ? 'train' : partition === 8 ? 'development' : 'final';
    if (mode !== 'auto' && humanPlan) {
      const expected = humanPlan.matches.get(match);
      assert(expected?.group === group, 'Human match missing from the frozen partition');
      split = expected.fold === null ? 'final' : expected.fold === humanPlan.fold ? 'development' : 'train';
      if (humanPlan.finalOnly ? split !== 'final' : split === 'final') continue;
      humanMatches.add(match);
    }
    assert(Object.hasOwn(rows, split), 'Unknown group namespace');
    if (mode === 'auto') {
      const [name, seed, candidate, opponent, arenaId, pattern] = group.split('/');
      const side = Number(match.slice(-1));
      assert(seat(side) && match === group + '/' + side && characters[side - 1] === candidate &&
        characters[2 - side] === opponent && arenaId === map && ['rules', 'feint'].includes(pattern));
      assert(int(Number(seed)) && Math.floor(Number(seed) / 0x40000000) === ['train', 'development', 'final'].indexOf(name));
      assert.equal(heldOut[opponent] === map, name === 'final', 'Reserved matchup leaked across partitions');
      assert(chunks.every(r => r.observations.every(s => s.side === side)));
    }
    assert(!groups.has(group) || groups.get(group) === split, 'Group appeared in multiple partitions');
    groups.set(group, split);
    summary.matches++;
    const observations = [], events = [];
    for (const chunk of chunks) {
      for (const sample of chunk.observations) observations.push(sample);
      for (const event of chunk.actions) events.push(event);
      if (chunk.end === 'chunk') continue;
      const key = split + '/' + mode;
      for (const { sample, ...targets } of arena.labelSamples(observations, events, chunk.ticks)) {
        rows[split].push({ features: sample.features, ...targets, group, mode, probabilities: sample.probabilities });
        count(summary.counts, key);
        count(summary.byCharacter, key + '/' + characters[sample.side - 1]);
        count(summary.byOpponent, key + '/' + characters[2 - sample.side]);
      }
      observations.length = events.length = 0;
      summary.complete++;
    }
  }
  if (humanPlan) {
    const expected = [...humanPlan.matches.values()].filter(row => humanPlan.finalOnly === (row.fold === null));
    assert(expected.every(row => humanMatches.has(row.match)), 'Frozen human partition is missing a complete match');
  }
  return { ...rows, summary, files };
}
