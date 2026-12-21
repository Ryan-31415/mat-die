import { mageFireballLaunch } from '@/types/projectile';
import { PLAYER_SIZE } from '@/types/game';

import type { CharacterAbilities } from './context';

export const mage: CharacterAbilities = {
  skill({ player, updatedPlayer, otherPlayer, baseDamage, newProjectiles, createProjectile }) {
    const shot = mageFireballLaunch(otherPlayer, baseDamage);
    const largeFireball = createProjectile(shot.type, player.id, shot.x, shot.y, shot.velocityX, shot.velocityY, shot.damage);
    largeFireball.isMageUltimateEnhanced = updatedPlayer.mageUltimateDuration > 0;
    newProjectiles.push(largeFireball);
  },
  ultimate({ player, updatedPlayer, character, damageMultiplier, newHazards, createHazardZone }) {
    // Fire Avatar - 5 second buff with fire ring
    updatedPlayer.mageUltimateDuration = 5000;
    updatedPlayer.damageBoost = 0.30; // 30% damage increase
    // Create fire ring hazard zone centered on mage
    newHazards.push(createHazardZone(
      'fire-ring',
      player.id,
      updatedPlayer.x + PLAYER_SIZE / 2 - 90, // Center on player
      updatedPlayer.y + PLAYER_SIZE / 2 - 90,
      character.attackDamage * (1 + updatedPlayer.damageBoost) * damageMultiplier * 0.05, // 5% of buffed attack damage per tick (50% per a second)
      5000 // 5 seconds duration
    ));
  },
};
