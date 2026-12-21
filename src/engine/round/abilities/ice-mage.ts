import { blizzardStoneLaunch } from '@/types/projectile';

import type { CharacterAbilities } from './context';

export const ice_mage: CharacterAbilities = {
  skill({ now, player, baseDamage, playerKey, scheduler }) {
    // Avalanche: 4 large snowballs
    scheduler.schedule({ due: now, kind: 'avalanche', owner: player.id, castAt: now,
      baseDamage, playerKey, isClone: player.isClone });
  },
  ultimate({ player, updatedPlayer, baseDamage, newProjectiles, createProjectile }) {
    // Throw blizzard stone
    const shot = blizzardStoneLaunch(updatedPlayer, baseDamage);
    const blizzardStone = createProjectile(shot.type, player.id, shot.x, shot.y, shot.velocityX, shot.velocityY, shot.damage);
    newProjectiles.push(blizzardStone);
  },
};
