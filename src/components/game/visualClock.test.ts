import { describe, expect, it } from 'vitest';
import { sampleAnimation, visualRandom } from './visualClock';

describe('simulation visual clock', () => {
  it('samples fixed simulation time rather than advancing a wall clock', () => {
    expect(sampleAnimation(150)).toEqual({ animationPlayState: 'paused', animationDelay: '-150ms' });
    expect(sampleAnimation(150)).toEqual(sampleAnimation(150));
    expect(sampleAnimation(150 + 1000 / 60).animationDelay).not.toBe(sampleAnimation(150).animationDelay);
    expect(sampleAnimation(200, 500).animationDelay).toBe('300ms');
  });
  it('keeps particle variation stable across renders', () => {
    expect(visualRandom(1, 2)).toBe(visualRandom(1, 2));
    expect(visualRandom(1, 2)).not.toBe(visualRandom(2, 2));
    expect(visualRandom(1, 2)).toBeGreaterThanOrEqual(0);
    expect(visualRandom(1, 2)).toBeLessThan(1);
  });
});
