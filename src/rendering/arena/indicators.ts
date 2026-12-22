import type { Character, Player } from '@/types/game';
import type { Projectile } from '@/types/projectile';
import { SCIENTIST_FULL_CHARGE_MS, SCIENTIST_OVERCHARGE_MS } from '@/game/rules/projectileLaunch';

export function statusLabels(player: Player, character: Character) {
  const statusEffects: string[] = [];
  if (player.isPoisoned) statusEffects.push('☠️');
  if (player.isSlowed) statusEffects.push('🐌');
  if (player.isStunned) statusEffects.push('💫');
  if (player.isShielding) statusEffects.push('🛡️');
  if (player.isSilenced) statusEffects.push('🔇');
  if (player.isHacked) statusEffects.push('💻');
  if (player.dodgesRemaining > 0) statusEffects.push(`💨x${player.dodgesRemaining}`);
  if (player.buffDuration > 0) statusEffects.push('⬆️');
  if (player.rootDuration > 0) statusEffects.push('🕸️');
  if (player.regenDuration > 0) statusEffects.push('♥️');
  if (player.poisonArrowsRemaining > 0) statusEffects.push(`🟢x${player.poisonArrowsRemaining}`);
  if (player.invisibleDuration > 0) statusEffects.push('👻');
  if (player.freezeGauge > 0 && !player.isFrozen) statusEffects.push(`❄️x${player.freezeGauge}`);
  if (player.isFrozen) statusEffects.push('🧊');
  if (player.isBurning) statusEffects.push('🔥');
  if (player.mageUltimateDuration > 0) statusEffects.push('🌟');
  if (player.napalmDuration > 0) statusEffects.push('🚀');
  if (character.id === 'archer' && player.archerBurstRemaining > 0) statusEffects.push(`🏹x${player.archerBurstRemaining}`);
  if (player.isMarked) statusEffects.push('🎯');
  if (player.hunterFocusedDuration > 0) statusEffects.push('🔭');
  return statusEffects;
}

export function chargeColor(overcharge: number) {
  if (overcharge <= 0) return '#3b82f6';
  const [r, g, b, dr, dg, db] = overcharge > 0.4 ? [251, 191, 36, -12, -123, 32] : [59, 130, 246, 192, 61, -210];
  return `rgb(${r + dr * overcharge}, ${g + dg * overcharge}, ${b + db * overcharge})`;
}

export function scientistCharge(player: Player, character: Character, now: number) {
  if (character.id !== 'scientist' || !player.isChargingSkill || player.skillChargeStartTime == null) return null;
  const elapsed = now - player.skillChargeStartTime;
  const ratio = Math.max(0, Math.min(1, elapsed / SCIENTIST_FULL_CHARGE_MS));
  const window = SCIENTIST_OVERCHARGE_MS - SCIENTIST_FULL_CHARGE_MS;
  const overcharge = Math.max(0, Math.min(1, (elapsed - SCIENTIST_FULL_CHARGE_MS) / window));
  const warning = overcharge > 0.85 && Math.floor(now / 100) % 2 === 0;
  const color = ratio < 1 ? '#22c55e' : warning ? '#ef4444' : chargeColor(overcharge);
  return { ratio, overcharge, warning, color };
}

export function rocketLabel(projectile: Projectile) {
  if (projectile.type !== 'rocket' && projectile.type !== 'homing-rocket') return null;
  return projectile.isNapalm ? '네이팜 로켓' : projectile.type === 'rocket' ? '무유도 로켓' : '유도 로켓';
}

export const stormLabel = 'Sandstorm Active';
export const stormArrow = (direction?: 'left' | 'right') => direction === 'right' ? '➡️' : '⬅️';
