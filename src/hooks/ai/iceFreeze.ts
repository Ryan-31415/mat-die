import { ARENA, PLAYER_SIZE, type Player } from '@/types/game';
import type { AIDecisionOptions } from '@/types/ai';
import { getProjectileCollisionTime } from '@/types/projectile';
import { AI_DT, type AIFrame, type ProjectilePath } from './world';
import type { Point } from './navigation';

export interface IceFollowupTiming {
  avalanche: number; avalancheDamage: number;
  basic?: number; basicDamage: number;
}
export interface IceFreezeFollowup {
  source: 'selected-basic' | 'observed-basic'; basicArrival: number; avalancheArrival: number;
  frozenRemaining: number; preservedRawBonus: number;
}

/** A selective veto only. Reuses the admitted attack's hit time and at most one
 * already compiled own snowball path; never simulates another projectile. */
export function iceFreezeFollowup(frame: AIFrame, player: Player, opponent: Player, targetAt: (time: number) => Point,
  timing: IceFollowupTiming, options?: AIDecisionOptions): IceFreezeFollowup | undefined {
  if (!opponent.isFrozen || opponent.frozenDuration <= 0 || opponent.isInvulnerable || opponent.isEvading || opponent.dodgesRemaining > 0) return;
  const parameters = options?.parameters;
  if (parameters && (!parameters.information.statuses || !parameters.information.statusTimers ||
      parameters.estimation.durations.mode !== 'exact' || parameters.prediction <= 0 || parameters.character < 50)) return;
  const end = frame.times[frame.steps];
  const horizon = frame.forecasts ? Math.min(end, frame.forecasts.opponent.horizonMs / 1000,
    frame.forecasts.projectiles.horizonMs / 1000, frame.forecasts.environment.horizonMs / 1000) : end;
  let basic = timing.basic, damage = timing.basicDamage;
  let source: IceFreezeFollowup['source'] = 'selected-basic';
  // Identical straight snowballs: inspect only the nearest forward-going one.
  let nearest: ProjectilePath | undefined, nearestEta = Infinity;
  for (const path of frame.paths) {
    const shot = path.projectile;
    if (shot.ownerId !== player.id || shot.type !== 'snowball' || !shot.velocityX) continue;
    const eta = (opponent.x + PLAYER_SIZE / 2 - shot.x - shot.width / 2) / shot.velocityX;
    if (eta >= 0 && eta < nearestEta) { nearest = path; nearestEta = eta; }
  }
  if (nearest) {
    const shot = { x: 0, y: 0, width: nearest.projectile.width, height: nearest.projectile.height };
    const previous = { x: 0, y: 0 }, target = { x: 0, y: 0, width: PLAYER_SIZE, height: PLAYER_SIZE };
    for (let step = 1; step <= nearest.endStep && frame.times[step] <= horizon + 1e-9; step++) {
      const time = frame.times[step], point = targetAt(time);
      shot.x = nearest.x[step]; shot.y = nearest.y[step];
      previous.x = nearest.x[step - 1]; previous.y = nearest.y[step - 1]; target.x = point.x; target.y = point.y;
      const body = getProjectileCollisionTime(shot, previous, target) ?? Infinity;
      const now = frame.world.now + Math.max(0, time - frame.times[1]) * 1000;
      const sword = frame.hitboxes.reduce((first, box) => box.ownerId === opponent.id && box.canDeflectProjectiles && now - box.createdAt <= box.duration
        ? Math.min(first, getProjectileCollisionTime(shot, previous, box) ?? Infinity) : first, Infinity);
      if (sword < body) break;
      if (body < Infinity) {
        if (basic === undefined || time < basic) { basic = time; damage = nearest.projectile.damage; source = 'observed-basic'; }
        break;
      }
    }
  }
  // Avalanche is queued after the current callback. Require an additional
  // forecast-step margin rather than assuming exact future timer scheduling.
  const avalanche = timing.avalanche + Math.max(.001, frame.world.deltaTime / 1000);
  if (basic === undefined || basic > horizon || avalanche + AI_DT >= basic ||
      basic + AI_DT >= opponent.frozenDuration / 1000 || damage <= timing.avalancheDamage) return;
  // Lava explicitly clears freeze, unlike ordinary hazard damage. Do not
  // protect a bonus that a known floor contact can remove before the snowball.
  if (frame.world.mapId === 'volcano' && (opponent.y + PLAYER_SIZE >= ARENA.height - ARENA.padding ||
      targetAt(basic).y + PLAYER_SIZE >= ARENA.height - ARENA.padding)) return;
  return { source, basicArrival: basic, avalancheArrival: avalanche,
    frozenRemaining: opponent.frozenDuration / 1000, preservedRawBonus: (damage - timing.avalancheDamage) * .25 };
}
