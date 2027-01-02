import { describe, expect, it } from 'vitest';
import { createPlaybackClock, motionKey } from './playback';

describe('arena animation handoff', () => {
  it('inherits existing motion only on the first submitted frame', () => {
    const playback = createPlaybackClock(new Map([['storm', 340], ['old', 70]]));
    playback.begin(0, 1);
    expect(playback.elapsed('storm')).toBe(340);
    playback.end();
    playback.begin(33, 1);
    expect(playback.elapsed('storm')).toBe(373);
    expect(playback.elapsed('old')).toBe(0);
    playback.end();
  });

  it('continues visible effects and starts destruction on its own timeline', () => {
    const playback = createPlaybackClock();
    const vine = motionKey.vine('v');
    const breaking = motionKey.vine('v', 800);
    playback.begin(300, 1);
    expect(playback.elapsed(vine)).toBe(0);
    playback.end();
    playback.begin(650, 1);
    expect(playback.elapsed(vine)).toBe(350);
    expect(playback.elapsed(vine)).toBe(350);
    playback.end();
    const ages = playback.snapshot(new Map([['flash', 120]]));
    expect(ages.get(vine)).toBe(350);
    expect(ages.get(motionKey.impact('flash'))).toBe(120);

    playback.begin(800, 1);
    expect(playback.elapsed(breaking)).toBe(0);
    playback.end();
    expect(playback.snapshot(new Map()).has(vine)).toBe(false);
    expect(ages.get(vine)).toBe(350);
  });

  it('forgets inactive pulses and never carries a reused id through a round change', () => {
    const playback = createPlaybackClock();
    const actor = motionKey.actor('player:1');
    for (const [time, round, expected] of [[0, 1, 0], [20, 1, 20], [40, 2, 0]]) {
      playback.begin(time, round);
      expect(playback.elapsed(actor)).toBe(expected);
      playback.end();
    }
    playback.begin(50, 2);
    playback.end();
    playback.begin(80, 2);
    expect(playback.elapsed(actor)).toBe(0);
    playback.end();
  });
});

it('samples the published tick independently of seek order and initial motion', () => {
  const clock = createPlaybackClock(new Map([['storm', 500]]));
  for (const time of [300, 100, 100, 300]) {
    clock.begin(time, 1, true);
    expect(clock.elapsed('storm')).toBe(time);
    expect(clock.elapsed('zone/1', time - 150)).toBe(Math.max(0, time - 150));
    clock.end();
  }
});
