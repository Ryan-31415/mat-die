function seededRandom(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

export function makeSandParticles(seed: number) {
  const next = seededRandom(seed);
  return Array.from({ length: 40 }, () => ({
    width: 2 + next() * 4,
    height: 1 + next() * 2,
    red: 200 + next() * 55,
    green: 160 + next() * 40,
    blue: 100 + next() * 40,
    opacity: 0.5 + next() * 0.5,
    x: next(),
    y: next(),
    duration: 300 + next() * 700,
    delay: next() * 1000,
  }));
}

export function makeEmberColors(seed: number) {
  const next = seededRandom(seed);
  return Array.from({ length: 8 }, () => 150 + next() * 100);
}

// A single wave model lets the fallback canvas pick up the glyphs in flight
// without replaying every frame since the field appeared.
export const packetPeriod = (rows: number, column: number) => rows + 2 + column * 37 % 80;
export function forEachPacketGlyph(step: number, rows: number, columns: number,
  draw: (x: number, y: number, glyph: number, opacity: number) => void) {
  for (let col = 0; col < columns; col++) {
    const cycle = packetPeriod(rows, col);
    for (let tail = 0; tail <= Math.min(step, 38); tail++) {
      const row = (step - tail) % cycle;
      if (row >= rows) continue;
      draw(col, row, ((step - tail) * 31 + col * 17) % 96, .9 ** tail);
    }
  }
}
