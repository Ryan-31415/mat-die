import { PLAYER_SIZE, type Player } from '@/types/game';
import { getProjectileCollisionTime } from '@/types/projectile';
import { BAT_CATCH_HEAL, BAT_HIT_HEAL, BAT_ULTIMATE_HIT_HEAL,
  playerOverlapsRect, shieldFacesX, stepProjectileMotion } from '@/types/combatPhysics';
import type { AIFrame, ProjectilePath } from '@/ai/observation/world';
import { forecastPoint, forecastTime } from '@/ai/prediction/forecast';
import type { AIParameters, AITraits } from '@/types/ai';

type Point = { x: number; y: number };

/** Evaluate a caller-owned bat copy along the movement candidate. Rewards are
 * marginal: previously dealt damage is not counted again; healing is capped. */
export function createBatCandidate(frame: AIFrame, path: ProjectilePath, player: Player, opponent: Player,
  parameters: AIParameters, traits: AITraits) {
  const bat = { ...path.projectile };
  const forecast = frame.forecasts?.projectiles;
  const error = path.forecastError;
  const confidence = parameters.estimation.properties.mode === 'exact' ? 1 : 0.65;
  const prediction = parameters.prediction / 100;
  let lastTime = 0, previous: Point = { x: bat.x, y: bat.y }, finished = false;
  let healthMissing = Math.max(0, player.maxHealth - player.health);
  let enemyHealth = opponent.health, dodges = opponent.dodgesRemaining;
  let evadeUntil = opponent.isEvading ? opponent.evadeDuration || Infinity : 0;
  let frozen = opponent.isFrozen;
  const healValue = (amount: number) => {
    const effective = Math.min(healthMissing, Math.max(0, amount));
    healthMissing -= effective;
    return effective * traits.recovery;
  };
  return (step: number, owner: Point, enemy: Point): number => {
    if (finished) return 0;
    const elapsed = frame.times[step], ms = elapsed * 1000;
    if (step > 1 && (prediction <= 0 || ms > parameters.forecasts.projectiles.horizonMs + 1e-6 ||
        ms > parameters.forecasts.opponent.horizonMs + 1e-6)) { finished = true; return 0; }
    // First callback must execute even when future forecasting is disabled.
    const sample = forecast && error && forecast.horizonMs > 0 ? forecastTime(forecast, error, elapsed) : elapsed;
    const at = frame.world.now + Math.max(0, sample - frame.times[1]) * 1000;
    if (at - bat.createdAt > bat.lifetime) { finished = true; return 0; }
    stepProjectileMotion(bat, owner, at, Math.max(0, sample - lastTime));
    lastTime = sample;
    const projected = forecast && error ? forecastPoint(bat, forecast, error, elapsed) : bat;
    const returning = bat.returnPhase === 'returning';
    const contact = getProjectileCollisionTime(projected, previous, { ...enemy, width: PLAYER_SIZE, height: PLAYER_SIZE });
    if (bat.hasHitForward && contact === null) bat.hasLeftForwardTarget = true;
    const spent = returning ? bat.hasHitReturn || bat.hasHitForward && !bat.hasLeftForwardTarget : bat.hasHitForward;
    const invulnerable = opponent.isInvulnerable && (opponent.invulnerableDuration <= 0 || ms <= opponent.invulnerableDuration + frame.world.deltaTime);
    const evading = ms <= evadeUntil && evadeUntil > 0;
    const body = !spent && !invulnerable && !evading && enemyHealth > 0 ? contact : null;
    // Bats pierce vines and coils without stopping or changing direction.
    let value = 0;
    if (body !== null) {
      const shield = opponent.isShielding && shieldFacesX({ ...opponent, x: enemy.x }, previous.x + bat.width / 2);
      if (shield) {
        bat.x = previous.x + (projected.x - previous.x) * body;
        bat.y = previous.y + (projected.y - previous.y) * body;
        bat.returnPhase = 'returning'; bat.hasHitReturn = true;
        stepProjectileMotion(bat, owner, at, 0);
      } else {
        if (returning) bat.hasHitReturn = true;
        else bat.hasHitForward = true;
        if (dodges > 0) { dodges--; evadeUntil = ms + 500; }
        else {
          const dealt = Math.max(0, bat.damage * (frozen && ms <= opponent.frozenDuration ? 1.25 : 1) * (1 - opponent.damageReduction));
          frozen = false;
          const effective = Math.min(enemyHealth, dealt);
          enemyHealth -= effective;
          bat.damageAccumulated = (bat.damageAccumulated || 0) + dealt;
          value = effective * 1.3 * traits.aggression +
            healValue(dealt * (player.isUsingUltimate ? BAT_ULTIMATE_HIT_HEAL : BAT_HIT_HEAL));
        }
      }
      // Fighter contact short-circuits the engine's catch check this callback.
    } else if (returning && playerOverlapsRect(owner, projected)) {
      value = healValue((bat.damageAccumulated || 0) * BAT_CATCH_HEAL);
      finished = true;
    }
    previous = { x: bat.x, y: bat.y };
    if (forecast && error) {
      const corrected = forecastPoint(bat, forecast, error, elapsed);
      previous = { x: corrected.x, y: corrected.y };
    }
    return value * confidence * (step === 1 ? 1 : prediction) * parameters.character / 100;
  };
}
