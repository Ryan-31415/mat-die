import type { GameEngineState } from '@/engine/round';
import { LOGIC_TICK_MS } from '@/engine/round';

export type Stats = Record<string, number>;
export type SideStats = [Stats, Stats];
export function readStats(state: GameEngineState): SideStats {
  return ([0, 1] as const).map(i => {
    const d = state.diagnostics;
    const ai = state.evaluationState?.controllers[i === 0 ? 1 : 2];
    const stats: Stats = { seconds: (d?.ticks ?? 0) * LOGIC_TICK_MS / 1000,
      decisions: ai?.decisionsMade ?? 0, observations: ai?.observationsTaken ?? 0 };
    const stagnation = ai?.memory?.stagnation;
    if (stagnation) Object.assign(stats, {
      'stagnation.count': stagnation.count, 'stagnation.seconds': stagnation.totalMs / 1000,
      'stagnation.longestSeconds': stagnation.longestMs / 1000,
      'stagnation.staticSeconds': stagnation.staticMs / 1000, 'stagnation.dynamicSeconds': stagnation.dynamicMs / 1000,
      'stagnation.strategicSeconds': stagnation.strategicMs / 1000,
      'stagnation.attempts': stagnation.attempts, 'stagnation.resolved': stagnation.resolved,
      ...(stagnation.appliedAttempts !== undefined ? { 'stagnation.appliedAttempts': stagnation.appliedAttempts,
        'stagnation.appliedResolved': stagnation.appliedResolved ?? 0 } : {}),
    });
    if (!d) return stats;
    Object.assign(stats, { damage: d.effectiveDamage[i], received: d.receivedDamage[i], healing: d.healing[i],
      environment: d.damageByOrigin.environment[i], attempts: d.attempts[i], hits: d.hits[i],
      attack: d.actions[i].attack.uses, skill: d.actions[i].skill.uses, ultimate: d.actions[i].ultimate.uses,
      mitigated: d.damageMitigated[i], buffDamage: d.buffDamageDealt[i], cloneSeconds: d.cloneTicks[i] / 1000 });
    for (const [kind, action] of Object.entries(d.actions[i])) {
      stats['action.' + kind + '.hits'] = action.hits;
      stats['action.' + kind + '.damage'] = action.damage;
    }
    for (const [kind, delivery] of Object.entries(d.attackDeliveries[i])) {
      stats['delivery.' + kind + '.emitted'] = delivery.emitted;
      stats['delivery.' + kind + '.finished'] = delivery.finished;
      for (const [outcome, count] of Object.entries(delivery.outcomes)) {
        stats['delivery.' + kind + '.' + outcome] = count;
        stats['outcome.' + outcome] = (stats['outcome.' + outcome] ?? 0) + count;
      }
    }
    for (const [kind, amount] of Object.entries(d.damageByKind)) stats['damageKind.' + kind] = amount[i];
    for (const [kind, amount] of Object.entries(d.damageByOrigin)) stats['damageOrigin.' + kind] = amount[i];
    for (const [kind, amount] of Object.entries(d.statusApplications[i])) stats['status.' + kind] = amount;
    for (const [kind, amount] of Object.entries(d.abilityTicks[i])) stats['ability.' + kind] = amount / 1000;
    for (const [kind, amount] of Object.entries(d.cloneActions[i])) {
      stats['clone.' + kind + '.uses'] = amount.uses;
      stats['clone.' + kind + '.damage'] = amount.damage;
    }
    return stats;
  }) as SideStats;
}
// Input replay reconstructs combat, not the original AI observations or decisions.
export function readPlaybackStats(state: GameEngineState, ...previous: SideStats[]): SideStats {
  const result = sumStats(...previous, readStats(state));
  for (const side of result) {
    for (const key of Object.keys(side)) {
      if (key === 'decisions' || key === 'observations' || key.startsWith('stagnation.')) delete side[key];
    }
  }
  return result;
}

export function sumStats(...rows: SideStats[]): SideStats {
  const result: SideStats = [{}, {}];
  for (const row of rows) for (const i of [0, 1] as const) {
    for (const [key, value] of Object.entries(row[i])) result[i][key] = key === 'stagnation.longestSeconds' ? Math.max(result[i][key] ?? 0, value) : (result[i][key] ?? 0) + value;
  }
  return result;
}
