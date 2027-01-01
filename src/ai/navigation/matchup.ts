import { ARCHER_BURST_INTERVAL_MS,SCIENTIST_FULL_CHARGE_MS } from '@/types/projectile';
import { PLAYER_SIZE,type Player } from '@/types/game';
import { clampPlayerX,shieldFacesX } from '@/types/combatPhysics';
import type { AIFrame } from '@/ai/observation/world';
import type { Strategy } from '@/ai/difficulty/state';

/** Respond to visible opponent abilities, without assuming their next input. */
export function matchupTactics(player: Player, opponent: Player, frame: AIFrame, preferred: number, strategy: Strategy) {
  const enemy = opponent.character!.id;
  let flank: { x: number; y: number } | undefined;
  const ranged = !['gladiator', 'ninja', 'reaper'].includes(player.character!.id);
  if (enemy === 'gladiator' && strategy !== 'kite' && shieldFacesX(opponent, player.x + PLAYER_SIZE / 2)) {
    const back = { x: clampPlayerX(opponent.x + (opponent.facingRight ? -1 : 1) * (ranged ? 100 : 65)), y: opponent.y };
    const reachableSide = Math.abs(back.x - opponent.x) >= PLAYER_SIZE && (frame.world.mapId !== 'volcano' ||
      frame.world.platforms.some(p => p.id !== 'ground' && Math.abs(p.y - back.y - PLAYER_SIZE) < 12 && back.x >= p.x && back.x + PLAYER_SIZE <= p.x + p.width));
    if (reachableSide) { flank = back; preferred = 0; strategy = 'flank'; }
  }
  if (enemy === 'scientist' && opponent.isChargingSkill && !opponent.isInvulnerable && strategy !== 'kite') {
    preferred = Math.min(preferred, ranged ? 170 : 55); strategy = 'pressure';
  }
  if (ranged && ((enemy === 'hunter' && (opponent.hunterFocusedDuration > 0 || (player.isMarked && player.markOwnerId === opponent.id))) ||
      (enemy === 'ice-mage' && player.freezeGauge >= 3))) {
    preferred = Math.max(preferred, enemy === 'hunter' ? 375 : 350); strategy = 'kite';
  }
  if (enemy === 'reaper' && opponent.isFlying && opponent.invulnerableDuration > 500) {
    preferred = Math.max(preferred, 350); strategy = 'kite';
  }
  if (enemy === 'rocketeer') {
    const recovering = opponent.attackCooldownRemaining > 500 &&
      (opponent.skillCooldownRemaining > 300 || opponent.mana < opponent.character!.skill.manaCost);
    if (!ranged && recovering && strategy !== 'kite') {
      preferred = Math.min(preferred, player.character!.attackRange * 0.6);
      strategy = 'pressure';
    } else if (ranged && opponent.napalmDuration > 0) {
      preferred = Math.max(preferred, 360);
      strategy = 'kite';
    }
  }
  return { preferred, strategy, flank };
}

/** Timing applies to every movement candidate and every opponent branch. */
export function activeLineRisk(opponent: Player, elapsed: number, now: number) {
  const id = opponent.character!.id;
  if (id === 'rocketeer' && opponent.napalmDuration > 0 && opponent.attackCooldownRemaining <= elapsed * 1000) return 35;
  if (id === 'archer' && opponent.archerBurstRemaining > 0 && elapsed < opponent.archerBurstRemaining * ARCHER_BURST_INTERVAL_MS / 1000) return 90;
  if (id === 'scientist' && opponent.isChargingSkill && now - opponent.skillChargeStartTime + elapsed * 1000 > SCIENTIST_FULL_CHARGE_MS * 0.8) return 45;
  return 0;
}

export function opponentLineRisk(opponent: Player, point: { x: number; y: number }, enemyPoint: { x: number; y: number },
  elapsed: number, now: number, risk = activeLineRisk(opponent, elapsed, now)) {
  const dx = point.x - enemyPoint.x;
  if (dx * (opponent.facingRight ? 1 : -1) <= 0) return 0;
  const height = Math.abs(point.y - enemyPoint.y);
  if (opponent.character!.id === 'rocketeer') return height < 32 && Math.abs(dx) < 600 ? risk : 0;
  return height <= 32 ? risk : 0;
}
