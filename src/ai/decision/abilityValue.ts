import type { OpponentForecast } from '@/ai/prediction/opponentForecast';
import { NEUTRAL_AI_TRAITS } from '@/types/ai';
import type { AIFrame } from '@/ai/observation/world';
import { atTime, basicPower, contactLoss } from '@/ai/prediction/combatValue';
import { smoothValue } from './strategyValue';
import { PLAYER_SIZE, type Player } from '@/types/game';
import { NINJA_STEALTH, playerMoveSpeed } from '@/types/combatPhysics';

export function abilityOpportunities(frame: AIFrame, player: Player, enemy: Player, point: Pick<Player, 'x' | 'y'>, forecast?: OpponentForecast) {
  const character = player.character!;
  const { now, isOvertime, knowledge } = frame.world;
  const dx = Math.abs(point.x - enemy.x), dy = Math.abs(point.y - enemy.y);
  const reach = character.attackRange;
  const speed = Math.max(1, playerMoveSpeed(player, now));
  const arrival = Math.max(0, dx - reach) * 1000 / speed;
  const firstAttack = Math.max(arrival, player.attackCooldownRemaining, player.stunDuration, player.frozenDuration);
  const height = 1 - smoothValue(dy, PLAYER_SIZE / 2, PLAYER_SIZE * 2);
  const access = height * (1 - smoothValue(dx, reach * 0.75, reach + speed * 1.25));
  const enemyPower = basicPower(enemy, isOvertime);
  const enemyAccess = (1 - smoothValue(dx, enemy.character!.attackRange, enemy.character!.attackRange + 180)) * height;
  const legacyReady = knowledge?.attack === 'unknown' ? 0.5 : 1 - smoothValue(enemy.attackCooldownRemaining, 0, 1500);
  const time = Math.ceil(firstAttack / 100) * 100;
  const readiness = forecast && time <= forecast.horizonMs ? forecast.ability('attack') : undefined;
  const probability = readiness?.evidence !== 'unknown' ? readiness?.readyProbability[time / 100] : undefined;
  const confidence = probability === undefined ? 0 : (readiness?.confidence ?? 0) * 2 ** (-time / 1200);
  const enemyReady = legacyReady + ((probability ?? legacyReady) - legacyReady) * confidence;
  const opponentDamage = enemyAccess * enemyReady * contactLoss(player, enemyPower, enemy);
  const loss = contactLoss(atTime(enemy, Math.min(firstAttack, frame.times[frame.steps] * 1000)), basicPower(player, isOvertime), player);
  const remaining = frame.world.hasTimeLimit === false ? Infinity : frame.world.roundTimeRemaining * 1000;
  const followUp = (duration: number) => access * smoothValue(Math.min(duration, remaining) - firstAttack, 0, character.attackCooldown) * loss;
  return { followUp, opponentDamage, access, firstAttack, loss, enemyPower, enemyAccess, enemyReady };
}

/** Compare the best delayed option with holding the mana. Cooldown and
 * regeneration run concurrently. Both options compete for the same mana. */
export function manaOpportunityCost(frame: AIFrame, player: Player, cost: number, opportunity: number,
  nextSkillDelayMs = 0, traits = NEUTRAL_AI_TRAITS, spendingUltimate = false) {
  if (cost <= 0) return 0;
  const c = player.character!;
  const remaining = frame.world.hasTimeLimit === false ? Infinity : frame.world.roundTimeRemaining;
  const regen = c.manaRegen * player.maxMana / 100 * (frame.world.isOvertime ? 2 : 1);
  const delayValue = (threshold: number, cooldown: number) => {
    const wait = (mana: number) => Math.max(cooldown, (threshold - mana) / Math.max(0.01, regen));
    const before = wait(player.mana);
    const after = wait(player.mana - cost);
    return Math.min(1, Math.max(0, Math.min(remaining, after) - before) / 3) / (1 + before / 3);
  };
  const skill = delayValue(c.skill.manaCost, nextSkillDelayMs / 1000) * traits.skill;
  const ultimate = spendingUltimate ? 0 : delayValue(c.ultimate.manaCost, 0) * traits.ultimate;
  // A recovery-oriented fighter keeps a cushion for a second cast.
  const cushion = c.skill.manaCost * Math.max(0, traits.recovery / Math.max(0.25, traits.skill) - 1);
  const reserve = spendingUltimate || !cushion ? 0 :
    (1 - smoothValue(player.mana - cost, 0, cushion + regen * c.attackCooldown / 1000)) *
      smoothValue(cushion, 0, regen) * smoothValue(remaining, 0, 3);
  const competing = Math.max(skill, ultimate * 0.5) * traits.recovery;
  return opportunity * Math.max((spendingUltimate ? 0.57 : 0.45) * competing, reserve);
}

