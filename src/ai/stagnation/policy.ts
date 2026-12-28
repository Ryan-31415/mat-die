import { PLAYER_SIZE, type Player } from '@/types/game';
import type { AIParameters, AITraits } from '@/types/ai';
import type { AIFrame } from '@/ai/observation/world';
import type { OpponentModel } from '@/ai/difficulty/learning';
import { contactSnapshot, observeDamage } from './contact';
import type { FailureSample } from './failure';
import type { AIMemory, Strategy } from '@/ai/difficulty/state';
import { hazardRisk, isMelee, navigationGoal, support, type Point } from '@/ai/navigation/navigation';
import { CONFIRM_MS, DEEP_MS, SAMPLE_MS, type StagnationMemory, type StagnationSample } from './types';

export function observeStagnation(frame: AIFrame, player: Player, opponent: Player, parameters: AIParameters, trace?: import('@/ai/decision/trace').DecisionTrace): StagnationSample {
  const { now, roundTimeRemaining } = frame.world;
  const timed = roundTimeRemaining < 999;
  const enemyHealth = parameters.information.health ? opponent.health : undefined;
  const leading = timed && enemyHealth !== undefined && player.health / player.maxHealth - enemyHealth / opponent.maxHealth > 0.01;
  const imminent = player.attackCooldownRemaining > 0 && player.attackCooldownRemaining <= 350;
  const ownThreat = player.isAttacking || player.isUsingSkill || player.isUsingUltimate ||
    frame.paths.some(p => p.projectile.ownerId === player.id) || frame.hitboxes.some(h => h.ownerId === player.id) ||
    frame.zones.some(z => z.ownerId === player.id);
  const enemyThreat = opponent.isAttacking || opponent.isUsingSkill || opponent.isUsingUltimate ||
    frame.paths.some(p => p.projectile.ownerId === opponent.id) || frame.hitboxes.some(h => h.ownerId === opponent.id) ||
    frame.zones.some(z => z.ownerId === opponent.id);
  trace?.('goal', { stage: 'wait-context', leadAtTimeout: leading && roundTimeRemaining <= 12,
    imminentCooldownUnderThreat: imminent && enemyThreat, recoveryWhileLeading: player.regenDuration > 0 && player.health < player.maxHealth && leading,
    enemyInvulnerable: opponent.isInvulnerable, charging: player.isChargingSkill, flying: player.isFlying });
  const waiting = player.isFrozen || player.isStunned || player.rootDuration > 0 ||
    player.isChargingSkill || player.isFlying || opponent.isInvulnerable ||
    (leading && roundTimeRemaining <= 12) || (imminent && enemyThreat) ||
    (player.regenDuration > 0 && player.health < player.maxHealth && leading);
  return { now, x: player.x, y: player.y, enemyX: opponent.x, enemyY: opponent.y,
    health: player.health, enemyHealth, ownThreat, enemyThreat,
    distance: Math.hypot(player.x - opponent.x, player.y - opponent.y), waiting };
}

// predictOpponent clamps a past jump time to zero. Only reconsider that assumption
// after multiple grounded observations. The learned model itself stays intact.
function overdueJump(model: OpponentModel, now: number, self: Player, enemy: Player) {
  return self.isGrounded && enemy.isGrounded && Math.abs(self.y - enemy.y) < PLAYER_SIZE &&
    model.jumpCadenceCount >= 3 && model.lastJumpAt !== undefined && model.jumpInterval > 0 &&
    now - model.lastJumpAt - model.jumpInterval >= 2 * SAMPLE_MS;
}

