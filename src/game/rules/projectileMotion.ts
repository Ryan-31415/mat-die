import { ARENA,PLAYER_SIZE,type Player } from '@/types/game';
import type { Projectile } from '@/types/projectile';

import {
BAT_RETURN_FRACTION,
ROCKET_SPEED,
HOMING_ROCKET_SPEED,
ROCKET_MAX_SPEED_FACTOR,
ROCKET_ACCELERATION_MS,
ROCKET_TURN_RATE,
} from './combatConstants';

export const isRocket = (projectile: Pick<Projectile, 'type'>) => projectile.type === 'rocket' || projectile.type === 'homing-rocket';
export type ProjectileTarget = Pick<Player, 'x' | 'y' | 'isInvisible'>;
/** A return phase is a fact, never inferred from horizontal speed or projectile age. */
export function advanceProjectile(projectile: Projectile, owner: Pick<Player, 'x' | 'y'>, now: number, dt: number, target?: ProjectileTarget): Projectile {
  return stepProjectileMotion({ ...projectile }, owner, now, dt, target);
}

/** Mutates only a caller-owned simulation copy; avoids per-step projectile allocations. */
export function stepProjectileMotion(next: Projectile, owner: Pick<Player, 'x' | 'y'>, now: number, dt: number, target?: ProjectileTarget): Projectile {
  if (isRocket(next)) {
    const initialSpeed = next.initialSpeed ?? (next.type === 'rocket' ? ROCKET_SPEED : HOMING_ROCKET_SPEED);
    next.initialSpeed = initialSpeed;
    next.flightTimeMs = (next.flightTimeMs ?? 0) + Math.max(0, dt) * 1000;
    const speed = initialSpeed * (1 + (ROCKET_MAX_SPEED_FACTOR - 1) * Math.min(1, next.flightTimeMs / ROCKET_ACCELERATION_MS));
    let angle = Math.atan2(next.velocityY, next.velocityX);
    if (next.type === 'homing-rocket' && target && !target.isInvisible) {
      const dx = target.x + PLAYER_SIZE / 2 - next.x - next.width / 2;
      const dy = target.y + PLAYER_SIZE / 2 - next.y - next.height / 2;
      if (Math.hypot(dx, dy) > 0) {
        const desired = Math.atan2(dy, dx);
        const difference = Math.atan2(Math.sin(desired - angle), Math.cos(desired - angle));
        const limit = ROCKET_TURN_RATE * Math.max(0, dt);
        angle += Math.max(-limit, Math.min(limit, difference));
      }
    }
    next.velocityX = Math.cos(angle) * speed;
    next.velocityY = Math.sin(angle) * speed;
  }
  if (next.isReturning) {
    const age = now - next.createdAt;
    const nextX = next.x + next.velocityX * dt;
    const nextY = next.y + next.velocityY * dt;
    const bounds = age > 50 && (nextX < ARENA.padding || nextX > ARENA.width - ARENA.padding - next.width ||
      nextY < ARENA.padding || nextY > ARENA.height - ARENA.padding - next.height);
    const startingReturn = next.type === 'bat' && next.returnPhase !== 'returning' && (age > next.lifetime * BAT_RETURN_FRACTION || bounds);
    if (startingReturn || (next.type === 'bat' ? next.returnPhase === 'returning' : age > next.lifetime * BAT_RETURN_FRACTION)) {
      const dx = owner.x + PLAYER_SIZE / 2 - next.x - next.width / 2;
      const dy = owner.y + PLAYER_SIZE / 2 - next.y - next.height / 2;
      const distance = Math.hypot(dx, dy);
      if (next.type === 'bat') next.returnPhase = 'returning';
      if (distance > 0) {
        const speed = next.type === 'bat' ? 650 : 750;
        next.velocityX = dx / distance * speed;
        next.velocityY = dy / distance * speed;
      }
    }
  }
  next.x += next.velocityX * dt;
  next.y += next.velocityY * dt;
  if (next.type === 'bat') {
    const x = Math.max(ARENA.padding, Math.min(ARENA.width - ARENA.padding - next.width, next.x));
    const y = Math.max(ARENA.padding, Math.min(ARENA.height - ARENA.padding - next.height, next.y));
    if (x !== next.x || y !== next.y) {
      next.x = x; next.y = y; next.returnPhase = 'returning';
      const dx = owner.x + PLAYER_SIZE / 2 - x - next.width / 2;
      const dy = owner.y + PLAYER_SIZE / 2 - y - next.height / 2;
      const distance = Math.hypot(dx, dy);
      if (distance > 0) { next.velocityX = dx / distance * 750; next.velocityY = dy / distance * 750; }
    }
  }
  if (next.hasGravity) next.velocityY += next.gravity * dt;
  return next;
}
