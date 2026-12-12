import { PLAYER_SIZE, type Player } from '@/types/game';
import { getProjectileCollisionTime, createProjectile, iceMageAvalancheLaunch } from '@/types/projectile';
import { shieldFacesX } from '@/types/combatPhysics';
import type { AIParameters } from '@/types/ai';
import { predictActionStart } from '@/hooks/ai/actionStart';
import { prepareAIFrame, type AIWorld } from '@/hooks/ai/world';
import type { Point } from '@/hooks/ai/navigation';

/** First-contact trials only, conditional on unchanged motion/defense. Repeated
 * 50ms hits, decay, knockback and other attacks prevent treating this as a win probability. */
export function firstContactFreezeChance(gauge: number, count: number) {
  const distribution = [1];
  for (let trial = 0; trial < count; trial++) for (let success = trial + 1; success >= 0; success--)
    distribution[success] = (distribution[success] ?? 0) * .75 + (distribution[success - 1] ?? 0) * .25;
  return distribution.reduce((sum, value, success) => sum + (gauge + success >= 5 ? value : 0), 0);
}

/** Test diagnostics: four shared-rule projectiles, not part of live decisions. */
export function iceSceneEffect(world: AIWorld, player: Player, opponent: Player, targetAt: (time: number) => Point, parameters: AIParameters) {
  const launch = { ...player, ...predictActionStart(world, player, { left: false, right: false, jump: false, down: false }, false) };
  const shots = Array.from({ length: 4 }, (_, index) => {
    const spawn = iceMageAvalancheLaunch(launch, player.character!.attackDamage, index);
    return { ...createProjectile(spawn.type, player.id, spawn.x, spawn.y, spawn.velocityX, spawn.velocityY, spawn.damage,
      { now: world.now, random: () => .5 }), id: 'fixed-avalanche-' + index };
  });
  const frame = prepareAIFrame({ ...world, projectiles: shots }, { forecasts: parameters.forecasts, random: () => .5 });
  const horizon = parameters.prediction > 0
    ? Math.min(parameters.forecasts.opponent.horizonMs, parameters.forecasts.projectiles.horizonMs) / 1000 : 0;
  const arrivals: (number | null)[] = [];
  for (const path of frame.paths) {
    let arrival: number | null = null;
    for (let step = 1; step <= path.endStep; step++) {
      const time = frame.times[step] + world.deltaTime / 1000;
      if (time > horizon + 1e-9) break;
      const point = targetAt(time), target = { ...point, width: PLAYER_SIZE, height: PLAYER_SIZE };
      const shot = { x: path.x[step], y: path.y[step], width: path.projectile.width, height: path.projectile.height };
      const previous = { x: path.x[step - 1], y: path.y[step - 1] };
      const body = getProjectileCollisionTime(shot, previous, target) ?? Infinity;
      const sword = frame.hitboxes.some(box => box.ownerId === opponent.id && box.canDeflectProjectiles &&
        world.now + time * 1000 - box.createdAt <= box.duration &&
        (getProjectileCollisionTime(shot, previous, box) ?? Infinity) < body);
      if (sword) break;
      if (body < Infinity) {
        if (!opponent.isInvulnerable && !opponent.isEvading && !opponent.dodgesRemaining &&
            !shieldFacesX({ ...opponent, x: point.x }, previous.x + shot.width / 2)) arrival = time;
        break;
      }
    }
    arrivals.push(arrival);
  }
  const contacts = arrivals.filter(time => time !== null).length;
  const knownGauge = parameters.information.statuses ? opponent.freezeGauge : null;
  return { firstContactArrivals: arrivals, firstContactCount: contacts, knownGauge,
    expectedFirstContactStacks: contacts * .25,
    conditionalFirstContactFreezeChance: knownGauge !== null && !opponent.isFrozen ? firstContactFreezeChance(knownGauge, contacts) : null,
    uncertain: 'first contacts only; no future RNG, repeated hits, decay, reaction or knockback certainty' };
}
