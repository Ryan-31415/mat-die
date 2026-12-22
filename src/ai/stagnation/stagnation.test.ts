import { describe, expect, it } from 'vitest';
import { trackStagnation } from './tracker';
import { stagnationScore } from './policy';
import type { StagnationMemory, StagnationSample } from './types';

const sample = (now: number, extra: Partial<StagnationSample> = {}): StagnationSample =>
  ({ now, x: 0, y: 0, enemyX: 300, enemyY: 0, health: 100, enemyHealth: 100,
    distance: 300, waiting: false, ownThreat: false, enemyThreat: false, ...extra });
function simulate(change: (now: number) => Partial<StagnationSample>) {
  let state: StagnationMemory | undefined;
  for (let now = 0; now <= 6000; now += 100) state = trackStagnation(state, sample(now, change(now)));
  return state!;
}
describe('tactical stagnation', () => {
  it('detects static inactivity without mutating its input', () => {
    const state = simulate(() => ({}));
    expect(state.kind).toBe('static'); expect(state.count).toBe(1);
    expect(state.totalMs).toBe(3000);
    const next = trackStagnation(state, sample(6100));
    expect(next.totalMs).toBe(3100); expect(state.totalMs).toBe(3000);
  });
  it('does not mistake repeated travel for contact', () => {
    const state = simulate(now => ({ x: now % 200 ? 20 : 0, distance: now % 200 ? 280 : 300 }));
    expect(state.kind).toBe('dynamic'); expect(state.totalMs).toBe(3000);
  });
  it('allows intentional waiting and ignores unsupported damage attribution', () => {
    expect(simulate(() => ({ waiting: true })).kind).toBe('strategic');
    expect(simulate(now => ({ health: 100 - now / 100 })).kind).toBe('static');
  });
  it('resets on observed contact and does not double count a successful attempt', () => {
    const state = { ...simulate(() => ({})), attemptAt: 6000, attempts: 1 };
    const next = trackStagnation(state, sample(6100, { enemyHealth: 90, ownThreat: true }));
    expect(next.kind).toBe('normal'); expect(next.resolved).toBe(1);
    expect(trackStagnation(next, sample(6200, { enemyHealth: 80, ownThreat: true })).resolved).toBe(1);
  });
  it('never changes the score of high-risk candidates', () => {
    const start = { x: 0, y: 0 }, goal = { x: 100, y: 0 };
    expect(stagnationScore(1, 35, start, goal, goal)).toBe(0);
    expect(stagnationScore(1, 0, start, goal, goal)).toBe(-8);
    expect(stagnationScore(0, 0, start, goal, goal)).toBe(0);
  });
});
