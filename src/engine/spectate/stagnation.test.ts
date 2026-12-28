import { describe, expect, it } from 'vitest';
import { parseStagnationEvents, stagnationAt } from './stagnation';
describe('stagnation replay annotations', () => {
  it('validates optional failure annotations and preserves legacy recordings', () => {
    const annotated = [[{ tick: 15, kind: 'normal', failure: { kind: 'attack', phase: 'applied' } }], []];
    expect(parseStagnationEvents(annotated, 30)).toEqual(annotated);
    const shot = { tick: 20, kind: 'static', failure: { kind: 'missed-opportunity', mode: 'recheck', phase: 'improved' } };
    expect(parseStagnationEvents([[shot], []], 30)).toEqual([[shot], []]);
    expect(parseStagnationEvents([[{ ...shot, failure: { ...shot.failure, mode: 'constructor' } }], []], 30)).toBeUndefined();
    expect(parseStagnationEvents([[{ tick: 15, kind: 'normal', failure: { kind: 'attack', phase: '__proto__' } }], []], 30)).toBeUndefined();
  });

  it('validates ordered bounded events and selects by tick', () => {
    const events = parseStagnationEvents([[{ tick: 180, kind: 'static' }, { tick: 300, kind: 'normal' }], []], 600)!;
    expect(stagnationAt(events[0], 179)).toBe('normal');
    expect(stagnationAt(events[0], 180)).toBe('static');
    expect(stagnationAt(events[0], 300)).toBe('normal');
    expect(parseStagnationEvents([[{ tick: 601, kind: 'static' }], []], 600)).toBeUndefined();
    expect(parseStagnationEvents([[{ tick: 1, kind: 'constructor' }], []], 600)).toBeUndefined();
    expect(parseStagnationEvents([[{ tick: 1, kind: 'static' }, { tick: 1, kind: 'normal' }], []], 600)).toBeUndefined();
  });
});
