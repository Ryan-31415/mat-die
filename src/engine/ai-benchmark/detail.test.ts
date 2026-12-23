import { expect, it } from 'vitest';
import { classifyWindow, createDetail, MAX_DETAIL_BYTES } from './detail.mjs';

it('distinguishes a supported wait, disability, and a stagnant interval', () => {
  const stalled = { waiting: false, constrained: false, stalled: true, progress: false, opponentDamage: 0, complete: true };
  expect(classifyWindow(stalled)).toBe('stagnation');
  expect(classifyWindow({ ...stalled, waiting: true })).toBe('supported-wait');
  expect(classifyWindow({ ...stalled, waiting: true, constrained: true })).toBe('constrained');
  expect(classifyWindow({ ...stalled, progress: true })).toBe('unknown');
  expect(classifyWindow({ ...stalled, complete: false })).toBe('unknown');
});

it('reports a clipped capture and leaves later ticks uninstrumented', () => {
  const detail = createDetail(3, 4);
  const state = { players: [{ maxHealth: 100 }, { maxHealth: 100 }], evaluationState: { controllers: {} } };
  detail.begin(2);
  expect(detail.observer(1, 0)).toBeUndefined();
  detail.begin(3);
  detail.observer(1, 0)!('decision', { payload: 'x'.repeat(MAX_DETAIL_BYTES) });
  detail.end(state, state);
  detail.begin(4);
  expect(detail.observer(1, 0)).toBeUndefined();
  expect(detail.report({})).toMatchObject({ rows: [], truncated: true, omitted: 2 });
});
