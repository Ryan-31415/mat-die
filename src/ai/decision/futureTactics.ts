import { support } from '@/ai/navigation/navigation';
import type { AIFrame } from '@/ai/observation/world';
import { atTime, basicPower, contactLoss } from '@/ai/prediction/combatValue';
import type { OpponentForecast } from '@/ai/prediction/opponentForecast';
import { NAPALM_DURATION_MS } from '@/game/rules/combatConstants';
import { basicMeleeGeometry, clampPlayerX, fireRingOverlapsPlayer, GLADIATOR_ENRAGE, NINJA_STEALTH, playerOverlapsRect, reaperContactGeometry, shieldFacesX } from '@/types/combatPhysics';
import { PLAYER_SIZE, type Player } from '@/types/game';
import {
  basicProjectileLaunches, hazardProperties, hunterNetLaunch, mageFireballLaunch, projectileProperties,
  reaperBatLaunch, type ProjectileSpawn,
} from '@/types/projectile';

type Point = Pick<Player, 'x' | 'y'>;
export type TacticalPath = (ms: number) => Point;

/** Bounded straight-flight approximation for potential contacts. The normal
 * combat selector still checks actual first-input launches and collisions. */
function crosses(shot: ProjectileSpawn, contact: Point, elapsed: number) {
  const { width, height } = projectileProperties(shot.type);
  return Math.abs(shot.x + shot.velocityX * elapsed - contact.x - PLAYER_SIZE / 2) <= (width + PLAYER_SIZE) / 2 &&
    Math.abs(shot.y + shot.velocityY * elapsed - contact.y - PLAYER_SIZE / 2) <= (height + PLAYER_SIZE) / 2;
}

function basicLoss(source: Player, target: Player, overtime: boolean, maxFlightSeconds: number) {
  const facing = { ...source, facingRight: target.x >= source.x };
  if (shieldFacesX(target, source.x + PLAYER_SIZE / 2)) return 0;
  const geometry = basicMeleeGeometry(facing);
  const power = basicPower(source, overtime);
  if (geometry) return playerOverlapsRect(target, geometry) ? contactLoss(target, power, source) : 0;
  if (Math.abs(target.x - source.x) > source.character!.attackRange) return 0;
  return basicProjectileLaunches(facing, power).reduce((loss, shot) => {
    const seconds = (target.x - source.x) / shot.velocityX;
    if (seconds < 0 || seconds > maxFlightSeconds || !crosses({ ...shot, x: source.x + PLAYER_SIZE / 2, y: source.y + PLAYER_SIZE / 2 }, target, seconds)) return loss;
    return Math.min(target.health, loss + contactLoss(target, shot.damage, source));
  }, 0);
}

function ongoingEffect(player: Player): { duration: number; apply: Partial<Player> } | undefined {
  switch (player.character?.id) {
    case 'gladiator': return player.buffDuration > 0 ? undefined : { duration: 5000, apply: GLADIATOR_ENRAGE };
    case 'mage': return player.mageUltimateDuration > 0 ? undefined : { duration: 5000, apply: { damageBoost: 0.30 } };
    case 'ninja': return player.isInvisible ? undefined : { duration: 4000, apply: NINJA_STEALTH };
    case 'hunter': return player.hunterFocusedDuration > 0 ? undefined : { duration: 5000, apply: { hunterFocusedDuration: 5000 } };
    case 'reaper': return player.isFlying ? undefined : { duration: 2500, apply: { isInvulnerable: true, isFlying: true, speedBoost: 0.70 } };
    case 'rocketeer': return player.napalmDuration > 0 ? undefined : { duration: NAPALM_DURATION_MS, apply: {} };
  }
}

function skillLaunch(source: Player, target: Point, power: number) {
  switch (source.character?.id) {
    case 'mage': return mageFireballLaunch(target, power);
    case 'hunter': return hunterNetLaunch(source, power);
    case 'reaper': return reaperBatLaunch(source, power);
  }
}

