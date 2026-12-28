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

function recordV2(tracker, state, active, elapsed, contact) {
  const v2 = tracker.v2;
  if (!v2) return;
  if (contact) {
    v2.seen.forEach(items => items.clear());
    v2.progressUntil.fill(-Infinity);
    v2.contiguous = 0;
  }
  if (state.now - v2.sampleAt >= 200) {
    v2.sampleAt = state.now;
    const current = state.players.map((p, i) => {
      const { line, exposed, platform } = v2.evaluate(state, i);
      const prior = v2.last?.[i];
      const x = Math.floor(p.x / 24);
      const y = Math.floor(p.y / 24);
      const key = JSON.stringify([x, y, platform, line, exposed]);
      const moved = prior && Math.hypot(p.x - prior.x, p.y - prior.y) >= 12;
      const improved = moved && ((!prior.line && line && (!exposed || prior.exposed)) || (prior.exposed && !exposed));
      if (improved && !v2.seen[i].has(key)) v2.progressUntil[i] = state.now + 600;
      v2.seen[i].add(key);
      const cost = p.character?.skill.manaCost;
      const recovered = prior && cost > 0 && !exposed && prior.mana < cost && p.mana >= cost && p.skillCooldownRemaining <= 0;
      if (recovered) v2.progressUntil[i] = Math.max(v2.progressUntil[i], state.now + 600);
      const enemy = state.players[1 - i];
      const waiting = p.isStunned || p.isFrozen || p.rootDuration > 0 || p.isChargingSkill || enemy.isInvulnerable ||
        (state.roundTimeRemaining > 0 && state.roundTimeRemaining <= 12 &&
          p.health / p.maxHealth - enemy.health / enemy.maxHealth > 0.01) ||
        (prior && p.regenDuration > 0 && p.health > prior.health) ||
        (line && prior && p.attackCooldownRemaining > 0 && p.attackCooldownRemaining <= 350 &&
          p.attackCooldownRemaining < prior.cooldown);
      return { x: p.x, y: p.y, line, exposed, mana: p.mana, health: p.health, cooldown: p.attackCooldownRemaining, waiting };
    });
    v2.last = current;
  }
  if (elapsed < CONFIRM_MS || !v2.last) return;
  const explained = v2.last.map((p, i) => p.waiting || state.now < v2.progressUntil[i]);
  const classification = explained.every(Boolean) ? 'strategic' : explained.some(Boolean) ? 'unknown' : 'nonStrategic';
  v2[classification + 'Ms'] += active;
  if (classification === 'nonStrategic') {
    v2.contiguous += active;
    v2.longestMs = Math.max(v2.longestMs, v2.contiguous);
  } else v2.contiguous = 0;
  return classification;
}

const position = state => state.players.map(({ x, y }) => ({ x, y }));
export function createMatchStagnation(state, evaluate) {
  if (!state.diagnostics) return null;
  return { start: state.now, last: state.now, contact: state.now, motionAt: state.now,
    damage: damage(state), position: position(state), count: 0, totalMs: 0,
    staticMs: 0, dynamicMs: 0, longestMs: 0, episodeMs: 0, active: false, sampleAt: -Infinity, progressAt: state.now, bestGap: Infinity,
    nonStrategicMs: 0, nonStrategicEpisodeMs: 0, longestNonStrategicMs: 0, unknownMs: 0,
    v2: evaluate && { evaluate, seen: [new Set(), new Set()], progressUntil: [-Infinity, -Infinity],
      sampleAt: -Infinity, transitionsMs: {}, strategicMs: 0, unknownMs: 0, nonStrategicMs: 0, contiguous: 0, longestMs: 0 } };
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
  const active = Math.min(dt, Math.max(0, age - CONFIRM_MS));
  const revised = recordV2(tracker, state, active, age, age === 0);
  if (age < CONFIRM_MS) return;
  if (!tracker.active) { tracker.active = true; tracker.count++; }
  tracker.totalMs += active;
  let legacy;
  if (tracker.progress.supported.every(Boolean) || now - tracker.progressAt < 600) {
    legacy = 'strategic';
    tracker.nonStrategicEpisodeMs = 0;
  } else if (tracker.progress.supported.some(Boolean)) {
    legacy = 'unknown';
    tracker.unknownMs += active;
    tracker.nonStrategicEpisodeMs = 0;
  } else {
    legacy = 'nonStrategic';
    tracker.nonStrategicMs += active;
    tracker.nonStrategicEpisodeMs += active;
    tracker.longestNonStrategicMs = Math.max(tracker.longestNonStrategicMs, tracker.nonStrategicEpisodeMs);
  }
  if (revised) {
    const key = legacy + ':' + revised;
    tracker.v2.transitionsMs[key] = (tracker.v2.transitionsMs[key] ?? 0) + active;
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
    ...(t.v2 && { v2: { nonStrategicMs: t.v2.nonStrategicMs, unknownMs: t.v2.unknownMs,
      strategicMs: t.v2.strategicMs, transitionsMs: t.v2.transitionsMs, longestNonStrategicMs: t.v2.longestMs } }),
    longestStagnationMs: t.longestMs, staticStagnationMs: t.staticMs, dynamicStagnationMs: t.dynamicMs };
}
export function aggregateMatchStagnation(results) {
  const measured = results.filter(row => row.stagnation);
  if (!measured.length) return undefined;
  const sum = key => measured.reduce((n, row) => n + row.stagnation[key], 0);
  const time = measured.reduce((n, row) => n + row.simulatedMs, 0);
  const v2 = measured.every(r => r.stagnation.v2) ? measured.map(r => r.stagnation.v2) : undefined;
  const v2sum = key => v2.reduce((total, row) => total + row[key], 0);
  const transitionsMs = {};
  for (const row of v2 ?? []) for (const [key, duration] of Object.entries(row.transitionsMs)) {
    transitionsMs[key] = (transitionsMs[key] ?? 0) + duration;
  }
  return { ...(v2 && { v2: {
      transitionsMs, nonStrategicMs: v2sum('nonStrategicMs'), unknownMs: v2sum('unknownMs'), strategicMs: v2sum('strategicMs'),
      nonStrategicRate: v2sum('nonStrategicMs') / Math.max(1, time), unknownRate: v2sum('unknownMs') / Math.max(1, time),
      longestNonStrategicMs: v2.reduce((max, row) => Math.max(max, row.longestNonStrategicMs), 0),
    } }), matches: measured.length, simulatedMs: time, stagnationMatches: measured.filter(row => row.stagnation.stagnationCount > 0).length,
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
