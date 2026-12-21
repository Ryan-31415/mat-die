import { ARENA } from '@/types/game';
import { VINE_FADE_MS } from '@/types/combatPhysics';

import { checkCollision } from '../combat';

import type { EnvironmentUpdate,EnvironmentState } from './context';

export function updateJungle({ state, now, deltaTime, random, brokenVines, projectiles, attackHitboxes, emitExplosion }: EnvironmentUpdate & { state: EnvironmentState }) {
  let { vineShields, nextVineTime, fallingLeaves } = state;
  if (now >= nextVineTime) {
    const vineX = 50 + random('environment') * (ARENA.width - 100);
    vineShields = [...vineShields, {
      id: `vine-${now}`,
      x: vineX,
      y: 0,
      width: 48,
      height: 240 + random('environment') * 100,
      createdAt: now,
      duration: 12000,
      hp: 1,
    }];
    nextVineTime = now + 8000 + random('environment') * 10000;
  }

  // Check vine-projectile collision
  vineShields = vineShields.filter(vine => {
    if (vine.destroyedAt !== undefined) return now - vine.destroyedAt < VINE_FADE_MS;
    if (now - vine.createdAt > vine.duration) {
      vine.destroyedAt = now;
      return true;
    }
    if (vine.hp <= 0) return false;
    const hit = brokenVines.has(vine.id) ? -1 : projectiles.findIndex(p =>
      checkCollision(vine.x, vine.y, vine.width, vine.height, p.x, p.y, p.width, p.height)
    );
    const hitByMelee = attackHitboxes.some(hitbox =>
      checkCollision(vine.x, vine.y, vine.width, vine.height,
        hitbox.x, hitbox.y, hitbox.width, hitbox.height)
    );
    if (brokenVines.has(vine.id) || hit >= 0 || hitByMelee) {
      if (hit >= 0) {
        emitExplosion(projectiles[hit], vine);
        projectiles.splice(hit, 1);
      }
      vine.hp--;
      vine.destroyedAt = now;
      // Trigger falling leaves
      for (let l = 0; l < 4; l++) {
        fallingLeaves = [...fallingLeaves, {
          id: `leaf-${now}-${l}`,
          x: vine.x + random('cosmetic') * vine.width,
          y: vine.y,
          vx: (random('cosmetic') - 0.5) * 60,
          vy: 30 + random('cosmetic') * 40,
          rotation: random('cosmetic') * 360,
        }];
      }
      return true;
    }
    return true;
  });

  // Update falling leaves
  fallingLeaves = fallingLeaves.map(leaf => ({
    ...leaf,
    x: leaf.x + leaf.vx * (deltaTime / 1000),
    y: leaf.y + leaf.vy * (deltaTime / 1000),
    rotation: leaf.rotation + 90 * (deltaTime / 1000),
  })).filter(leaf => leaf.y < ARENA.height);
  Object.assign(state, { vineShields, nextVineTime, fallingLeaves });
}
