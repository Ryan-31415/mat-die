

import type { CharacterAbilities } from './context';

const ARCHER_BURST_COUNT = 8;

export const archer: CharacterAbilities = {
  skill({ updatedPlayer }) {
    updatedPlayer.poisonArrowsRemaining += 4;
  },
  ultimate({ updatedPlayer }) {
    updatedPlayer.archerBurstRemaining = ARCHER_BURST_COUNT;
    updatedPlayer.archerBurstCooldown = 0;
  },
};
