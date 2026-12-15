import { LOGIC_TICK_MS } from './round';

// The browser benchmark can vary this value without changing game rules.
export const LONG_FRAME_MS = 250;

export function createRealtimeClock(start: number, longFrameMs = LONG_FRAME_MS) {
  let previous = start;
  let remaining = 0;

  return {
    reset(now: number) {
      previous = now;
      remaining = 0;
    },
    advance(now: number) {
      const elapsed = Math.max(0, now - previous);
      previous = now;
      if (elapsed >= longFrameMs) {
        remaining = 0;
        return { pause: true, ticks: 0, lastTickAt: now };
      }
      remaining += elapsed;
      const ticks = Math.floor((remaining + 1e-7) / LOGIC_TICK_MS);
      remaining -= ticks * LOGIC_TICK_MS;
      return { pause: false, ticks, lastTickAt: now - remaining };
    },
  };
}