export function observeFailure(frame: AIFrame, player: Player, opponent: Player, model: OpponentModel,
  previous: AIMemory | undefined, stagnation: StagnationMemory, strategy: Strategy, protectedGoal: boolean, allowMelee = true, exactZones = true): FailureSample {
  const { now, platforms } = frame.world;
  const observation = stagnation.last;
  const constrained = player.isFrozen || player.isStunned || player.rootDuration > 0 ||
    player.isFlying || player.isDashing || player.isEvading || player.isHacked ||
    Math.abs(player.knockbackVelocityX) > 1 || Math.abs(player.knockbackVelocityY) > 1;
  const prior = previous?.tacticalFailure?.last.world;
  const damage = observeDamage(frame.world, prior, player, allowMelee, exactZones);
  const enemyDamage = observation.enemyHealth === undefined ? undefined : observeDamage(frame.world, prior, opponent, allowMelee, exactZones);
  const exposed = frame.zones.some(z => z.ownerId !== player.id && hazardRisk(player, z) > 0) ||
    frame.world.lightningStrikes.some(s => !s.struck && Math.abs(player.x - s.x) < 80);
  return {
    now, x: player.x, y: player.y, distance: observation.distance,
    platform: player.isGrounded ? support(player, platforms)?.id : undefined,
    health: player.health / player.maxHealth,
    enemyHealth: observation.enemyHealth === undefined ? undefined : observation.enemyHealth / opponent.maxHealth,
    mana: player.mana,
    cooldown: player.attackCooldownRemaining,
    strategy,
    waiting: observation.waiting || protectedGoal ||
      (strategy === 'kite' && player.mana < player.character!.skill.manaCost &&
        player.mana > (previous?.tacticalFailure?.last.mana ?? player.mana)),
    constrained,
    exposed: exposed || observation.enemyThreat,
    world: contactSnapshot(frame.world), damage, enemyDamage, ongoingDamage: player.isPoisoned || player.isBurning,
    ownAttack: player.isAttacking || player.attackCooldownRemaining > (previous?.tacticalFailure?.last.cooldown ?? Infinity),
    ownPayload: observation.ownThreat || previous?.tacticalFailure?.last.ownAttack === true,
    enemyControlled: opponent.isFrozen || opponent.isStunned || opponent.rootDuration > 0,
    opportunity: previous?.attackOpportunity === true && player.attackCooldownRemaining <= frame.world.deltaTime,
    overdueJump: !isMelee(player.character!.id) && overdueJump(model, now, player, opponent),
    outOfRange: observation.distance > player.character!.attackRange + PLAYER_SIZE / 2,
    stationary: stagnation.kind === 'static' && player.isGrounded && opponent.isGrounded,
    contactAt: stagnation.lastContactAt,
  };
}

export function stagnationPressure(memory: StagnationMemory | undefined, frame: AIFrame, player: Player,
  parameters: AIParameters, traits: AITraits): number {
  if (!memory || memory.ageMs < CONFIRM_MS || memory.last.waiting || traits.aggression <= 0) return 0;
  const remaining = frame.world.roundTimeRemaining;
  const enemy = memory.last.enemyHealth;
  const timed = remaining < 999;
  const opponent = frame.world.players.find(p => p.id !== player.id);
  const lead = timed && enemy !== undefined && opponent ? 100 * (player.health / player.maxHealth - enemy / opponent.maxHealth) : 0;
  // A clear timed lead is a valid reason not to initiate a risky encounter.
  if (lead > 1 && remaining <= 12) return 0;
  const need = !timed || enemy === undefined || Math.abs(lead) <= 1 ? 0.7
    : lead < 0 ? 0.75 + 0.25 * Math.max(0, 1 - remaining / 30) : 0.18;
  const severity = Math.min(1, 0.35 + 0.65 * (memory.ageMs - CONFIRM_MS) / (DEEP_MS - CONFIRM_MS));
  return Math.min(1, need * severity * (0.4 + 0.6 * parameters.character / 100) * traits.aggression);
}

/** Reuse the existing path planner. Do not bypass defensive, recovery,
 * flanking, spacing or special movement windows. No extra RNG or forecasts. */
