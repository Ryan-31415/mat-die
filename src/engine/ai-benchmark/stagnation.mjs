// Objective match-level proxy, independent of either controller's perceptions.
const CONFIRM_MS = 3000;
const damage = state => state.diagnostics.damageByOrigin.opponent.reduce((a, b) => a + b, 0);
// This evidence comes from the shared engine and never from a controller's
// failure classification. Ambiguous windows are reported separately.
function sampleProgress(tracker, state) {
  if (state.now - tracker.sampleAt < 200) return;
  const previous = tracker.progress;
  const gap = Math.hypot(state.players[0].x - state.players[1].x, state.players[0].y - state.players[1].y);
  const health = state.players.map(p => p.health / p.maxHealth);
  const supported = state.players.map((p, i) => {
    const enemy = state.players[1 - i];
    return p.isStunned || p.isFrozen || p.rootDuration > 0 || p.isChargingSkill || enemy.isInvulnerable ||
      state.roundTimeRemaining > 0 && state.roundTimeRemaining <= 12 && health[i] - health[1 - i] > 0.01 ||
      previous && (p.regenDuration > 0 && health[i] > previous.health[i] ||
        p.attackCooldownRemaining > 0 && p.attackCooldownRemaining <= 350 &&
        p.attackCooldownRemaining < previous.cooldown[i]);
  });
  const newGround = gap < tracker.bestGap - 24;
  if (newGround) {
    tracker.bestGap = gap;
    tracker.progressAt = state.now;
  }
  tracker.progress = { health, cooldown: state.players.map(p => p.attackCooldownRemaining), supported };
  tracker.sampleAt = state.now;
}

const position = state => state.players.map(({ x, y }) => ({ x, y }));
export function createMatchStagnation(state) {
  if (!state.diagnostics) return null;
  return { start: state.now, last: state.now, contact: state.now, motionAt: state.now,
    damage: damage(state), position: position(state), count: 0, totalMs: 0,
    staticMs: 0, dynamicMs: 0, longestMs: 0, episodeMs: 0, active: false, sampleAt: -Infinity, progressAt: state.now, bestGap: Infinity,
    nonStrategicMs: 0, nonStrategicEpisodeMs: 0, longestNonStrategicMs: 0, unknownMs: 0 };
}
export function recordMatchStagnation(tracker, state) {
  if (!tracker) return;
  const now = state.now;
  const dt = Math.max(0, now - tracker.last);
  tracker.last = now;
  const current = damage(state);
  if (current > tracker.damage) {
    tracker.contact = now; tracker.episodeMs = 0; tracker.active = false;
    tracker.bestGap = Infinity; tracker.progressAt = now; tracker.nonStrategicEpisodeMs = 0;
  }
  tracker.damage = current;
  if (state.players.some((p, i) => Math.hypot(p.x - tracker.position[i].x, p.y - tracker.position[i].y) >= 12)) {
    tracker.position = position(state); tracker.motionAt = now;
  }
  sampleProgress(tracker, state);
  const age = now - tracker.contact;
  if (age < CONFIRM_MS) return;
  if (!tracker.active) { tracker.active = true; tracker.count++; }
  const active = Math.min(dt, Math.max(0, age - CONFIRM_MS));
  tracker.totalMs += active;
  if (tracker.progress.supported.every(Boolean) || now - tracker.progressAt < 600) {
    tracker.nonStrategicEpisodeMs = 0;
  } else if (tracker.progress.supported.some(Boolean)) {
    tracker.unknownMs += active;
    tracker.nonStrategicEpisodeMs = 0;
  } else {
    tracker.nonStrategicMs += active;
    tracker.nonStrategicEpisodeMs += active;
    tracker.longestNonStrategicMs = Math.max(tracker.longestNonStrategicMs, tracker.nonStrategicEpisodeMs);
  }
  tracker.episodeMs += active;
  if (now - tracker.motionAt >= 600) tracker.staticMs += active; else tracker.dynamicMs += active;
  tracker.longestMs = Math.max(tracker.longestMs, tracker.episodeMs);
}
export function matchStagnationSummary(t) {
  if (!t) return undefined;
  return { stagnationCount: t.count, stagnationMs: t.totalMs,
    stagnationRate: t.totalMs / Math.max(1, t.last - t.start),
    nonStrategicMs: t.nonStrategicMs, nonStrategicRate: t.nonStrategicMs / Math.max(1, t.last - t.start),
    longestNonStrategicMs: t.longestNonStrategicMs, unknownMs: t.unknownMs,
    longestStagnationMs: t.longestMs, staticStagnationMs: t.staticMs, dynamicStagnationMs: t.dynamicMs };
}
export function aggregateMatchStagnation(results) {
  const measured = results.filter(row => row.stagnation);
  if (!measured.length) return undefined;
  const sum = key => measured.reduce((n, row) => n + row.stagnation[key], 0);
  const time = measured.reduce((n, row) => n + row.simulatedMs, 0);
  return { matches: measured.length, simulatedMs: time, stagnationMatches: measured.filter(row => row.stagnation.stagnationCount > 0).length,
    stagnationCount: sum('stagnationCount'), stagnationMs: sum('stagnationMs'),
    stagnationRate: sum('stagnationMs') / Math.max(1, time),
    ...(measured.every(row => Number.isFinite(row.stagnation.nonStrategicMs)) ? {
      nonStrategicMs: sum('nonStrategicMs'), unknownMs: sum('unknownMs'),
      nonStrategicRate: sum('nonStrategicMs') / Math.max(1, time),
      unknownRate: sum('unknownMs') / Math.max(1, time),
      longestNonStrategicMs: measured.reduce((n, row) => Math.max(n, row.stagnation.longestNonStrategicMs), 0),
    } : {}),
    longestStagnationMs: measured.reduce((n, row) => Math.max(n, row.stagnation.longestStagnationMs), 0),
    staticStagnationMs: sum('staticStagnationMs'), dynamicStagnationMs: sum('dynamicStagnationMs') };
}
