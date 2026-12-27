import type { Projectile } from '@/game/projectiles/model';

export type ProjectileContactKind = 'player' | 'vine' | 'coil';

/** A projectile that pierces a fighter keeps the same rule against world targets. */
export function projectilePierces(projectile: Pick<Projectile, 'type'>, _target: ProjectileContactKind): boolean {
  return projectile.type === 'large-snowball' || projectile.type === 'bat';
}

export function projectileHitInterval(projectile: Pick<Projectile, 'type'>): number {
  return projectile.type === 'large-snowball' ? 50 : 100;
}

export function projectileKnockbackX(projectile: Pick<Projectile, 'velocityX' | 'knockback'>, inBlizzard: boolean): number {
  return (projectile.velocityX > 0 ? 1 : -1) * projectile.knockback * 10 * (inBlizzard ? 1.5 : 1);
}

export function projectileImpactZone(projectile: Pick<Projectile,
  'type' | 'createsFirePool' | 'firePoolDuration' | 'damage' | 'isNapalm' | 'firePoolDamage'>) {
  if (projectile.isNapalm) return {
    type: 'fire-pool' as const,
    damage: projectile.firePoolDamage ?? projectile.damage * 0.1,
    duration: projectile.firePoolDuration,
    isNapalm: true,
  };
  if (projectile.type === 'blizzard-stone') return {
    type: 'blizzard' as const, damage: projectile.damage, duration: 6000, isNapalm: false,
  };
  if (!projectile.createsFirePool) return null;
  const toxic = projectile.type === 'flask';
  return {
    type: toxic ? 'toxic-pool' as const : 'fire-pool' as const,
    damage: projectile.damage * (toxic ? 0.25 : 0.03),
    duration: projectile.firePoolDuration,
    isNapalm: false,
  };
}

export const getProjectileCollisionTime = (
  projectile: Pick<Projectile, 'x' | 'y' | 'width' | 'height'>,
  previousPosition: { x: number; y: number },
  target: { x: number; y: number; width: number; height: number }
): number | null => {
  const minX = target.x - projectile.width;
  const maxX = target.x + target.width;
  const minY = target.y - projectile.height;
  const maxY = target.y + target.height;
  const deltaX = projectile.x - previousPosition.x;
  const deltaY = projectile.y - previousPosition.y;
  let entryTime = 0;
  let exitTime = 1;

  // Keep the x-then-y slab arithmetic and early exits without allocating
  // three arrays for every swept collision in the prediction loops.
  if (deltaX === 0) {
    if (previousPosition.x < minX || previousPosition.x > maxX) return null;
  } else {
    const firstIntersection = (minX - previousPosition.x) / deltaX;
    const secondIntersection = (maxX - previousPosition.x) / deltaX;
    entryTime = Math.max(entryTime, Math.min(firstIntersection, secondIntersection));
    exitTime = Math.min(exitTime, Math.max(firstIntersection, secondIntersection));
    if (entryTime > exitTime) return null;
  }

  if (deltaY === 0) {
    if (previousPosition.y < minY || previousPosition.y > maxY) return null;
  } else {
    const firstIntersection = (minY - previousPosition.y) / deltaY;
    const secondIntersection = (maxY - previousPosition.y) / deltaY;
    entryTime = Math.max(entryTime, Math.min(firstIntersection, secondIntersection));
    exitTime = Math.min(exitTime, Math.max(firstIntersection, secondIntersection));
    if (entryTime > exitTime) return null;
  }

  return entryTime <= 1 && exitTime >= 0 ? entryTime : null;
};

export const checkProjectileCollision = (
  projectile: Pick<Projectile, 'x' | 'y' | 'width' | 'height'>,
  previousPosition: { x: number; y: number },
  target: { x: number; y: number; width: number; height: number }
): boolean => getProjectileCollisionTime(projectile, previousPosition, target) !== null;
