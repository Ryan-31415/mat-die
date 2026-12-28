import { PLAYER_SIZE, type Player } from '@/types/game';
import { basicMeleeGeometry, LIGHTNING_RADIUS, playerOverlapsRect } from '@/types/combatPhysics';
import { basicProjectileLaunches, getProjectileCollisionTime, projectileProperties } from '@/types/projectile';
import type { AIWorld } from '@/ai/observation/world';

function attackLine(player: Player, enemy: Player, platforms: AIWorld['platforms']) {
  if (!player.character || enemy.isInvulnerable) return false;
  const facing = { ...player, facingRight: enemy.x >= player.x };
  const melee = basicMeleeGeometry(facing);
  if (melee) return playerOverlapsRect(enemy, melee);
  const center = { x: player.x + PLAYER_SIZE / 2, y: player.y + PLAYER_SIZE / 2 };
  return basicProjectileLaunches(facing, player.character.attackDamage).some(shot => {
    const shape = projectileProperties(shot.type);
    const start = { x: center.x - shape.width / 2, y: center.y - shape.height / 2 };
    if (!shot.velocityX) return false;
    const travel = Math.min(shape.lifetime / 1000, player.character!.attackRange / Math.abs(shot.velocityX));
    const target = { x: enemy.x, y: enemy.y, width: PLAYER_SIZE, height: PLAYER_SIZE };
    const steps = shape.hasGravity ? 6 : 1;
    let previous = start;
    for (let i = 1; i <= steps; i++) {
      const t = travel * i / steps;
      const next = {
        ...shape, x: start.x + shot.velocityX * t,
        y: start.y + shot.velocityY * t + (shape.hasGravity ? shape.gravity * t * t / 2 : 0),
      };
      // The engine processes blocking terrain before fighter contacts.
      if (shape.hasGravity && platforms.some(platform => getProjectileCollisionTime(next, previous, platform) !== null)) return false;
      if (getProjectileCollisionTime(next, previous, target) !== null) return true;
      previous = next;
    }
    return false;
  });
}

/** A conservative offline proxy based on the same physical attack lanes for both versions. */
export function benchmarkPosition(world: Pick<AIWorld, 'hazardZones' | 'lightningStrikes' | 'players' | 'platforms'>, index: number) {
  const p = world.players[index];
  const enemy = world.players[1 - index];
  return {
    line: attackLine(p, enemy, world.platforms),
    exposed: attackLine(enemy, p, world.platforms) || world.hazardZones.some(z => z.ownerId !== p.id && playerOverlapsRect(p, z)) ||
      world.lightningStrikes.some(s => !s.struck && Math.abs(p.x + PLAYER_SIZE / 2 - s.x) < LIGHTNING_RADIUS),
    platform: world.platforms.find(s => Math.abs(p.y + PLAYER_SIZE - s.y) < 2 && p.x + PLAYER_SIZE > s.x && p.x < s.x + s.width)?.id,
  };
}
