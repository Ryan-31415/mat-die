import { expect, it } from 'vitest';
import { parseReplayDiagnostics } from './replayDiagnostics';

it('accepts only a matching replay and ordered bounded rows', () => {
  const data = { schemaVersion: 1, provenance: { replay: 'same', ticks: 12, round: 1 },
    first: 4, last: 5, truncated: false, rows: [4, 5].map(tick => ({ tick, events: [], players: [{}, {}] })) };
  expect(parseReplayDiagnostics(data, 'same', 12).rows).toHaveLength(2);
  expect(() => parseReplayDiagnostics(data, 'another', 12)).toThrow();
  expect(() => parseReplayDiagnostics({ ...data, rows: data.rows.slice().reverse() }, 'same', 12)).toThrow();
  expect(parseReplayDiagnostics({ ...data, truncated: true, rows: data.rows.slice(0, 1) }, 'same', 12).rows).toHaveLength(1);
});
