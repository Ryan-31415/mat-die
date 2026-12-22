// CSS timing functions specify x as well as y. Invert the x curve before sampling y.
export function bezier(t: number, x1: number, y1: number, x2: number, y2: number) {
  if (t <= 0 || t >= 1) return Math.max(0, Math.min(1, t));
  function sample(u: number, a: number, b: number) {
    const v = 1 - u;
    return 3 * v * u * (v * a + u * b) + u * u * u;
  }
  let low = 0, high = 1;
  for (let i = 0; i < 12; i++) {
    const mid = (low + high) / 2;
    if (sample(mid, x1, x2) < t) low = mid;
    else high = mid;
  }
  return sample((low + high) / 2, y1, y2);
}

export const easeOut = (t: number) => bezier(t, 0, 0, 0.58, 1);

export function pulse(ms: number, duration: number) {
  const phase = (ms % duration) / duration * 2;
  const eased = bezier(phase < 1 ? phase : phase - 1, 0.25, 0.1, 0.25, 1);
  return phase < 1 ? 1 - 0.5 * eased : 0.5 + 0.5 * eased;
}
