import { ARCHER_BURST_INTERVAL_MS } from '@/types/projectile';
import type { AIFrame } from '@/ai/observation/world';
import { hazardOverlapsPlayer } from '@/ai/observation/world';
import { behaviorDistribution, type Behavior } from './opponentBehavior';
import { forecastPoint, forecastTime } from './forecast';
import { ARENA, PLAYER_SIZE, type Player } from '@/types/game';
import { NINJA_DASH_DISTANCE, clampPlayerX, sandstormImpulse, playerMoveSpeed, canHoldShield, shieldUpkeepMana, stepPlayerCrowdControl, stepPlayerForces, stepPlayerMobilityBuffs, stepPlayerMovement,
  stepPlayerSlowAndRoot } from '@/types/combatPhysics';
import { verticalOptions } from './combatValue';

const tickMs = 1000 / 60;
const transitionMs = 300;
const unit = (n: number) => Math.max(0, Math.min(1, n));
export type AbilityKind = 'attack' | 'skill' | 'ultimate';

export function createOpponentForecast(frame: AIFrame, self: Player, enemy: Player, behavior: Behavior,
  strength: number, halfLife: number, age: number) {
  const { world } = frame;
  const config = frame.forecasts?.opponent;
  const horizonMs = config?.horizonMs ?? 0;
  const { probabilities, confidence } = behaviorDistribution(behavior, world, self, enemy, strength, halfLife, age);
  const toward = enemy.x < self.x ? 1 : -1;
  const motion = behavior.motion;
  const direction = motion?.direction ?? 0;
  const duration = Math.max(50, Math.min(transitionMs, motion?.duration ?? 150));
  const remaining = direction === 0 ? duration : Math.max(50, duration - (world.now - (motion?.since ?? world.now)));
  const canJump = verticalOptions(enemy, world.now).jump;
  const support = (p: Player) => !p.isGrounded ? undefined : world.platforms.find(platform =>
    Math.abs(platform.y - p.y - PLAYER_SIZE) < 2 && p.x < platform.x + platform.width && p.x + PLAYER_SIZE > platform.x);
  const canDrop = support(enemy)?.type === 'one-way' && !enemy.isJumping && !enemy.isStunned && !enemy.isFrozen;
  const directions = [toward, 0, -toward];
  const verticalVelocity = motion?.vertical ?? 0;
  const vertical = enemy.isFlying && Math.abs(verticalVelocity) > 25 ? Math.sign(verticalVelocity) : 0;
  const mobility = [
    ...(canJump || enemy.isFlying ? [{ jump: true, down: false, weight: probabilities[3] }] : []),
    ...(canDrop || enemy.isFlying ? [{ jump: false, down: true, weight: probabilities[4] }] : []),
  ];
  const verticalWeight = mobility.reduce((sum, option) => sum + option.weight, 0);
  const reserve = Math.min(0.35, verticalWeight);
  const prior = motion?.direction === undefined ? 0 : 0.65 * strength;
  function movementProbabilities(timeMs: number) {
    const continuation = prior * 2 ** (-Math.max(0, timeMs - 50) / remaining);
    return directions.map((horizontal, index) =>
      (1 - continuation) * probabilities[index] + (horizontal === direction ? continuation : 0));
  }
  const movementWeights = movementProbabilities(50);
  const branches = [
    ...[direction, ...directions.filter(other => other !== direction)].map(horizontal => ({
      direction: horizontal, stopAt: horizontal === direction ? remaining : duration,
      jump: vertical < 0, down: vertical > 0,
      weight: (1 - reserve) * movementWeights[directions.indexOf(horizontal)],
    })),
    ...mobility.filter(option => option.weight > 0).map(option => ({
      ...option, direction, stopAt: remaining, weight: reserve * option.weight / verticalWeight,
    })),
  ];
  const knowledge = world.knowledge;
  const blockingZones = world.hazardZones.filter(zone => zone.type === 'packet-block-zone' && zone.ownerId !== enemy.id);
  const dashWeight = Math.min(0.15, probabilities[7]);
  const character = enemy.character;
  const regenPerMs = (character?.manaRegen ?? 0) * enemy.maxMana / 100000 * (world.isOvertime ? 2 : 1);
  const dash = character?.id === 'ninja' && knowledge?.skill === 'observed' && knowledge.manaExact === true &&
    knowledge.effects === 'observed' && knowledge.timers === 'observed' &&
    !enemy.isStunned && !enemy.isFrozen && !enemy.isSilenced &&
    enemy.skillCooldownRemaining <= tickMs &&
    Math.min(enemy.maxMana, enemy.mana + regenPerMs * tickMs) >= character.skill.manaCost;
  const scenarios = [
    ...branches.map(branch => ({ ...branch, dash: false, weight: branch.weight * (dash ? 1 - dashWeight : 1) })),
    ...(dash ? [{ direction, jump: false, down: false, stopAt: remaining, dash: true, weight: dashWeight }] : []),
  ];

  // Split the continuation path after the short forecast. Once an observed
  // run ends, both a turn and another run are possible. Grow the excursion
  // like the RMS displacement of independent runs of the learned duration.
  const followWeight = horizonMs > transitionMs ? 1 - probabilities[1] : 0;
  const duringRun = (p: number) => 1 - (1 - p) ** (transitionMs / (behavior.sampleIntervalMs ?? 50));
  const jumpChance = duringRun(probabilities[3]);
  const dropChance = (1 - jumpChance) * duringRun(probabilities[4]);
  const responses = [
    { jumpLater: false, dropLater: false, chance: 1 - jumpChance - dropChance },
    { jumpLater: true, dropLater: false, chance: jumpChance },
    { jumpLater: false, dropLater: true, chance: dropChance },
  ];
  const continuation = scenarios[0];
  const followUps = [-1, 1].flatMap(side => responses.map(({ jumpLater, dropLater, chance }) => ({
    ...continuation, side, jumpLater, dropLater,
    weight: continuation.weight * followWeight * chance / 2,
  })));
  const paths = [
    ...scenarios.map((branch, index) => ({ ...branch, side: 0, jumpLater: false, dropLater: false,
      weight: branch.weight * (index === 0 ? 1 - followWeight : 1) })),
    ...followUps.filter(branch => branch.weight > 0),
  ].map(branch => {
    const p = { ...enemy };
    const phase = () => p.isFlying ? 'flight' : p.isGrounded ? 'ground' : p.velocityY < 0 ? 'rising' : p.velocityY > 0 ? 'falling' : 'apex';
    const snapshot = (now: number) => {
      const platform = support(p);
      return { x: p.x, y: p.y, phase: phase(), canJump: verticalOptions(p, now).jump,
        canDrop: platform?.type === 'one-way' && !p.isJumping && !p.isStunned && !p.isFrozen,
        canMove: !p.isStunned && !p.isFrozen && playerMoveSpeed(p, now) > 0,
        platformId: platform?.id };
    };
    const path = [snapshot(world.now)];
    let landingMs: number | null = null;
    const zones = world.hazardZones.filter(z => z.type === 'blizzard' && z.ownerId !== p.id);
    const input = { left: branch.direction < 0, right: branch.direction > 0, jump: branch.jump, down: branch.down };
    let nextVertical = transitionMs;
    let settled: ReturnType<typeof snapshot> | undefined;
    function advanceTo(tick: number) {
      for (let i = path.length; i <= Math.min(tick, Math.ceil(horizonMs / tickMs)); i++) {
        if (settled) {
          path.push(settled);
          continue;
        }
        const elapsed = (i - 1) * tickMs;
        const moving = elapsed < branch.stopAt;
        input.left = moving && branch.direction < 0;
        input.right = moving && branch.direction > 0;
        input.jump = branch.jump && (i === 1 || p.isFlying && moving);
        input.down = branch.down && (i === 1 || p.isFlying && moving);
        const at = world.now + elapsed;
        const grounded = p.isGrounded;
        stepPlayerSlowAndRoot(p, tickMs);
        stepPlayerCrowdControl(p, self, zones, at, tickMs);
        stepPlayerMobilityBuffs(p, tickMs);
        if (branch.side && elapsed >= transitionMs) {
          const speed = playerMoveSpeed(p, at);
          const spread = speed * Math.sqrt((elapsed + tickMs - transitionMs) * duration) / 1000;
          const offset = enemy.x + branch.side * spread - p.x;
          input.left = offset < -speed * tickMs / 2000;
          input.right = offset > speed * tickMs / 2000;
          if (elapsed >= nextVertical && !p.isFlying && verticalOptions(p, at).jump) {
            input.jump = branch.jumpLater;
            input.down = branch.dropLater && support(p)?.type === 'one-way';
            if (input.jump || input.down) nextVertical = elapsed + transitionMs;
          }
        }
        if (p.isShielding && knowledge?.mana !== 'unknown') {
          p.isShielding = !p.isSilenced && p.mana > 0;
          if (p.isShielding) p.mana = Math.max(0, p.mana - shieldUpkeepMana(p.character?.skill.manaCost ?? 0, tickMs));
        }
        stepPlayerForces(p, tickMs);
        const blizzard = zones.some(z => at <= z.createdAt + z.duration && hazardOverlapsPlayer(p, z));
        stepPlayerMovement(p, input, world.platforms, !p.isFrozen && !p.isStunned && blizzard, at, tickMs);
        if (branch.dash && i === 1 && !p.isStunned && !p.isFrozen &&
          !blockingZones.some(z => at <= z.createdAt + z.duration && (hazardOverlapsPlayer(enemy, z) || hazardOverlapsPlayer(p, z)))) {
          p.x = clampPlayerX(p.x + (p.facingRight ? 1 : -1) * NINJA_DASH_DISTANCE);
        }
        if (world.sandstormActive && i * tickMs < world.sandstormTimer) {
          p.knockbackVelocityX += sandstormImpulse(at, tickMs / 1000, world.sandstormDirection);
        }
        if (!grounded && p.isGrounded && landingMs === null) landingMs = i * tickMs;
        const point = snapshot(at);
        path.push(point);
        // Without displacement or expiring movement constraints, subsequent
        // ticks have the same position and legal movement options.
        if (!branch.side && !moving && i > 1 && p.isGrounded && point.platformId && !p.isFlying && !p.isJumping &&
          !p.isFrozen && !p.isStunned && !p.isShielding && !p.isChargingSkill && !p.rootDuration &&
          !p.slowDuration && !p.buffDuration && !p.invisibleDuration && !p.invulnerableDuration &&
          !p.knockbackVelocityX && !p.knockbackVelocityY && !p.freezeGauge && zones.length === 0 && !world.sandstormActive) {
          settled = point;
        }
      }
    }
    return { path, weight: branch.weight, advanceTo, landing: () => landingMs };
  });

  function readPath(path: typeof paths[number], time: number) {
    const error = frame.opponentError;
    const sampled = config && error ? forecastTime(config, error, time / 1000) * 1000 : time;
    const tick = Math.max(0, Math.floor(sampled / tickMs + 1e-9));
    const fraction = unit(sampled / tickMs - tick);
    path.advanceTo(tick + Number(fraction > 1e-9));
    const from = path.path[tick], to = path.path[tick + 1] ?? from;
    const point = { ...from, x: from.x + (to.x - from.x) * fraction, y: from.y + (to.y - from.y) * fraction };
    return config && error ? forecastPoint(point, config, error, time / 1000) : point;
  }

  function errorHorizon(time: number) {
    return time <= 150 ? 100 : time <= 450 ? 300 : time <= 900 ? 600 : time <= 1600 ? 1200 : 2000;
  }

  function reliabilityAt(time: number) {
    const recentError = behavior.errors?.[errorHorizon(time)] ?? 0.5;
    return confidence * 2 ** (-time / 1200) / (1 + recentError * strength);
  }

  function aimAt(timeMs: number) {
    const time = Math.max(0, Math.min(horizonMs, timeMs));
    return { ...readPath(paths[0], time), confidence: reliabilityAt(time) };
  }

  const slices = new Map<number, ReturnType<typeof slice>>();
  function slice(time: number) {
    const points = paths.map(path => ({ ...readPath(path, time), weight: path.weight }));
    const minX = Math.min(...points.map(p => p.x)), maxX = Math.max(...points.map(p => p.x));
    const minY = Math.min(...points.map(p => p.y)), maxY = Math.max(...points.map(p => p.y));
    const mass = points.reduce((sum, point) => sum + point.weight, 0);
    const primary = points[0];
    const meanX = points.reduce((sum, point) => sum + point.weight * point.x, 0) / mass;
    const meanY = points.reduce((sum, point) => sum + point.weight * point.y, 0) / mass;
    const blend = unit(time / transitionMs);
    const representative = { x: primary.x + (meanX - primary.x) * blend, y: primary.y + (meanY - primary.y) * blend };
    // A released movement input is not evidence of indefinite rest at the
    // projected endpoint. Shrink uncertain displacement after the first run.
    if (time > transitionMs) {
      const shrink = unit((time - transitionMs) / transitionMs) * 0.5;
      const origin = config && frame.opponentError
        ? forecastPoint(enemy, config, frame.opponentError, time / 1000) : enemy;
      // In a bounded arena long runs near a wall have less room to continue
      // outwards. Vertical motion instead revisits previously occupied levels.
      const center = (ARENA.width - PLAYER_SIZE) / 2;
      const span = ARENA.width - 2 * ARENA.padding - PLAYER_SIZE;
      const travel = playerMoveSpeed(enemy, world.now) * (time - transitionMs) / 1000;
      const inward = 1 - Math.exp(-travel / span);
      const recent = behavior.recent;
      const evidence = (recent?.n ?? 0) * strength;
      const height = (recent?.meanY ?? enemy.y) - enemy.y;
      const x = representative.x + (origin.x - representative.x) * shrink;
      const y = representative.y + (origin.y - representative.y) * shrink;
      representative.x = Math.max(minX, Math.min(maxX, x + (center - enemy.x) * inward * followWeight));
      const altitude = origin.y + height * evidence / (evidence + 8);
      const verticalMix = unit((time - transitionMs) / (transitionMs * 2)) * 0.5;
      representative.y = Math.max(minY, Math.min(maxY, y + (altitude - y) * verticalMix));
    }
    const reliability = reliabilityAt(time);
    const hits = behavior.hits?.[errorHorizon(time)];
    const evidence = (hits?.samples ?? 0) * strength;
    const hitProbability = (reliability * 8 + (hits?.rate ?? 0) * evidence * 2 ** (-age / 250)) / (8 + evidence);
    return { representative, primary, points, bounds: { minX, maxX, minY, maxY },
      confidence: reliability, hitProbability,
      unresolvedProbability: unit(1 - mass) };
  }

  function at(timeMs: number) {
    const time = Math.max(0, Math.min(horizonMs, timeMs));
    const cached = slices.get(time);
    if (cached) return cached;
    const result = slice(time);
    if (slices.size < 160) slices.set(time, result);
    return result;
  }

  const abilityCache = new Map<AbilityKind, ReturnType<typeof estimateAbility>>();
  function estimateAbility(kind: AbilityKind) {
    const k = world.knowledge;
    const statusUnknown = k?.effects === 'unknown' || k?.timers === 'unknown';
    const resourceUnknown = k?.mana === 'unknown';
    const cooldownSource = kind === 'attack' ? k?.attack : kind === 'skill' ? k?.skill : 'observed';
    const unknown = statusUnknown || cooldownSource === 'unknown' || kind !== 'attack' && resourceUnknown;
    const character = enemy.character;
    const cost = kind === 'ultimate' ? 100 : character?.skill.manaCost ?? Infinity;
    const cooldown = kind === 'attack' ? enemy.attackCooldownRemaining : kind === 'skill' ? enemy.skillCooldownRemaining : 0;
    function ready(time: number, mana: number) {
      if (!character || enemy.isStunned && (enemy.stunDuration <= 0 || enemy.stunDuration > time) ||
        enemy.isFrozen && (enemy.frozenDuration <= 0 || enemy.frozenDuration > time)) return false;
      if (kind === 'attack') return cooldown <= time && !(enemy.archerBurstRemaining && (enemy.archerBurstCooldown ?? 0) +
        (enemy.archerBurstRemaining - 1) * ARCHER_BURST_INTERVAL_MS > time);
      if (enemy.isSilenced && (enemy.silenceDuration <= 0 || enemy.silenceDuration > time)) return false;
      if (blockingZones.some(z => z.createdAt + z.duration > world.now + time &&
        hazardOverlapsPlayer(time === 0 ? enemy : at(time).representative, z))) return false;
      if (kind === 'skill' && character.id === 'gladiator') return canHoldShield(mana, cost, enemy.isShielding);
      if (kind === 'ultimate' && (enemy.napalmDuration > time || enemy.archerBurstRemaining &&
        (enemy.archerBurstCooldown ?? 0) + (enemy.archerBurstRemaining - 1) * ARCHER_BURST_INTERVAL_MS > time)) return false;
      return cooldown <= time && mana >= cost;
    }
    const exactMana = kind === 'attack' || !k || k.manaExact === true;
    const exact = !unknown && exactMana && (cooldownSource === 'observed' || !world.knowledge) && k?.effects !== 'estimated' && k?.timers !== 'estimated';
    const evidence = unknown ? 'unknown' : exact ? 'confirmed' : 'estimated';
    const readyProbability = (time: number, mana: number) => {
      if (unknown) return 0.5;
      const lower = ready(time, mana);
      const upper = lower || !exactMana && ready(time, Math.min(enemy.maxMana, mana + 1 - 1e-9));
      return (Number(lower) + Number(upper)) / 2;
    };
    const readiness = [readyProbability(0, enemy.mana)];
    const withoutUse = [...readiness];
    let earliestReadyMs: number | null = readiness[0] === 1 ? 0 : null;
    // Probability of an ability being temporarily unavailable following a use.
    const spent: { until: number; probability: number }[] = [];
    const regenDuration = cost / Math.max(regenPerMs, 0.0001);
    const recoveryMs = kind === 'attack' ? character?.attackCooldown ?? horizonMs :
      kind === 'skill' ? Math.max(character?.skill.cooldown ?? 0, regenDuration) : regenDuration;
    const activation: number[] = [];
    let mana = enemy.mana;
    let survival = 1;
    let shield = enemy.isShielding;
    const event = probabilities[kind === 'attack' ? 6 : kind === 'skill' ? 7 : 8];
    for (let start = 0; start < horizonMs; start += 100) {
      const end = Math.min(start + 100, horizonMs);
      const dt = end - start;
      const oldMana = mana;
      if (shield) {
        mana = Math.max(0, mana - shieldUpkeepMana(character?.skill.manaCost ?? 0, dt));
        shield = mana > 0;
      } else if (!enemy.isChargingSkill) {
        mana = Math.min(enemy.maxMana, mana + regenPerMs * (dt + 0.5 * Math.max(0, Math.min(dt, enemy.mageUltimateDuration - start))));
      }
      const p = readyProbability(end, mana);
      withoutUse.push(p);
      if (earliestReadyMs === null && p === 1) {
        for (let tick = Math.floor(start / tickMs) + 1; tick * tickMs <= end + 1e-7; tick++) {
          const at = Math.min(end, tick * tickMs);
          const balance = oldMana + (mana - oldMana) * ((at - start) / dt);
          if (readyProbability(at, balance) === 1) { earliestReadyMs = at; break; }
        }
      }
      const available = unknown ? p : p * unit(1 - spent.reduce((sum, use) => sum + (use.until > end ? use.probability : 0), 0));
      readiness.push(available);
      const hazard = 1 - (1 - event) ** (dt / (behavior.sampleIntervalMs ?? 50));
      const mass = survival * p * hazard;
      activation.push(mass);
      survival -= mass;
      if (!unknown) spent.push({ until: end + recoveryMs, probability: available * hazard });
    }
    return { kind, evidence, earliestReadyMs, currentReady: exact ? ready(0, enemy.mana) : null,
      readyProbability: readiness, readyWithoutUseProbability: withoutUse,
      confidence: unknown ? 0 : (exact ? 1 : 0.5) * 2 ** (-age / 250),
      activationProbability: activation, noActivationProbability: survival };
  }
  function ability(kind: AbilityKind) {
    const cached = abilityCache.get(kind);
    if (cached) return cached;
    const result = estimateAbility(kind);
    abilityCache.set(kind, result);
    return result;
  }
  return { horizonMs, observedAt: world.now, hasMotionEvidence: confidence > 0, at, aimAt, ability, probabilities, movementProbabilities,
    landingDistribution() {
      // A path with no landing in the permitted horizon is a separate outcome.
      return paths.map(path => {
        path.advanceTo(Math.floor(horizonMs / tickMs + 1e-7));
        return { atMs: path.landing(), weight: path.weight };
      });
    },
    get landingMs() {
      paths[0].advanceTo(Math.ceil(horizonMs / tickMs));
      return paths[0].landing();
    },
  };
}

export type OpponentForecast = ReturnType<typeof createOpponentForecast>;
