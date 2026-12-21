import {
DEFAULT_PROJECTILE_LIFETIME_MS,
HUNTER_BULLET_LIFETIME_MS,
POOL_SIZE,
ROCKET_WIDTH,
ROCKET_HEIGHT,
ROCKET_EXPLOSION_RADIUS,
} from './combatConstants';
import type {
Projectile,
ProjectileType,
ExplosionEffect,
HazardZone,
AttackHitbox,
} from '@/game/projectiles/model';

export const createExplosionEffect = (
  projectile: Projectile,
  x: number,
  y: number,
  now: number
): ExplosionEffect => ({
  id: `explosion-${projectile.id}-${now}`,
  type: projectile.type,
  isMageUltimateEnhanced: projectile.isMageUltimateEnhanced,
  x,
  y,
  radius: Math.max(projectile.explosionRadius, projectile.width / 2, projectile.height / 2),
  createdAt: now,
  duration: 400,
});

// Helper function to create projectiles
export interface EntityCreationContext { now: number; random: () => number }

export type ProjectileProperties = Omit<Projectile,
  'id' | 'ownerId' | 'x' | 'y' | 'velocityX' | 'velocityY' | 'damage' | 'createdAt' | 'lastHitTime'>;
const PROJECTILE_PROPERTIES: Record<ProjectileType, Partial<ProjectileProperties>> = {
  rocket: { width: ROCKET_WIDTH, height: ROCKET_HEIGHT, isExplosive: true, explosionRadius: ROCKET_EXPLOSION_RADIUS },
  'homing-rocket': { width: ROCKET_WIDTH, height: ROCKET_HEIGHT, isExplosive: true, explosionRadius: ROCKET_EXPLOSION_RADIUS },
  arrow: { width: 56, height: 12, hasGravity: true, gravity: 180 },
  'poison-arrow': { width: 56, height: 12, hasGravity: true, gravity: 180, isPoisonous: true, poisonDuration: 5000, slowAmount: 0.25, slowDuration: 5000 },
  fireball: { width: 24, height: 24, isExplosive: true, explosionRadius: 50, canBeDeflected: true },
  'large-fireball': { width: 42, height: 42, isExplosive: true, explosionRadius: 175, createsFirePool: true, firePoolDuration: 4000, canBeDeflected: false },
  meteor: { width: 24, height: 24, hasGravity: false, isExplosive: true, explosionRadius: 50, canBeDeflected: false },
  flask: { width: 18, height: 18, hasGravity: true, gravity: 210, isExplosive: true, explosionRadius: 45, createsFirePool: true, firePoolDuration: 3200 },
  'electric-orb': { width: 33, height: 33, isExplosive: true, explosionRadius: 125, knockback: 160, slowAmount: 0.4, slowDuration: 4000, stunDuration: 1000, canBeDeflected: false },
  bullet: { width: 10, height: 8, lifetime: HUNTER_BULLET_LIFETIME_MS, knockback: 10 },
  'super-bullet': { width: 10, height: 8, lifetime: HUNTER_BULLET_LIFETIME_MS, knockback: 15 },
  bat: { width: 75, height: 75, lifetime: 4000, canBeDeflected: false, isReturning: true, returnPhase: 'outbound', hasHitForward: false, hasLeftForwardTarget: false, hasHitReturn: false },
  snowball: { width: 24, height: 24, canBeDeflected: true },
  'large-snowball': { width: 40, height: 40, knockback: 125, lifetime: 1400, canBeDeflected: true },
  'blizzard-stone': { width: 45, height: 45, hasGravity: true, gravity: 600 }, // Heavy gravity for arcing.
  net: { width: 45, height: 45, hasGravity: true, gravity: 315, lifetime: 3500, canBeDeflected: false },
  'hacker-missile': { width: 24, height: 24, canBeDeflected: true },
  hacking: { width: 1, height: 1, canBeDeflected: false, lifetime: 100 },
};
/** Public initial rules without IDs, clocks or random draws. Launch velocity only sets rocket flight speed. */
export function projectileProperties(type: ProjectileType, velocityX = 0, velocityY = 0): ProjectileProperties {
  const properties: ProjectileProperties = {
    type, width: 10, height: 10, hasGravity: false, gravity: 0, isExplosive: false, explosionRadius: 0,
    lifetime: DEFAULT_PROJECTILE_LIFETIME_MS, isPoisonous: false, poisonDuration: 0,
    slowAmount: 0, slowDuration: 0, stunDuration: 0, knockback: 0, createsFirePool: false, firePoolDuration: 0,
    canBeDeflected: true, isReturning: false, damageAccumulated: 0, hasHitForward: false, hasHitReturn: false,
    ...PROJECTILE_PROPERTIES[type],
  };
  return type === 'rocket' || type === 'homing-rocket'
    ? { ...properties, initialSpeed: Math.hypot(velocityX, velocityY), flightTimeMs: 0 } : properties;
}

