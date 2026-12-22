import { ARENA,PLAYER_SIZE,type CharacterType,type Player } from '@/types/game';
import { GRAVITY,JUMP_FORCE,MAX_FALL_SPEED,COYOTE_TIME } from '@/types/platform';
import { checkProjectileCollision,getProjectileCollisionTime } from '@/types/projectile';
import {
playerOverlapsRect,
reaperContactGeometry,
clampPlayerX,
FLOOR_Y,
LIGHTNING_RADIUS,
LIGHTNING_WARNING_MS,
NINJA_DASH_DISTANCE,
playerMoveSpeed,
platformCollision,
sandstormImpulse,
shieldFacesX,
shieldUpkeepMana,
stepProjectileMotion,
findProjectileCoilContact,
} from '@/types/combatPhysics';
import { opponentLineRisk } from '@/ai/navigation/matchup';
import { predictOpponent,type OpponentModel } from '@/ai/difficulty/learning';
import { type Strategy } from '@/ai/difficulty/state';
import { hazardRisk,isMelee,support,type Point } from '@/ai/navigation/navigation';
import { AI_DT,AI_STEPS,overlapsPlayer,hazardOverlapsPlayer,type AIFrame } from '@/ai/observation/world';
import { type AIParameters,type AITraits,type AIDecisionOptions } from '@/types/ai';
import { gaussian } from '@/ai/difficulty/random';
import { forecastPoint,forecastTime,sampleForecastError } from '@/ai/prediction/forecast';
import { predictActionStart } from '@/ai/prediction/actionStart';
import { advancedTactics } from '@/ai/navigation/tacticalAdaptation';
import { meleeOpportunityAt } from '@/ai/prediction/meleeOpportunity';
import { scientistChargeMotion } from '@/ai/tactics/charge';
import { createBatCandidate } from '@/ai/tactics/reaperBat';
import { type CoilClearOutcome } from '@/ai/tactics/coilClear';

import type { Action,AIInternalTimingObserver } from '@/ai/decision/controller';

import { stagnationScore } from '@/ai/stagnation/policy';

interface MovementEvaluation {
  stagnationPressure?: number;
  frame: AIFrame;
  player: Player;
  opponent: Player;
  id: CharacterType;
  model: OpponentModel;
  goal: Point;
  strategy: Strategy;
  ninjaSpacing: boolean;
  prediction: number;
  parameters: AIParameters;
  traits: AITraits;
  options?: AIDecisionOptions;
  profile?: AIInternalTimingObserver;
}

