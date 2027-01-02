/** A continuous zero-to-8x scale, with equal angular distance for each doubling. */
export function speedFraction(speed: number) {
  if (!Number.isFinite(speed) || speed <= 0) return 0;
  return Math.min(1, (speed < 0.25 ? speed / 0.25 : Math.log2(speed) + 3) / 6);
}
