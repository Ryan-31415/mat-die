import { ARENA, PLAYER_SIZE, type Player } from '@/types/game';
import { findProjectileCoilContact, playerOverlapsRect, shieldFacesX, stepProjectileMotion } from '@/types/combatPhysics';
import { getProjectileCollisionTime, hazardProperties, mageFireballLaunch, projectileImpactZone, projectileProperties, type Projectile } from '@/types/projectile';
import type { Point } from './navigation';
import type { AIFrame } from './world';

export interface MageSkillOutcome {
  directHit: boolean;
  directRawDamage: number;
  impact?: 'target' | 'shield' | 'vine' | 'coil' | 'boundary';
  impactTime?: number;
  trajectorySteps: number;
  pool?: {
    x: number; y: number; width: number; height: number; duration: number; damagePerTick: number;
    samples: number; uncoveredContacts: number; useful: boolean;
    // Conditional on the forecast: not a probability or guaranteed/expected damage.
    sampledPotentialDamage: number;
  };
}

/** One falling column, then at most three pool probes. Never creates entities,
 * consumes RNG, or forecasts beyond the already permitted frame. */
export function mageSkillOutcome(frame: AIFrame, launch: Player, opponent: Player,
  targetAt: (time: number) => Point): MageSkillOutcome {
  const end = frame.times[frame.steps];
  const horizon = frame.forecasts ? Math.min(end, frame.forecasts.opponent.horizonMs / 1000,
    frame.forecasts.projectiles.horizonMs / 1000, frame.forecasts.environment.horizonMs / 1000) : end;
  const spawn = mageFireballLaunch(opponent, launch.character!.attackDamage * (1 + launch.damageBoost) * (frame.world.isOvertime ? 2 : 1));
  const properties = projectileProperties(spawn.type, spawn.velocityX, spawn.velocityY);
  const shot: Projectile = { ...properties, ...spawn, id: 'prospective-mage-skill', ownerId: launch.id,
    x: spawn.x - properties.width / 2, y: spawn.y - properties.height / 2, createdAt: frame.world.now, lastHitTime: {} };
  const outcome: MageSkillOutcome = { directHit: false, directRawDamage: 0, trajectorySteps: 0 };
  const previous = { x: shot.x, y: shot.y };
  const target = { x: opponent.x, y: opponent.y, width: PLAYER_SIZE, height: PLAYER_SIZE };
  function impact(kind: NonNullable<MageSkillOutcome['impact']>, time: number, contact: number) {
    outcome.impact = kind; outcome.impactTime = time;
    outcome.directHit = kind === 'target';
    outcome.directRawDamage = outcome.directHit ? shot.damage : 0;
    // A shield absorbs this non-deflectable projectile before the engine creates a pool.
    const effect = kind === 'shield' ? null : projectileImpactZone(shot);
    if (!effect) return outcome;
    const size = hazardProperties(effect.type);
    const pool = { x: previous.x + (shot.x - previous.x) * contact + shot.width / 2 - size.width / 2,
      y: previous.y + (shot.y - previous.y) * contact + shot.height / 2 - size.height / 2,
      width: size.width, height: size.height, duration: effect.duration, damagePerTick: effect.damage,
      samples: 0, uncoveredContacts: 0, useful: false, sampledPotentialDamage: 0 };
    let consecutive = 0;
    for (let i = 0; i < 3; i++) {
      const at = time + (i + 1) * size.tickRate / 1000;
      if (at > horizon + 1e-9 || (at - time) * 1000 > effect.duration) break;
      const point = targetAt(at);
      pool.samples++;
      const covered = frame.zones.some(zone => zone.ownerId === launch.id && zone.type === 'fire-pool' &&
        frame.world.now + Math.max(0, at - frame.times[1]) * 1000 - zone.createdAt <= zone.duration && playerOverlapsRect(point, zone));
      const contact = !opponent.isInvulnerable && playerOverlapsRect(point, pool) && !covered;
      if (contact) pool.uncoveredContacts++;
      consecutive = contact ? consecutive + 1 : 0;
      if (consecutive >= 2) pool.useful = true;
    }
    pool.sampledPotentialDamage = pool.uncoveredContacts * effect.damage;
    outcome.pool = pool;
    return outcome;
  }
  let priorTime = 0;
  for (let step = 1; step <= frame.steps && frame.times[step] <= horizon + 1e-9; step++) {
    const time = frame.times[step], dt = time - priorTime;
    const now = frame.world.now + Math.max(0, time - frame.times[1]) * 1000;
    if (now - shot.createdAt > shot.lifetime) break;
    previous.x = shot.x; previous.y = shot.y;
    stepProjectileMotion(shot, launch, now, dt);
    outcome.trajectorySteps++;
    const point = targetAt(time);
    target.x = point.x; target.y = point.y;
    const body = !opponent.isEvading && !opponent.isInvulnerable
      ? getProjectileCollisionTime(shot, previous, target) ?? Infinity : Infinity;
    // Large fireballs have no gravity: platforms and the arena floor do not stop them.
    // The engine creates a missed shot's pool at the first out-of-bounds callback position.
    if (shot.y > ARENA.height && body === Infinity) return impact('boundary', time, 1);
    let vine = Infinity;
    if (frame.world.mapId === 'jungle') for (const zone of frame.vines)
      if (now - zone.createdAt <= zone.duration)
        vine = Math.min(vine, getProjectileCollisionTime(shot, previous, zone) ?? Infinity);
    const coils = frame.coilSnapshots.get(step);
    const coil = coils?.length ? findProjectileCoilContact(shot, coils, previous) : undefined;
    const coilTime = coil ? getProjectileCollisionTime(shot, previous, coil) ?? Infinity : Infinity;
    if (Math.min(vine, coilTime) < body) return impact(vine <= coilTime ? 'vine' : 'coil', time, Math.min(vine, coilTime));
    if (body < Infinity) return impact(shieldFacesX({ ...opponent, x: target.x }, previous.x + shot.width / 2) ? 'shield' : 'target', time, body);
    priorTime = time;
  }
  return outcome;
}
