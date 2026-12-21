import { ARENA,PLAYER_SIZE } from '@/types/game';

import type { CharacterAbilities } from './context';

export const hacker: CharacterAbilities = {
  skill({ player, updatedPlayer, attackDirection, newHazards, createHazardZone }) {
    const zone = createHazardZone(
      'packet-block-zone',
      player.id,
      updatedPlayer.x + (attackDirection * 150),
      updatedPlayer.y - 50, // Slightly higher
      0, // No direct damage
      5000
    );
    // Center the zone ahead of player
    zone.x = updatedPlayer.x + PLAYER_SIZE / 2 + (attackDirection * 150) - (zone.width / 2);
    zone.y = ARENA.height - ARENA.padding - zone.height;
    // "In front" implies same Y level.
    zone.y = updatedPlayer.y + PLAYER_SIZE / 2 - zone.height / 2;

    newHazards.push(zone);
  },
  ultimate({ player, otherPlayer, newProjectiles, createProjectile }) {
    // Hacking

    // Simplest way: Create a "hack-projectile" that instant hits.
    const hackProj = createProjectile(
      'hacking',
      player.id,
      otherPlayer.x + PLAYER_SIZE / 2, // Instant hit location
      otherPlayer.y + PLAYER_SIZE / 2,
      0, 0, 0
    );
    hackProj.width = 1;
    hackProj.height = 1;
    hackProj.lifetime = 50;
    hackProj.isHackUltimate = true; // Flag for collision handler
    newProjectiles.push(hackProj);
  },
};
