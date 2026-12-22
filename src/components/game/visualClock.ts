import type { CSSProperties } from 'react';

/** Sample a CSS animation at simulation time, including during pause, seek and single-step. */
export function sampleAnimation(elapsedMs: number, startDelayMs = 0): CSSProperties {
  return {
    animationPlayState: 'paused',
    animationDelay: `${startDelayMs - Math.max(0, elapsedMs)}ms`,
  };
}

/** Stable visual-only variation; independent of render count and engine RNG. */
export function visualRandom(index: number, channel: number): number {
  let value = Math.imul(index + 1, 0x9e3779b1) ^ Math.imul(channel + 1, 0x85ebca6b);
  value = Math.imul(value ^ (value >>> 16), 0x7feb352d);
  value = Math.imul(value ^ (value >>> 15), 0x846ca68b);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
}
