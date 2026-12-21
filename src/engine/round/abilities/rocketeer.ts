import { HOMING_ROCKET_SPEED } from '@/types/combatPhysics';

import type { CharacterAbilities } from './context';

export const rocketeer: CharacterAbilities = {
  skill({ updatedPlayer, character, damageMultiplier, launchRocket }) {
    launchRocket('homing-rocket', HOMING_ROCKET_SPEED,
      character.attackDamage * (1 + updatedPlayer.damageBoost - (updatedPlayer.isHacked ? 0.2 : 0)) * damageMultiplier);
  },
};