export function stealthValue(frame: AIFrame, player: Player, enemy: Player, value: ReturnType<typeof abilityOpportunities>) {
  const boosted = { ...player, ...NINJA_STEALTH };
  const c = player.character!;
  const arrival = Math.max(0, Math.abs(player.x - enemy.x) - c.attackRange) * 1000 / playerMoveSpeed(boosted, frame.world.now);
  const duration = frame.world.hasTimeLimit === false ? 4000 : Math.min(4000, frame.world.roundTimeRemaining * 1000);
  const window = duration - Math.max(arrival, player.attackCooldownRemaining);
  const access = smoothValue(window, 0, c.attackCooldown) *
    (1 - smoothValue(Math.abs(player.y - enemy.y), PLAYER_SIZE, PLAYER_SIZE * 2));
  const approach = smoothValue(value.firstAttack - Math.max(arrival, player.attackCooldownRemaining), 0, c.attackCooldown);
  const dodge = player.dodgesRemaining ? 0 : contactLoss(player, value.enemyPower, enemy) * value.enemyReady;
  return access * (value.loss * (NINJA_STEALTH.damageBoost + approach) + dodge * 0.5);
}

export function hackValue(frame: AIFrame, player: Player, enemy: Player, opportunity: ReturnType<typeof abilityOpportunities>) {
  const { enemyAccess, enemyReady, enemyPower } = opportunity;
  const baseReduction = enemy.character!.attackDamage * 0.2 * (frame.world.isOvertime ? 2 : 1);
  const duration = Math.min(4000, frame.world.hasTimeLimit === false ? Infinity : frame.world.roundTimeRemaining * 1000);
  const readyIn = frame.world.knowledge?.attack === 'unknown'
    ? enemy.character!.attackCooldown / 2 : enemy.attackCooldownRemaining;
  // Value the first available attack and discount later opportunities within
  // the actual effect lifetime. No future position is forecast here.
  // This tick's launches are resolved before the hack projectile makes contact.
  const first = Math.max(frame.world.deltaTime, readyIn, enemy.stunDuration, enemy.frozenDuration);
  const cycles = Math.max(0, duration - first) / enemy.character!.attackCooldown;
  const attacks = Math.min(1, cycles) + Math.min(3, Math.max(0, cycles - 1)) * 0.55;
  const damageReduction = enemyAccess * (0.55 + enemyReady * 0.45) * attacks * Math.max(0,
    contactLoss(player, enemyPower, enemy) - contactLoss(player, Math.max(0, enemyPower - baseReduction), enemy));
  // Inversion supplies no guaranteed control. Count a limited opportunity
  // only when the visible opponent is moving across a nearby threat.
  const moving = frame.world.knowledge?.effects === 'unknown' ? 0 : Math.min(1, Math.abs(enemy.velocityX) / 240);
  const nearThreat = frame.zones.some(zone => zone.ownerId === player.id &&
    Math.abs(zone.x + zone.width / 2 - enemy.x - PLAYER_SIZE / 2) <= zone.width / 2 + PLAYER_SIZE &&
    Math.abs(zone.y + zone.height / 2 - enemy.y - PLAYER_SIZE / 2) <= zone.height / 2 + PLAYER_SIZE);
  const inversion = nearThreat ? moving * opportunity.loss * 0.08 : 0;
  return { damageReduction, inversion };
}
