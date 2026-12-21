import { GLADIATOR_ENRAGE } from '@/types/combatPhysics';

import type { CharacterAbilities } from './context';

export const gladiator: CharacterAbilities = {
  ultimate({ updatedPlayer }) {
    Object.assign(updatedPlayer, GLADIATOR_ENRAGE);
    updatedPlayer.buffDuration = 5000;
  },
};
