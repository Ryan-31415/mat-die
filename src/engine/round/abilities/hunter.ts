import { hunterNetLaunch } from '@/types/projectile';

import type { CharacterAbilities } from './context';

export const hunter: CharacterAbilities = {
  skill({ player, updatedPlayer, baseDamage, newProjectiles, createProjectile }) {
    const net = hunterNetLaunch(updatedPlayer, baseDamage);
    newProjectiles.push(createProjectile(net.type, player.id, net.x, net.y, net.velocityX, net.velocityY, net.damage));
  },
  ultimate({ updatedPlayer }) {
    // Focused Fire: 5s buff
    updatedPlayer.hunterFocusedDuration = 5000;
  },
};
