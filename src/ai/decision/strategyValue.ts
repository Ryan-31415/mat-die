import type { AIWorld } from '@/ai/observation/world';
import { atTime, basicPower, contactLoss } from '@/ai/prediction/combatValue';
import { scoreRound, type PublicMatchContext, type Winner } from '@/engine/matchProgress';
import type { Player } from '@/types/game';
import { PLAYER_SIZE } from '@/types/game';
import { playerMoveSpeed } from '@/types/combatPhysics';

function unit(value: number) {
  return Math.max(0, Math.min(1, value));
}

export function smoothValue(value: number, min: number, max: number) {
  const t = unit((value - min) / (max - min));
  return t * t * (3 - 2 * t);
}

/** Only terminal outcomes change the practical value of a tied round. */
export function drawPreference(context: PublicMatchContext | undefined, self: 1 | 2) {
  if (!context || context.maxRounds === 1 || context.isOvertime) return 0;
  const result = (winner: Winner) => scoreRound({
    ...context, scores: [...context.scores], matchWinner: null,
  }, winner, context.maxRounds).matchWinner;
  const draw = result('draw');
  if (draw === null || draw === 'draw') return 0;
  const enemy = self === 1 ? 2 : 1;
  return draw === self && result(enemy) !== self ? 1
    : draw === enemy && result(self) !== enemy ? -1 : 0;
}

export function combatStrategyValue(world: AIWorld, player: Player, opponent: Player) {
  const timed = world.hasTimeLimit ?? world.roundTimeRemaining < 999;
  const seconds = timed ? world.roundTimeRemaining : Infinity;
  const gap = Math.abs(player.x - opponent.x);
  const reach = player.character!.attackRange;
  const approachSeconds = Math.max(0, gap - reach) / Math.max(1, playerMoveSpeed(player, world.now));
  const leadKnown = world.knowledge?.health !== 'unknown';
  const effectTime = Math.min(seconds * 1000, 450);
  const self = atTime(player, effectTime);
  const enemy = atTime(opponent, effectTime);
  const observedLead = leadKnown ? self.health / self.maxHealth - enemy.health / enemy.maxHealth : 0;
  const draw = drawPreference(world.matchContext, player.id === 1 ? 1 : 2);
  const lead = observedLead === 0 && leadKnown ? draw * 0.045 : observedLead;
  const clock = 1 - smoothValue(seconds - approachSeconds, 4, 20);
  const hold = clock * smoothValue(lead, 0, 0.06);
  const urgency = leadKnown && lead <= 0 ? clock * (0.35 + 0.65 * smoothValue(-lead, 0, 0.16)) : 0;
  const selfCooldown = player.attackCooldownRemaining / 1000;
  const ready = (1 - smoothValue(selfCooldown, 0, 0.8))
    * (1 - smoothValue(gap, reach * 0.85, reach * 1.35))
    * (1 - smoothValue(Math.abs(player.y - opponent.y), PLAYER_SIZE / 2, PLAYER_SIZE * 2));
  const hit = contactLoss(self, basicPower(enemy, world.isOvertime), enemy);
  const threatened = 1 - smoothValue(gap, opponent.character!.attackRange, opponent.character!.attackRange + 160);
  const danger = smoothValue(hit / Math.max(1, self.health), 0.2, 0.9) * threatened;
  const low = 1 - smoothValue(self.health / self.maxHealth, 0.2, 0.5);
  const needMana = 1 - smoothValue(player.mana / Math.max(1, player.character!.skill.manaCost), 0.25, 1);
  return { hold, urgency, ready, danger, low, needMana };
}
