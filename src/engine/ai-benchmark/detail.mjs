// Bounded evidence for one explicitly selected benchmark window.
export const MAX_DETAIL_TICKS = 600;
export const MAX_DETAIL_BYTES = 2 * 1024 * 1024;

function delta(before, after) {
  if (typeof after === 'number') return after - (before ?? 0) || undefined;
  const entries = Object.entries(after).flatMap(([key, value]) => {
    const change = delta(before?.[key], value);
    return change === undefined ? [] : [[key, change]];
  });
  return entries.length ? Object.fromEntries(entries) : undefined;
}

export function classifyWindow({ waiting, constrained, stalled, progress, opponentDamage, complete }) {
  if (!complete) return 'unknown';
  if (constrained) return 'constrained';
  if (waiting) return 'supported-wait';
  if (stalled && !progress && !opponentDamage) return 'stagnation';
  return 'unknown';
}

function summarize(rows) {
  return [1, 2].map(side => {
    const hits = new Map(), episodes = [];
    let hpExchange = 0;
    for (const row of rows) {
      const player = row.players[side - 1];
      hpExchange += player.exchange;
      const last = episodes.at(-1);
      if (last?.kind === player.assessment) last.end = row.tick;
      else episodes.push({ kind: player.assessment, start: row.tick, end: row.tick });
      for (const event of row.combatEvents) {
        if (event.type !== 'health' || event.target !== side || event.targetClone || event.ownerId !== 3 - side || !event.damage) continue;
        const id = event.actionId ?? event.entityId;
        if (!id) continue;
        const key = event.action ?? event.kind;
        if (!hits.has(key)) hits.set(key, new Set());
        hits.get(key).add(id);
      }
    }
    // Keep the summary small even when the selected window alternates labels on every tick.
    const assessedTicks = {};
    for (const { kind, start, end } of episodes) assessedTicks[kind] = (assessedTicks[kind] ?? 0) + end - start + 1;
    return { side, assessedTicks, hpExchange, repeatedHits: Object.fromEntries([...hits].map(([key, ids]) => [key, ids.size])) };
  });
}

export function createDetail(first, last) {
  let tick, events, combatEvents, bytes = 0, omitted = 0, truncated = false;
  const rows = [];
  const waitEvidence = [];
  return {
    begin(next) {
      tick = next;
      events = tick >= first && tick <= last && !truncated ? [] : undefined;
      combatEvents = events ? [] : undefined;
      if (truncated && tick >= first && tick <= last) omitted++;
    },
    combatObserver() {
      return combatEvents && (event => combatEvents.push(event));
    },
    observer(side, decisions) {
      return events && ((stage, evidence) => events.push({ side, decisions, stage, evidence }));
    },
    end(before, after) {
      if (!events) return;
      const old = before.diagnostics, current = after.diagnostics;
      const combat = current && Object.fromEntries(['actions', 'cloneActions', 'damageByOrigin', 'damageByKind', 'healing',
        'attackDeliveries', 'statusApplications', 'abilityTicks'].map(key => [key, delta(old?.[key], current[key])]));
      const players = after.players.map((p, i) => {
        const memory = after.evaluationState.controllers[i + 1]?.memory;
        const sampled = events.find(event => event.side === i + 1 && event.stage === 'goal' && event.evidence.stage === 'wait-context')?.evidence;
        if (sampled) waitEvidence[i] = sampled;
        const reason = waitEvidence[i];
        const previous = before.evaluationState.controllers[i + 1]?.memory;
        const progress = (memory?.stagnation?.lastProgressAt ?? 0) > (previous?.stagnation?.lastProgressAt ?? 0);
        const incoming = combat?.damageByOrigin?.opponent?.[i] ?? 0;
        const outgoing = combat?.damageByOrigin?.opponent?.[1 - i] ?? 0;
        return { x: p.x, y: p.y, hp: p.health, mana: p.mana, incoming, outgoing,
          exchange: outgoing / after.players[1 - i].maxHealth - incoming / p.maxHealth,
          assessment: classifyWindow({
            waiting: memory?.stagnation?.kind === 'strategic' && (reason?.leadAtTimeout || reason?.recoveryWhileLeading ||
              reason?.imminentCooldownUnderThreat || reason?.enemyInvulnerable || reason?.charging),
            constrained: p.isStunned || p.isFrozen || p.rootDuration > 0,
            stalled: memory?.stagnation?.kind === 'static' || memory?.stagnation?.kind === 'dynamic',
            progress, opponentDamage: incoming + outgoing, complete: !!current,
          }) };
      });
      const row = { tick, events, players, combat, combatEvents };
      const size = Buffer.byteLength(JSON.stringify(row)) + 1;
      // Leave room for bounded provenance and the JSON envelope.
      if (bytes + size > MAX_DETAIL_BYTES - 8192) { truncated = true; omitted++; return; }
      bytes += size;
      rows.push(row);
    },
    rowAt(tick) { return rows[tick - first]; },
    report(provenance) {
      const report = { schemaVersion: 1, provenance, first, last, truncated, omitted, summary: summarize(rows), rows };
      if (Buffer.byteLength(JSON.stringify(report)) + 1 > MAX_DETAIL_BYTES) throw new Error('Diagnostics size limit exceeded');
      return report;
    },
  };
}
