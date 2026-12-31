import { ARENA,PLAYER_SIZE,type CharacterType,type Player } from '@/types/game';
import { GRAVITY,JUMP_FORCE,type Platform } from '@/types/platform';
import { hazardProperties,type HazardZone } from '@/types/projectile';
import { basicMeleeGeometry,clampPlayerX,FLOOR_Y,playerMoveSpeed,shieldFacesX } from '@/types/combatPhysics';
import { overlapsPlayer,hazardOverlapsPlayer,type AIFrame } from '@/ai/observation/world';
import { createAIMemory,type AIMemory,type Strategy } from '@/ai/difficulty/state';
import type { TacticalAdaptation } from '@/ai/navigation/tacticalAdaptation';
import { matchupTactics,opponentLineRisk } from '@/ai/navigation/matchup';
import { combatStrategyValue, smoothValue } from '@/ai/decision/strategyValue';
import { NEUTRAL_AI_TRAITS,type AITraits } from '@/types/ai';

export interface Point { x: number; y: number }
export const isMelee = (id: CharacterType) => id === 'gladiator' || id === 'ninja' || id === 'reaper';
export const support = (point: Point, platforms: readonly Platform[]) => platforms.find(p =>
  Math.abs(point.y + PLAYER_SIZE - p.y) < 12 && point.x + PLAYER_SIZE > p.x && point.x < p.x + p.width);
export function hazardRisk(point: Point, zone: HazardZone) {
  if (zone.type === 'tesla-coil') {
    const distance = Math.hypot(point.x + PLAYER_SIZE / 2 - zone.x - zone.width / 2, point.y + PLAYER_SIZE / 2 - zone.y - zone.height / 2);
    const defaults = hazardProperties('tesla-coil');
    const nearExplosion = (zone.health ?? defaults.health) < (zone.maxHealth ?? defaults.maxHealth) * 0.08;
    return distance < (nearExplosion ? 165 : zone.attackRange ?? defaults.attackRange) + 12 ? nearExplosion ? 320 : 180 : 0;
  }
  if (!hazardOverlapsPlayer(point, zone, 8)) return 0;
  return zone.isNapalm ? Math.max(120, zone.damage * 1000 / zone.tickRate * 12) : zone.type === 'packet-block-zone' ? 65 : zone.type === 'bear-trap' ? 180 : zone.type === 'blizzard' ? 160 : 120;
}

// Geometry is immutable for a map. Cache minimum speeds, not character reachability.
const graphCache = new WeakMap<readonly Platform[], Map<string, { platform: Platform; minimumSpeed: number }[]>>();
function minimumSpeed(from: Point, to: Platform) {
  const discriminant = JUMP_FORCE * JUMP_FORCE - 2 * GRAVITY * (from.y + PLAYER_SIZE - to.y);
  if (discriminant < 0) return Infinity;
  const flightTime = (-JUMP_FORCE + Math.sqrt(discriminant)) / GRAVITY;
  const gap = Math.max(to.x + 8 - from.x - PLAYER_SIZE, from.x - (to.x + to.width - 8), 0);
  return gap / (flightTime * 0.9);
}
function graph(platforms: readonly Platform[]) {
  let result = graphCache.get(platforms);
  if (!result) {
    result = new Map(platforms.map(from => [from.id, platforms.filter(to => to !== from).map(platform => ({
      platform, minimumSpeed: minimumSpeed({ x: from.x + from.width / 2 - PLAYER_SIZE / 2, y: from.y - PLAYER_SIZE }, platform),
    }))]));
    graphCache.set(platforms, result);
  }
  return result;
}

const atSpacing = (distance: number, preferred: number) => Math.abs(distance - preferred) < 20;