export function createFutureTactics(frame: AIFrame, self: Player, enemy: Player, forecast: Pick<OpponentForecast, 'at' | 'ability' | 'horizonMs' | 'hasMotionEvidence'>, precision: number) {
  const { isOvertime, hasTimeLimit, roundTimeRemaining, deltaTime } = frame.world;
  const remaining = hasTimeLimit === false ? Infinity : roundTimeRemaining * 1000;
  const horizon = Math.min(remaining, forecast.horizonMs);
  const projectileHorizon = Math.min(horizon, frame.forecasts?.projectiles.horizonMs ?? horizon);
  const lossAt = (source: Player, target: Player, at: number) =>
    basicLoss(source, target, isOvertime, (projectileHorizon - at) / 1000);
  const samples = new Map<number, ReturnType<OpponentForecast['at']>>();
  function sample(ms: number) {
    let result = samples.get(ms);
    if (!result) {
      result = forecast.at(ms);
      samples.set(ms, result);
    }
    return result;
  }
  function expected(ms: number, value: (target: Player, canMove: boolean) => number) {
    const distribution = sample(ms);
    const state = atTime(enemy, ms);
    // Unresolved paths contribute zero incremental value. Keep their mass
    // rather than reporting the known outcomes as a conditional certainty.
    return distribution.points.reduce((sum, p) =>
      sum + p.weight * value({ ...state, x: p.x, y: p.y }, p.canMove), 0) *
      distribution.confidence * precision * 2 ** (-ms / 1200);
  }
  const ready = Math.max(self.attackCooldownRemaining, self.frozenDuration, self.stunDuration);
  const first = Math.max(100, Math.ceil(ready / 100) * 100);
  const futureOpening = ready > deltaTime && first <= Math.min(600, horizon) && first < remaining;
  const potentialSkill = ['mage', 'hunter', 'reaper'].includes(enemy.character!.id) && projectileHorizon >= 200;
  const effect = ongoingEffect(self);
  const potentialUltimate = !self.isSilenced && !self.isClone && self.mana >= self.character!.ultimate.manaCost &&
    forecast.hasMotionEvidence && horizon >= 300 && (effect || self.character!.id === 'hacker');
  function futureAttack(path: TacticalPath) {
    if (!futureOpening) return 0;
    const attacker = { ...atTime(self, first), ...path(first) };
    const readiness = forecast.ability('attack');
    const canCounter = (readiness.readyProbability[first / 100] ?? 0) * readiness.confidence;
    return expected(first, (target, canMove) => {
      const gain = lossAt(attacker, target, first);
      if (!gain || !canMove || !canCounter) return gain;
      // Value an opening less when the same response path gives the enemy
      // a legal trade. Incoming damage remains owned by the risk evaluator.
      const trade = lossAt(target, attacker, first);
      return gain * (1 - canCounter * Math.min(0.75, trade / (gain + trade)));
    });
  }
  function skillRisk(path: TacticalPath) {
    if (!potentialSkill) return 0;
    const ability = forecast.ability('skill');
    if (!ability.confidence) return 0;
    let risk = 0;
    for (let cast = 100; cast <= Math.min(300, projectileHorizon); cast += 100) {
      const mass = ability.activationProbability[cast / 100 - 1];
      if (!mass) continue;
      const origin = path(cast);
      // Mage targets the observed x of the victim at launch. The two
      // horizontal launchers use the opponent's physical response paths.
      risk += mass * expected(cast, (source, canMove) => {
        const shot = skillLaunch(canMove ? { ...source, facingRight: origin.x >= source.x } : source,
          origin, basicPower(source, isOvertime));
        if (!shot) return 0;
        const target = shot.velocityX ? origin.x + PLAYER_SIZE / 2 : origin.y + PLAYER_SIZE / 2;
        const seconds = shot.velocityX ? (target - shot.x) / shot.velocityX : (target - shot.y) / shot.velocityY;
        const contact = cast + 1000 * seconds;
        if (seconds <= 0 || contact > projectileHorizon) return 0;
        const victim = { ...atTime(self, contact), ...path(contact) };
        return crosses(shot, victim, seconds) && !shieldFacesX(victim, shot.x)
          ? contactLoss(victim, shot.damage, source) : 0;
      });
    }
    return risk * ability.confidence;
  }
  function hack(path: TacticalPath) {
    if (!forecast.hasMotionEvidence || horizon < 300) return;
    const attack = forecast.ability('attack');
    if (!attack.confidence) return;
    const cooldown = enemy.character!.attackCooldown;
    function avoided(start: number) {
      let damage = 0;
      for (let at = Math.max(100, Math.ceil(start / 100) * 100); at <= horizon && at < start + 4000 && at < remaining; at += 100) {
        const mass = attack.activationProbability[at / 100 - 1];
        if (!mass) continue;
        const target = { ...atTime(self, at), ...path(at) };
        const reduction = expected(at, source => Math.max(0, lossAt(source, target, at) -
          lossAt({ ...source, isHacked: true }, target, at)));
        // The time bins describe mutually exclusive first casts. Credit
        // additional cycles only when the first contact is already supported.
        const cycles = Math.min(2, Math.max(0, (Math.min(remaining, start + 4000) - at) / cooldown - 1));
        damage += mass * reduction * (1 + 0.35 * cycles);
      }
      return damage * attack.confidence;
    }
    const now = avoided(deltaTime);
    const later = avoided(300);
    return { now, later, net: now - 0.8 * later };
  }
  function ultimate(path: TacticalPath) {
    if (!effect || horizon < 300 || !forecast.hasMotionEvidence) return;
    const period = self.character!.attackCooldown;
    const ready = Math.max(self.attackCooldownRemaining, self.stunDuration, self.frozenDuration, deltaTime);
    const { duration, apply } = effect;
    function value(start: number) {
      const end = Math.min(remaining, start + duration);
      const origin = path(start);
      const extraSpeed = !apply.isFlying && apply.speedBoost !== undefined
        ? (1 + apply.speedBoost) / (1 + self.speedBoost) - 1 : 0;
      const platform = extraSpeed > 0 ? support(origin, frame.world.platforms) : undefined;
      function empowered(base: Player, at: number) {
        const boost = { ...base, ...apply };
        if (platform && at - start <= 600 && support(base, frame.world.platforms) === platform) {
          // Scale only evidenced horizontal travel on the same support.
          // A speed bonus cannot infer a new platform or extra jump.
          const extended = { x: clampPlayerX(base.x + (base.x - origin.x) * extraSpeed), y: base.y };
          if (support(extended, frame.world.platforms) === platform) boost.x = extended.x;
        }
        return boost;
      }
      let outgoing = 0, protection = 0, last = 0, opportunities = 0;
      const napalm = self.character!.id === 'rocketeer';
      let burnBudget = napalm ? basicPower(self, isOvertime) * 0.075 * 12 : 0;
      // Permit basic attacks during a hold. Starting a non-napalm ultimate
      // does not retroactively improve a basic launch on the same tick.
      let next = ready;
      while (napalm ? next < start : next <= start) next += period;
      for (let at = Math.ceil(next / 100) * 100; at < end && at <= horizon && opportunities < 4; at += 100) {
        const base = { ...atTime(self, at), ...path(at) };
        const buffed = empowered(base, at);
        const gain = expected(at, target => {
          const baseline = lossAt(base, target, at);
          if (napalm) {
            // Credit burning only on an expected hit, and cap the sequence
            // at one full burn so probable refreshes cannot stack damage.
            const travelMs = 1000 * Math.abs(target.x - base.x) / Math.abs(basicProjectileLaunches(base, 0)[0]!.velocityX);
            const ticks = Math.min(12, Math.max(0, Math.floor((remaining - at - travelMs) / 250)));
            return baseline > 0 ? Math.min(burnBudget, ticks * basicPower(base, isOvertime) * 0.075) : 0;
          }
          return Math.max(0, lossAt(buffed, target, at) - baseline);
        });
        burnBudget = Math.max(0, burnBudget - gain);
        if (gain <= 0) continue;
        last = gain;
        outgoing += gain;
        opportunities++;
        at += Math.max(0, Math.ceil(period / 100) - 1) * 100;
      }
      // Bounded continuation of the final evidenced opportunity. No target
      // coordinates are queried after the permitted forecast horizon.
      if (end > horizon && !napalm) outgoing += last * 0.5 * Math.min(2, (end - horizon) / period);
      if (self.character!.id === 'mage' || apply.isFlying) {
        const { width, height } = hazardProperties('fire-ring');
        for (let at = Math.max(100, Math.ceil(start / 100) * 100); at < end && at <= horizon; at += 200) {
          const center = path(at);
          const ring = { x: center.x + (PLAYER_SIZE - width) / 2, y: center.y + (PLAYER_SIZE - height) / 2, width, height };
          const state = atTime(self, at);
          const damage = self.character!.attackDamage * (isOvertime ? 2 : 1);
          outgoing += expected(at, target => {
            if (apply.isFlying) {
              const contact = playerOverlapsRect(target, reaperContactGeometry(center));
              return contact ? contactLoss(target, damage * (1 + state.damageBoost) * 0.20) : 0;
            }
            return fireRingOverlapsPlayer(ring, target) ? contactLoss(target, damage * 1.30 * 0.10) : 0;
          });
        }
      }
      const check = Math.max(100, Math.ceil(start / 100) * 100);
      if (check <= horizon && check < end && (apply.isInvulnerable || apply.damageReduction || self.character!.id === 'ninja')) {
        const attack = forecast.ability('attack');
        const use = attack.activationProbability.slice(check / 100 - 1, check / 100 + 2).reduce((sum, mass) => sum + mass, 0);
        const base = { ...atTime(self, check), ...path(check) };
        const buffed = { ...base, ...apply, ...(self.character!.id === 'ninja' ? { dodgesRemaining: Math.max(1, base.dodgesRemaining) } : {}) };
        protection = attack.confidence * use * expected(check, target =>
          Math.max(0, lossAt(target, base, check) - lossAt(target, buffed, check)));
      }
      return { outgoing: Math.min(enemy.health, outgoing), protection, opportunities };
    }
    const now = value(deltaTime);
    const later = value(300);
    return { now, later, net: now.outgoing + now.protection - (later.outgoing + later.protection) * 0.8 };
  }
  return { futureAttack, skillRisk, ultimate, hack, needsPath: () => Boolean(futureOpening || potentialSkill || potentialUltimate) };
}
export type FutureTactics = ReturnType<typeof createFutureTactics>;
