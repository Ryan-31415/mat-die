import { reaperBatLaunch } from '@/types/projectile';
import { ARENA } from '@/types/game';

import type { CharacterAbilities } from './context';

export const reaper: CharacterAbilities = {
  skill({ player, updatedPlayer, baseDamage, newProjectiles, createProjectile }) {
    // Spawn bat slightly in front of the player to avoid initial overlap
    const shot = reaperBatLaunch(updatedPlayer, baseDamage);
    const bat = createProjectile(shot.type, player.id, shot.x, shot.y, shot.velocityX, shot.velocityY, shot.damage);
    // Clamp bat top-left inside arena so it doesn't immediately trigger bounds
    bat.x = Math.max(ARENA.padding, Math.min(ARENA.width - ARENA.padding - bat.width, bat.x));
    bat.y = Math.max(ARENA.padding, Math.min(ARENA.height - ARENA.padding - bat.height, bat.y));
    newProjectiles.push(bat);
  },
  ultimate({ updatedPlayer }) {
    updatedPlayer.isInvulnerable = true;
    updatedPlayer.isFlying = true;
    updatedPlayer.invulnerableDuration = 2500;
    updatedPlayer.speedBoost = 0.70;
    updatedPlayer.trailPositions = [];
  },
};
