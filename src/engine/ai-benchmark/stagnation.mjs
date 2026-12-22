// Objective match-level proxy, independent of either controller's perceptions.
const CONFIRM_MS = 3000;
const damage = state => state.diagnostics.damageByOrigin.opponent.reduce((a, b) => a + b, 0);
const position = state => state.players.map(({ x, y }) => ({ x, y }));
export function createMatchStagnation(state) {
  if (!state.diagnostics) return null;
  return { start: state.now, last: state.now, contact: state.now, motionAt: state.now,
    damage: damage(state), position: position(state), count: 0, totalMs: 0,
    staticMs: 0, dynamicMs: 0, longestMs: 0, episodeMs: 0, active: false };
}
export function recordMatchStagnation(tracker, state) {
  if (!tracker) return;
  const now = state.now;
  const dt = Math.max(0, now - tracker.last);
  tracker.last = now;
  const current = damage(state);
  if (current > tracker.damage) {
    tracker.contact = now; tracker.episodeMs = 0; tracker.active = false;
  }
  tracker.damage = current;
  if (state.players.some((p, i) => Math.hypot(p.x - tracker.position[i].x, p.y - tracker.position[i].y) >= 12)) {
    tracker.position = position(state); tracker.motionAt = now;
  }
  const age = now - tracker.contact;
  if (age < CONFIRM_MS) return;
  if (!tracker.active) { tracker.active = true; tracker.count++; }
  const active = Math.min(dt, Math.max(0, age - CONFIRM_MS));
  tracker.totalMs += active; tracker.episodeMs += active;
  if (now - tracker.motionAt >= 600) tracker.staticMs += active; else tracker.dynamicMs += active;
  tracker.longestMs = Math.max(tracker.longestMs, tracker.episodeMs);
}
export function matchStagnationSummary(t) {
  if (!t) return undefined;
  return { stagnationCount: t.count, stagnationMs: t.totalMs,
    stagnationRate: t.totalMs / Math.max(1, t.last - t.start),
    longestStagnationMs: t.longestMs, staticStagnationMs: t.staticMs, dynamicStagnationMs: t.dynamicMs };
}
export function aggregateMatchStagnation(results) {
  const measured = results.filter(row => row.stagnation);
  if (!measured.length) return undefined;
  const sum = key => measured.reduce((n, row) => n + row.stagnation[key], 0);
  const time = measured.reduce((n, row) => n + row.simulatedMs, 0);
  return { matches: measured.length, stagnationMatches: measured.filter(row => row.stagnation.stagnationCount > 0).length,
    stagnationCount: sum('stagnationCount'), stagnationMs: sum('stagnationMs'),
    stagnationRate: sum('stagnationMs') / Math.max(1, time),
    longestStagnationMs: measured.reduce((n, row) => Math.max(n, row.stagnation.longestStagnationMs), 0),
    staticStagnationMs: sum('staticStagnationMs'), dynamicStagnationMs: sum('dynamicStagnationMs') };
}
