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

// Keep the lazy accessor on a shared prototype. An own getter puts each
// forecast in dictionary mode in V8, including the hot aim and risk reads.
class LandingPrediction {
  constructor(private readonly firstLanding: () => number | null) {}
  get landingMs() { return this.firstLanding(); }
}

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
  const support = (p: Player) => !p.isGrounded ? undefined : world.platforms.find(platform =>
    Math.abs(platform.y - p.y - PLAYER_SIZE) < 2 && p.x < platform.x + platform.width && p.x + PLAYER_SIZE > platform.x);
  const directions = [toward, 0, -toward];
  const verticalVelocity = motion?.vertical ?? 0;
  const vertical = enemy.isFlying && Math.abs(verticalVelocity) > 25 ? Math.sign(verticalVelocity) : 0;
  const prior = motion?.direction === undefined ? 0 : 0.65 * strength;
  function movementProbabilities(timeMs: number) {
    const continuation = prior * 2 ** (-Math.max(0, timeMs - 50) / remaining);
    return directions.map((horizontal, index) =>
      (1 - continuation) * probabilities[index] + (horizontal === direction ? continuation : 0));
  }
  const knowledge = world.knowledge;
  const blockingZones = world.hazardZones.filter(zone => zone.type === 'packet-block-zone' && zone.ownerId !== enemy.id);
  const character = enemy.character;
  const regenPerMs = (character?.manaRegen ?? 0) * enemy.maxMana / 100000 * (world.isOvertime ? 2 : 1);
  const followWeight = horizonMs > transitionMs ? 1 - probabilities[1] : 0;
  const zones = world.hazardZones.filter(z => z.type === 'blizzard' && z.ownerId !== enemy.id);
  const splitTick = Math.round(transitionMs / tickMs);
  const lastTick = Math.ceil(horizonMs / tickMs);

  // Most decisions only need the continuation. Materialize the distribution
  // on the first risk, validation or landing query in this observation.
  function buildPaths() {
    const canJump = verticalOptions(enemy, world.now).jump;
    const canDrop = support(enemy)?.type === 'one-way' && !enemy.isJumping && !enemy.isStunned && !enemy.isFrozen;
    const jump = canJump || enemy.isFlying ? probabilities[3] : 0;
    const drop = canDrop || enemy.isFlying ? probabilities[4] : 0;
    const verticalWeight = jump + drop;
    const reserve = Math.min(0.35, verticalWeight);
    const movementWeights = movementProbabilities(50);
    const dashWeight = Math.min(0.15, probabilities[7]);
    const dash = character?.id === 'ninja' && knowledge?.skill === 'observed' && knowledge.manaExact === true &&
      knowledge.effects === 'observed' && knowledge.timers === 'observed' &&
      !enemy.isStunned && !enemy.isFrozen && !enemy.isSilenced &&
      enemy.skillCooldownRemaining <= tickMs &&
      Math.min(enemy.maxMana, enemy.mana + regenPerMs * tickMs) >= character.skill.manaCost;
    const regular = dash ? 1 - dashWeight : 1;
    const horizontalWeight = (dir: number) => (1 - reserve) * movementWeights[directions.indexOf(dir)] * regular;
    const continuation = horizontalWeight(direction);
    const paths: { weight: number; path: ReturnType<typeof simulate> }[] = [
      { weight: continuation * (1 - followWeight), path: primaryPath() },
    ];
    function add(weight: number, branch: Branch) {
      paths.push({ weight, path: simulate(branch) });
    }
    for (const dir of directions) {
      if (dir !== direction) add(horizontalWeight(dir), { ...primaryBranch, direction: dir, stopAt: duration });
    }
    if (jump > 0) add(reserve * jump / verticalWeight * regular, { ...primaryBranch, jump: true, down: false });
    if (drop > 0) add(reserve * drop / verticalWeight * regular, { ...primaryBranch, jump: false, down: true });
    if (dash) add(dashWeight, { ...primaryBranch, jump: false, down: false, dash: true });
    if (!followWeight || !continuation) return paths;

    // Split the continuation path after the short forecast. Once an observed
    // run ends, both a turn and another run are possible. Grow the excursion
    // like the RMS displacement of independent runs of the learned duration.
    const duringRun = (p: number) => 1 - (1 - p) ** (transitionMs / (behavior.sampleIntervalMs ?? 50));
    const jumpChance = duringRun(probabilities[3]);
    const dropChance = (1 - jumpChance) * duringRun(probabilities[4]);
    for (const side of [-1, 1]) {
      const shared: VerticalPrefix = { jump: Infinity, drop: Infinity };
      const follow = (chance: number, jumpLater: boolean, dropLater: boolean) => {
        const weight = continuation * followWeight * chance / 2;
        if (weight <= 0) return;
        const path = simulate({ ...primaryBranch, side, jumpLater, dropLater }, shared);
        if (!jumpLater && !dropLater) shared.horizontal = path;
        paths.push({ weight, path });
      };
      follow(1 - jumpChance - dropChance, false, false);
      follow(jumpChance, true, false);
      follow(dropChance, false, true);
    }
    return paths;
  }
  let paths: ReturnType<typeof buildPaths> | undefined;
  const distribution = () => paths ??= buildPaths();

  interface Branch {
    direction: number; stopAt: number; jump: boolean; down: boolean; dash: boolean;
    side: number; jumpLater: boolean; dropLater: boolean;
  }
  const primaryBranch = { direction, stopAt: remaining, jump: vertical < 0, down: vertical > 0,
    dash: false, side: 0, jumpLater: false, dropLater: false };
  let primary: ReturnType<typeof simulate> | undefined;
  function primaryPath() {
    return primary ??= simulate(primaryBranch);
  }

  interface VerticalPrefix {
    horizontal?: ReturnType<typeof simulate>;
    jump: number;
    drop: number;
  }

  function simulate(branch: Branch, shared?: VerticalPrefix) {
    // All follow-ups share the exact first 300 ms, including landing history.
    // Copy the split state only when a branch actually advances beyond it.
    let p = enemy;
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
    let splitState: Player | undefined;
    const input = { left: branch.direction < 0, right: branch.direction > 0, jump: branch.jump, down: branch.down };
    let nextVertical = transitionMs;
    const horizontal = shared?.horizontal;
    let settled: ReturnType<typeof snapshot> | undefined;
    function advanceTo(tick: number) {
      if (tick < path.length) return;
      if (branch.side && path.length <= splitTick + 1) {
        const trunk = primaryPath();
        const end = Math.min(tick, splitTick);
        trunk.advanceTo(end);
        while (path.length <= end) path.push(trunk.path[path.length]);
        const landing = trunk.landing();
        if (landing !== null && landing <= end * tickMs) landingMs = landing;
        if (tick <= splitTick) return;
        p = { ...trunk.atSplit() };
      } else if (path.length === 1) {
        p = { ...enemy };
      }
      for (let i = path.length; i <= Math.min(tick, lastTick); i++) {
        if (settled && (branch !== primaryBranch || i > splitTick)) {
          path.push(settled);
          continue;
        }
        if (branch === primaryBranch && i === splitTick + 1) splitState = { ...p };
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
            // Record eligibility after status expiry, just before controls.
            if (shared && !branch.jumpLater && !branch.dropLater) {
              if (shared.jump === Infinity) shared.jump = i;
              if (shared.drop === Infinity && support(p)?.type === 'one-way') shared.drop = i;
            }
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
        const blizzard = zones.length > 0 && zones.some(z => at <= z.createdAt + z.duration && hazardOverlapsPlayer(p, z));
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
    // The three responses on a side coincide until their first legal
    // vertical input. Keep all weights, but simulate identical motion once.
    function sample(tick: number): { path: typeof path; landing: () => number | null } {
      if (horizontal && shared) {
        horizontal.advanceTo(tick);
        if (tick < (branch.jumpLater ? shared.jump : shared.drop)) return horizontal;
      }
      advanceTo(tick);
      return result;
    }
    const result = { path, advanceTo, sample, landing: (): number | null => landingMs, atSplit: (): Player => splitState ?? p };
    return result;
  }

  function readPath(path: ReturnType<typeof simulate>, time: number) {
    const error = frame.opponentError;
    const sampled = config && error ? forecastTime(config, error, time / 1000) * 1000 : time;
    const tick = Math.max(0, Math.floor(sampled / tickMs + 1e-9));
    const fraction = unit(sampled / tickMs - tick);
    const points = path.sample(tick + Number(fraction > 1e-9)).path;
    const from = points[tick], to = points[tick + 1] ?? from;
    if (fraction === 0 && !error?.x && !error?.y) return from;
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
    const { x, y, phase, canJump, canDrop, canMove, platformId } = readPath(primaryPath(), time);
    return { x, y, phase, canJump, canDrop, canMove, platformId, confidence: reliabilityAt(time) };
  }

  let slices: Map<number, ReturnType<typeof slice>> | undefined;
  function slice(time: number) {
    const points = distribution().map(({ path, weight }) => {
      const { x, y, phase, canJump, canDrop, canMove, platformId } = readPath(path, time);
      return { x, y, phase, canJump, canDrop, canMove, platformId, weight };
    });
    const primary = points[0];
    let minX = primary.x, maxX = primary.x, minY = primary.y, maxY = primary.y;
    let mass = 0, sumX = 0, sumY = 0;
    for (const { x, y, weight } of points) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
      mass += weight;
      sumX += weight * x;
      sumY += weight * y;
    }
    const meanX = sumX / mass, meanY = sumY / mass;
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
    slices ??= new Map();
    const cached = slices.get(time);
    if (cached) return cached;
    const result = slice(time);
    if (slices.size < 160) slices.set(time, result);
    return result;
  }

  let abilityCache: Map<AbilityKind, ReturnType<typeof estimateAbility>> | undefined;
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
    abilityCache ??= new Map();
    const cached = abilityCache.get(kind);
    if (cached) return cached;
    const result = estimateAbility(kind);
    abilityCache.set(kind, result);
    return result;
  }
  const landing = new LandingPrediction(() => {
    primaryPath().advanceTo(lastTick);
    return primaryPath().landing();
  });
  return Object.assign(landing, { horizonMs, observedAt: world.now, hasMotionEvidence: confidence > 0, at, aimAt, ability, probabilities, movementProbabilities,
    landingDistribution() {
      // A path with no landing in the permitted horizon is a separate outcome.
      return distribution().map(({ path, weight }) => {
        const result = path.sample(Math.floor(horizonMs / tickMs + 1e-7));
        return { atMs: result.landing(), weight };
      });
    },
  });
}

export type OpponentForecast = ReturnType<typeof createOpponentForecast>;
