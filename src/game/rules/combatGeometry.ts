import { PLAYER_SIZE } from '@/types/game';
import type { AttackHitbox,HazardZone,Projectile } from '@/types/projectile';

export const playerOverlapsRect = (point: { x: number; y: number }, rect: { x: number; y: number; width: number; height: number }, margin = 0) =>
  point.x + PLAYER_SIZE + margin > rect.x && point.x - margin < rect.x + rect.width &&
  point.y + PLAYER_SIZE + margin > rect.y && point.y - margin < rect.y + rect.height;

export function circleIntersectsRect(circle: { x: number; y: number; width: number; height: number }, rect: { x: number; y: number; width: number; height: number }): boolean {
  const radius = Math.min(circle.width, circle.height) / 2;
  const centerX = circle.x + circle.width / 2;
  const centerY = circle.y + circle.height / 2;
  const nearestX = Math.max(rect.x, Math.min(centerX, rect.x + rect.width));
  const nearestY = Math.max(rect.y, Math.min(centerY, rect.y + rect.height));
  return (centerX - nearestX) ** 2 + (centerY - nearestY) ** 2 <= radius ** 2;
}

type CombatRect = { x: number; y: number; width: number; height: number };
type CoilContactZone = Pick<HazardZone, 'id' | 'type' | 'ownerId' | 'x' | 'y' | 'width' | 'height'>;
const overlapsCombatRect = (a: CombatRect, b: CombatRect) =>
  a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;

function sweptCombatRectTime(projectile: CombatRect, previous: { x: number; y: number }, target: CombatRect) {
  const minX = target.x - projectile.width, maxX = target.x + target.width;
  const minY = target.y - projectile.height, maxY = target.y + target.height;
  const dx = projectile.x - previous.x, dy = projectile.y - previous.y;
  let entry = 0, exit = 1;
  for (const [start, delta, min, max] of [[previous.x, dx, minX, maxX], [previous.y, dy, minY, maxY]]) {
    if (delta === 0) { if (start < min || start > max) return null; continue; }
    const a = (min - start) / delta, b = (max - start) / delta;
    entry = Math.max(entry, Math.min(a, b)); exit = Math.min(exit, Math.max(a, b));
    if (entry > exit) return null;
  }
  return entry <= 1 && exit >= 0 ? entry : null;
}

/** Swept contact before coil motion/removal; stable ties follow the zone array order. */
export function findProjectileCoilContact<T extends CoilContactZone>(
  projectile: Pick<Projectile, 'type' | 'ownerId' | 'x' | 'y' | 'width' | 'height' | 'isHackUltimate' | 'hitCoilIds'>,
  zones: readonly T[],
  previousPosition?: { x: number; y: number }
): T | undefined {
  return zones.map((zone, index) => ({ zone, index,
    time: previousPosition ? sweptCombatRectTime(projectile, previousPosition, zone) : overlapsCombatRect(projectile, zone) ? 0 : null }))
    .filter((contact): contact is { zone: T; index: number; time: number } =>
      contact.zone.type === 'tesla-coil' && contact.zone.ownerId !== projectile.ownerId && !projectile.isHackUltimate &&
      !((projectile.type === 'bat' || projectile.type === 'large-snowball') &&
        projectile.hitCoilIds?.includes(contact.zone.id)) && contact.time !== null)
    .sort((a, b) => a.time - b.time || a.index - b.index)[0]?.zone;
}

/** Contact only: melee remains active and may also hit a fighter in the same phase. */
export function findMeleeCoilContact<T extends CoilContactZone>(
  hitbox: Pick<AttackHitbox, 'ownerId' | 'x' | 'y' | 'width' | 'height'>, zones: readonly T[]
): T | undefined {
  return zones.find(zone => zone.type === 'tesla-coil' && zone.ownerId !== hitbox.ownerId && overlapsCombatRect(hitbox, zone));
}

export function fireRingOverlapsPlayer(ring: Pick<HazardZone, 'x' | 'y' | 'width' | 'height'>, target: { x: number; y: number }) {
  const centerX = ring.x + ring.width / 2, centerY = ring.y + ring.height / 2;
  const nearestX = Math.max(target.x, Math.min(centerX, target.x + PLAYER_SIZE));
  const nearestY = Math.max(target.y, Math.min(centerY, target.y + PLAYER_SIZE));
  const nearestDistance = Math.hypot(centerX - nearestX, centerY - nearestY);
  const farthestDistance = Math.max(
    Math.hypot(centerX - target.x, centerY - target.y),
    Math.hypot(centerX - (target.x + PLAYER_SIZE), centerY - target.y),
    Math.hypot(centerX - target.x, centerY - (target.y + PLAYER_SIZE)),
    Math.hypot(centerX - (target.x + PLAYER_SIZE), centerY - (target.y + PLAYER_SIZE))
  );
  const outerRadius = ring.width / 2;
  return nearestDistance <= outerRadius && farthestDistance >= outerRadius - 6;
}

export const reaperContactGeometry = (point: { x: number; y: number }) => ({
  x: point.x - 30, y: point.y - 30, width: PLAYER_SIZE + 60, height: PLAYER_SIZE + 60,
});

/** The destruction rectangle is intentionally offset and larger than the expiry rectangle. */
export function coilExplosionGeometry(coil: Pick<HazardZone, 'x' | 'y' | 'width' | 'height'>, reason: 'destroyed' | 'expired') {
  return { x: coil.x + coil.width / 2 - 100, y: coil.y + coil.height / 2 - 100,
    width: reason === 'destroyed' ? 240 : 200, height: reason === 'destroyed' ? 240 : 200,
    damageMultiplier: 32, knockbackX: reason === 'destroyed' ? 720 : 500, knockbackY: reason === 'destroyed' ? -200 : -180 };
}

/** Mutates only the supplied coil copy; damage and expiry remain in the engine's original phase. */
