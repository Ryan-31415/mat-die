import { ARENA,PLAYER_SIZE,type CharacterType,type Player } from '@/types/game';
import { GRAVITY,JUMP_FORCE,MAX_FALL_SPEED } from '@/types/platform';
import { checkProjectileCollision,getProjectileCollisionTime,basicProjectileLaunches,projectileProperties,projectilePierces,projectileKnockbackX } from '@/types/projectile';
import {
fireRingOverlapsPlayer,
coilExplosionGeometry,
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
import { activeLineRisk, opponentLineRisk } from '@/ai/navigation/matchup';
import { predictOpponent,type OpponentModel } from '@/ai/difficulty/learning';
import { type Strategy } from '@/ai/difficulty/state';
import { hazardRisk,isMelee,support,type Point } from '@/ai/navigation/navigation';
import { basicPower, contactLoss, contactSequence, inOwnSpace, overlapWeight, projectedStates, silenceLoss, straightShotArrival, verticalOptions } from '@/ai/prediction/combatValue';
import { AI_DT,AI_STEPS,overlapsPlayer,hazardOverlapsPlayer,type AIFrame } from '@/ai/observation/world';
import { type AIParameters,type AITraits,type AIDecisionOptions } from '@/types/ai';
import { gaussian } from '@/ai/difficulty/random';
import type { OpponentForecast } from '@/ai/prediction/opponentForecast';
import { forecastPoint,forecastTime,sampleForecastError } from '@/ai/prediction/forecast';
import { predictActionStart } from '@/ai/prediction/actionStart';
import { advancedTactics } from '@/ai/navigation/tacticalAdaptation';
import { meleeOpportunityAt } from '@/ai/prediction/meleeOpportunity';
import { scientistChargeMotion } from '@/ai/tactics/charge';
import { createBatCandidate } from '@/ai/tactics/reaperBat';
import { singleCoilSurvivalContext, type CoilClearOutcome } from '@/ai/tactics/coilClear';

import type { Action,AIInternalTimingObserver } from '@/ai/decision/controller';

import type { DecisionTrace } from './trace';

import { stagnationScore } from '@/ai/stagnation/policy';

// Bits 1 and 2 consume outbound and return contacts. A piercing hit can recur next tick.
const REPEATING_HIT = 4;

interface MovementEvaluation {
  opponentForecast?: Pick<OpponentForecast, 'at' | 'aimAt' | 'hasMotionEvidence'>;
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
  trace?: DecisionTrace;
}

export function createMovementEvaluator({
  frame, player, opponent, id, model, goal, strategy, ninjaSpacing, prediction, parameters, traits, options, profile, trace, opponentForecast, stagnationPressure = 0,
}: MovementEvaluation) {
  const { world } = frame;
  const { platforms, now, mapId, isOvertime } = world;
  const archerTactics = id === 'archer' && parameters.character >= 50;
  const ownBat = id === 'reaper' && parameters.character >= 50 && !player.isFlying && !player.isClone && strategy !== 'escape'
    ? frame.paths.find(path => path.projectile.ownerId === player.id && path.projectile.type === 'bat') : undefined;
  const archerPreparation = archerTactics && advancedTactics(parameters) && prediction > 0;
  const speed = playerMoveSpeed(player, now);
  const changedShieldSpeed = id === 'gladiator' ? playerMoveSpeed(player, now, !player.isShielding) : speed;
  const vulnerability = Math.min(1, Math.max(0, (0.5 - player.health / player.maxHealth) / 0.3));
  const enemyMotion = verticalOptions(opponent, now);
  const melee = isMelee(id), enemyMelee = isMelee(opponent.character!.id);
  const shot = !melee && id !== 'hunter' ? basicProjectileLaunches(player, 1)[0] : undefined;
  const straight = shot && !shot.velocityY && shot.velocityX ? shot : undefined;
  const size = straight && projectileProperties(straight.type);
  const selfAt = projectedStates(player, frame), enemyAt = projectedStates(opponent, frame);
  const self = (step: number) => selfAt ? selfAt(step) : player;
  const enemy = (step: number) => enemyAt ? enemyAt(step) : opponent;
  const zones = frame.zones.filter(z => z.ownerId !== player.id);
  const blizzards = zones.filter(z => z.type === 'blizzard');
  const ownSpace = id === 'hacker' && frame.zones.some(z => z.ownerId === player.id && z.type === 'packet-block-zone');
  const shotDamage = shot?.damage ?? 1;
  const constantLoss = !melee && !ownSpace && !selfAt && !enemyAt
    ? contactLoss(opponent, basicPower(player, isOvertime) * shotDamage, player) : undefined;
  const survivalCoil = id === 'hunter' && singleCoilSurvivalContext(frame, player);
  const paths = frame.paths.filter(p => p.projectile.ownerId !== player.id && !p.projectile.isHackUltimate);
  const pools = frame.pools.filter(p => p.ownerId !== player.id && (player.isClone || !paths.some(path => path.projectile.id === p.sourceProjectileId && path.projectile.type === 'homing-rocket')));
  const warnings = world.lightningStrikes.filter(s => !s.struck && now - s.warningStart <= LIGHTNING_WARNING_MS);
  const hitboxes = frame.hitboxes.filter(h => h.ownerId !== player.id);
  const canJump = !player.rootDuration && verticalOptions(player, now).jump;
  const currentPlatform = support(player, platforms);
  const changingPlatform = straight && support(goal, platforms) !== currentPlatform;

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
      const sample = error.time ? forecastTime(forecast, error, Math.min(time, forecastHorizon)) :
        Math.max(0, Math.min(time, forecastHorizon));
      const index = Math.min(enemyFuture.length - 1, Math.floor(sample * 60));
      const from = enemyFuture[index];
      let x = from.x, y = from.y;
      const start = index / 60;
      if (sample > start && index + 1 < enemyFuture.length) {
        const to = enemyFuture[index + 1];
        const end = Math.min(forecastHorizon, (index + 1) / 60);
        const ratio = Math.min(1, (sample - start) / (end - start));
        x += (to.x - x) * ratio;
        y += (to.y - y) * ratio;
      }
      if (error.x || error.y) ({ x, y } = forecastPoint({ x, y }, forecast, error, Math.min(time, forecastHorizon)));
      // Keep exact input scaling even at full precision. Only share a
      // read-only path sample when the floating-point result is identical.
      x = opponent.x + (x - opponent.x) * prediction;
      y = opponent.y + (y - opponent.y) * prediction;
      const result = x === from.x && y === from.y ? from : { x, y, confidence: from.confidence };
      if (archerTactics) targetCache.set(time, result);
      return result;
    }
    const tick = Math.round(time * 60);
    if (tick >= 0 && tick < enemyFuture.length) return enemyFuture[tick];
    let result = targetCache.get(tick);
    if (!result) { result = predictOpponent(model, opponent, tick / 60, platforms, now, true); targetCache.set(tick, result); }
    return result;
  };
  const contactTargets: ReturnType<typeof targetAt>[] = [];
  const targets: ReturnType<typeof targetAt>[] = [];
  // A blended coordinate is useful for scoring movement, but can fall between
  // two disjoint paths. Never pass it to the binary shot/skill collision tests.
  // Ranged aiming can also read the previous step to decide facing.
  const usesAim = !archerPreparation && (straight || ownBat || player.isFlying || player.attackCooldownRemaining <= 600 + AI_DT * 1000);
  for (let step = 0; step <= frame.steps; step++) {
    const time = frame.times[step];
    const target = targetAt(time);
    contactTargets.push(target);
    if (!usesAim || step <= 1 || time >= 0.6 || time > forecastHorizon || !opponentForecast?.hasMotionEvidence) {
      targets.push(target);
      continue;
    }
    const physical = opponentForecast.aimAt(time * 1000);
    const influence = physical.confidence * Math.min(1, (0.6 - time) / 0.3);
    const blended = {
      x: target.x + (opponent.x + (physical.x - opponent.x) * prediction - target.x) * influence,
      y: target.y + (opponent.y + (physical.y - opponent.y) * prediction - target.y) * influence,
      confidence: target.confidence,
    };
    targets.push(blended);
    trace?.('movement', { stage: 'opponent-path', observedAt: now, step, timeMs: time * 1000,
      contact: { ...target }, physical: { ...physical }, blended: { ...blended } });
  }
  if (profile) profile('opponentForecast', performance.now() - forecastStarted);
  const environment = options?.parameters.forecasts.environment ?? frame.forecasts?.environment;
  const projectileForecast = options?.parameters.forecasts.projectiles ?? frame.forecasts?.projectiles;
  const canProjectLineRisk = opponent.archerBurstRemaining > 0 || opponent.isChargingSkill || opponent.napalmDuration > 0;
  const responsePaths: ReturnType<OpponentForecast['at']>[] = [];
  const horizon = Math.min(forecastHorizon, (projectileForecast?.horizonMs ?? Infinity) / 1000, frame.times[frame.steps]);
  const lastContact = Math.max(1, 1 + Math.floor((horizon - frame.times[1]) / AI_DT + 1e-9));
  // Ranged combat checks readiness before the engine subtracts this callback's cooldown.
  let firstLaunch = 1;
  if (straight) {
    let cooldown = player.attackCooldownRemaining;
    while (firstLaunch <= lastContact && cooldown > 0) {
      cooldown -= firstLaunch === 1 ? world.deltaTime : AI_DT * 1000;
      firstLaunch++;
    }
  }
  const arrivalAt = straight && firstLaunch <= lastContact
    ? straightShotArrival(frame, straight, contactTargets, lastContact) : undefined;
  const environmentPoint = <T extends { x: number; y: number; id: string }>(entity: T, elapsed: number, step?: number): T => {
    const error = frame.environmentErrors.get(entity.id);
    const coil = frame.coilPaths.get(entity.id);
    const point = coil && step !== undefined && coil[step] !== entity.y ? { ...entity, y: coil[step] } : entity;
    return environment && error && (error.x || error.y) ? forecastPoint(point, environment, error, elapsed) : point;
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
      if (now + environmentTime(entity.id, elapsed) * 1000 - entity.createdAt <= entity.duration || 'type' in entity && entity.type === 'tesla-coil')
        active.push(environmentPoint(entity, elapsed, step));
    }
    return active;
  };
  // A frame's elapsed time sequence is identical for all candidate paths.
  const hazardsByStep: (typeof zones | undefined)[] | undefined = zones.length ? [] : undefined;
  const lastPulse = zones.length ? new Map<string, number>() : undefined;
  function hazardsAt(step: number, age: number, clock: number) {
    // The engine advances a zone's pulse even when nobody is inside it.
    return activeEnvironmentZones(zones, age, step).filter(z => {
      if (z.type === 'packet-block-zone' || z.type === 'bear-trap' || z.type === 'tesla-coil') return true;
      if (z.isNapalm) return true;
      if (clock - (lastPulse!.get(z.id) ?? z.lastTick) < z.tickRate) return false;
      lastPulse!.set(z.id, clock);
      return true;
    });
  }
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
    clear?: CoilClearOutcome, track = false, releaseAfterStep = false) {
    const candidateStarted = profile ? performance.now() : 0;
    let motionMs = 0, threatMs = 0, projectileMs = 0, benefitMs = 0;
    const input = { left: action.direction < 0, right: action.direction > 0, jump: action.jump, down: action.drop };
    const raw = player.isHacked ? { left: input.right, right: input.left, jump: input.down, down: input.jump } : input;
    const start = predictActionStart(world, player, raw, skill);
    const chargeMotion = id === 'scientist' ? scientistChargeMotion(world, player, start, skill) : undefined;
    const point = { x: player.x, y: player.y };
    const shieldAt = { x: point.x, isShielding: false, facingRight: start.facingRight };
    const trajectory = track || ownSpace && player.attackCooldownRemaining <= world.deltaTime ? [{ ...point }] : undefined;
    let vy = action.jump && canJump ? JUMP_FORCE : player.velocityY;
    let vx = player.velocityX, kx = player.knockbackVelocityX, ky = player.knockbackVelocityY;
    let risk = 0, travelCost = 0, benefit = 0, elapsed = 0;
    let incoming = 0, outgoing = 0, control = 0, silenceUntil = 0;
    const struck = hitboxes.length ? new Set<string>() : undefined;
    const activated = zones.length ? new Map<string, number>() : undefined;
    let firePoint: { x: number; y: number; facingRight: boolean; leadMs: number } | undefined;
    const burst = player.archerBurstRemaining > 0;
    const fireAtMs = burst ? player.archerBurstCooldown ?? 0 : player.attackCooldownRemaining;
    let nextMeleeAt = player.attackCooldownRemaining;
    let nextCounterAt = opponent.attackCooldownRemaining;
    let turnRisk = 0;
    const batCandidate = ownBat && createBatCandidate(frame, ownBat, player, opponent, parameters, traits);
    // The initial turn still costs a real step. Only the subsequent voluntary
    // input is released, so wind, incoming fire and ledge risk still apply.
    const direction = releaseAfterStep ? 0 :
      player.isFlying && action.direction === 0 ? (player.facingRight ? 1 : -1) : action.direction;
    // A sustained coil escape must pass a spacing goal still inside the beam.
    const approaches = !(track && survivalCoil) && direction !== 0 && Math.sign(goal.x - player.x) === direction;
    const hits = paths.length ? new Uint8Array(paths.length) : undefined;
    let contacts: ReturnType<typeof contactSequence> | undefined;
    const guided = hasGuidedProjectiles
      ? paths.map(path => path.projectile.type === 'homing-rocket' ? { ...path.projectile } : undefined)
      : undefined;
    const guidedTimes = guided ? new Float64Array(paths.length) : undefined;
    let destroyedGuidedVines: Set<string> | undefined;
    let candidatePools: { x: number; y: number; width: number; height: number; impactTime: number; damage: number }[] | undefined;
    for (let step = 1; step <= frame.steps; step++) {
      let sectionStarted = profile ? performance.now() : 0;
      const priorRisk = risk;
      const beforeX = point.x;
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
        if (kx || ky) {
          const decay = Math.pow(0.9, dt * 1000 / 16);
          kx = Math.abs(kx) > 10 ? kx * decay : 0; ky = Math.abs(ky) > 10 ? ky * decay : 0;
        }
        const motionSpeed = chargeMotion?.speedAt(elapsed * 1000, dt * 1000) ??
          (shielding === player.isShielding ? speed : changedShieldSpeed);
        let movement = direction * motionSpeed * dt / (flying && (action.jump || action.drop) ? Math.SQRT2 : 1);
        const ice = blizzards.length && blizzards.some(z => now + elapsed * 1000 - z.createdAt <= z.duration && hazardOverlapsPlayer(point, z));
        if (ice) { vx = (vx + direction * motionSpeed / 75 * 100 * dt) * Math.pow(0.99, dt * 1000 / 16); movement = vx * dt; }
        else vx = 0;
        // A later correction after knockback cannot exceed one step of voluntary movement.
        if (approaches && !flying && !ice && direction * (goal.x - point.x) <= Math.abs(movement)) {
          movement = Math.max(-Math.abs(movement), Math.min(Math.abs(movement), goal.x - point.x));
        }
        point.x = clampPlayerX(point.x + movement + kx * dt);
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
        if (opponentInRange && canProjectLineRisk) {
          const active = activeLineRisk(opponent, elapsed, now);
          const baseline = active && opponentLineRisk(opponent, point, contactTargets[step], elapsed, now, active);
          let increase = 0;
          // Every branch has the same maximum exposure. A baseline hit
          // already charges that amount, so no alternative can add risk.
          if (active && !baseline && opponentForecast && frame.times[step] > frame.times[1] && frame.times[step] <= 0.3) {
            const response = responsePaths[step] ??= opponentForecast.at(frame.times[step] * 1000);
            for (let i = 0; i < response.points.length; i++) {
              const branch = response.points[i];
              const alternative = { x: opponent.x + (branch.x - opponent.x) * prediction,
                y: opponent.y + (branch.y - opponent.y) * prediction };
              increase += response.confidence * branch.weight * opponentLineRisk(opponent, point, alternative, elapsed, now, active);
            }
          }
          risk += (baseline + increase * prediction * 0.25) / frame.steps;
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
        if (opponentInRange && opponent.isFlying && opponent.invulnerableDuration > elapsed * 1000 && Math.hypot(point.x - contactTargets[step].x, point.y - contactTargets[step].y) < 65) risk += 300 / frame.steps;
        else if (opponentInRange && enemyMelee && nextCounterAt < elapsed * 1000 && Math.abs(point.y - contactTargets[step].y) < PLAYER_SIZE && Math.abs(point.x - contactTargets[step].x) < opponent.character!.attackRange + 15 &&
          !shieldFacesX(shieldAt, contactTargets[step].x + PLAYER_SIZE / 2) && !enemy(step).isFrozen && !enemy(step).isStunned) {
          // A turn is possible even during our recovery. A concrete counter replaces this exposure.
          const exposure = contactLoss(self(step), basicPower(enemy(step), isOvertime), opponent) *
            (melee ? 0.67 + 1.83 * vulnerability : 2.5) / frame.steps;
          if (melee && player.attackCooldownRemaining > elapsed * 1000) turnRisk += exposure * (step === 1 ? 1 : prediction);
          else risk += exposure;
        }
        if (opponentInRange && melee && enemyMelee && nextCounterAt <= elapsed * 1000 && player.attackCooldownRemaining > elapsed * 1000) {
          const target = contactTargets[step];
          const counter = meleeOpportunityAt({
            character: opponent.character, x: target.x, y: target.y, facingRight: opponent.facingRight,
            isStunned: enemy(step).isStunned,
            isFrozen: enemy(step).isFrozen,
          }, {
            x: point.x, y: point.y, facingRight: shieldAt.facingRight, isShielding: shieldAt.isShielding,
            isInvulnerable: self(step).isInvulnerable, dodgesRemaining: self(step).dodgesRemaining,
            isEvading: player.isEvading && player.evadeDuration > elapsed * 1000,
          }, elapsed * 1000, nextCounterAt);
          if (counter !== null) {
            // Only observed recovery is certain. Do not invent recovery after
            // a merely forecast own attack and penalize that opportunity twice.
            nextCounterAt = counter;
            turnRisk = 0;
            const loss = contactLoss(self(step), basicPower(enemy(step), isOvertime), opponent);
            incoming += loss;
            risk += loss * 2;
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
            if (self(step).isEvading || contacts?.evading(elapsed * 1000)) continue;
            if (shieldFacesX(shieldAt, x0 + p.width / 2)) {
              hits[index] = 3;
              continue;
            }
            const loss = (contacts ??= contactSequence()).hit(self(step), elapsed * 1000, p.damage, opponent);
            const burnTicks = Math.floor(Math.min(3, frame.times[frame.steps] - elapsed) * 4);
            const sustained = p.isNapalm && loss > 0 ? (p.burnDamage ?? p.damage * 0.075) * burnTicks : 0;
            incoming += loss + sustained;
            // The engine uses the interval for interception order. Fighter contact still resolves every tick.
            const priority = !(hits[index] & REPEATING_HIT) && (loss > 0 || p.stunDuration || p.isSwapMissile) ? 100 : 0;
            risk += (priority + (loss + sustained) * 2) * (1 - elapsed * 0.4);
            if (loss > 0 && p.knockback > 0) {
              kx = projectileKnockbackX(p, blizzards.some(z => now + elapsed * 1000 - z.createdAt <= z.duration && hazardOverlapsPlayer(point, z)));
            }
            hits[index] |= projectilePierces(p, 'player') && p.type !== 'bat' ? REPEATING_HIT : phase;
          }
        }
        if (profile) {
          const end = performance.now();
          projectileMs += end - sectionStarted;
          sectionStarted = end;
        }
      }
      // Resolve existing contacts in engine order. Forecast opportunities never consume defenses.
      if (!invulnerable && opponentInRange && hitboxes.length) for (const hitbox of hitboxes) if (!struck!.has(hitbox.id) && now + (elapsed - frame.times[1]) * 1000 - hitbox.createdAt <= hitbox.duration && overlapsPlayer(point, hitbox) &&
        !self(step).isEvading && !contacts?.evading(elapsed * 1000)) {
        if (shieldFacesX(shieldAt, hitbox.sourceX ?? opponent.x + PLAYER_SIZE / 2)) continue;
        struck!.add(hitbox.id);
        const loss = (contacts ??= contactSequence()).hit(self(step), elapsed * 1000, hitbox.damage, opponent);
        incoming += loss;
        risk += loss * 6;
      }
      if (environmentInRange && hazardsByStep) {
        const clock = now + Math.max(0, elapsed - frame.times[1]) * 1000;
        const hazards = hazardsByStep[step] ??= hazardsAt(step, elapsed - frame.times[1], clock);
        for (const z of hazards) {
          const last = activated!.get(z.id);
          if (last === Infinity) continue;
          let damage = z.damage;
          if (z.type === 'tesla-coil') {
            // The dedicated survival comparison owns lethal exposure and blast ordering.
            if (survivalCoil === z.id) {
              if (!clear || step < clear.step) risk += hazardRisk(point, z) / frame.steps;
              continue;
            }
            const snapshot = frame.coilSnapshots.get(step)?.find(c => c.id === z.id);
            if (!snapshot) continue;
            const destroyed = clear?.coilId === z.id && step === clear.step || (snapshot.health ?? Infinity) <= snapshot.pendingDamage;
            if (destroyed || clock - z.createdAt > z.duration) {
              activated!.set(z.id, Infinity);
              const blast = coilExplosionGeometry(snapshot, destroyed ? 'destroyed' : 'expired');
              if (!playerOverlapsRect(point, blast)) continue;
              damage *= blast.damageMultiplier;
            } else {
              if (Math.hypot(point.x + PLAYER_SIZE / 2 - z.x - z.width / 2, point.y + PLAYER_SIZE / 2 - z.y - z.height / 2) >= (z.attackRange ?? 150) ||
                  clock - (last ?? z.lastAttack ?? 0) < (z.attackCooldown ?? 200)) continue;
              activated!.set(z.id, clock);
            }
          } else {
            if (z.type === 'fire-ring' ? !fireRingOverlapsPlayer({ ...z, x: contactTargets[step].x + (PLAYER_SIZE - z.width) / 2,
              y: contactTargets[step].y + (PLAYER_SIZE - z.height) / 2 }, point) : !hazardOverlapsPlayer(point, z)) continue;
            if (z.type === 'packet-block-zone') {
              const until = elapsed * 1000 + 400;
              const start = Math.max(silenceUntil, elapsed * 1000);
              const loss = silenceLoss(frame, player, start, until - start);
              if (!silenceUntil || !player.isChargingSkill) { control += loss; risk += loss * 6; }
              silenceUntil = until;
              continue;
            }
            if (z.type === 'bear-trap') {
              activated!.set(z.id, Infinity);
              const lost = Math.max(0, Math.min(2000, (frame.times[frame.steps] - elapsed) * 1000) - self(step).rootDuration);
              control += lost / opponent.character!.attackCooldown;
              risk += 60 * lost / opponent.character!.attackCooldown;
            } else if (z.type === 'blizzard' && !self(step).isFrozen) {
              const freeze = 0.15 * player.freezeGauge / 5 * opponent.character!.attackDamage;
              control += freeze; risk += freeze * 2;
            }
          }
          // Napalm catches up from the scheduled pulse, unlike ordinary pools.
          let pulses = 1;
          if (z.isNapalm) {
            const period = Math.max(1, z.tickRate);
            const due = Math.floor((clock - z.lastTick) / period);
            const previous = step === 1 ? 0 : Math.max(0, Math.floor((now + (frame.times[step - 1] - frame.times[1]) * 1000 - z.lastTick) / period));
            if (due <= previous) continue;
            pulses = due - previous;
          }
          let loss = 0;
          for (let i = 0; i < pulses; i++) loss += (contacts ??= contactSequence()).hit(self(step), elapsed * 1000, damage);
          incoming += loss;
          risk += step === 1 && loss > 0 ? Math.max(hazardRisk(point, z), loss * 6) : loss * 6;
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
        benefit += contactLoss(enemy(step), player.character!.attackDamage * (isOvertime ? 2 : 1)) * (1.3 + 0.7 * vulnerability) * traits.aggression / frame.steps;
      } else if (opponentInRange && !flying && melee && elapsed * 1000 >= nextMeleeAt) {
        // Basic melee is generated before Ninja's skill teleport. Movement risk
        // uses the landing point, but this callback cannot attack from there.
        const attackPoint = step === 1 ? start : point;
        const target = targets[step];
        const next = meleeOpportunityAt({
          character: player.character, x: attackPoint.x, y: attackPoint.y, facingRight: start.facingRight,
          isStunned: step === 1 ? start.isStunned : self(step).isStunned,
          isFrozen: step === 1 ? start.isFrozen : self(step).isFrozen,
        }, {
          x: target.x, y: target.y, facingRight: opponent.facingRight, isShielding: opponent.isShielding,
          isInvulnerable: enemy(step).isInvulnerable, isEvading: enemy(step).isEvading, dodgesRemaining: enemy(step).dodgesRemaining,
        }, elapsed * 1000, nextMeleeAt);
        if (next !== null) {
          nextMeleeAt = next;
          // A ready melee opponent can turn and strike in this window.
          // Walking into that trade should not pull Ninja away from its spacing goal.
          if (!ninjaSpacing || opponent.attackCooldownRemaining > elapsed * 1000 + world.deltaTime) {
            const gain = contactLoss(enemy(step), basicPower(self(step), isOvertime), player);
            outgoing += gain;
            benefit += gain * 1.3 * traits.aggression;
          }
        }
      } else if ((!melee || flying) && !archerPreparation && opponentInRange && !shieldFront &&
          (straight ? step >= firstLaunch && step <= lastContact : player.attackCooldownRemaining <= elapsed * 1000) &&
          !self(step).isFrozen && !self(step).isStunned) {
        // A turn before reaching the next platform changes the landing path we scored.
        const aimRight = (step === 1 ? opponent.x : targets[step - 1].x) >= beforeX;
        const advancing = changingPlatform && approaches && speed > 0 && direction * (goal.x - beforeX) > 0;
        const canAim = step === 1 ? start.facingRight === aimRight : !advancing || (direction > 0) === aimRight;
        const arrival = arrivalAt && canAim ? arrivalAt(step, point, aimRight) : step;
        const within = !arrivalAt || canAim && arrival <= lastContact;
        const error = within ? (forecast?.positionError ?? 0) * frame.times[arrival] / Math.max(frame.times[arrival], forecastHorizon) : 0;
        const contact = within && (straight || step > 1 || Math.abs(opponent.x - player.x) < PLAYER_SIZE ||
          (targets[step].x - point.x) * (start.facingRight ? 1 : -1) >= 0) &&
          (size && !error ? 1 : overlapWeight(point.y - targets[arrival].y, size ? (PLAYER_SIZE + size.height) / 2 : 30, enemyMotion.jump || enemyMotion.flight ? error : error / 2)) *
          overlapWeight(point.x - targets[step].x, id === 'hunter' ? 275 : player.character!.attackRange, error);
        if (trace && opponentForecast && straight && arrivalAt) {
          trace('movement', { stage: 'straight-shot', action: { ...action }, projectile: straight.type,
            step, firstLaunch, canAim, aimRight, arrival: within ? arrival : null, contactWeight: contact });
        }
        if (contact) {
          const loss = constantLoss ?? contactLoss(enemy(arrival), basicPower(self(step), isOvertime,
            ownSpace && inOwnSpace(frame, player, point, (elapsed - frame.times[1]) * 1000)) * shotDamage, player);
          // Average alternative launches of one shot. Only its tactical value depends on time left after impact.
          const gain = loss * contact / frame.steps;
          outgoing += gain;
          const remaining = straight ? (lastContact - arrival + 1) / lastContact : 1;
          benefit += gain * remaining * (player.napalmDuration > elapsed * 1000 ? 2.5 : 1.3) * traits.aggression;
        }
      }
      if (mapId === 'graveyard') risk += Math.max(0, FLOOR_Y - point.y) / 4000 / frame.steps;
      if (profile) benefitMs += performance.now() - sectionStarted;
    }
    if (mapId === 'volcano' && !player.isFlying && vy > 0 && !platforms.some(p => p.id !== 'ground' && p.y >= point.y + PLAYER_SIZE && point.x + PLAYER_SIZE > p.x && point.x < p.x + p.width)) risk += 130;
    risk += turnRisk;
    const noise = sampleNoise && parameters.noise > 0 && options ? gaussian(options.random) * parameters.noise : 0;
    const weightedRisk = risk * (1 + vulnerability * 0.4) * traits.defense;
    // Preserve the ability to leave support when an otherwise useful action
    // would spend it. Use realized contact/safety evidence from this path.
    const airborne = !player.isFlying && (action.jump && canJump || action.drop);
    const contactGain = Math.min(0.4, outgoing / Math.max(1, basicPower(player, isOvertime)) * 0.4);
    const exposed = airborne && !support(point, platforms) ? 0.25 : 0;
    const mobilityFactor = airborne ? 1 + exposed - contactGain : 1;
    const jumpCost = action.jump ? 7 * mobilityFactor : 0;
    const dropCost = action.drop ? 3 * mobilityFactor : 0;
    const movementCost = action.direction ? 0.5 : 0;
    const result = { action, risk, benefit, incoming, outgoing, control, noise, trajectory, firePoint, endPoint: point,
      commonCost: weightedRisk - benefit + jumpCost + dropCost + movementCost,
      score: weightedRisk + travelCost * (strategy === 'escape' || strategy === 'flank' ? 0.28 : 0.16) -
        benefit + jumpCost + dropCost + movementCost + noise + stagnationScore(stagnationPressure, risk, player, point, goal) };
    if (opponentForecast) trace?.('movement', { stage: 'candidate-score', action: { ...action }, skill, risk, benefit, outgoing,
      travelCost, score: result.score });
    if (profile) {
      profile('candidateEvaluation', performance.now() - candidateStarted);
      profile('candidateMotion', motionMs);
      profile('candidateThreat', threatMs);
      profile('candidateProjectile', projectileMs);
      profile('candidateBenefit', benefitMs);
    }
    return result;
  }
  const evaluateStep = (action: Action) => evaluate(action, false, false, undefined, false, true);
  return { evaluate, evaluateStep, forecastHorizon, targetAt, canJump, currentPlatform, zones, warnings };
}
