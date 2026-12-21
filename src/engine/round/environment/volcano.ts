import { ARENA,PLAYER_SIZE } from '@/types/game';

import type { EnvironmentUpdate,EnvironmentState } from './context';

export function updateVolcano({ state, players, now, diagnostics, applyDamage }: EnvironmentUpdate & { state: EnvironmentState }) {
  let { lastLavaDamage } = state;
  const newLastLavaDamage: [number, number] = [...lastLavaDamage];
  for (let i = 0; i < 2; i++) {
    const playerBottom = players[i].y + PLAYER_SIZE;
    if (playerBottom >= ARENA.height - ARENA.padding) {
      if (now - newLastLavaDamage[i] >= 500) { // Prevent rapid re-triggering
        let lavaDamage = 15;
        if (players[i].isBurning) lavaDamage *= 1.2;
        const environmentHit = applyDamage(players[i], lavaDamage, true, { kind: 'environment', ownerId: null });
        if (diagnostics) diagnostics.environmentDamage[i] += environmentHit.dealt;
        players[i] = environmentHit.player;
        // Bounce up
        players[i].velocityY = -900;
        players[i].y = ARENA.height - ARENA.padding - PLAYER_SIZE - 5;
        // Apply burn
        players[i].isBurning = true;
        players[i].burnDuration = 3000;
        players[i].burnIsNapalm = false;
        players[i].burnDamagePerTick = 2;
        players[i].burnOwner = null;
        players[i].lastBurnTick = now;
        players[i].isFrozen = false;
        newLastLavaDamage[i] = now;
      }
    }
  }
  lastLavaDamage = newLastLavaDamage;
  Object.assign(state, { lastLavaDamage });
}