export function stagnationGoal(memory: StagnationMemory, pressure: number, frame: AIFrame, player: Player,
  opponent: Player, goal: Point, preferred: number, strategy: Strategy, ninjaSpacing: boolean, protectedGoal = false): Point | undefined {
  const now = frame.world.now;
  if (pressure < 0.2 || strategy === 'escape' || strategy === 'recover' || strategy === 'flank' ||
      protectedGoal || ninjaSpacing || player.isChargingSkill || player.isFlying || player.isDashing || player.isEvading ||
      player.isFrozen || player.isStunned || player.rootDuration > 0 || opponent.isInvulnerable) {
    memory.target = undefined; memory.targetUntil = undefined;
    return undefined;
  }
  const safe = (point: Point) => !frame.zones.some(z => z.ownerId !== player.id && hazardRisk(point, z) > 0) &&
    !frame.world.lightningStrikes.some(s => !s.struck && Math.abs(point.x - s.x) < 80);
  if (safe(player) && memory.target && now < (memory.targetUntil ?? 0) && safe(memory.target) &&
      Math.abs(memory.target.x - opponent.x) <= Math.max(300, preferred + 100)) return memory.target;
  memory.target = undefined; memory.targetUntil = undefined;
  if (now < (memory.retryAt ?? 0)) return undefined;
  if (!safe(player)) return undefined;
  const range = player.character!.attackRange;
  // Ranged attack ranges may exceed the preferred spacing. Never make
  // the spacing larger just because the nominal attack range is long.
  const proposal = memory.proposals ?? 0;
  memory.proposals = proposal + 1;
  const spacing = Math.min(preferred * 0.9, Math.max(Math.min(45, range * 0.45),
    preferred * (proposal % 2 ? 0.55 : 0.75)));
  const viable = (point: Point) => safe(point) &&
    Math.hypot(point.x - goal.x, point.y - goal.y) >= 12 &&
    Math.hypot(point.x - player.x, point.y - player.y) >= 12;
  let candidate = navigationGoal(player, opponent, frame, spacing);
  // A ledge can clamp both spacing goals to the same edge. Try a short approach
  // so turning to attack isn't evaluated as running off the opposite edge.
  if (!viable(candidate) && memory.kind === 'static' && player.attackCooldownRemaining <= 0) {
    const dx = opponent.x - player.x;
    const ledge = support(player, frame.world.platforms);
    if (ledge && ledge === support(opponent, frame.world.platforms) &&
        (Math.abs(dx) > range || player.facingRight !== (dx > 0))) {
      candidate = navigationGoal(player, opponent, frame, Math.max(0, Math.abs(dx) - PLAYER_SIZE));
    }
  }
  if (!viable(candidate) && Math.abs(player.y - opponent.y) >= 65) {
    const oldPlatform = support(goal, frame.world.platforms)?.id;
    if (oldPlatform) candidate = navigationGoal(player, opponent, frame, spacing, oldPlatform);
  }
  if (!viable(candidate)) { memory.retryAt = now + 600; return undefined; }
  memory.target = candidate; memory.targetUntil = now + 600; memory.targetAttempted = false;
  memory.pendingAttempt = undefined;
  memory.retryAt = now + 2000;
  return candidate;
}

/** Compare fully coupled decisions rather than only the score bonus. */
export function canAdoptStagnationPlan(baselineRisk: number, alternativeRisk: number): boolean {
  return Number.isFinite(baselineRisk) && Number.isFinite(alternativeRisk) &&
    baselineRisk < 35 && alternativeRisk < 35 && alternativeRisk <= baselineRisk + 5;
}

/** Only bounded, low-risk preference changes. Hard combat rules and danger
 * scores still apply; an idle input is never replaced directly. */
export function stagnationScore(pressure: number, risk: number, start: Point, end: Point, goal: Point): number {
  if (!pressure || risk >= 35) return 0;
  const gain = Math.hypot(start.x - goal.x, start.y - goal.y) - Math.hypot(end.x - goal.x, end.y - goal.y);
  return -pressure * Math.max(-8, Math.min(8, gain / 8)) * (1 - risk / 35);
}
