import { describe, expect, it } from 'vitest';
import { parseStagnationEvents, stagnationAt } from './stagnation';
describe('stagnation replay annotations', () => {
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
