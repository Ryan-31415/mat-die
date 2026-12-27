import { Player } from '@/types/game';
import { type DamageApplicationResult, type DamageSource } from '@/ai/diagnostics';

export const checkCollision = (
  x1: number, y1: number, w1: number, h1: number,
  x2: number, y2: number, w2: number, h2: number
): boolean => {
  return x1 < x2 + w2 && x1 + w1 > x2 && y1 < y2 + h2 && y1 + h1 > y2;
};

export const damageAfterReduction = (player: Player, rawDamage: number) => rawDamage * (1 - player.damageReduction);

export const applyDamageRaw = (player: Player, damage: number, isHazard: boolean = false):
  { player: Player; dealt: number } & DamageApplicationResult => {
  // If truly invulnerable (Reaper ult), block everything
  if (player.isInvulnerable) {
    return { player, dealt: 0, baseDamage: damage, rawDamage: damage, blocked: 'invulnerable', dodged: false, frozen: false };
  }

  // If Ninja is evading, block non-hazard hits
  if (player.isEvading && !isHazard) {
    return { player, dealt: 0, baseDamage: damage, rawDamage: damage, blocked: 'evading', dodged: false, frozen: false };
  }

  let damageMultiplier = 1.0;
  let isBreakingFreeze = false;

  if (player.isFrozen) {
    damageMultiplier = 1.25;
    isBreakingFreeze = true;
  }

  const rawDamage = damage * damageMultiplier;
  const actualDamage = damageAfterReduction(player, rawDamage);

  // Check dodge for ninja (non-hazard only)
  if (player.dodgesRemaining > 0 && !isHazard) {
    return {
      player: {
        ...player,
        dodgesRemaining: player.dodgesRemaining - 1,
        isEvading: true,
        evadeDuration: 500, // 0.5s
      },
      dealt: 0, baseDamage: damage, rawDamage, blocked: null, dodged: true, frozen: isBreakingFreeze
    };
  }

  const newHealth = Math.max(0, player.health - actualDamage);

  const updatedPlayer = { ...player, health: newHealth };

  if (isBreakingFreeze && !isHazard) {
    updatedPlayer.isFrozen = false;
    updatedPlayer.frozenDuration = 0;
    updatedPlayer.freezeGauge = 0;
  }

  return {
    player: updatedPlayer,
    dealt: actualDamage, baseDamage: damage, rawDamage, blocked: null, dodged: false, frozen: isBreakingFreeze
  };
};

export type ApplyDamage = (target: Player, damage: number, isHazard?: boolean, source?: DamageSource) => { player: Player; dealt: number };
export type SetHealth = (target: Player, health: number, source: DamageSource) => void;
