import { projectileProperties } from './entityCreation';
import { ROCKET_SPEED } from './combatConstants';
import { PLAYER_SIZE,type CharacterType,type Player } from '@/types/game';
import type { ProjectileType,ProjectileLaunch,ProjectileSpawn } from '@/game/projectiles/model';

export const SCIENTIST_FULL_CHARGE_MS = 1500;
export const SCIENTIST_ORB_SPEED = 940;
export const REAPER_BAT_SPEED = 680;
export const SCIENTIST_OVERCHARGE_MS = SCIENTIST_FULL_CHARGE_MS + 2000;
export const SCIENTIST_OVERCHARGE_STUN_MS = 1750;
export const SCIENTIST_OVERCHARGE_SLOW = 0.4;
export const ARCHER_BURST_INTERVAL_MS = 80;
export const ARCHER_BURST_SPREAD = 10 * Math.PI / 180;
export const ARCHER_DISTANCE_BONUS_MS = 360;

/** Burst arrows have their own speed; a zero spread sample is a pure AI preview. */
export function archerBurstLaunch(facingRight: boolean, damage: number, spreadSample = 0.5): ProjectileLaunch {
  const angle = Math.atan2(-80, 1050) + (spreadSample - 0.5) * ARCHER_BURST_SPREAD;
  const speed = Math.hypot(1050, 80);
  return { type: 'arrow', velocityX: (facingRight ? 1 : -1) * Math.cos(angle) * speed,
    velocityY: Math.sin(angle) * speed, damage };
}
export function mageFireballLaunch(target: Pick<Player, 'x'>, damage: number): ProjectileSpawn {
  return { type: 'large-fireball', x: target.x + PLAYER_SIZE / 2, y: 0, velocityX: 0, velocityY: 800, damage: damage * 1.75 };
}
export function reaperBatLaunch(player: Pick<Player, 'x' | 'y' | 'facingRight'>, damage: number): ProjectileSpawn {
  const direction = player.facingRight ? 1 : -1;
  return { type: 'bat', x: player.x + PLAYER_SIZE / 2 + direction * (PLAYER_SIZE / 2 + 20),
    y: player.y + PLAYER_SIZE / 2, velocityX: direction * REAPER_BAT_SPEED, velocityY: 0, damage: damage * 0.5 };
}
export function iceMageAvalancheLaunch(player: Pick<Player, 'x' | 'y' | 'facingRight'>, damage: number, index: number): ProjectileSpawn {
  const gap = projectileProperties('large-snowball').height;
  return { type: 'large-snowball', x: player.x + PLAYER_SIZE / 2, y: player.y + PLAYER_SIZE / 2 + (index - 1.5) * gap,
    velocityX: (player.facingRight ? 1 : -1) * 900, velocityY: 0, damage: damage * 0.05 };
}
export function blizzardStoneLaunch(player: Pick<Player, 'x' | 'y' | 'facingRight'>, damage: number): ProjectileSpawn {
  return { type: 'blizzard-stone', x: player.x, y: player.y,
    velocityX: (player.facingRight ? 1 : -1) * 600, velocityY: -100, damage: damage * 0.02 };
}

export function scientistOrbLaunch(player: Pick<Player, 'x' | 'y' | 'facingRight'>, chargeDuration: number, baseDamage: number) {
  const chargeLevel = Math.min(1, chargeDuration / SCIENTIST_FULL_CHARGE_MS);
  return { type: 'electric-orb' as const, x: player.x + PLAYER_SIZE / 2, y: player.y + PLAYER_SIZE / 2,
    velocityX: (player.facingRight ? 1 : -1) * SCIENTIST_ORB_SPEED, velocityY: 0,
    damage: baseDamage * (1.25 + 1.25 * chargeLevel), width: projectileProperties('electric-orb').width + 17 * chargeLevel, height: projectileProperties('electric-orb').height + 17 * chargeLevel,
    knockback: 80 + 140 * chargeLevel, slowAmount: chargeLevel >= 0.5 ? 0.3 : 0.2,
    slowDuration: chargeLevel >= 0.5 ? 5000 : 4000, stunDuration: chargeLevel >= 1 ? 1500 : 0, chargeLevel };
}
/** Net's center starts at the owner's top edge, unlike a centered basic shot. */
export function hunterNetLaunch(player: Pick<Player, 'x' | 'y' | 'facingRight'>, baseDamage: number): ProjectileSpawn {
  return { type: 'net', x: player.x + PLAYER_SIZE / 2, y: player.y,
    velocityX: (player.facingRight ? 1 : -1) * 760, velocityY: -95, damage: baseDamage * 0.2 };
}
const BASIC_PROJECTILE_RULES: Record<CharacterType, Readonly<{
  type: ProjectileType; speed: number; velocityY: number; damageMultiplier: number;
}> | null> = {
  gladiator: null, ninja: null, reaper: null, hunter: null,
  archer: { type: 'arrow', speed: 950, velocityY: -80, damageMultiplier: 1 },
  mage: { type: 'fireball', speed: 800, velocityY: 0, damageMultiplier: 1 },
  scientist: { type: 'flask', speed: 675, velocityY: -105, damageMultiplier: 0.5 },
  'ice-mage': { type: 'snowball', speed: 725, velocityY: 0, damageMultiplier: 1 },
  hacker: { type: 'hacker-missile', speed: 840, velocityY: 0, damageMultiplier: 1 },
  rocketeer: { type: 'rocket', speed: ROCKET_SPEED, velocityY: 0, damageMultiplier: 1 },
};
/** Pure launch rules; the caller supplies damage after buffs and attaches runtime effects/IDs. */
export function basicProjectileLaunches(player: Pick<Player, 'character' | 'facingRight' | 'poisonArrowsRemaining' | 'hunterFocusedDuration'>, baseDamage: number): ProjectileLaunch[] {
  if (!player.character) return [];
  const direction = player.facingRight ? 1 : -1;
  if (player.character.id === 'hunter') {
    const focused = (player.hunterFocusedDuration || 0) > 0;
    const spreadFactor = focused ? 0.4 : 1.0, speedMultiplier = focused ? 1.25 : 1.0;
    const damageMultiplier = focused ? 1.30 : 1.0;
    return Array.from({ length: 5 }, (_, index) => {
      const spreadAngle = (index - 2) * 8 * spreadFactor;
      const radians = spreadAngle * (Math.PI / 180);
      return { type: focused ? 'super-bullet' : 'bullet',
        velocityX: direction * 1250 * speedMultiplier * Math.cos(radians), velocityY: 875 * Math.sin(radians),
        damage: baseDamage * 0.35 * damageMultiplier };
    });
  }
  const rule = BASIC_PROJECTILE_RULES[player.character.id];
  if (!rule) return [];
  return [{ type: player.character.id === 'archer' && player.poisonArrowsRemaining > 0 ? 'poison-arrow' : rule.type,
    velocityX: direction * rule.speed, velocityY: rule.velocityY, damage: baseDamage * rule.damageMultiplier }];
}
