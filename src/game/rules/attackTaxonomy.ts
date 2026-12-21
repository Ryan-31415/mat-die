import type { ProjectileType } from '@/game/projectiles/model';

/** How an emitted attack reaches its target. Evaluation-only classification. */
export type AttackDelivery = 'melee' | 'single' | 'shotgun' | 'piercing' | 'sustained' | 'control';

export const ATTACK_DELIVERIES: readonly AttackDelivery[] = ['melee', 'single', 'shotgun', 'piercing', 'sustained', 'control'];

/** Types always fired as a multi-projectile volley (per action). */
const SHOTGUN_TYPES: readonly ProjectileType[] = ['bullet', 'super-bullet', 'large-snowball'];
/** Types that pass through fighters or world targets. */
const PIERCING_TYPES: readonly ProjectileType[] = ['bat', 'large-snowball'];
/** Types whose main payload is a persistent damage source (zone or damage-over-time status). */
const SUSTAINED_TYPES: readonly ProjectileType[] = ['flask', 'large-fireball', 'blizzard-stone', 'poison-arrow'];
/** Types whose primary effect is control rather than damage. */
const CONTROL_TYPES: readonly ProjectileType[] = ['net', 'electric-orb', 'hacker-missile', 'hacking'];

export interface AttackDeliveryInfo {
  delivery: AttackDelivery;
  /** The projectile also passes through fighters or world targets. */
  pierces: boolean;
  /** The projectile leaves a persistent damage zone or damage-over-time status on impact. */
  sustainedPayload: boolean;
}

const CLASSIFICATION: Record<ProjectileType, AttackDeliveryInfo> = {
  bullet: { delivery: 'shotgun', pierces: false, sustainedPayload: false },
  'super-bullet': { delivery: 'shotgun', pierces: false, sustainedPayload: false },
  'large-snowball': { delivery: 'shotgun', pierces: true, sustainedPayload: false },
  bat: { delivery: 'piercing', pierces: true, sustainedPayload: false },
  flask: { delivery: 'sustained', pierces: false, sustainedPayload: true },
  'large-fireball': { delivery: 'sustained', pierces: false, sustainedPayload: true },
  'blizzard-stone': { delivery: 'sustained', pierces: false, sustainedPayload: true },
  'poison-arrow': { delivery: 'sustained', pierces: false, sustainedPayload: true },
  net: { delivery: 'control', pierces: false, sustainedPayload: false },
  'electric-orb': { delivery: 'control', pierces: false, sustainedPayload: false },
  'hacker-missile': { delivery: 'control', pierces: false, sustainedPayload: false },
  hacking: { delivery: 'control', pierces: false, sustainedPayload: false },
  arrow: { delivery: 'single', pierces: false, sustainedPayload: false },
  fireball: { delivery: 'single', pierces: false, sustainedPayload: false },
  meteor: { delivery: 'single', pierces: false, sustainedPayload: false },
  snowball: { delivery: 'single', pierces: false, sustainedPayload: false },
  rocket: { delivery: 'single', pierces: false, sustainedPayload: false },
  'homing-rocket': { delivery: 'single', pierces: false, sustainedPayload: false },
};

export function classifyProjectile(type: ProjectileType): AttackDeliveryInfo {
  return CLASSIFICATION[type];
}

/** Runtime classification combining static rules with instance payload flags. */
export function projectileDelivery(projectile: {
  type: ProjectileType; createsFirePool?: boolean; isNapalm?: boolean; isPoisonous?: boolean;
}): AttackDeliveryInfo {
  const base = CLASSIFICATION[projectile.type];
  const sustainedPayload = base.sustainedPayload || !!projectile.createsFirePool || !!projectile.isNapalm;
  if ((base.delivery === 'single' || base.delivery === 'piercing') && sustainedPayload) {
    return { delivery: 'sustained', pierces: base.pierces, sustainedPayload };
  }
  return { ...base, sustainedPayload };
}

export const isShotgunType = (type: ProjectileType) => SHOTGUN_TYPES.includes(type);
export const isPiercingType = (type: ProjectileType) => PIERCING_TYPES.includes(type);
export const isSustainedType = (type: ProjectileType) => SUSTAINED_TYPES.includes(type);
export const isControlType = (type: ProjectileType) => CONTROL_TYPES.includes(type);

/** Melee hitboxes are always the melee delivery. */
export const hitboxDelivery = (): AttackDelivery => 'melee';

/** Zones that deliver damage over time are sustained attacks; purely visual or utility zones are not attacks. */
export function zoneDeliversDamage(type: string, damage: number): boolean {
  if (type === 'electric-explosion' || type === 'packet-block-zone') return false;
  return damage > 0;
}
