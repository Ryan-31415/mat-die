import { describe, expect, it } from 'vitest';
import { saferFacingCandidate, uncertainShotWeight, updateTacticalAdaptation, verticalReversals } from '@/ai/navigation/tacticalAdaptation';
import type { Observation } from '@/ai/difficulty/learning';

const sample = (time: number, y: number, disabled = false): Observation => ({
  time, y, x: 200, vx: 0, direction: 0, grounded: false, health: 100,
  attackCooldown: 0, observerCooldown: 0, observerX: 100, knockbackX: 0, disabled,
});

describe('bounded tactical adaptation', () => {
  it('distinguishes repeated vertical motion from a single jump or discontinuity', () => {
    const motion = [440, 400, 360, 400, 440, 400, 360].map((y, i) => sample(i * 100, y));
    expect(verticalReversals(motion, 600)).toBe(2);
    expect(verticalReversals(motion.slice(0, 3), 600)).toBe(0);
    expect(verticalReversals([...motion.slice(0, 5), sample(500, 200), sample(600, 220)], 600)).toBe(0);
    expect(verticalReversals([...motion, sample(700, 400, true)], 700)).toBe(0);
    expect(verticalReversals(motion, 3000)).toBe(0);
  });

  it('expires a hold, respects retry delay and leaves previous memory unchanged', () => {
    const initial = updateTacticalAdaptation(undefined, 0, 100, 100, false, true, true);
    const held = updateTacticalAdaptation(initial, 100, 100, 100, true, true, true);
    expect(held.mode).toBe('hold-height');
    expect(initial.mode).toBeUndefined();
    expect(updateTacticalAdaptation(held, 601, 100, 100, true, true, true).mode).toBeUndefined();
    expect(updateTacticalAdaptation(held, 1501, 90, 100, true, true, true).mode).toBe('reposition');
    expect(updateTacticalAdaptation(held, 1501, 90, 100, false, false, true).mode).toBeUndefined();
    expect(updateTacticalAdaptation(held, 1501, 90, 100, true, true, false).mode).toBeUndefined();
  });

  it('discounts long uncertain forecasts without consuming RNG', () => {
    expect(uncertainShotWeight(0, 1000)).toBe(1);
    expect(uncertainShotWeight(4, 500)).toBeLessThan(uncertainShotWeight(4, 100));
    expect(uncertainShotWeight(99, 500)).toBeGreaterThan(0);
  });

  it('corrects automatic fire facing only at equal or lower risk', () => {
    const wrong = { risk: 2, score: 0, facing: false };
    const unsafe = { risk: 3, score: -10, facing: true };
    const safe = { risk: 2, score: 5, facing: true };
    expect(saferFacingCandidate(wrong, [unsafe], c => c.facing)).toBe(wrong);
    expect(saferFacingCandidate(wrong, [unsafe, safe], c => c.facing)).toBe(safe);
    expect(saferFacingCandidate(safe, [wrong], c => c.facing)).toBe(safe);
  });
});
