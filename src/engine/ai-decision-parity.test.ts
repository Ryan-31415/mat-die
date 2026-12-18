// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { assertTickEqual } from './ai-decision-parity.mjs';

describe('AI tick comparison', () => {
  it('compares exact values, including signed zero and non-JSON values', () => {
    const state = { keys: { a: false }, timing: new Float64Array([Infinity, -0]), memory: undefined };
    expect(() => assertTickEqual(state, structuredClone(state), 'match 1')).not.toThrow();
    const changed = structuredClone(state);
    changed.keys.a = true;
    expect(() => assertTickEqual(state, changed, 'match 1')).toThrow('match 1 tick.keys.a: false -> true');
    expect(() => assertTickEqual({ value: -0 }, { value: 0 }, 'match 1')).toThrow('tick.value');
  });
});
