export type ProjectileType = 'arrow' | 'poison-arrow' | 'fireball' | 'large-fireball' | 'flask' | 'electric-orb' | 'meteor' | 'bullet' | 'super-bullet' | 'bat' | 'snowball' | 'large-snowball' | 'blizzard-stone' | 'net' | 'hacker-missile' | 'hacking' | 'rocket' | 'homing-rocket';

export interface ProjectileLaunch { type: ProjectileType; velocityX: number; velocityY: number; damage: number }
export interface ProjectileSpawn extends ProjectileLaunch { x: number; y: number }
export interface Projectile {
  id: string;
  type: ProjectileType;
  ownerId: 1 | 2;
  x: number;
  y: number;
  velocityX: number;
  velocityY: number;
  damage: number;
  width: number;
  height: number;
  hasGravity: boolean;
  gravity: number;
  isExplosive: boolean;
  explosionRadius: number;
  createdAt: number;
  lifetime: number; // milliseconds
  // Special properties
  isPoisonous: boolean;
  poisonDuration: number;
  slowAmount: number;
  slowDuration: number;
  stunDuration: number;
  knockback: number;
  createsFirePool: boolean;
  firePoolDuration: number;
  canBeDeflected: boolean;
  isReturning: boolean;
  returnPhase?: 'outbound' | 'returning';
  isSwapMissile?: boolean;
  isHackUltimate?: boolean;
  isMageUltimateEnhanced?: boolean;
  damageAccumulated: number;
  hasHitForward?: boolean; // Track if projectile has hit on forward path
  hasLeftForwardTarget?: boolean; // Require separation before a second hit on return
  hasHitReturn?: boolean; // Track if projectile has hit on return path
  hitCoilIds?: string[];
  lastHitTime: Record<number, number>; // Track timestamp of last hit per player ID
  chargeLevel?: number; // 0-1 (or >1 for overcharge visuals)
  initialSpeed?: number;
  flightTimeMs?: number;
  isNapalm?: boolean;
  firePoolDamage?: number;
  burnDamage?: number;
}

// Visual only: explosions never apply additional damage or status effects.
export interface ExplosionEffect {
  id: string;
  type: ProjectileType;
  isMageUltimateEnhanced?: boolean;
  x: number;
  y: number;
  radius: number;
  createdAt: number;
  duration: number;
}

export interface HazardZone {
  id: string;
  type: 'fire-pool' | 'toxic-pool' | 'tesla-coil' | 'electric-explosion' | 'bear-trap' | 'blizzard' | 'fire-ring' | 'packet-block-zone';
  ownerId: 1 | 2;
  x: number;
  y: number;
  width: number;
  height: number;
  damage: number;
  tickRate: number; // damage every X ms
  lastTick: number;
  isNapalm?: boolean;
  duration: number;
  createdAt: number;
  // Tesla coil specific
  health?: number;
  maxHealth?: number;
  attackRange?: number;
  attackCooldown?: number;
  lastAttack?: number;
  lastAttackTarget?: { x: number, y: number }; // For visual lightning effect
  lastSelfDamage?: number; // For tesla coil self-damage
  velocityY?: number;
  isGrounded?: boolean;
}

export interface AttackHitbox {
  id: string;
  ownerId: 1 | 2;
  x: number;
  y: number;
  width: number;
  height: number;
  damage: number;
  duration: number;
  createdAt: number;
  knockback: number;
  canDeflectProjectiles: boolean;
  sourceX?: number;
  knockbackDirection?: 1 | -1;
}
