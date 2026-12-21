import { sandstormImpulse } from '@/types/combatPhysics';

import type { EnvironmentUpdate,EnvironmentState } from './context';

export function updateWasteland({ state, players, now, deltaTime, diagnostics, random, applyDamage }: EnvironmentUpdate & { state: EnvironmentState }) {
  let { sandstormActive, sandstormDirection, sandstormTimer, nextSandstormTime } = state;
  if (sandstormActive) {
    sandstormTimer -= deltaTime;
    if (sandstormTimer <= 0) {
      sandstormActive = false;
      nextSandstormTime = now + 10000 + random('environment') * 10000;
    } else {
      // Apply 1 damage per 1.5 seconds to both players (reduced frequency)
      for (let i = 0; i < 2; i++) {
        if (now % 1500 < deltaTime) {
          const environmentHit = applyDamage(players[i], 1, true, { kind: 'environment', ownerId: null });
          if (diagnostics) diagnostics.environmentDamage[i] += environmentHit.dealt;
          players[i] = environmentHit.player;
        }
        // Push players in sandstorm direction - stronger and gusty
        players[i].knockbackVelocityX += sandstormImpulse(now, deltaTime / 1000, sandstormDirection);

        // Add minor vertical jitter if grounded to simulate sand hitting
        if (players[i].isGrounded && random('environment') < 0.1) {
          players[i].y -= 1;
        }
      }
    }
  } else if (now >= nextSandstormTime) {
    sandstormActive = true;
    sandstormDirection = random('environment') > 0.5 ? 'right' : 'left';
    sandstormTimer = 5000;
  }
  Object.assign(state, { sandstormActive, sandstormDirection, sandstormTimer, nextSandstormTime });
}