export function navigationGoal(player: Player, target: Point, frame: AIFrame, preferred: number, avoid?: string): Point {
  const { platforms, mapId, now } = frame.world;
  const safe = platforms.filter(p => mapId !== 'volcano' || p.id !== 'ground');
  const current = support(player, safe), destination = support(target, safe);
  const dx = target.x - player.x;
  const basic = { x: atSpacing(Math.abs(dx), preferred) ? player.x : clampPlayerX(target.x - (dx >= 0 ? 1 : -1) * preferred), y: target.y };
  if (player.isFlying && player.invulnerableDuration > 900) return { ...target };
  if (current && mapId === 'volcano' && target.y + PLAYER_SIZE >= 470) return { x: current.x + current.width / 2 - PLAYER_SIZE / 2, y: current.y - PLAYER_SIZE };
  if (current && destination?.id === current.id && Math.abs(player.y - target.y) < 65) {
    // A spacing goal must remain on this ledge, not on imaginary ground beside it.
    return { x: Math.max(current.x + 4, Math.min(current.x + current.width - PLAYER_SIZE - 4, basic.x)), y: basic.y };
  }
  if (Math.abs(player.y - target.y) < 65 && mapId !== 'volcano') return basic;
  const speed = playerMoveSpeed(player, now);
  const queue: { platform: Platform; first: Platform; cost: number }[] = [];
  const visited = new Set<string>(current ? [current.id] : []);
  for (const p of safe) {
    if (!visited.has(p.id) && p.id !== avoid && minimumSpeed(player, p) <= speed) {
      queue.push({ platform: p, first: p, cost: 0 }); visited.add(p.id);
    }
  }
  let best: Platform | undefined, score = Infinity;
  const geometry = graph(platforms);
  for (let i = 0; i < queue.length; i++) {
    const { platform, first, cost } = queue[i];
    const center = { x: platform.x + platform.width / 2 - PLAYER_SIZE / 2, y: platform.y - PLAYER_SIZE };
    const risk = frame.zones.reduce((sum, z) => sum + (z.ownerId !== player.id ? hazardRisk(center, z) : 0), 0);
    const distance = Math.abs(center.y - target.y) * 2 + Math.abs(center.x - target.x) * 0.2 + cost + risk;
    if (distance < score) { score = distance; best = first; }
    if (platform.id === destination?.id && !risk) { best = first; break; }
    for (const edge of geometry.get(platform.id) ?? []) {
      if (!visited.has(edge.platform.id) && edge.platform.id !== avoid && (mapId !== 'volcano' || edge.platform.id !== 'ground') && edge.minimumSpeed <= speed) {
        visited.add(edge.platform.id); queue.push({ platform: edge.platform, first, cost: cost + 8 + risk * 0.1 });
      }
    }
  }
  if (best) return { x: best.x + best.width / 2 - PLAYER_SIZE / 2, y: best.y - PLAYER_SIZE };
  if (mapId === 'volcano' && safe.length) {
    // Lava's bounce can reach a nearby low platform even with no grounded jump.
    const nearest = safe.reduce((a, b) => Math.abs(a.x + a.width / 2 - player.x) + Math.abs(a.y - player.y) < Math.abs(b.x + b.width / 2 - player.x) + Math.abs(b.y - player.y) ? a : b);
    return { x: nearest.x + nearest.width / 2 - PLAYER_SIZE / 2, y: nearest.y - PLAYER_SIZE };
  }
  return basic;
}

function zoneGoal(player: Player, zone: { x: number; y: number; width: number; height: number }, frame: AIFrame): Point | undefined {
  const surfaces = frame.world.platforms.filter(p => (frame.world.mapId !== 'volcano' || p.id !== 'ground') &&
    p.y > zone.y && p.y - PLAYER_SIZE < zone.y + zone.height && p.x < zone.x + zone.width && p.x + p.width > zone.x);
  if (!surfaces.length) return undefined;
  const platform = surfaces.reduce((a, b) => Math.abs(a.y - player.y - PLAYER_SIZE) < Math.abs(b.y - player.y - PLAYER_SIZE) ? a : b);
  return { x: clampPlayerX(Math.max(platform.x, Math.min(platform.x + platform.width - PLAYER_SIZE, zone.x + zone.width / 2 - PLAYER_SIZE / 2))), y: platform.y - PLAYER_SIZE };
}

