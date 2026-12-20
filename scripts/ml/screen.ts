import type { GameEngineState } from '@/engine/round';
import type { ActionEvent, Side } from '@/hooks/ai/ml/advice';
import { support } from '@/hooks/ai/navigation';
import { ARENA, PLAYER_SIZE } from '@/types/game';

// Screening only. Count a transition, not every frame that satisfies it.
// None of these post-action measurements are accessible to the controller.
export const domains = ['lateLead', 'recovery', 'ultimate', 'pattern', 'height', 'special', 'escape', 'adaptation', 'skill'] as const;
export type Domain = typeof domains[number];
export type Counts = Record<Domain, { opportunities: number; mistakes: number }>;
export function counters(): Counts {
  return Object.fromEntries(domains.map(key => [key, { opportunities: 0, mistakes: 0 }])) as Counts;
}

export function screenRound(side: Side, counts: Counts, round: number) {
  const self = side - 1, other = 2 - side;
  let led = false, priorEscape = false, priorHeight = false, priorSpecial = false, priorRecovery = false;
  let lastAttack = -1;
  const pending = new Map<Domain, { due: number; fail: (s: GameEngineState) => boolean }>();
  const score = (key: Domain, failure: boolean) => {
    counts[key].opportunities++;
    if (failure) counts[key].mistakes++;
  };
  function start(key: Domain, due: number, fail: (s: GameEngineState) => boolean) {
    if (!pending.has(key)) pending.set(key, { due, fail });
  }
  return (before: GameEngineState, after: GameEngineState, tick: number, events: ActionEvent[]) => {
    const me = before.players[self], enemy = before.players[other], d = before.diagnostics!;
    const agent = after.evaluationState!.controllers[side]!;
    const damage = (s: GameEngineState) => s.diagnostics!.receivedDamage[self] - d.receivedDamage[self];
    const exchange = (s: GameEngineState) => damage(s) > s.diagnostics!.receivedDamage[other] - d.receivedDamage[other];
    const height = Math.abs(me.y - enemy.y) > PLAYER_SIZE && !!support(me, before.platforms) && !!support(enemy, before.platforms);
    const special = enemy.isShielding || enemy.isChargingSkill;
    const recovery = before.soulZones.length > 0 && (me.health < me.maxHealth * 0.35 || me.mana < me.character!.skill.manaCost);
    const escape = agent.memory?.strategy === 'escape';
    if (before.roundTimeRemaining < 12 && me.health > enemy.health + 5) led = true;
    if (height && !priorHeight) start('height', tick + 90, s => exchange(s) && s.diagnostics!.effectiveDamage[self] === d.effectiveDamage[self]);
    if (special && !priorSpecial) start('special', tick + 60, exchange);
    if (recovery && !priorRecovery) start('recovery', tick + 120, s => damage(s) > 0 && s.diagnostics!.healing[self] === d.healing[self]);
    if (escape && !priorEscape) start('escape', tick + 75, s => {
      const p = s.players[self];
      return Math.abs(p.x - me.x) < 45 || Math.min(p.x, ARENA.width - PLAYER_SIZE - p.x) < ARENA.padding + 20;
    });
    if (round > 1 && tick === 1) start('adaptation', tick + 180, exchange);
    const patterns = agent.session.model;
    if (events.includes('attack') && patterns.reactionCount >= 3 && tick - lastAttack > 45) {
      lastAttack = tick;
      start('pattern', tick + 45, s => s.diagnostics!.actions[self].attack.hits === d.actions[self].attack.hits && exchange(s));
    }
    if (events.includes('ultimate')) start('ultimate', tick + 120, s =>
      s.diagnostics!.actions[self].ultimate.damage === d.actions[self].ultimate.damage && exchange(s));
    if (events.some(k => k === 'skill' || k === 'shield' || k === 'charge')) start('skill', tick + 90, s =>
      s.diagnostics!.actions[self].skill.damage === d.actions[self].skill.damage &&
      s.diagnostics!.actions[self].defense.blocked === d.actions[self].defense.blocked && exchange(s));
    priorHeight = height; priorSpecial = special; priorRecovery = recovery; priorEscape = escape;
    if (after.roundWinner && led) score('lateLead', after.roundWinner === 3 - side);
    for (const [key, item] of pending) if (tick >= item.due || after.roundWinner) {
      score(key, item.fail(after));
      pending.delete(key);
    }
  };
}
