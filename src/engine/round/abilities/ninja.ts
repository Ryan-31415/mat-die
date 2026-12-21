import { ARENA,PLAYER_SIZE } from '@/types/game';
import { NINJA_DASH_DISTANCE } from '@/types/combatPhysics';
import { NINJA_STEALTH } from '@/types/combatPhysics';

import type { CharacterAbilities } from './context';

export const ninja: CharacterAbilities = {
  skill({ now, player, updatedPlayer, attackDirection, scheduler }) {
    updatedPlayer.isDashing = true;
    const dashDistance = NINJA_DASH_DISTANCE;
    const dashX = updatedPlayer.x + (attackDirection * dashDistance);
    updatedPlayer.x = Math.max(ARENA.padding, Math.min(ARENA.width - ARENA.padding - PLAYER_SIZE, dashX));
    scheduler.clearFlagAt(now + 200, player, 'isDashing');
  },
  ultimate({ updatedPlayer }) {
    updatedPlayer.isInvisible = true;
    updatedPlayer.invisibleDuration = 4000;
    Object.assign(updatedPlayer, NINJA_STEALTH);
    updatedPlayer.dodgesRemaining = 1;
  },
};
