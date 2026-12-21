import { PLAYER_SIZE,type Player } from '@/types/game';
import type { HazardZone } from '@/types/projectile';

import { circleIntersectsRect } from './combatGeometry';

/** Shared pre-movement phase; mutates a caller-owned player. */
export function stepPlayerSlowAndRoot(next: Player, deltaTime: number) {
  if (next.slowDuration > 0) {
    next.slowDuration -= deltaTime;
    if (next.slowDuration <= 0) {
      next.isSlowed = false;
      next.slowDuration = 0;
      next.slowAmount = 0;
    }
  }
  if (next.rootDuration > 0) {
    next.rootDuration -= deltaTime;
    if (next.rootDuration <= 0) {
      next.rootDuration = 0;
    }
  }
  return next;
}

/** Shared pre-movement phase; mutates a caller-owned player. */
export function stepPlayerCrowdControl(next: Player, opponent: Player, zones: readonly HazardZone[], now: number, deltaTime: number) {
  if (next.stunDuration > 0) {
    next.stunDuration -= deltaTime;
    if (next.stunDuration <= 0) {
      next.isStunned = false;
      next.stunDuration = 0;
    }
  }
  if (next.frozenDuration > 0) {
    next.frozenDuration -= deltaTime;
    if (next.frozenDuration <= 0) {
      next.isFrozen = false;
      next.frozenDuration = 0;
    }
  }

  // Ice Mage Passive - check for freeze and decay
  // This logic applies to the player being updated, if their opponent is an Ice Mage
  if (opponent.character?.id === 'ice-mage') {
    if (next.freezeGauge >= 5) {
      next.isFrozen = true;
      let freezeDur = 1500;

      // Ice Mage Blizzard: Increased freeze duration
      const inBlizzard = zones.some(z =>
        z.type === 'blizzard' &&
        circleIntersectsRect(z, { x: next.x, y: next.y, width: PLAYER_SIZE, height: PLAYER_SIZE })
      );
      if (inBlizzard) {
        freezeDur *= 1.33;
      }

      next.frozenDuration = freezeDur;
      next.freezeGauge = 0;
    } else if (next.freezeGauge > 0 && now - next.lastHitByIceMage > 4000) {
      if (now - (next.lastFreezeGaugeDecay || 0) > 1500) {
        next.freezeGauge = Math.max(0, next.freezeGauge - 1);
        next.lastFreezeGaugeDecay = now;
      }
    }
  }
  return next;
}

/** Shared pre-movement phase; mutates a caller-owned player. */
export function stepPlayerMobilityBuffs(next: Player, deltaTime: number) {
  if (next.invisibleDuration > 0) {
    next.invisibleDuration -= deltaTime;
    if (next.invisibleDuration <= 0) {
      next.isInvisible = false;
      next.invisibleDuration = 0;
      next.dodgesRemaining = 0;
      // Reset ninja ultimate buffs
      next.damageBoost = 0;
      next.speedBoost = 0;
    }
  }
  if (next.buffDuration > 0) {
    next.buffDuration -= deltaTime;
    if (next.buffDuration <= 0) {
      next.damageBoost = 0;
      next.speedBoost = 0;
      next.damageReduction = 0;
      next.buffDuration = 0;
    }
  }
  if (next.invulnerableDuration > 0) {
    next.invulnerableDuration -= deltaTime;
    if (next.invulnerableDuration <= 0) {
      next.isInvulnerable = false;
      next.invulnerableDuration = 0;
      next.isFlying = false;
      // Reset reaper ultimate speed boost
      if (next.character?.id === 'reaper') {
        next.speedBoost = 0;
        next.trailPositions = [];
      }
    }
  }
  return next;
}
