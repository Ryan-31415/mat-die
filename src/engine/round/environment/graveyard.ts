import { ARENA,PLAYER_SIZE } from '@/types/game';
import { LIGHTNING_RADIUS,LIGHTNING_WARNING_MS } from '@/types/combatPhysics';

import { checkCollision } from '../combat';

import type { EnvironmentUpdate,EnvironmentState } from './context';

export function updateGraveyard({ state, players, now, deltaTime, diagnostics, random, applyDamage, setHealth }: EnvironmentUpdate & { state: EnvironmentState }) {
  let { lightningStrikes, nextLightningTime, soulZones, nextSoulZoneTime } = state;
  // Spawn lightning
  if (now >= nextLightningTime) {
    // Higher position = higher chance of being target
    const p1Height = ARENA.height - players[0].y;
    const p2Height = ARENA.height - players[1].y;
    const totalWeight = p1Height * p1Height + p2Height * p2Height;
    const targetPlayer: 1 | 2 = random('environment') < (p1Height * p1Height / totalWeight) ? 1 : 2;
    const target = players[targetPlayer - 1];

    lightningStrikes = [...lightningStrikes, {
      id: `lightning-${now}-${random('id')}`,
      x: target.x + PLAYER_SIZE / 2,
      targetPlayerId: targetPlayer,
      warningStart: now,
      struck: false,
    }];
    nextLightningTime = now + 5000 + random('environment') * 8000;
  }

  // Process lightning strikes
  lightningStrikes = lightningStrikes.map(strike => {
    const elapsed = now - strike.warningStart;
    if (elapsed >= LIGHTNING_WARNING_MS && !strike.struck) {
      // Strike!
      const strikeX = strike.x;
      for (let i = 0; i < 2; i++) {
        const px = players[i].x + PLAYER_SIZE / 2;
        if (Math.abs(px - strikeX) < LIGHTNING_RADIUS) {
          const environmentHit = applyDamage(players[i], 20, true, { kind: 'environment', ownerId: null });
          if (diagnostics) diagnostics.environmentDamage[i] += environmentHit.dealt;
          players[i] = environmentHit.player;
          players[i].isStunned = true;
          players[i].stunDuration = 500;
          players[i].isSlowed = true;
          players[i].slowAmount = 0.2;
          players[i].slowDuration = 3000;
        }
      }
      return { ...strike, struck: true };
    }
    return strike;
  }).filter(s => now - s.warningStart < 2000);

  // Soul zone spawning
  if (now >= nextSoulZoneTime) {
    soulZones = [...soulZones, {
      id: `soul-${now}`,
      x: 100 + random('environment') * (ARENA.width - 250),
      y: 200 + random('environment') * 200,
      width: 200,
      height: 200,
      createdAt: now,
      duration: 6000,
    }];
    nextSoulZoneTime = now + 12000 + random('environment') * 10000;
  }

  // Process soul zones
  soulZones = soulZones.filter(zone => {
    if (now - zone.createdAt > zone.duration) return false;
    for (let i = 0; i < 2; i++) {
      if (checkCollision(zone.x, zone.y, zone.width, zone.height,
        players[i].x, players[i].y, PLAYER_SIZE, PLAYER_SIZE)) {
        // 1% max hp per second
        if (now % 1000 < deltaTime) {
          setHealth(players[i], Math.min(players[i].maxHealth,
            players[i].health + players[i].maxHealth * 0.01), { kind: 'environment', ownerId: null });
        }
        // Mana regen boost handled implicitly via speed multiplier effect
        // We'll boost mana directly
        const bonusMana = players[i].character!.manaRegen * 0.5 * (deltaTime / 1000);
        players[i].mana = Math.min(players[i].maxMana, players[i].mana + bonusMana);
      }
    }
    return true;
  });
  Object.assign(state, { lightningStrikes, nextLightningTime, soulZones, nextSoulZoneTime });
}
