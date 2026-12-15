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
    advance(now: number, inputPending = false) {
      const elapsed = Math.max(0, now - previous);
      previous = now;
      if (elapsed >= longFrameMs) {
        remaining = 0;
        return { pause: true, ticks: 0, lastTickAt: now };
      }
      remaining += elapsed;
      let ticks = Math.max(0, Math.floor((remaining + 1e-7) / LOGIC_TICK_MS));
      if (inputPending && ticks === 0 && remaining >= -1e-7) {
        // One tick may start on input. A second early tick must wait for the first deadline.
        ticks = 1;
      }
      remaining -= ticks * LOGIC_TICK_MS;
      return { pause: false, ticks, lastTickAt: now - remaining };
    },
  };
}