export const createProjectile = (
  type: ProjectileType,
  ownerId: 1 | 2,
  x: number,
  y: number,
  velocityX: number,
  velocityY: number,
  damage: number,
  context?: EntityCreationContext
): Projectile => {
  // Preserve the original default clock/random call order.
  const id = `${type}-${context?.now ?? Date.now()}-${context ? context.random() : Math.random()}`;
  const createdAt = context?.now ?? Date.now();
  const { type: resolvedType, ...properties } = projectileProperties(type, velocityX, velocityY);
  // The supplied location is the center; engine motion/collision stores top-left.
  return { id, type: resolvedType, ownerId, x: x - properties.width / 2, y: y - properties.height / 2,
    velocityX, velocityY, damage, ...properties, createdAt, lastHitTime: {} };
};

export type HazardProperties = Pick<HazardZone, 'width' | 'height' | 'tickRate' | 'health' | 'maxHealth' | 'attackRange' | 'attackCooldown'>;
const HAZARD_PROPERTIES: Record<HazardZone['type'], Partial<HazardProperties>> = {
  'fire-pool': {}, 'electric-explosion': {},
  'toxic-pool': { width: POOL_SIZE['toxic-pool'], height: POOL_SIZE['toxic-pool'] },
  'tesla-coil': { width: 40, height: 60, health: 175, maxHealth: 175, attackRange: 225, attackCooldown: 100 },
  'bear-trap': { width: 45, height: 20 },
  blizzard: { width: POOL_SIZE.blizzard, height: POOL_SIZE.blizzard },
  'fire-ring': { width: 180, height: 180 },
  'packet-block-zone': { width: 250, height: 250 },
};
/** Public defaults only; active damage, duration, timers and motion belong to the observed instance. */
export function hazardProperties(type: HazardZone['type']): HazardProperties {
  return { width: POOL_SIZE['fire-pool'], height: POOL_SIZE['fire-pool'], tickRate: 100, ...HAZARD_PROPERTIES[type] };
}

export const createHazardZone = (
  type: 'fire-pool' | 'toxic-pool' | 'tesla-coil' | 'electric-explosion' | 'bear-trap' | 'blizzard' | 'fire-ring' | 'packet-block-zone',
  ownerId: 1 | 2,
  x: number,
  y: number,
  damage: number,
  duration: number,
  context?: EntityCreationContext,
): HazardZone => {
  const properties = hazardProperties(type);
  const base: HazardZone = {
    id: `${type}-${context?.now ?? Date.now()}-${context ? context.random() : Math.random()}`,
    type,
    ownerId,
    x,
    y,
    width: properties.width,
    height: properties.height,
    damage,
    tickRate: properties.tickRate,
    lastTick: context?.now ?? Date.now(),
    duration,
    createdAt: context?.now ?? Date.now(),
  };

  if (type === 'tesla-coil') {
    return {
      ...base,
      health: properties.health,
      maxHealth: properties.maxHealth,
      attackRange: properties.attackRange,
      attackCooldown: properties.attackCooldown,
      lastAttack: context?.now ?? Date.now(),
    };
  }

  return base;
};

export const createAttackHitbox = (
  ownerId: 1 | 2,
  x: number,
  y: number,
  width: number,
  height: number,
  damage: number,
  duration: number,
  canDeflect: boolean = false,
  sourceX?: number,
  context?: EntityCreationContext
): AttackHitbox => ({
  id: `attack-${context?.now ?? Date.now()}-${context ? context.random() : Math.random()}`,
  ownerId,
  x,
  y,
  width,
  height,
  damage,
  duration,
  createdAt: context?.now ?? Date.now(),
  knockback: 50,
  canDeflectProjectiles: canDeflect,
  sourceX,
});
