import { ARCHER_BURST_INTERVAL_MS, SCIENTIST_FULL_CHARGE_MS, SCIENTIST_OVERCHARGE_MS } from '@/types/projectile';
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
  const runAge = world.now - (motion?.since ?? world.now);
  // One tick in a new direction often represents a turn or a correction.
  // For runs that have already survived a sampling interval the learned
  // *total* length is not a deadline for the remaining movement.
  const established = unit((runAge + tickMs + 1e-7) / 50);
  const remaining = direction === 0 ? duration : established < 1 ? 50 : Math.max(Math.min(100, duration), duration - runAge);
  const support = (p: Player) => !p.isGrounded ? undefined : world.platforms.find(platform =>
    Math.abs(platform.y - p.y - PLAYER_SIZE) < 2 && p.x < platform.x + platform.width && p.x + PLAYER_SIZE > platform.x);
  const directions = [toward, 0, -toward];
  const verticalVelocity = motion?.vertical ?? 0;
  const vertical = enemy.isFlying && Math.abs(verticalVelocity) > 25 ? Math.sign(verticalVelocity) : 0;
  const prior = motion?.direction === undefined ? 0 : 0.65 * strength * established;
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
    const duringRun = (p: number) => 1 - (1 - p) ** (transitionMs / (behavior.sampleIntervalMs ?? 50));
    // A falling opponent may regain jump before the regular 300 ms split.
    // The alternative shares the exact approach and cannot act in mid-air.
    const rebound = !canJump && !enemy.isGrounded && !enemy.isFlying;
    const jump = rebound ? duringRun(probabilities[3]) : canJump || enemy.isFlying ? probabilities[3] : 0;
    const drop = canDrop || enemy.isFlying ? probabilities[4] : 0;
    const verticalWeight = jump + drop;
    const reserve = Math.min(0.35, verticalWeight);
    const movementWeights = directions.map((horizontal, index) =>
      (1 - prior) * probabilities[index] + (horizontal === direction ? prior : 0));
    const dashWeight = Math.min(0.15, probabilities[7]);
    const dash = character?.id === 'ninja' && knowledge?.skill === 'observed' && knowledge.manaExact === true &&
      knowledge.effects === 'observed' && knowledge.timers === 'observed' &&
      !enemy.isStunned && !enemy.isFrozen && !enemy.isSilenced &&
      enemy.skillCooldownRemaining <= tickMs &&
      Math.min(enemy.maxMana, enemy.mana + regenPerMs * tickMs) >= character.skill.manaCost;
    const regular = dash ? 1 - dashWeight : 1;
    const horizontalWeight = (dir: number) => (1 - reserve) * movementWeights[directions.indexOf(dir)] * regular;
    const continuation = horizontalWeight(direction);
    // A new run or a jump can start during either of the next two
    // intervals. Keep the same combined mass on their shared prefix.
    const futureMotion = 1 - (1 - followWeight) ** 2;
    const paths: { weight: number; path: ReturnType<typeof simulate> }[] = [
      { weight: continuation * (1 - futureMotion), path: primaryPath() },
    ];
    function add(weight: number, branch: Branch) {
      paths.push({ weight, path: simulate(branch) });
    }
    for (const dir of directions) {
      if (dir !== direction) add(horizontalWeight(dir), { ...primaryBranch, direction: dir, stopAt: duration });
    }
    if (jump > 0) add(reserve * jump / verticalWeight * regular, {
      ...primaryBranch, jump: !rebound, rebound, down: false, jumpLater: true,
    });
    if (drop > 0) add(reserve * drop / verticalWeight * regular, { ...primaryBranch, jump: false, down: true });
    if (dash) add(dashWeight, { ...primaryBranch, jump: false, down: false, dash: true });
    if (!followWeight || !continuation) return paths;

    // Split the continuation path after the short forecast. Once an observed
    // run ends, both a turn and another run are possible. Grow the excursion
    // like the RMS displacement of independent runs of the learned duration.
    const jumpChance = 1 - (1 - duringRun(probabilities[3])) ** 2;
    const dropChance = (1 - jumpChance) * duringRun(probabilities[4]);
    for (const side of [-1, 1]) {
      const shared: VerticalPrefix = {};
      const follow = (chance: number, jumpLater: boolean, dropLater: boolean) => {
        const weight = continuation * futureMotion * chance / 2;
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
    side: number; jumpLater: boolean; dropLater: boolean; rebound?: boolean;
  }
  const primaryBranch = { direction, stopAt: remaining, jump: vertical < 0, down: vertical > 0,
    dash: false, side: 0, jumpLater: false, dropLater: false };
  let primary: ReturnType<typeof simulate> | undefined;
  function primaryPath() {
    return primary ??= simulate(primaryBranch);
  }

  interface VerticalPrefix {
    horizontal?: ReturnType<typeof simulate>;
    jump?: Fork;
    drop?: Fork;
  }
  interface Fork {
    tick: number;
    player: Player;
    landingMs: number | null;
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
    let reboundPending = branch.rebound;
    let splitState: Player | undefined;
    const input = { left: branch.direction < 0, right: branch.direction > 0, jump: branch.jump, down: branch.down };
    let nextVertical = transitionMs;
    const horizontal = shared?.horizontal;
    let settled: ReturnType<typeof snapshot> | undefined;
    function advanceTo(tick: number, fork?: Fork) {
      if (tick < path.length) return;
      // The horizontal simulation records the state after expiring status
      // effects, just before the first legal vertical input. Share the prefix
      // and resume there without applying this tick's timers twice.
      if (fork && horizontal && path.length === 1) {
        while (path.length < fork.tick) path.push(horizontal.path[path.length]);
        p = { ...fork.player };
        landingMs = fork.landingMs;
      } else if (branch.side && path.length <= splitTick + 1) {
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
        if (i !== fork?.tick) {
          stepPlayerSlowAndRoot(p, tickMs);
          stepPlayerCrowdControl(p, self, zones, at, tickMs);
          stepPlayerMobilityBuffs(p, tickMs);
        }
        if (reboundPending && landingMs !== null && p.isGrounded && verticalOptions(p, at).jump) {
          input.jump = true;
          reboundPending = false;
          nextVertical = elapsed + transitionMs;
        } else if (!branch.side && branch.jumpLater && elapsed >= nextVertical &&
            p.isGrounded && !p.isFlying && verticalOptions(p, at).jump) {
          input.jump = true;
          nextVertical = elapsed + transitionMs;
        }
        if (branch.side && elapsed >= transitionMs) {
          const speed = playerMoveSpeed(p, at);
          const spread = speed * Math.sqrt((elapsed + tickMs - transitionMs) * duration) / 1000;
          const offset = enemy.x + branch.side * spread - p.x;
          input.left = offset < -speed * tickMs / 2000;
          input.right = offset > speed * tickMs / 2000;
          if (elapsed >= nextVertical && !p.isFlying && verticalOptions(p, at).jump) {
            // Record eligibility after status expiry, just before controls.
            if (shared && !branch.jumpLater && !branch.dropLater) {
              shared.jump ??= { tick: i, player: { ...p }, landingMs };
              if (!shared.drop && support(p)?.type === 'one-way') {
                shared.drop = shared.jump.tick === i ? shared.jump : { tick: i, player: { ...p }, landingMs };
              }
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
        if (!branch.side && !branch.jumpLater && !reboundPending && !moving && i > 1 && p.isGrounded && point.platformId && !p.isFlying && !p.isJumping &&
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
        const fork = branch.jumpLater ? shared.jump : shared.drop;
        if (!fork || tick < fork.tick) return horizontal;
        advanceTo(tick, fork);
      } else advanceTo(tick);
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
      const speed = playerMoveSpeed(enemy, world.now);
      const travel = speed * (time - transitionMs) / 1000;
      const inward = 1 - Math.exp(-travel / span);
      const recent = behavior.recent;
      const evidence = (recent?.n ?? 0) * strength;
      const height = (recent?.meanY ?? enemy.y) - enemy.y;
      const x = representative.x + (origin.x - representative.x) * shrink;
      const y = representative.y + (origin.y - representative.y) * shrink;
      // The two follow-up directions are symmetric, but a sustained run is
      // still informative at the split. A very distant encounter can also
      // close from either end. Bound both effects by the simulated support.
      const transition = unit((time - transitionMs) / transitionMs);
      const persistence = strength * unit(runAge / 50) * 2 ** (-(time - transitionMs) / (2 * transitionMs));
      const carry = direction * speed * Math.min(duration, 100) / 1000 * persistence;
      const separation = Math.max(0, Math.abs(self.x - enemy.x) - span / 3);
      const approach = toward * separation * (1 - 2 ** (-time / (2 * transitionMs))) / 2;
      const drift = (center - enemy.x) * inward * followWeight + transition * (carry + approach);
      representative.x = Math.max(minX, Math.min(maxX, x + drift));
      const altitude = origin.y + height * evidence / (evidence + 8);
      const verticalMix = unit((time - transitionMs) / (transitionMs * 2)) * 0.5;
      const heightEstimate = y + (altitude - y) * verticalMix;
      const engaging = heightEstimate + (self.y - heightEstimate) * transition * followWeight / 2;
      // The current elevation of both fighters is increasingly temporary
      // after repeated jumps. Keep this weaker than horizontal mean reversion
      // and never move the estimate outside the reachable vertical span.
      const centerY = (ARENA.height - PLAYER_SIZE) / 2;
      const reversion = (1 - 2 ** (-(time - transitionMs) / (transitionMs * 6))) / 2;
      representative.y = Math.max(minY, Math.min(maxY, engaging + (centerY - engaging) * reversion));
      // An established stop on solid support can last through another
      // attack. Its duration says less about the far end of the forecast.
      // Do not mistake a forced stop or an airborne apex for a chosen hold.
      if (enemy.isGrounded && motion?.direction === 0 && !motion.blocked &&
          !enemy.knockbackVelocityX && !enemy.knockbackVelocityY && primary.phase === 'ground') {
        const hold = transition * strength * runAge / (time + runAge);
        representative.x += (primary.x - representative.x) * hold;
        representative.y += (primary.y - representative.y) * hold;
      } else if (!enemy.isGrounded && primary.phase === 'ground') {
        // Beyond the first fall, the observed altitude is transient. Retain
        // some of the actual landing level when averaging repeat jumps.
        representative.y += (primary.y - representative.y) * verticalMix / 2;
      }
    }
    const reliability = reliabilityAt(time);
    // Trust in learned intent is not the probability of landing within half
    // a body of this particular estimate. Even a cold start has a physical
    // prior. Give diverging paths less mass near the same fixed hit radius.
    const radius = PLAYER_SIZE / 2;
    const locked = Math.max(enemy.rootDuration, enemy.isStunned ? enemy.stunDuration : 0,
      enemy.isFrozen ? enemy.frozenDuration : 0);
    const speed = enemy.rootDuration > 0 ? (character?.speed ?? 0) * 75 : playerMoveSpeed(enemy, world.now);
    const holding = motion?.direction === 0 ? prior * 2 ** (-Math.max(0, time - 100) / duration) : 0;
    const uncertainty = speed * (Math.max(0, time - locked) * Math.sqrt(1 - holding) + age) / 2000 +
      (config?.positionError ?? 0) * time / Math.max(1, horizonMs);
    const variance = radius * radius + uncertainty * uncertainty;
    let concentration = 0;
    for (const point of points) {
      const dx = point.x - representative.x, dy = point.y - representative.y;
      concentration += point.weight * variance / (variance + dx * dx + dy * dy);
    }
    const physical = concentration * radius / Math.sqrt(variance);
    const hits = behavior.hits?.[errorHorizon(time)];
    const evidence = (hits?.samples ?? 0) * strength * 2 ** (-age / 250);
    const hitProbability = unit((physical * 8 + (hits?.rate ?? 0) * evidence) / (8 + evidence));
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

  // Classify actual displacement on the same branches used for contact
  // predictions. A push, a root or the arena edge can override the input.
  function movementProbabilities(timeMs: number) {
    const time = Math.max(0, Math.min(horizonMs, timeMs));
    const mass = [0, 0, 0];
    for (const { path, weight } of distribution()) {
      const dx = readPath(path, time).x - enemy.x;
      const index = !time || Math.abs(dx) < 25 * time / 1000 ? 1 : dx * toward > 0 ? 0 : 2;
      mass[index] += weight;
    }
    return mass;
  }

  let abilityCache: Map<AbilityKind, ReturnType<typeof estimateAbility>> | undefined;
  function estimateAbility(kind: AbilityKind, firstSkill?: readonly number[]) {
    const k = world.knowledge;
    const statusUnknown = k?.effects === 'unknown' || k?.timers === 'unknown';
    const resourceUnknown = k?.mana === 'unknown';
    const cooldownSource = kind === 'attack' ? k?.attack : kind === 'skill' ? k?.skill : 'observed';
    const unknown = statusUnknown || cooldownSource === 'unknown' || kind !== 'attack' && resourceUnknown;
    const character = enemy.character;
    const cost = kind === 'ultimate' ? 100 : character?.skill.manaCost ?? Infinity;
    const cooldown = kind === 'attack' ? enemy.attackCooldownRemaining : kind === 'skill' ? enemy.skillCooldownRemaining : 0;
    // An observed charge expires before processing release on the first
    // tick past the limit. The resulting cooldown exceeds our horizon.
    const chargeLeft = kind === 'skill' && character?.id === 'scientist' && enemy.isChargingSkill &&
      enemy.skillChargeStartTime !== undefined && !statusUnknown
      ? SCIENTIST_OVERCHARGE_MS - (world.now - enemy.skillChargeStartTime) : Infinity;
    const fullAt = chargeLeft - (SCIENTIST_OVERCHARGE_MS - SCIENTIST_FULL_CHARGE_MS);
    function ready(time: number, mana: number) {
      if (time > chargeLeft) return false;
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
    const shieldSkill = kind === 'skill' && character?.id === 'gladiator';
    function recoveryMs(balance: number) {
      if (kind === 'attack') return character?.attackCooldown ?? horizonMs;
      if (shieldSkill) return 0;
      const residual = kind === 'ultimate' ? 0 : Math.max(0, balance - cost);
      const recharge = Math.max(0, cost - residual) / Math.max(regenPerMs, 0.0001);
      return kind === 'skill' ? Math.max(character?.skill.cooldown ?? 0, recharge) : recharge;
    }
    const activation: number[] = [];
    let mana = enemy.mana;
    let survival = 1;
    let unopposed = 1;
    let shield = enemy.isShielding;
    const index = kind === 'attack' ? 6 : kind === 'skill' ? 7 : 8;
    const event = probabilities[index];
    const interval = behavior.sampleIntervalMs ?? 50;
    const opportunities = (behavior.global?.opportunities[index] ?? 0) * strength;
    // The current firing opportunity is transient. As it ages, back off
    // towards a waiting time of two movement intervals, not a constant
    // probability per bin (the learning interval varies with difficulty).
    const typical = 1 - Math.exp(-interval / (2 * transitionMs));
    const support = opportunities / (opportunities + 8);
    const pending = !unknown && (shieldSkill && enemy.isShielding ||
      kind === 'skill' && character?.id === 'scientist' && !enemy.isChargingSkill);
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
      // A charge may be releasable for only part of this bin. The ready
      // probe below still tests a separate input after the entire bin.
      const lastRelease = chargeLeft < end ? Math.floor(chargeLeft / tickMs + 1e-9) * tickMs : end;
      const openMs = Math.max(0, lastRelease - start);
      const p = openMs > 0 ? readyProbability(lastRelease, mana) : 0;
      // The next input will be processed after the next cooldown
      // decrement. A newly legal input cannot be counted as an earlier use.
      const next = end + tickMs;
      const nextMana = shield || enemy.isChargingSkill ? mana : Math.min(enemy.maxMana,
        mana + regenPerMs * tickMs * (enemy.mageUltimateDuration > next ? 1.5 : 1));
      const readyNext = readyProbability(next, nextMana);
      withoutUse.push(readyNext);
      if (earliestReadyMs === null && p === 1) {
        for (let tick = Math.floor(start / tickMs) + 1; tick * tickMs <= end + 1e-7; tick++) {
          const at = Math.min(end, tick * tickMs);
          const balance = oldMana + (mana - oldMana) * ((at - start) / dt);
          if (readyProbability(at, balance) === 1) { earliestReadyMs = at; break; }
        }
      }
      // First-use probabilities describe the path on which no use has yet
      // occurred. Readiness also includes the paths that have spent a charge,
      // including a use inside the interval just completed.
      const carry = support * 2 ** (-(age + start) / (2 * transitionMs));
      const current = kind === 'attack' ? typical + carry * (event - typical) : event;
      // A held shield has to be released to activate again. A charged
      // ability must start charging before a release can be observed.
      const canStart = pending ? 1 - 2 ** (-(start + dt / 2) / transitionMs) : 1;
      let hazard = canStart * (1 - (1 - current) ** (openMs / interval));
      if (lastRelease >= fullAt && openMs > 0) {
        // After full charge, holding gains no more power. Model a release
        // opportunity on reaching full charge and thereafter a waiting
        // time with one movement interval as its half-life. Keep the
        // learned early-release rate, and retain a no-release outcome.
        const exposure = lastRelease - Math.max(start, fullAt);
        const onset = start < fullAt ? dt : 0;
        hazard += (1 - hazard) * (1 - 2 ** (-(exposure + onset) / transitionMs));
      }
      // A first skill can spend the shared reserve before the ultimate
      // becomes legal. Count only paths on which no earlier ultimate
      // consumed that reserve. Release them when the mana can recharge.
      const competing = firstSkill?.[activation.length];
      if (competing && !unknown && character) {
        const debit = character.id === 'gladiator' ? shieldUpkeepMana(character.skill.manaCost, tickMs)
          : character.skill.manaCost;
        const deficit = Math.max(0, cost - Math.max(0, mana - debit));
        if (deficit > 0) spent.push({ until: end + deficit / Math.max(regenPerMs, 0.0001), probability: unopposed * competing });
      }
      unopposed *= 1 - p * hazard;
      let blocked = 0, cooling = 0;
      for (const use of spent) {
        if (use.until > end) blocked += use.probability;
        if (use.until > next) cooling += use.probability;
      }
      const available = firstSkill ? Math.min(survival, unit(1 - blocked)) : survival;
      const mass = available * p * hazard;
      activation.push(mass);
      survival -= mass;
      if (unknown) {
        readiness.push(p);
        continue;
      }
      const used = p * unit(1 - blocked) * hazard;
      const recovery = recoveryMs(mana);
      if (used && end + recovery > next) {
        spent.push({ until: end + recovery, probability: used });
        cooling += used;
      }
      readiness.push(readyNext * unit(1 - cooling));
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
    if (kind === 'ultimate' && !abilityCache.has('skill')) abilityCache.set('skill', estimateAbility('skill'));
    const spending = kind === 'ultimate' ? abilityCache.get('skill') : undefined;
    const result = estimateAbility(kind, spending?.evidence === 'unknown' ? undefined : spending?.activationProbability);
    abilityCache.set(kind, result);
    return result;
  }
  // Interpolation can materialize one more tick than the preset permits.
  // It must never turn a later contact into a reported landing.
  const permittedLanding = (ms: number | null) => ms !== null && ms <= horizonMs + 1e-7 ? ms : null;
  const landing = new LandingPrediction(() => {
    primaryPath().advanceTo(Math.floor(horizonMs / tickMs + 1e-7));
    return permittedLanding(primaryPath().landing());
  });
  return Object.assign(landing, { horizonMs, observedAt: world.now, hasMotionEvidence: confidence > 0, at, aimAt, ability, probabilities, movementProbabilities,
    landingDistribution() {
      // A path with no landing in the permitted horizon is a separate outcome.
      return distribution().map(({ path, weight }) => {
        const result = path.sample(Math.floor(horizonMs / tickMs + 1e-7));
        return { atMs: permittedLanding(result.landing()), weight };
      });
    },
  });
}

export type OpponentForecast = ReturnType<typeof createOpponentForecast>;
