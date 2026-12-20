import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { completeMatch } from './data.mjs';

const [original, expanded, output] = process.argv.slice(2);
assert(original && expanded && output, 'Provide original JSONL, expanded JSONL and a new manifest path');
const read = path => readFileSync(path, 'utf8').split(/\r?\n/).filter(line => line.trim()).map(line => JSON.parse(line));
const originalRows = read(original);
const expandedRows = read(expanded);
const key = row => JSON.stringify([row.match, row.round, row.part]);
const parts = new Map(expandedRows.map(row => [key(row), row]));
assert.equal(parts.size, expandedRows.length, 'Duplicate part in expanded input');
for (const row of originalRows) assert.deepEqual(parts.get(key(row)), row, 'Original part differs');
const oldGroups = new Set(originalRows.map(row => row.group));
const matches = Map.groupBy(expandedRows, row => row.match);
const complete = [...matches.values()]
  .map(rows => rows.sort((a, b) => a.round - b.round || a.part - b.part))
  .filter(completeMatch).map(rows => rows[0]);
const final = complete.filter(row => !oldGroups.has(row.group) && row.mode === 'single' && row.difficulty === 'perfect');
const holdout = new Set(final.map(row => row.group));
const development = complete.filter(row => !holdout.has(row.group));
assert.equal(complete.length, 56);
assert.equal(final.length, 13);
assert.equal(development.length, 43);
const digest = group => createHash('sha256').update(group).digest('hex');
const groups = [...new Set(development.map(row => row.group))].sort((a, b) => digest(a).localeCompare(digest(b)));
assert.equal(groups.length, 40);
const folds = new Map(groups.map((group, index) => [group, index % 5 + 1]));
const manifest = complete.map(({ match, group }) => ({ match, group, fold: folds.get(group) ?? null }));
writeFileSync(output, JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx' });
console.log({ development: development.length, final: final.length, developmentGroups: groups.length });
