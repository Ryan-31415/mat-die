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
  it('does not credit ambiguous waits as confirmed nonstrategic stagnation', () => {
    const fixture = (now: number, bothConstrained: boolean) => ({
      ...state(now), roundTimeRemaining: 10,
      players: [{ x: 0, y: 0, health: 80, maxHealth: 100 }, {
        x: 300, y: 0, health: 60, maxHealth: 100, isFrozen: bothConstrained,
      }],
    });
    const t = createMatchStagnation(fixture(0, false));
    for (let now = 100; now <= 4000; now += 100) recordMatchStagnation(t, fixture(now, false));
    for (let now = 4100; now <= 6000; now += 100) recordMatchStagnation(t, fixture(now, true));
    expect(matchStagnationSummary(t)).toMatchObject({
      stagnationMs: 3000, nonStrategicMs: 0, unknownMs: 1000,
    });
  });

  it('reports absolute durations and weights shorter rounds by their simulated time', () => {
    const match = (simulatedMs: number) => {
      const tracker = createMatchStagnation(state(0));
      for (let now = 100; now <= simulatedMs; now += 100) recordMatchStagnation(tracker, state(now));
      return { simulatedMs, stagnation: matchStagnationSummary(tracker) };
    };
    expect(aggregateMatchStagnation([match(2000), match(6000)])).toMatchObject({
      simulatedMs: 8000, nonStrategicMs: 3000, unknownMs: 0, nonStrategicRate: 0.375,
    });
  });

  it('distinguishes motion without contact and missing diagnostics', () => {
    const t = createMatchStagnation(state(0));
    for (let now = 100; now <= 6000; now += 100) recordMatchStagnation(t, state(now, 0, now % 200 ? 20 : 0));
    expect(matchStagnationSummary(t)).toMatchObject({ dynamicStagnationMs: 3000, staticStagnationMs: 0 });
    expect(matchStagnationSummary(createMatchStagnation({ now: 0 }))).toBeUndefined();
  });
});
