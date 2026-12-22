import { describe, expect, it } from 'vitest';
import { createMatchStagnation, recordMatchStagnation, matchStagnationSummary, aggregateMatchStagnation } from './stagnation.mjs';
const state = (now: number, opponentDamage = 0, x = 0) => ({
  now, players: [{ x, y: 0 }, { x: 300, y: 0 }],
  diagnostics: { damageByOrigin: { opponent: [opponentDamage, 0], environment: [now, 0] } },
});
describe('objective stagnation', () => {
  it('counts once per match and ignores environment damage', () => {
    const t = createMatchStagnation(state(0));
    for (let now = 100; now <= 6000; now += 100) recordMatchStagnation(t, state(now));
    const result = matchStagnationSummary(t);
    expect(result).toMatchObject({ stagnationCount: 1, stagnationMs: 3000, staticStagnationMs: 3000, stagnationRate: 0.5 });
    expect(aggregateMatchStagnation([{ stagnation: result, simulatedMs: 6000 }, { simulatedMs: 6000 }]))
      .toMatchObject({ matches: 1, stagnationMatches: 1, stagnationMs: 3000, stagnationRate: 0.5 });
    recordMatchStagnation(t, state(6100, 10));
    expect(matchStagnationSummary(t).stagnationMs).toBe(3000);
  });
  it('distinguishes motion without contact and missing diagnostics', () => {
    const t = createMatchStagnation(state(0));
    for (let now = 100; now <= 6000; now += 100) recordMatchStagnation(t, state(now, 0, now % 200 ? 20 : 0));
    expect(matchStagnationSummary(t)).toMatchObject({ dynamicStagnationMs: 3000, staticStagnationMs: 0 });
    expect(matchStagnationSummary(createMatchStagnation({ now: 0 }))).toBeUndefined();
  });
});