export function createMovementEvaluator({
  frame, player, opponent, id, model, goal, strategy, ninjaSpacing, prediction, parameters, traits, options, profile, stagnationPressure = 0,
}: MovementEvaluation) {
  const { world } = frame;
  const { platforms, now, mapId, isOvertime } = world;
  const archerTactics = id === 'archer' && parameters.character >= 50;
  const ownBat = id === 'reaper' && parameters.character >= 50 && !player.isFlying && !player.isClone && strategy !== 'escape'
    ? frame.paths.find(path => path.projectile.ownerId === player.id && path.projectile.type === 'bat') : undefined;
  const archerPreparation = archerTactics && advancedTactics(parameters) && prediction > 0;
  const speed = playerMoveSpeed(player, now);
  const changedShieldSpeed = id === 'gladiator' ? playerMoveSpeed(player, now, !player.isShielding) : speed;
  const lowHealth = player.health < player.maxHealth * 0.35;
  const zones = frame.zones.filter(z => z.ownerId !== player.id);
  const paths = frame.paths.filter(p => p.projectile.ownerId !== player.id && !p.projectile.isHackUltimate);
  const pools = frame.pools.filter(p => p.ownerId !== player.id && (player.isClone || !paths.some(path => path.projectile.id === p.sourceProjectileId && path.projectile.type === 'homing-rocket')));
  const warnings = world.lightningStrikes.filter(s => !s.struck && now - s.warningStart <= LIGHTNING_WARNING_MS);
  const hitboxes = frame.hitboxes.filter(h => h.ownerId !== player.id);
  const canJump = !player.isJumping && !player.rootDuration && (player.isGrounded || now - player.lastGroundedTime < COYOTE_TIME);
  const currentPlatform = support(player, platforms);

  const forecastStarted = profile ? performance.now() : 0;
  const forecast = options?.parameters.forecasts.opponent ?? frame.forecasts?.opponent;
  const enemyFuture = [{ x: opponent.x, y: opponent.y, confidence: 0 }];
  const forecastHorizon = forecast ? prediction > 0 ? forecast.horizonMs / 1000 : 0 : AI_STEPS * AI_DT;
  predictOpponent(model, opponent, forecastHorizon, platforms, now, true, enemyFuture);
  const error = forecast && prediction > 0 ? frame.opponentError ?? sampleForecastError(forecast, options?.random ?? (() => 0.5)) : { x: 0, y: 0, time: 0 };
  const targetCache = new Map<number, ReturnType<typeof predictOpponent>>();
  const targetAt = (time: number) => {
    if (forecast) {
      const cached = archerTactics ? targetCache.get(time) : undefined;
      if (cached) return cached;
      const sample = forecastTime(forecast, error, Math.min(time, forecastHorizon));
      const index = Math.min(enemyFuture.length - 1, Math.floor(sample * 60));
      const next = Math.min(enemyFuture.length - 1, index + 1);
      const start = Math.min(forecastHorizon, index / 60), end = Math.min(forecastHorizon, next / 60);
      const ratio = end > start ? Math.max(0, Math.min(1, (sample - start) / (end - start))) : 0;
      const from = enemyFuture[index], to = enemyFuture[next];
      const point = forecastPoint({ x: from.x + (to.x - from.x) * ratio, y: from.y + (to.y - from.y) * ratio, confidence: from.confidence }, forecast, error, Math.min(time, forecastHorizon));
      const result = { ...point, x: opponent.x + (point.x - opponent.x) * prediction, y: opponent.y + (point.y - opponent.y) * prediction };
      if (archerTactics) targetCache.set(time, result);
      return result;
    }
    const tick = Math.round(time * 60);
    if (tick >= 0 && tick < enemyFuture.length) return enemyFuture[tick];
    let result = targetCache.get(tick);
    if (!result) { result = predictOpponent(model, opponent, tick / 60, platforms, now, true); targetCache.set(tick, result); }
    return result;
  };
  const targets = Array.from({ length: frame.steps + 1 }, (_, step) => targetAt(frame.times[step]));
  if (profile) profile('opponentForecast', performance.now() - forecastStarted);
  const environment = options?.parameters.forecasts.environment ?? frame.forecasts?.environment;
  const projectileForecast = options?.parameters.forecasts.projectiles ?? frame.forecasts?.projectiles;
  const environmentPoint = <T extends { x: number; y: number; id: string }>(entity: T, elapsed: number, step?: number): T => {
    const error = frame.environmentErrors.get(entity.id);
    const coil = frame.coilPaths.get(entity.id);
    const point = coil && step !== undefined ? { ...entity, y: coil[step] } : entity;
    return environment && error ? forecastPoint(point, environment, error, elapsed) : point;
  };
  const environmentTime = (id: string, elapsed: number) => {
    const error = frame.environmentErrors.get(id);
    return environment && error ? forecastTime(environment, error, elapsed) : elapsed;
  };
  const activeEnvironmentZones = <T extends { id: string; x: number; y: number; createdAt: number; duration: number }>(
    entities: readonly T[], elapsed: number, step?: number,
  ): T[] => {
    const active: T[] = [];
    for (const entity of entities) {
      if (now + environmentTime(entity.id, elapsed) * 1000 - entity.createdAt <= entity.duration)
        active.push(environmentPoint(entity, elapsed, step));
    }
    return active;
  };
  // A frame's elapsed time sequence is identical for all candidate paths.
  const hazardsByStep: (typeof zones | undefined)[] | undefined = zones.length ? [] : undefined;
  const lightningByStep: (number[] | undefined)[] | undefined = warnings.length ? [] : undefined;
  const soulsByStep: (AIFrame['souls'] | undefined)[] | undefined = frame.souls.length ? [] : undefined;
  const windByStep: (number | null | undefined)[] | undefined = world.sandstormActive ? [] : undefined;
  const lightningAt = (elapsed: number, dt: number) => {
    const positions: number[] = [];
    for (const strike of warnings) {
      const key = 'lightning:' + strike.x + ':' + strike.warningStart;
      const strikeTime = environmentTime(key, elapsed), previousStrikeTime = environmentTime(key, elapsed - dt);
      const strikeIn = (LIGHTNING_WARNING_MS - (now - strike.warningStart)) / 1000;
      if (strikeTime >= strikeIn && previousStrikeTime < strikeIn)
        positions.push(environmentPoint({ id: key, x: strike.x, y: 0 }, elapsed).x);
    }
    return positions;
  };
  const hasGuidedProjectiles = !player.isClone && paths.some(path => path.projectile.type === 'homing-rocket');
  function evaluate(action: Readonly<Action>, skill = player.isShielding || player.isChargingSkill, sampleNoise = true,
    clear?: CoilClearOutcome, track = false) {
    const candidateStarted = profile ? performance.now() : 0;
    let motionMs = 0, threatMs = 0, projectileMs = 0, benefitMs = 0;
    const input = { left: action.direction < 0, right: action.direction > 0, jump: action.jump, down: action.drop };
    const raw = player.isHacked ? { left: input.right, right: input.left, jump: input.down, down: input.jump } : input;
    const start = predictActionStart(world, player, raw, skill);
    const chargeMotion = id === 'scientist' ? scientistChargeMotion(world, player, start, skill) : undefined;
    const point = { x: player.x, y: player.y };
    const shieldAt = { x: point.x, isShielding: false, facingRight: start.facingRight };
    const trajectory = track ? [{ ...point }] : undefined;
    let vy = action.jump && canJump ? JUMP_FORCE : player.velocityY;
    let vx = player.velocityX, kx = player.knockbackVelocityX, ky = player.knockbackVelocityY;
    let risk = 0, travelCost = 0, benefit = 0, elapsed = 0;
    let firePoint: { x: number; y: number; facingRight: boolean; leadMs: number } | undefined;
    const burst = player.archerBurstRemaining > 0;
    const fireAtMs = burst ? player.archerBurstCooldown ?? 0 : player.attackCooldownRemaining;
    let nextMeleeAt = player.attackCooldownRemaining;
    let nextCounterAt = opponent.attackCooldownRemaining;
    const batCandidate = ownBat && createBatCandidate(frame, ownBat, player, opponent, parameters, traits);
    const direction = player.isFlying && action.direction === 0 ? (player.facingRight ? 1 : -1) : action.direction;
    const approaches = direction !== 0 && Math.sign(goal.x - player.x) === direction;
    const hits = paths.length ? new Uint8Array(paths.length) : undefined;
    const guided = hasGuidedProjectiles
      ? paths.map(path => path.projectile.type === 'homing-rocket' ? { ...path.projectile } : undefined)
      : undefined;
    const guidedTimes = guided ? new Float64Array(paths.length) : undefined;
    let destroyedGuidedVines: Set<string> | undefined;
    let candidatePools: { x: number; y: number; width: number; height: number; impactTime: number; damage: number }[] | undefined;
    for (let step = 1; step <= frame.steps; step++) {
      let sectionStarted = profile ? performance.now() : 0;
      const priorRisk = risk;
      const dt = frame.times[step] - frame.times[step - 1];
      const opponentInRange = !forecast || step === 1 || elapsed + dt <= forecastHorizon + 1e-9;
      const environmentInRange = !environment || step === 1 || elapsed + dt <= environment.horizonMs / 1000 + 1e-9;
      const projectileInRange = !projectileForecast || step === 1 || elapsed + dt <= projectileForecast.horizonMs / 1000 + 1e-9;
      elapsed += dt;
      if (chargeMotion && (elapsed - dt) * 1000 <= chargeMotion.overchargeAt && elapsed * 1000 > chargeMotion.overchargeAt)
        risk += player.character!.attackDamage * (1 + player.damageBoost) * (isOvertime ? 2 : 1) * 3.5;
      // A held shield still protects on the callback that spends the last of its mana.
      const shielding = start.isShielding && (step === 1 || skill &&
        player.mana > shieldUpkeepMana(player.character!.skill.manaCost, frame.times[step - 1] * 1000));
      const flying = player.isFlying && elapsed * 1000 < player.invulnerableDuration;
      const invulnerable = player.isInvulnerable && elapsed * 1000 < player.invulnerableDuration;
      if (step === 1) {
        // Executed input cannot stop at a navigation goal mid-callback. Shared
        // status/force/movement phases also handle roots, charging and sliding.
        point.x = start.x; point.y = start.y;
        if (skill && id === 'ninja' && !start.isStunned && !start.isFrozen && !player.isSilenced &&
            player.skillCooldownRemaining <= world.deltaTime && player.mana >= player.character!.skill.manaCost) {
          point.x = clampPlayerX(point.x + (start.facingRight ? 1 : -1) * NINJA_DASH_DISTANCE);
        }
        vx = start.velocityX; vy = start.velocityY;
        kx = start.knockbackVelocityX; ky = start.knockbackVelocityY;
      } else {
        // Later samples assume another decision can stop at the goal. This is a
        // future policy assumption, separate from the exact first input above.
        const decay = Math.pow(0.9, dt * 1000 / 16);
        kx = Math.abs(kx) > 10 ? kx * decay : 0; ky = Math.abs(ky) > 10 ? ky * decay : 0;
        const motionSpeed = chargeMotion?.speedAt(elapsed * 1000, dt * 1000) ??
          (shielding === player.isShielding ? speed : changedShieldSpeed);
        let movement = direction * motionSpeed * dt / (flying && (action.jump || action.drop) ? Math.SQRT2 : 1);
        const ice = zones.some(z => z.type === 'blizzard' && now + elapsed * 1000 - z.createdAt <= z.duration && hazardOverlapsPlayer(point, z));
        if (ice) { vx = (vx + direction * motionSpeed / 75 * 100 * dt) * Math.pow(0.99, dt * 1000 / 16); movement = vx * dt; }
        else vx = 0;
        point.x = clampPlayerX(point.x + (approaches && !flying && !ice && direction * (goal.x - point.x) <= Math.abs(movement) ? goal.x - point.x : movement) + kx * dt);
        if (flying) point.y = Math.max(ARENA.padding, Math.min(FLOOR_Y, point.y + (action.jump ? -1 : action.drop ? 1 : 0) * speed * dt / Math.SQRT2 + ky * dt));
        else {
          vy = Math.min(MAX_FALL_SPEED, vy + GRAVITY * dt);
          const next = platformCollision(point, point.y + (vy + ky) * dt, vy + ky, platforms);
          point.y = Math.max(ARENA.padding, Math.min(FLOOR_Y, next.y));
          if (next.isGrounded || point.y >= FLOOR_Y) vy = 0;
        }
      }
      if (environmentInRange && windByStep) {
        let wind = windByStep[step];
        if (wind === undefined) {
          wind = environmentTime('wind', elapsed) * 1000 < world.sandstormTimer
            ? sandstormImpulse(now + elapsed * 1000, dt, world.sandstormDirection) : null;
          windByStep[step] = wind;
        }
        if (wind !== null) kx += wind;
      }
      trajectory?.push({ ...point });
      if (archerTactics && !firePoint && fireAtMs <= (archerPreparation ? Math.max(world.deltaTime * 2, Math.min(300, forecastHorizon * 500)) : world.deltaTime * 2) && elapsed * 1000 >= Math.max(0, fireAtMs)) {
        firePoint = { x: point.x, y: point.y, facingRight: step === 1 ? start.facingRight
          : action.direction ? action.direction > 0 : start.facingRight, leadMs: Math.max(0, elapsed * 1000 - world.deltaTime) };
      }
      travelCost += (Math.abs(point.x - goal.x) + Math.abs(point.y - goal.y) * 1.3) / frame.steps;
      const lavaRisk = mapId === 'volcano' && point.y >= FLOOR_Y - 1 && !invulnerable ? 1600 / frame.steps : 0;
      risk += lavaRisk;
      if (profile) {
        const end = performance.now();
        motionMs += end - sectionStarted;
        sectionStarted = end;
      }
      if (!invulnerable) {
        // This view stays local to the candidate and uses the position after movement.
        shieldAt.x = point.x;
        shieldAt.isShielding = shielding;
        if (opponentInRange) risk += opponentLineRisk(opponent, point, targets[step], elapsed, now) / frame.steps;
        if (environmentInRange && hazardsByStep) {
          // Removing a coil belongs to this candidate even though its projected position is shared.
          const hazards = hazardsByStep[step] ??= activeEnvironmentZones(zones, elapsed, step);
          for (const zone of hazards) {
            if (!(zone.id === clear?.coilId && step >= clear.step)) risk += hazardRisk(point, zone) / frame.steps;
          }
        }
        if (environmentInRange && lightningByStep) {
          const positions = lightningByStep[step] ??= lightningAt(elapsed, dt);
          for (const x of positions) {
            if (Math.abs(point.x + PLAYER_SIZE / 2 - x) < LIGHTNING_RADIUS + 8) risk += 240;
          }
        }
        if (projectileInRange && environmentInRange) for (const pool of pools) if (elapsed >= pool.impactTime &&
          (!pool.duration || (elapsed - pool.impactTime) * 1000 <= pool.duration) && hazardOverlapsPlayer(point, pool, 8))
          risk += (pool.damage === undefined ? 160 : Math.max(160, pool.damage * 120)) / frame.steps;
        if (candidatePools) for (const pool of candidatePools) if (elapsed >= pool.impactTime && overlapsPlayer(point, pool, 8)) risk += Math.max(160, pool.damage * 120) / frame.steps;
        if (opponentInRange) for (const hitbox of hitboxes) if (now + elapsed * 1000 - hitbox.createdAt <= hitbox.duration && overlapsPlayer(point, hitbox) &&
          !shieldFacesX(shieldAt, hitbox.sourceX ?? opponent.x + PLAYER_SIZE / 2)) risk += 180 / frame.steps;
        if (opponentInRange && opponent.isFlying && opponent.invulnerableDuration > elapsed * 1000 && Math.hypot(point.x - targets[step].x, point.y - targets[step].y) < 65) risk += 300 / frame.steps;
        else if (opponentInRange && isMelee(opponent.character!.id) && opponent.attackCooldownRemaining < elapsed * 1000 && Math.abs(point.y - targets[step].y) < PLAYER_SIZE && Math.abs(point.x - targets[step].x) < opponent.character!.attackRange + 15 &&
          !shieldFacesX(shieldAt, targets[step].x + PLAYER_SIZE / 2)) risk += (isMelee(id) && !lowHealth ? 8 : 30) / frame.steps;
        if (opponentInRange && isMelee(id) && player.attackCooldownRemaining > elapsed * 1000) {
          const target = targets[step];
          const counter = meleeOpportunityAt({
            character: opponent.character, x: target.x, y: target.y, facingRight: opponent.facingRight,
            isStunned: opponent.isStunned && opponent.stunDuration > elapsed * 1000,
            isFrozen: opponent.isFrozen && opponent.frozenDuration > elapsed * 1000,
          }, {
            x: point.x, y: point.y, facingRight: shieldAt.facingRight, isShielding: shieldAt.isShielding,
            isInvulnerable: player.isInvulnerable, dodgesRemaining: player.dodgesRemaining,
            isEvading: player.isEvading && player.evadeDuration > elapsed * 1000,
          }, elapsed * 1000, nextCounterAt);
          if (counter !== null) {
            // Only observed recovery is certain. Do not invent recovery after
            // a merely forecast own attack and penalize that opportunity twice.
            nextCounterAt = counter;
            risk += opponent.character!.attackDamage * (isOvertime ? 4 : 2);
          }
        }
        if (profile) {
          const end = performance.now();
          threatMs += end - sectionStarted;
          sectionStarted = end;
        }
        if (hits) for (let index = 0; index < paths.length; index++) {
          const path = paths[index], p = path.projectile;
          const phase = path.returning[step] ? 2 : 1;
          const homing = guided?.[index];
          if ((homing ? now + Math.max(0, elapsed - frame.times[1]) * 1000 - p.createdAt > p.lifetime || !projectileInRange : step > path.endStep) ||
              (hits[index] & phase) || (p.type === 'bat' && (phase === 2 ? p.hasHitReturn : p.hasHitForward))) continue;
          // A bat survives a coil but returns before the fighter-hit phase in
          // that callback. It can still hit the fighter on a later callback.
          if (p.type === 'bat' && path.coilContacts.some(contact => contact.step === step)) continue;
          let x0 = path.x[step - 1], x1 = path.x[step], y0 = path.y[step - 1], y1 = path.y[step];
          if (homing) {
            const error = path.forecastError;
            const before = projectileForecast && error ? forecastPoint(homing, projectileForecast, error, elapsed - dt) : homing;
            x0 = before.x; y0 = before.y;
            const sampleTime = projectileForecast && error && projectileForecast.horizonMs > 0 ? forecastTime(projectileForecast, error, elapsed) : elapsed;
            stepProjectileMotion(homing, world.players[homing.ownerId - 1], now + Math.max(0, sampleTime - frame.times[1]) * 1000, sampleTime - guidedTimes![index], { ...point, isInvisible: player.isInvisible });
            guidedTimes![index] = sampleTime;
            const after = projectileForecast && error ? forecastPoint(homing, projectileForecast, error, elapsed) : homing;
            x1 = after.x; y1 = after.y;
            let contact = Infinity;
            if (environmentInRange) for (const vine of frame.vines) {
              if (!destroyedGuidedVines?.has(vine.id) && now + environmentTime(vine.id, elapsed) * 1000 - vine.createdAt <= vine.duration) {
                const time = getProjectileCollisionTime({ ...homing, x: x1, y: y1 }, { x: x0, y: y0 }, environmentPoint(vine, elapsed));
                if (time !== null && time < contact) contact = time;
              }
            }
            const body = getProjectileCollisionTime({ ...homing, x: x1, y: y1 }, { x: x0, y: y0 }, { ...point, width: PLAYER_SIZE, height: PLAYER_SIZE }) ?? Infinity;
            const outside = x1 + p.width < 0 || x1 > ARENA.width || y1 + p.height < 0 || y1 > ARENA.height;
            if (contact < body || (outside && body === Infinity)) {
              if (contact < body) for (const vine of frame.vines) {
                if (getProjectileCollisionTime({ ...homing, x: x1, y: y1 }, { x: x0, y: y0 }, environmentPoint(vine, elapsed)) === contact)
                  (destroyedGuidedVines ??= new Set<string>()).add(vine.id);
              }
              if (p.isNapalm) {
                const poolSize = p.explosionRadius * 2;
                (candidatePools ??= []).push({ x: x0 + (x1 - x0) * (contact === Infinity ? 1 : contact) + p.width / 2 - poolSize / 2,
                  y: y0 + (y1 - y0) * (contact === Infinity ? 1 : contact) + p.height / 2 - poolSize / 2,
                  width: poolSize, height: poolSize, impactTime: elapsed, damage: p.firePoolDamage ?? p.damage * 0.1 });
              }
              hits[index] |= phase;
              continue;
            }
            // Recheck the candidate's actual guided endpoint; a shared path's
            // body miss/coil contact alone cannot determine this movement's hit.
            const coil = environmentInRange && findProjectileCoilContact({ ...homing, x: x1, y: y1 }, frame.coilSnapshots.get(step) ?? [], { x: x0, y: y0 });
            if (coil) {
              if (p.isNapalm) {
                const contact = getProjectileCollisionTime({ ...homing, x: x1, y: y1 }, { x: x0, y: y0 }, coil) ?? 1;
                const size = Math.max(p.explosionRadius, p.width / 2, p.height / 2) * 2;
                (candidatePools ??= []).push({
                  x: Math.max(coil.x, Math.min(x0 + (x1 - x0) * contact + p.width / 2, coil.x + coil.width)) - size / 2,
                  y: Math.max(coil.y, Math.min(y0 + (y1 - y0) * contact + p.height / 2, coil.y + coil.height)) - size / 2,
                  width: size, height: size, impactTime: elapsed, damage: p.firePoolDamage ?? p.damage * 0.1 });
              }
              hits[index] = 3;
              continue;
            }
          }
          if (Math.max(x0, x1) + p.width < point.x || Math.min(x0, x1) > point.x + PLAYER_SIZE || Math.max(y0, y1) + p.height < point.y || Math.min(y0, y1) > point.y + PLAYER_SIZE) continue;
          if (checkProjectileCollision({ x: x1, y: y1, width: p.width, height: p.height }, { x: x0, y: y0 }, { ...point, width: PLAYER_SIZE, height: PLAYER_SIZE })) {
            if (shieldFacesX(shieldAt, x0 + p.width / 2)) {
              hits[index] = 3;
              continue;
            }
            const sustained = p.isNapalm ? (p.burnDamage ?? p.damage * 0.075) * 12 + (p.firePoolDamage ?? p.damage * 0.1) * 10 : 0;
            risk += (100 + (p.damage + sustained) * (isOvertime ? 4 : 2)) * (1 - elapsed * 0.4); hits[index] |= phase;
          }
        }
        if (profile) {
          const end = performance.now();
          projectileMs += end - sectionStarted;
          sectionStarted = end;
        }
      }
      // Immediate threats remain perceptible even when future prediction is disabled.
      if (step > 1 && prediction < 1) risk = priorRisk + lavaRisk + (risk - priorRisk - lavaRisk) * prediction;
      if (environmentInRange && soulsByStep) {
        const souls = soulsByStep[step] ??= activeEnvironmentZones(frame.souls, elapsed);
        for (const zone of souls) {
          if (overlapsPlayer(point, zone)) benefit += ((1 - player.health / player.maxHealth) * 14 + (1 - player.mana / player.maxMana) * 6) * traits.recovery / frame.steps;
        }
      }
      if (batCandidate) benefit += batCandidate(step, point, targets[step]);
      const shieldFront = opponent.isShielding && (point.x - targets[step].x) * (opponent.facingRight ? 1 : -1) > 0;
      if (opponentInRange && id === 'reaper' && flying && !opponent.isInvulnerable &&
          playerOverlapsRect(targets[step], reaperContactGeometry(point))) {
        benefit += player.character!.attackDamage * (lowHealth ? 2 : 1.3) * traits.aggression / frame.steps;
      } else if (opponentInRange && !flying && isMelee(id)) {
        // Basic melee is generated before Ninja's skill teleport. Movement risk
        // uses the landing point, but this callback cannot attack from there.
        const attackPoint = step === 1 ? start : point;
        const target = targets[step];
        const next = meleeOpportunityAt({
          character: player.character, x: attackPoint.x, y: attackPoint.y, facingRight: start.facingRight,
          isStunned: step === 1 ? start.isStunned : player.isStunned,
          isFrozen: step === 1 ? start.isFrozen : player.isFrozen,
        }, {
          x: target.x, y: target.y, facingRight: opponent.facingRight, isShielding: opponent.isShielding,
          isInvulnerable: opponent.isInvulnerable, isEvading: opponent.isEvading, dodgesRemaining: opponent.dodgesRemaining,
        }, elapsed * 1000, nextMeleeAt);
        if (next !== null) {
          nextMeleeAt = next;
          // A ready melee opponent can turn and strike in this window.
          // Walking into that trade should not pull Ninja away from its spacing goal.
          if (!ninjaSpacing || opponent.attackCooldownRemaining > elapsed * 1000 + world.deltaTime) {
            benefit += player.character!.attackDamage * 1.3 * traits.aggression;
          }
        }
      } else if (!archerPreparation && opponentInRange && !opponent.isInvulnerable && !opponent.isEvading && !shieldFront && player.attackCooldownRemaining <= elapsed * 1000 && Math.abs(point.y - targets[step].y) < 30 && Math.abs(point.x - targets[step].x) < (id === 'hunter' ? 275 : player.character!.attackRange)) benefit += player.character!.attackDamage * (player.napalmDuration > elapsed * 1000 ? 2.5 : 1.3) * traits.aggression / frame.steps;
      if (mapId === 'graveyard') risk += Math.max(0, FLOOR_Y - point.y) / 4000 / frame.steps;
      if (profile) benefitMs += performance.now() - sectionStarted;
    }
    if (mapId === 'volcano' && !player.isFlying && vy > 0 && !platforms.some(p => p.id !== 'ground' && p.y >= point.y + PLAYER_SIZE && point.x + PLAYER_SIZE > p.x && point.x < p.x + p.width)) risk += 130;
    const noise = sampleNoise && parameters.noise > 0 && options ? gaussian(options.random) * parameters.noise : 0;
    const result = { action, risk, benefit, noise, trajectory, firePoint, endPoint: point, score: risk * (lowHealth ? 1.4 : 1) * traits.defense + travelCost * (strategy === 'escape' || strategy === 'flank' ? 0.28 : 0.16) - benefit + (action.jump ? 7 : 0) + (action.drop ? 3 : 0) + (action.direction ? 0.5 : 0) + noise + stagnationScore(stagnationPressure, risk, player, point, goal) };
    if (profile) {
      profile('candidateEvaluation', performance.now() - candidateStarted);
      profile('candidateMotion', motionMs);
      profile('candidateThreat', threatMs);
      profile('candidateProjectile', projectileMs);
      profile('candidateBenefit', benefitMs);
    }
    return result;
  }
  return { evaluate, forecastHorizon, targetAt, canJump, currentPlatform, zones, warnings };
}