export function selectGoal(player: Player, opponent: Player, frame: AIFrame, previous?: AIMemory, characterWeight = 1, traits: AITraits = NEUTRAL_AI_TRAITS, tactical?: TacticalAdaptation, trace?: import('@/ai/decision/trace').DecisionTrace,
  situation = combatStrategyValue(frame.world, player, opponent), stationaryStandoff = false) {
  const { now, mapId } = frame.world;
  const memory = { ...(previous ?? createAIMemory(player, now)) };
  memory.tacticalAdaptation = tactical ? { ...tactical } : undefined;
  const character = player.character!;
  const { hold, urgency, ready, danger: contactDanger, needMana } = situation;
  const low = situation.low * traits.recovery;
  const winningClock = hold >= 0.5;
  const geometry = basicMeleeGeometry({ ...player, facingRight: opponent.x >= player.x });
  // A conservative one-hit finish can be safer than giving a recovering enemy
  // another turn. Ignore positive mark/freeze/overtime bonuses; allow for HUD
  // health rounding and the enemy's known regeneration before contact.
  const damageFloor = character.attackDamage * Math.min(1, Math.max(0, 1 + player.damageBoost)) * Math.max(0, 1 - opponent.damageReduction);
  const healthCeiling = opponent.health + 1 + (opponent.regenDuration > 0 ? Math.max(0, opponent.healthRegen) : 0) * frame.world.deltaTime / 1000;
  const selfSupport = mapId === 'volcano' ? support(player, frame.world.platforms) : undefined;
  const enemySupport = mapId === 'volcano' ? support(opponent, frame.world.platforms) : undefined;
  const finishWindow = characterWeight >= 0.5 && traits.aggression > 0 && geometry &&
    (mapId !== 'volcano' || (selfSupport && selfSupport.id !== 'ground' && enemySupport && enemySupport.id !== 'ground')) &&
    player.attackCooldownRemaining <= frame.world.deltaTime && !player.isStunned && !player.isFrozen &&
    !opponent.isInvulnerable && !opponent.isEvading && !opponent.dodgesRemaining && !opponent.isChargingSkill &&
    damageFloor >= healthCeiling && overlapsPlayer(opponent, geometry) && !shieldFacesX(opponent, geometry.sourceX) &&
    opponent.attackCooldownRemaining > geometry.duration + frame.world.deltaTime &&
    (opponent.skillCooldownRemaining > geometry.duration + frame.world.deltaTime || opponent.mana < opponent.character!.skill.manaCost) &&
    opponent.mana < opponent.character!.ultimate.manaCost &&
    !frame.paths.some(path => path.projectile.ownerId !== player.id) && !frame.hitboxes.some(hitbox => hitbox.ownerId !== player.id) &&
    !frame.zones.some(zone => zone.ownerId !== player.id) && !frame.world.lightningStrikes.some(strike => !strike.struck);
  const melee = isMelee(character.id);
  // If neither side can connect, approach a safe staging distance. Retain
  // recovery and a winning clock even when the opposing attack is far away.
  const gap = Math.abs(player.x - opponent.x);
  const reach = Math.max(character.attackRange, opponent.character!.attackRange);
  const canStage = melee && isMelee(opponent.character!.id) && !player.rootDuration &&
    !player.isStunned && !player.isFrozen && !needMana && !hold &&
    player.attackCooldownRemaining <= frame.world.deltaTime;
  const detached = canStage ? smoothValue(gap, reach, reach + PLAYER_SIZE * 2) : 0;
  const offense = 0.43 + ready * 0.22 * traits.aggression + urgency * 0.45;
  const defense = hold * 0.84 + low * (0.76 + contactDanger * 0.25) * traits.defense * (1 - detached) + needMana * 0.14;
  const favorDistance = defense + (previous?.strategy === 'kite' ? 0.03 : 0) > offense;
  const distance = Math.hypot(player.x - opponent.x, player.y - opponent.y);
  let strategy: Strategy = (favorDistance && !finishWindow) || opponent.isInvulnerable ? 'kite'
    : distance < character.attackRange + (previous?.strategy === 'pressure' ? 12 : 0) ? 'pressure' : 'approach';
  trace?.('goal', { stage: 'initial', strategy, offense, defense, detached, hold, urgency, ready, contactDanger, low, finishWindow });
  const spacing = Math.max(0, Math.min(1, low * (0.2 + 0.8 * contactDanger) + hold - urgency * 0.4));
  // Leave a movement margin for uncertain target forecasts while injured.
  // Never inflate spacing when a timeout requires closing the gap.
  const uncertainty = frame.forecasts?.opponent.positionError ?? 0;
  const caution = low * (1 - urgency) * smoothValue(uncertainty, 0, 1);
  const genericPreferred = melee ? character.attackRange * 0.65 : 270 + 70 * Math.max(spacing, caution);
  let preferred = genericPreferred;
  if (character.id === 'hunter') preferred = (player.hunterFocusedDuration > 0 ? 240 : 180) + 70 * spacing;
  if (character.id === 'rocketeer') preferred = 300 + 60 * spacing;
  if (strategy === 'kite') {
    const recoveryMs = Math.max(0, player.attackCooldownRemaining - opponent.attackCooldownRemaining);
    const buffer = PLAYER_SIZE + playerMoveSpeed(player, now) * Math.min(0.5, recoveryMs / 1000);
    preferred = melee && isMelee(opponent.character!.id) && !opponent.isInvulnerable && !hold
      ? Math.max(preferred, opponent.character!.attackRange + buffer) : Math.max(330, preferred);
  }
  const disabledFor = Math.max(opponent.frozenDuration, opponent.rootDuration, opponent.stunDuration);
  const approachMs = Math.max(0, distance - character.attackRange) * 1000 / Math.max(1, playerMoveSpeed(player, now));
  const opening = smoothValue(disabledFor - Math.max(approachMs, player.attackCooldownRemaining), 0, 500);
  preferred *= 1 - opening * 0.2;
  if (opening > 0.6 && hold < 0.5) strategy = 'pressure';
  if (character.id === 'ice-mage' && !opponent.isInvulnerable) {
    const freezeOpening = smoothValue(opponent.freezeGauge, 1, 4) * ready;
    preferred += (210 - preferred) * freezeOpening;
  }
  const matchup = matchupTactics(player, opponent, frame, preferred, strategy);
  preferred = characterWeight === 1 ? matchup.preferred : genericPreferred + (matchup.preferred - genericPreferred) * characterWeight;
  if (characterWeight >= 0.5) {
    if (trace && strategy !== matchup.strategy) trace('goal', { stage: 'matchup', strategy: matchup.strategy });
    strategy = matchup.strategy;
  }
  preferred *= traits.spacing;
  const enemyMelee = basicMeleeGeometry(opponent);
  const recoverySpacing = characterWeight >= 0.5 && traits.defense > 0 && isMelee(character.id) && enemyMelee &&
    player.attackCooldownRemaining > Math.max(opponent.attackCooldownRemaining,
      opponent.isStunned ? opponent.stunDuration : 0, opponent.isFrozen ? opponent.frozenDuration : 0) + frame.world.deltaTime;
  const needsDamageSoon = urgency > 0.24;
  // Deliberate counter timing is an advanced character tactic. Ordinary
  // spacing stays active at lower character proficiency.
  const canBait = character.id === 'ninja' && !!enemyMelee && characterWeight >= 0.75 && traits.defense > 0 &&
    (strategy === 'approach' || strategy === 'pressure') && !needsDamageSoon && !finishWindow &&
    Math.abs(player.y - opponent.y) < PLAYER_SIZE &&
    (opponent.dodgesRemaining > 0 || opponent.attackCooldownRemaining <= player.attackCooldownRemaining + frame.world.deltaTime) &&
    !opponent.isStunned && !opponent.isFrozen;
  let ninjaSpacing = false;
  if (enemyMelee && (canBait || recoverySpacing)) {
    const enemyReach = Math.max(opponent.x + PLAYER_SIZE - enemyMelee.x, enemyMelee.x + enemyMelee.width - opponent.x);
    const step = playerMoveSpeed(player, now) * frame.world.deltaTime / 1000;
    const baitSpacing = enemyReach + step + PLAYER_SIZE * 0.5;
    // A fractional step can leave us outside the trigger while navigation
    // already considers the spacing reached. Time the same wait in that gap.
    const settled = stationaryStandoff && !recoverySpacing && !winningClock && player.isGrounded && opponent.isGrounded &&
      atSpacing(gap, Math.max(preferred, baitSpacing));
    if (canBait && (gap <= enemyReach + PLAYER_SIZE || settled)) memory.ninjaBaitSince ??= now;
    else delete memory.ninjaBaitSince;
    // If the opponent holds position, resume walking pressure after the brief wait.
    ninjaSpacing = canBait && (opponent.dodgesRemaining > 0 || now - (memory.ninjaBaitSince ?? now) < 450);
    if (recoverySpacing || ninjaSpacing) {
      preferred = Math.max(preferred, ninjaSpacing ? baitSpacing : enemyReach + step);
    }
  } else if (memory.ninjaBaitSince !== undefined) {
    delete memory.ninjaBaitSince;
  }
  let target: Point = matchup.flank && characterWeight >= 0.5 ? matchup.flank : opponent;
  let direct = false;
  const zoneRisk = (p: Point) => frame.zones.reduce((r, z) => r + (z.ownerId !== player.id ? hazardRisk(p, z) : 0), 0);
  if (traits.recovery > 0 && Math.max(low, needMana) > 0.4 + urgency * 0.4) {
    const recovery = frame.souls.map(zone => ({ zone, goal: zoneGoal(player, zone, frame) }))
      .filter(({ zone, goal }) => goal && zoneRisk(goal) < 60 &&
        now + 1000 * Math.hypot(goal.x - player.x, goal.y - player.y) / Math.max(1, playerMoveSpeed(player, now))
          + frame.world.deltaTime - zone.createdAt < zone.duration)
      .sort((a, b) => Math.hypot(a.goal!.x - player.x, a.goal!.y - player.y) - Math.hypot(b.goal!.x - player.x, b.goal!.y - player.y))[0];
    if (recovery?.goal && !(opponent.isInvulnerable && Math.hypot(recovery.goal.x - opponent.x, recovery.goal.y - opponent.y) < 150)) {
      trace?.('goal', { stage: 'reachable-recovery', strategy: 'recover' });
      strategy = 'recover'; target = recovery.goal; preferred = 0;
    }
  }
  if (characterWeight >= 0.5 && character.id === 'hacker' && strategy !== 'recover' && strategy !== 'flank') {
    const own = frame.zones.find(z => z.type === 'packet-block-zone' && z.ownerId === player.id && now + 400 - z.createdAt < z.duration);
    const position = own && zoneGoal(player, own, frame);
    if (position && zoneRisk(position) < 60 && Math.abs(position.y - opponent.y) < 80 && Math.abs(position.x - opponent.x) < character.attackRange) {
      target = position; preferred = 0;
    }
  }
  // Reaper bat contact and recovery are scored against each actual movement candidate.
  if (player.isFlying && player.invulnerableDuration <= 900) {
    const platforms = frame.world.platforms.filter(p => mapId !== 'volcano' || p.id !== 'ground');
    const p = platforms.reduce((a, b) => Math.hypot(a.x + a.width / 2 - player.x, a.y - PLAYER_SIZE - player.y) < Math.hypot(b.x + b.width / 2 - player.x, b.y - PLAYER_SIZE - player.y) ? a : b);
    target = { x: p.x + p.width / 2 - PLAYER_SIZE / 2, y: p.y - PLAYER_SIZE }; preferred = 0; direct = true;
  }
  // A clipped ranged spacing goal can pin the AI against a wall forever.
  // Cross toward free space when retreat room is exhausted, even if it can still shoot.
  if (!isMelee(character.id) && !player.isFlying && strategy !== 'recover' &&
      (player.x < ARENA.padding + 45 || player.x > ARENA.width - ARENA.padding - PLAYER_SIZE - 45) &&
      Math.abs(player.x - opponent.x) < preferred + 60 && now >= memory.escapeUntil) {
    memory.escapeUntil = now + 650;
    memory.goal = navigationGoal(player, { x: clampPlayerX(player.x + (player.x < ARENA.width / 2 ? 220 : -220)), y: player.y }, frame, 0);
  }
  const danger = zoneRisk(player) > 0 || frame.world.lightningStrikes.some(s => !s.struck && now - s.warningStart > 800 && Math.abs(player.x + PLAYER_SIZE / 2 - s.x) < 60);
  const escapeDanger = memory.goal && (zoneRisk(memory.goal) > 0 || frame.world.lightningStrikes.some(s => !s.struck &&
    now - s.warningStart > 800 && Math.abs(memory.goal!.x + PLAYER_SIZE / 2 - s.x) < 60));
  if (escapeDanger) { memory.escapeUntil = now; memory.goalUntil = 0; }
  // The tactical destination survives a jump and small enemy height changes.
  // It is not a commitment to an input: ordinary risk evaluation remains active.
  let tacticalGoal: Point | undefined;
  const adaptation = memory.tacticalAdaptation;
  if (adaptation?.mode && now < adaptation.holdUntil && now >= memory.escapeUntil &&
      target === opponent && !danger && !direct && !isMelee(character.id) &&
      strategy === 'pressure' && !needsDamageSoon && !finishWindow && !player.rootDuration &&
      !player.isFlying && Math.abs(player.x - opponent.x) >= 180) {
    const { platforms } = frame.world;
    const current = support(player, platforms);
    const eligiblePlatform = (p: Platform) => p.id !== memory.failedPlatform &&
      (mapId !== 'volcano' || p.id !== 'ground') && p.width >= PLAYER_SIZE + 8;
    const safePosition = (p: Point) => Math.abs(p.x - opponent.x) >= 120 &&
      Math.abs(p.x - opponent.x) <= character.attackRange &&
      Math.abs(p.y - opponent.y) <= 160 && zoneRisk(p) === 0 &&
      !frame.world.lightningStrikes.some(s => !s.struck && Math.abs(s.x - p.x - PLAYER_SIZE / 2) < 60);
    const cached = adaptation.position;
    if (cached && platforms.some(p => p.id === cached.platformId && eligiblePlatform(p) &&
      cached.x >= p.x && cached.x + PLAYER_SIZE <= p.x + p.width && cached.y === p.y - PLAYER_SIZE) &&
      safePosition(cached)) {
      tacticalGoal = cached;
    } else {
      delete adaptation.position;
      if (current) {
        const side = Math.sign(player.x - opponent.x) || 1;
        const spacing = adaptation.mode === 'reposition' ? Math.min(character.attackRange * 0.8, preferred + 90) : preferred;
        let lowest = Infinity;
        // Use the existing navigation reachability test. Only immediate
        // neighbors are considered, not arbitrary/unreachable firing positions.
        for (const platform of platforms) {
          if (!eligiblePlatform(platform) || platform !== current &&
              (adaptation.mode !== 'reposition' || minimumSpeed(player, platform) > playerMoveSpeed(player, now))) continue;
          const x = clampPlayerX(Math.max(platform.x + 4,
            Math.min(platform.x + platform.width - PLAYER_SIZE - 4, opponent.x + side * spacing)));
          const candidate = { x, y: platform.y - PLAYER_SIZE, platformId: platform.id };
          if (!safePosition(candidate) || Math.sign(candidate.x - opponent.x) !== side) continue;
          const change = Math.abs(candidate.y - player.y);
          // This long-range goal heuristic is intentionally separate from the
          // actual projectile opportunity evaluated for short-horizon actions.
          const score = Math.abs(Math.abs(candidate.x - opponent.x) - spacing) * 0.5 +
            Math.hypot(candidate.x - player.x, candidate.y - player.y) * 0.22 +
            Math.abs(candidate.y - opponent.y) * 0.10 +
            opponentLineRisk(opponent, candidate, opponent, 0, now) -
            (adaptation.mode === 'reposition' && change >= PLAYER_SIZE ? 35 : 0);
          if (score < lowest) { lowest = score; adaptation.position = candidate; }
        }
        tacticalGoal = adaptation.position;
      }
    }
    // Follow the established pathfinder until the destination's ledge is
    // reached. Once there, keep the exact supported position, not enemy y.
    if (tacticalGoal && current?.id !== adaptation.position?.platformId)
      tacticalGoal = navigationGoal(player, tacticalGoal, frame, 0, memory.failedPlatform);
  } else if (adaptation) {
    delete adaptation.position;
  }
  const signature = `${frame.signature}:${strategy}:${tacticalGoal ? Math.round(tacticalGoal.x / 50) : Math.round(target.x / 50)}:${tacticalGoal ? 'independent:' + adaptation?.mode + ':' + adaptation?.position?.platformId + ':' + tacticalGoal.y : Math.round(target.y / 40)}:${support(player, frame.world.platforms)?.id}:${player.isFlying}:${player.rootDuration > 0}:${player.isSlowed}:${player.freezeGauge}:${opponent.isShielding}:${opponent.facingRight}:${opponent.isChargingSkill}:${opponent.archerBurstRemaining > 0}:${opponent.napalmDuration > 0}:${!!recoverySpacing}${ninjaSpacing ? ':ninja-spacing' : ''}`;
  // A zero spacing target is a destination (e.g. a buff zone), not a firing distance.
  const spacingChanged = target === opponent && preferred > 0 && memory.preferredAtGoal > 0 &&
    Math.abs(preferred - memory.preferredAtGoal) >= PLAYER_SIZE;
  const reuse = memory.goal && !spacingChanged &&
    now < memory.goalUntil && memory.goalSignature === signature && !danger;
  let goal = reuse ? memory.goal! :
    tacticalGoal ?? (direct ? target : navigationGoal(player, target, frame, preferred, memory.failedPlatform));
  const remaining = Math.hypot(player.x - goal.x, player.y - goal.y);
  const immobilized = player.isStunned || player.isFrozen || player.rootDuration > 0;
  if (immobilized || remaining < 35 || memory.goalSignature !== signature || remaining < memory.bestDistance - 24) {
    memory.progressAt = now; memory.progressX = player.x; memory.progressY = player.y; memory.bestDistance = remaining;
  }
  if (memory.wasGrounded && !player.isGrounded) memory.jumpOrigin = { x: player.x, y: player.y };
  if (!memory.wasGrounded && player.isGrounded && memory.jumpOrigin) {
    if (Math.hypot(player.x - memory.jumpOrigin.x, player.y - memory.jumpOrigin.y) < 45 && remaining > 60) memory.failedJumps++;
    else memory.failedJumps = 0;
    memory.jumpOrigin = undefined;
  }
  if (!immobilized && ((remaining > 45 && now - memory.progressAt >= 1200) || memory.failedJumps >= 2)) {
    trace?.('goal', { stage: 'progress-reset', failedJumps: memory.failedJumps, remaining });
    memory.escapeUntil = now + 600;
    memory.failedPlatform = support(goal, frame.world.platforms)?.id;
    memory.failedJumps = 0; memory.progressAt = now; memory.bestDistance = Infinity;
    const inward = player.x < ARENA.width / 2 ? 1 : -1;
    goal = navigationGoal(player, { x: clampPlayerX(player.x + inward * 180), y: FLOOR_Y }, frame, 0, memory.failedPlatform);
    memory.goal = goal;
  }
  if (now < memory.escapeUntil && !immobilized) { strategy = 'escape'; goal = memory.goal ?? goal; }
  else if (now >= memory.escapeUntil + 1500) memory.failedPlatform = undefined;
  memory.wasGrounded = player.isGrounded;
  memory.goal = goal;
  if (!reuse) {
    memory.goalUntil = now + 200;
    memory.preferredAtGoal = preferred;
  }
  memory.goalSignature = signature; memory.strategy = strategy;
  // Preserve melee cooldown spacing and non-pursuit tactical destinations.
  const protectedGoal = !!recoverySpacing || target !== opponent || !!tacticalGoal;
  trace?.('goal', { stage: 'final', strategy, preferred, goal: { ...goal }, reuse: !!reuse, protectedGoal, ninjaSpacing,
    recoverySpacing: !!recoverySpacing, tactical: adaptation?.mode, winningClock, low });
  return { goal, memory, preferred, strategy, ninjaSpacing, protectedGoal };
}
