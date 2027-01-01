import type { OpponentForecast } from '@/ai/prediction/opponentForecast';
import type { FutureTactics, TacticalPath } from './futureTactics';
import { abilityOpportunities, hackValue, manaOpportunityCost, stealthValue } from './abilityValue';
import { smoothValue } from './strategyValue';
import { ARENA,PLAYER_SIZE,type Player } from '@/types/game';
import {
checkProjectileCollision,
getProjectileCollisionTime,
hunterNetLaunch,
scientistOrbLaunch,
projectileProperties,
hazardProperties,
basicProjectileLaunches,
archerBurstLaunch,
mageFireballLaunch,
reaperBatLaunch,
iceMageAvalancheLaunch,
blizzardStoneLaunch,
SCIENTIST_FULL_CHARGE_MS,
SCIENTIST_OVERCHARGE_MS,
type Projectile,
type ProjectileLaunch,
type ProjectileSpawn,
} from '@/types/projectile';
import {
basicMeleeGeometry,
circleIntersectsRect,
findProjectileCoilContact,
clampPlayerX,
FLOOR_Y,
LIGHTNING_WARNING_MS,
stepProjectileMotion,
NINJA_DASH_DISTANCE,
NINJA_PARRY_MS,
playerMoveSpeed,
playerOverlapsRect,
shieldFacesX,
stepPlayerMobilityBuffs,
} from '@/types/combatPhysics';
import { AI_DT,type AIFrame } from '@/ai/observation/world';
import { hazardRisk,isMelee,type Point } from '@/ai/navigation/navigation';
import type { Direction,OpponentModel } from '@/ai/difficulty/learning';
import type { Strategy } from '@/ai/difficulty/state';
import type { Action } from '@/ai/decision/controller';
import { NEUTRAL_AI_TRAITS,type AIDecisionOptions } from '@/types/ai';
import { rocketeerShot } from '@/ai/tactics/rocketeer';
import { predictActionStart } from '@/ai/prediction/actionStart';
import { atTime, inOwnSpace, silenceLoss, swapValue } from '@/ai/prediction/combatValue';
import { scientistFlask } from '@/ai/tactics/scientist';
import { directShotOutcome } from '@/ai/tactics/directShot';
import { rootedCoilRescue,singleCoilSurvivalContext,type CoilClearOutcome } from '@/ai/tactics/coilClear';
import type { ArcherShotOutcome } from '@/ai/tactics/archerShot';

export interface CombatProposal {
  action: Readonly<Action>; attack: boolean; skill: boolean; castValue: number; aimedRelease?: boolean; coilClear?: CoilClearOutcome;
}

export function chooseCombat(frame: AIFrame, player: Player, opponent: Player, model: OpponentModel, chosen: Readonly<Action>,
  facingTarget: boolean, threatened: boolean, strategy: Strategy, targetAt: (time: number) => Point, allowLongRange = false, options?: AIDecisionOptions,
  archerShot?: ArcherShotOutcome, trace?: import('./trace').DecisionTrace, alternative = false, trajectory?: readonly Point[], opponentForecast?: OpponentForecast,
  future?: { assess: FutureTactics; path: () => TacticalPath }) {
  const traits = options?.traits ?? NEUTRAL_AI_TRAITS;
  const understanding = (options?.parameters.character ?? 100) / 100;
  const { now, platforms, mapId } = frame.world;
  const character = player.character!, id = character.id;
  const dx = opponent.x - player.x, dy = opponent.y - player.y, distance = Math.hypot(dx, dy);
  const toward: Direction = dx >= 0 ? 1 : -1;
  // Forecast the selected physical movement intent. The difficulty runner still
  // owns imperfect inversion adaptation and delayed/omitted input application.
  const movement = { left: chosen.direction < 0, right: chosen.direction > 0, jump: chosen.jump, down: chosen.drop };
  const rawMovement = player.isHacked ? { left: movement.right, right: movement.left, jump: movement.down, down: movement.jump } : movement;
  const launch = { ...player, ...predictActionStart(frame.world, player, rawMovement, player.isShielding) };
  const launchFacing: Direction = launch.facingRight ? 1 : -1;
  const lowHealth = player.health < player.maxHealth * 0.35;
  const zones = frame.zones.filter(z => z.ownerId !== player.id);
  const warnings = frame.world.lightningStrikes.filter(s => !s.struck && now - s.warningStart <= LIGHTNING_WARNING_MS);
  const targetVulnerable = !opponent.isInvulnerable && !opponent.isEvading;
  const shieldFacingUs = shieldFacesX(opponent, player.x + PLAYER_SIZE / 2);
  const basicShot = basicProjectileLaunches(launch, character.attackDamage);
  let swapStep = 0;
  const centered = (shot: ProjectileLaunch): ProjectileSpawn => ({ ...shot, x: launch.x + PLAYER_SIZE / 2, y: launch.y + PLAYER_SIZE / 2 });
  const canHit = (spawn: ProjectileSpawn & Partial<Pick<Projectile, 'width' | 'height'>>, range = character.attackRange,
    breakVine = false, from = launch) => {
    if (!allowLongRange && Math.abs(opponent.x - from.x) > range + PLAYER_SIZE / 2) {
      trace?.('combat', { alternative, shot: spawn.type, result: 'out-of-range' });
      return false;
    }
    if (spawn.type === 'net' || spawn.type === 'electric-orb') {
      const result = directShotOutcome(frame, from, opponent, spawn, targetAt).kind;
      trace?.('combat', { alternative, shot: spawn.type, result });
      return result === 'enemy';
    }
    const properties = projectileProperties(spawn.type, spawn.velocityX, spawn.velocityY);
    const shot: Projectile = { ...properties, ...spawn, id: 'prospective-combat-shot', ownerId: player.id,
      x: spawn.x - (spawn.width ?? properties.width) / 2, y: spawn.y - (spawn.height ?? properties.height) / 2,
      createdAt: now, lastHitTime: {} };
    if (shot.type === 'bat') {
      shot.x = Math.max(ARENA.padding, Math.min(ARENA.width - ARENA.padding - shot.width, shot.x));
      shot.y = Math.max(ARENA.padding, Math.min(ARENA.height - ARENA.padding - shot.height, shot.y));
    }
    const firstDt = Math.max(0.001, frame.world.deltaTime / 1000);
    const horizon = Math.min(shot.lifetime / 1000 + firstDt, (frame.forecasts?.projectiles.horizonMs ?? shot.lifetime + firstDt * 1000) / 1000);
    for (let time = firstDt; time <= Math.max(firstDt, horizon) + 1e-9; time += AI_DT) {
      const dt = time === firstDt ? firstDt : AI_DT;
      const previous = { x: shot.x, y: shot.y };
      const at = now + (time - firstDt) * 1000;
      if (at - shot.createdAt > shot.lifetime) return false;
      stepProjectileMotion(shot, from, at, dt);
      const target = { ...targetAt(time), width: PLAYER_SIZE, height: PLAYER_SIZE };
      const surface = shot.hasGravity ? platforms.find(p => checkProjectileCollision(shot, previous, p)) : undefined;
      if (surface || shot.type === 'blizzard-stone' && shot.y + shot.height >= ARENA.height - ARENA.padding) {
        if (shot.type !== 'blizzard-stone') return false;
        const zone = hazardProperties('blizzard');
        return circleIntersectsRect({ ...zone, x: shot.x + shot.width / 2 - zone.width / 2,
          y: (surface?.y ?? ARENA.height - ARENA.padding) - zone.height / 2 }, target);
      }
      const body = getProjectileCollisionTime(shot, previous, target) ?? Infinity;
      const sword = shot.canBeDeflected ? frame.hitboxes.reduce((first, h) => h.ownerId === opponent.id && h.canDeflectProjectiles && at - h.createdAt <= h.duration
        ? Math.min(first, getProjectileCollisionTime(shot, previous, h) ?? Infinity) : first, Infinity) : Infinity;
      const vine = mapId === 'jungle' ? frame.vines.reduce((first, v) => at - v.createdAt <= v.duration
        ? Math.min(first, getProjectileCollisionTime(shot, previous, v) ?? Infinity) : first, Infinity) : Infinity;
      if (vine < Math.min(body, sword)) return breakVine;
      const coil = findProjectileCoilContact(shot, frame.coilSnapshots.get(frame.times.findIndex(t => t >= time - 1e-9)) ?? frame.zones, previous);
      if (coil && (getProjectileCollisionTime(shot, previous, coil) ?? Infinity) < Math.min(body, sword)) return breakVine;
      if (sword < body) return false;
      if (body < Infinity) {
        if (shot.type === 'hacker-missile') {
          const step = Math.round((time - firstDt) / AI_DT) + 1;
          if (step <= frame.steps && (step === 1 || time * 1000 <= (frame.forecasts?.opponent.horizonMs ?? Infinity))) {
            const defender = atTime(opponent, time * 1000);
            if (defender.isEvading || defender.isInvulnerable ||
                shieldFacesX({ ...defender, x: target.x }, previous.x + shot.width / 2)) return false;
            swapStep = step;
          }
        }
        return true;
      }
      if (shot.x + shot.width < 0 || shot.x > ARENA.width || shot.y + shot.height < 0 || shot.y > ARENA.height) return false;
    }
    trace?.('combat', { alternative, shot: spawn.type, result: 'no-predicted-contact' });
    return false;
  };
  let attack = false;
  const rocketFacing = launchFacing;
  const normalRocket = id === 'rocketeer' && facingTarget && targetVulnerable && player.attackCooldownRemaining <= frame.world.deltaTime
    ? rocketeerShot(frame, launch, opponent, targetAt, false, rocketFacing, allowLongRange) : null;
  const guidedRocket = id === 'rocketeer' && facingTarget && targetVulnerable && !opponent.isInvisible &&
    player.mana >= character.skill.manaCost && player.skillCooldownRemaining <= frame.world.deltaTime
    ? rocketeerShot(frame, launch, opponent, targetAt, true, rocketFacing, allowLongRange) === 'target' : false;
  // Melee hitboxes include the attacker's body even when the fighters face away.
  // A melee contact (or parry) can be gone by the next input. The engine
  // advances cooldowns before resolving this one. Keep ranged launch timing
  // coupled to the existing projectile planner.
  const readyWindow = opponentForecast && isMelee(id) ? frame.world.deltaTime : 0;
  if ((facingTarget || isMelee(id)) && targetVulnerable && player.attackCooldownRemaining <= readyWindow) {
    if (isMelee(id)) {
      const geometry = basicMeleeGeometry(launch);
      // Damage resolves after both fighters move. Use the permitted opponent
      // forecast at that same callback, rather than its pre-movement rectangle.
      const target = { ...opponent, ...targetAt(frame.times[1]) };
      attack = !shieldFacesX(target, launch.x + PLAYER_SIZE / 2) && !!geometry && playerOverlapsRect(target, geometry);
    }
    else if (!shieldFacingUs) {
      const range = allowLongRange ? Infinity : character.attackRange;
      if (id === 'rocketeer') attack = normalRocket !== null;
      else if (id === 'archer') attack = archerShot && (options?.parameters.character ?? 100) >= 50
        ? (archerShot.kind === 'enemy' || archerShot.kind === 'vine') && Math.abs(opponent.x - launch.x) <= range + PLAYER_SIZE / 2
        : !!basicShot[0] && canHit(centered(basicShot[0]), range, true);
      else if (id === 'scientist') attack = scientistFlask(frame, launch, opponent, targetAt, allowLongRange) !== null;
      else if (id === 'hunter') attack = basicShot.some(shot => canHit(centered(shot), Infinity, true));
      else attack = !!basicShot[0] && canHit(centered(basicShot[0]), range, true);
    }
  }
  const findParryDirection = (candidate: Readonly<Action>): Direction | undefined => {
    for (const path of frame.paths) {
      if (path.projectile.ownerId === player.id || !path.projectile.canBeDeflected) continue;
      const direction: Direction = path.projectile.x + path.projectile.width / 2 >= player.x + PLAYER_SIZE / 2 ? 1 : -1;
      if (candidate.direction && candidate.direction !== direction) continue;
      const parryMovement = { left: direction < 0, right: direction > 0, jump: candidate.jump, down: candidate.drop };
      const parryRaw = player.isHacked ? { left: parryMovement.right, right: parryMovement.left, jump: parryMovement.down, down: parryMovement.jump } : parryMovement;
      const parryLaunch = { ...player, ...predictActionStart(frame.world, player, parryRaw, false) };
      const sword = basicMeleeGeometry(parryLaunch)!;
      // The first projectile sweep happens in the callback that creates the
      // stationary sword. Later sweeps use its age, not a count of 60Hz samples.
      for (let i = 1; i <= path.endStep && (frame.times[i] - frame.times[1]) * 1000 <= NINJA_PARRY_MS + 1e-6; i++) {
        const shot = { x: path.x[i], y: path.y[i], width: path.projectile.width, height: path.projectile.height };
        const before = { x: path.x[i - 1], y: path.y[i - 1] };
        const swordTime = getProjectileCollisionTime(shot, before, sword);
        const bodyTime = getProjectileCollisionTime(shot, before, { ...parryLaunch, width: PLAYER_SIZE, height: PLAYER_SIZE });
        if (swordTime !== null && (bodyTime === null || swordTime < bodyTime)) {
          return direction;
        }
      }
    }
    return undefined;
  };
  let parryTurn: Direction | undefined, skillTurn: Direction | undefined;
  if (id === 'ninja' && player.attackCooldownRemaining <= readyWindow) {
    parryTurn = findParryDirection(chosen);
    if (parryTurn !== undefined) attack = true;
  }
  if (attack && swapStep && inOwnSpace(frame, player, launch, 0)) {
    const arrival = targetAt(frame.times[swapStep]);
    const exchange = swapValue(frame, player, opponent, trajectory?.[swapStep] ?? launch, arrival, swapStep);
    const { selfRisk, enemyRisk } = exchange;
    trace?.('combat', { alternative, action: 'swap', ...exchange });
    if (selfRisk > enemyRisk + exchange.hit || (mapId === 'volcano' && arrival.y >= FLOOR_Y - 30) || warnings.some(s => Math.abs(arrival.x + PLAYER_SIZE / 2 - s.x) < 55)) {
      trace?.('combat', { alternative, action: 'attack', result: 'arrival-risk', selfRisk, enemyRisk });
      attack = false;
    }
  }
  let skill = false, ultimate = false, ultimateValue = 0;
  let spaceValue = 0, skillCost = 0, ultimateCost = 0;
  let selectedCoilClear: CoilClearOutcome | undefined;
  let coilCasts: { action: Readonly<Action>; outcome: CoilClearOutcome }[] = [];
  const canCast = !player.isSilenced && !player.isClone;
  let cachedOpportunities: ReturnType<typeof abilityOpportunities> | undefined;
  const opportunities = () => cachedOpportunities ??= abilityOpportunities(frame, player, opponent, launch, opponentForecast);
  if (canCast && traits.ultimate > 0 && player.mana >= character.ultimate.manaCost && !player.isChargingSkill) {
    const { loss, followUp, opponentDamage, access } = opportunities();
    const defense = threatened ? Math.max(opponentDamage, loss * (lowHealth ? 0.65 : 0.3)) : 0;
    switch (id) {
      case 'rocketeer':
        if (player.napalmDuration <= 0 && targetVulnerable && normalRocket === 'target' && attack) {
          // The engine applies napalm before the basic launch on this tick.
          ultimateValue = loss + followUp(6000) * 0.75;
        }
        break;
      case 'gladiator':
        if (player.buffDuration <= 0) ultimateValue = followUp(5000) * 0.7 + defense * 0.5;
        break;
      case 'archer':
        if (!(player.archerBurstRemaining > 0) && targetVulnerable && facingTarget && !shieldFacingUs &&
            canHit(centered(archerBurstLaunch(launch.facingRight, character.attackDamage)), 650))
          // The first hit has a trajectory check. Later shots get
          // diminishing credit when current access is likely to persist.
          ultimateValue = loss * (1.25 + access * 1.25);
        break;
      case 'mage':
        if (player.mageUltimateDuration <= 0) ultimateValue = followUp(5000) * 0.85 + loss * 0.6 *
          (1 - smoothValue(Math.hypot(launch.x - opponent.x, launch.y - opponent.y), 90, 165));
        break;
      case 'ninja':
        if (!player.isInvisible) ultimateValue = Math.max(stealthValue(frame, player, opponent, opportunities()), defense);
        break;
      case 'scientist':
        if (!frame.zones.some(z => z.ownerId === player.id && z.type === 'tesla-coil')) {
          const coil = hazardProperties('tesla-coil');
          const target = targetAt(Math.min(0.35, (frame.forecasts?.opponent.horizonMs ?? 350) / 1000));
          ultimateValue = loss * 1.2 * (1 - smoothValue(Math.hypot(launch.x - target.x, launch.y - target.y),
            coil.attackRange * 0.65, coil.attackRange + PLAYER_SIZE));
        }
        break;
      case 'hunter':
        if (!(player.hunterFocusedDuration > 0)) ultimateValue = followUp(5000) * 1.05;
        break;
      case 'reaper':
        if (!player.isFlying) ultimateValue = defense + followUp(2500) * (0.65 + (1 - player.health / player.maxHealth) * 0.45);
        break;
      case 'ice-mage':
        if (targetVulnerable && facingTarget && !shieldFacingUs && canHit(blizzardStoneLaunch(launch, character.attackDamage), 450))
          ultimateValue = loss + followUp(1500) * smoothValue(opponent.freezeGauge, 0, 5);
        break;
      case 'hacker':
        if (!opponent.isHacked && targetVulnerable) {
          const hack = hackValue(frame, player, opponent, opportunities());
          const projected = future && !launch.isStunned && !launch.isFrozen ? future.assess.hack(future.path()) : undefined;
          ultimateValue = (projected?.net ?? hack.damageReduction) + hack.inversion;
          if (projected) trace?.('combat', { alternative, stage: 'future-hack', ...projected });
          trace?.('combat', { alternative, stage: 'hack-value', ...hack });
        }
        break;
    }
    if (future && ultimateValue > 0 && !launch.isStunned && !launch.isFrozen) {
      const projected = future.assess.ultimate(future.path());
      if (projected) {
        ultimateValue = projected.net;
        trace?.('combat', { alternative, stage: 'future-ultimate', ...projected });
      }
    }
    ultimateCost = manaOpportunityCost(frame, player, character.ultimate.manaCost, loss,
      player.skillCooldownRemaining, traits, true);
    ultimateValue -= ultimateCost;
  }
  const reservedMana = character.skill.manaCost;
  const maintainingShield = id === 'gladiator' && player.isShielding && player.mana > 0;
  if (canCast && player.skillCooldownRemaining <= 0 &&
    (maintainingShield || (traits.skill > 0 || player.isChargingSkill) && player.mana >= reservedMana)) {
    switch (id) {
      case 'rocketeer': skill = guidedRocket; break;
      case 'gladiator': {
        const incoming = frame.paths.find(path => path.projectile.ownerId !== player.id && !path.projectile.isHackUltimate &&
          Array.from({ length: Math.min(path.endStep, 8) }, (_, i) => i + 1).some(i => getProjectileCollisionTime(
            { x: path.x[i], y: path.y[i], width: path.projectile.width, height: path.projectile.height },
            { x: path.x[i - 1], y: path.y[i - 1] }, { ...player, width: PLAYER_SIZE, height: PLAYER_SIZE }
          ) !== null));
        if (incoming && traits.defense > 0) {
          skillTurn = incoming.projectile.x + incoming.projectile.width / 2 >= player.x + PLAYER_SIZE / 2 ? 1 : -1;
          skill = true;
          break;
        }
        const learnedAttackSoon = model.attackCount >= 2 && model.lastAttackAt !== undefined && now - model.lastAttackAt > model.attackInterval - 180;
        skill = traits.defense > 0 && facingTarget && (threatened || (isMelee(opponent.character!.id) && distance < 140 * traits.defense && (opponent.attackCooldownRemaining < 180 || learnedAttackSoon)));
        break;
      }
      case 'archer': {
        const nextArrowAt = attack ? character.attackCooldown : player.attackCooldownRemaining;
        const flightMs = Math.abs(opponent.x - launch.x) / (Math.abs(basicShot[0]?.velocityX ?? 1)) * 1000;
        skill = !(player.archerBurstRemaining > 0) && player.poisonArrowsRemaining === 0 && targetVulnerable &&
          !(opponent.isPoisoned && opponent.poisonDuration > nextArrowAt + flightMs) &&
          !!basicShot[0] && canHit(centered({ ...basicShot[0], type: 'poison-arrow' }), 650);
        break;
      }
      case 'mage': {
        const fireball = mageFireballLaunch(opponent, character.attackDamage);
        const fireballProperties = projectileProperties(fireball.type);
        const halfWidth = fireballProperties.width / 2;
        const halfHeight = fireballProperties.height / 2;
        const fallTime = Math.max(0, opponent.y - halfHeight) / fireball.velocityY;
        const landing = targetAt(fallTime);
        const blocked = frame.vines.some(v => v.x < opponent.x + PLAYER_SIZE / 2 + halfWidth && v.x + v.width > opponent.x + PLAYER_SIZE / 2 - halfWidth && v.y < landing.y && now + fallTime * 1000 - v.createdAt <= v.duration);
        const offset = Math.abs(landing.x - opponent.x);
        const uncertainty = (frame.forecasts?.opponent.positionError ?? 0) * Math.min(1, fallTime)
          + Math.abs(model.velocityX) * fallTime;
        skill = targetVulnerable && !blocked &&
          (1 - smoothValue(offset + uncertainty, halfWidth, fireballProperties.explosionRadius ?? halfWidth + PLAYER_SIZE / 2)) * traits.skill > 0.55;
        break;
      }
      case 'ninja': {
        const escape = strategy === 'escape';
        const retreat = strategy === 'kite' && threatened;
        const direction: Direction = escape ? chosen.direction : retreat ? (-toward as Direction) : toward;
        if (!direction) break;
        const dashInput = { left: direction < 0, right: direction > 0, jump: chosen.jump, down: chosen.drop };
        const dashRaw = player.isHacked ? { left: dashInput.right, right: dashInput.left, jump: dashInput.down, down: dashInput.jump } : dashInput;
        const dashStart = predictActionStart(frame.world, player, dashRaw, true);
        const landing = { x: clampPlayerX(dashStart.x + (dashStart.facingRight ? 1 : -1) * NINJA_DASH_DISTANCE), y: dashStart.y };
        const safe = (mapId !== 'volcano' || platforms.some(p => p.id !== 'ground' &&
          landing.x + PLAYER_SIZE > p.x && landing.x < p.x + p.width && p.y >= landing.y + PLAYER_SIZE && p.y < FLOOR_Y)) &&
          zones.every(z => !hazardRisk(landing, z)) && warnings.every(s => Math.abs(landing.x + PLAYER_SIZE / 2 - s.x) >= 55) &&
          !frame.hitboxes.some(hitbox => hitbox.ownerId !== player.id && playerOverlapsRect(landing, hitbox));
        if (!safe) break;
        const firstTick = frame.times[1], followUp = firstTick + AI_DT;
        const enemyAtLanding = targetAt(firstTick);
        const beforeGap = Math.abs(enemyAtLanding.x - dashStart.x);
        const afterGap = Math.abs(enemyAtLanding.x - landing.x);
        if (escape || retreat) {
          skill = escape || afterGap >= beforeGap + PLAYER_SIZE;
        } else if (traits.aggression > 0 && strategy !== 'recover' && targetVulnerable && !opponent.dodgesRemaining &&
            afterGap <= character.attackRange && beforeGap - afterGap >= PLAYER_SIZE &&
            player.attackCooldownRemaining <= followUp * 1000) {
          // The base attack is dispatched before the dash. Check a strike from
          // the landing point on the next callback with the permitted forecast.
          const target = { ...opponent, ...targetAt(followUp) };
          const strike = basicMeleeGeometry({ ...landing, character, facingRight: target.x >= landing.x })!;
          const recovery = Math.max(opponent.attackCooldownRemaining,
            opponent.isStunned ? opponent.stunDuration : 0, opponent.isFrozen ? opponent.frozenDuration : 0);
          const firstStrike = !isMelee(opponent.character!.id) || recovery > (followUp + AI_DT) * 1000;
          const finish = character.attackDamage * Math.min(1, Math.max(0, 1 + player.damageBoost)) *
            Math.max(0, 1 - opponent.damageReduction) >= opponent.health + 1 +
              (opponent.regenDuration > 0 ? Math.max(0, opponent.healthRegen) * followUp : 0);
          skill = firstStrike && (strategy !== 'kite' || finish) &&
            !shieldFacesX(target, strike.sourceX) && playerOverlapsRect(target, strike);
        }
        if (skill) skillTurn = direction;
        break;
      }
      case 'scientist': {
        if (player.isChargingSkill) break;
        const orb = scientistOrbLaunch(launch, SCIENTIST_FULL_CHARGE_MS, character.attackDamage);
        const stable = !chosen.jump && !chosen.drop && (mapId !== 'volcano' || player.isGrounded);
        skill = stable && !threatened && targetVulnerable && canHit(orb, 650);
        break;
      }
      case 'hunter': {
        const ticked = { ...player };
        stepPlayerMobilityBuffs(ticked, frame.world.deltaTime);
        const net = hunterNetLaunch(launch, character.attackDamage * (1 + ticked.damageBoost) * (frame.world.isOvertime ? 2 : 1));
        const outcome = directShotOutcome(frame, launch, opponent, net, targetAt);
        const rescue = !chosen.jump && !chosen.drop && rootedCoilRescue(frame, player, launch, outcome);
        if (rescue && outcome.kind === 'coil') selectedCoilClear = outcome;
        skill = rescue || facingTarget && targetVulnerable && !shieldFacingUs &&
          !(opponent.isMarked && opponent.markOwnerId === player.id) &&
          (allowLongRange || Math.abs(opponent.x - launch.x) <= 520) && outcome.kind === 'enemy';
        const coilId = singleCoilSurvivalContext(frame, player);
        if (coilId) for (const direction of [-1, 0, 1] as const) {
          const variant = { direction, jump: false, drop: false };
          const input = { left: direction < 0, right: direction > 0, jump: false, down: false };
          const raw = player.isHacked ? { ...input, left: input.right, right: input.left } : input;
          const from = { ...player, ...predictActionStart(frame.world, player, raw, true) };
          const cast = directShotOutcome(frame, from, opponent, hunterNetLaunch(from,
            character.attackDamage * (1 + ticked.damageBoost) * (frame.world.isOvertime ? 2 : 1)), targetAt);
          if (cast.kind === 'coil' && cast.coilId === coilId && cast.remainingHealth !== undefined &&
              cast.remainingHealth > 0 && cast.rawDamage >= cast.remainingHealth) coilCasts.push({ action: variant, outcome: cast });
        }
        break;
      }
      case 'reaper': skill = facingTarget && targetVulnerable && !shieldFacingUs && !frame.paths.some(p => p.projectile.ownerId === player.id && p.projectile.type === 'bat') && canHit(reaperBatLaunch(launch, character.attackDamage), 550); break;
      case 'ice-mage': {
        // Prefer the middle projectile closest to the predicted target height.
        // A clear hit may still be worth taking to interrupt an advancing foe.
        if (!targetVulnerable || shieldFacingUs) break;
        const atImpact = targetAt(Math.max(frame.times[1], Math.abs(dx) / 900));
        const heightOffset = atImpact.y - launch.y;
        const nearest = Math.max(0, Math.min(3, Math.round(heightOffset / projectileProperties('large-snowball').height + 1.5)));
        const followUp = opponent.freezeGauge >= 3 || Math.abs(dx) < 260 || strategy === 'escape';
        skill = canHit(iceMageAvalancheLaunch(launch, character.attackDamage, nearest), 600) ||
          followUp && Math.abs(heightOffset) < PLAYER_SIZE &&
          canHit(iceMageAvalancheLaunch(launch, character.attackDamage, nearest === 1 ? 2 : 1), 600);
        break;
      }
      case 'hacker': {
        if (frame.zones.some(z => z.ownerId === player.id && z.type === 'packet-block-zone')) break;
        const { width, height } = hazardProperties('packet-block-zone');
        const zone = { x: launch.x + PLAYER_SIZE / 2 + launchFacing * 150 - width / 2,
          y: launch.y + PLAYER_SIZE / 2 - height / 2, width, height };
        const horizon = Math.min(0.25, (frame.forecasts?.opponent.horizonMs ?? 250) / 1000);
        const contact = playerOverlapsRect(targetAt(frame.times[1]), zone) ||
          understanding >= 0.5 && horizon > 0 && playerOverlapsRect(targetAt(horizon), zone);
        const denial = contact ? silenceLoss(frame, opponent, frame.world.deltaTime, 400) : 0;
        // The zone appears after this tick's attack. The first boosted launch is next tick at the earliest.
        const recovery = Math.min(horizon, Math.max(frame.world.deltaTime, player.attackCooldownRemaining - frame.world.deltaTime) / 1000);
        const reach = Math.min(150, playerMoveSpeed(player, now) * recovery);
        const canEnter = playerOverlapsRect({ x: clampPlayerX(launch.x + launchFacing * reach), y: launch.y }, zone);
        if (contact) {
          const { loss, followUp } = opportunities();
          // Up to two boosted attacks. Entry alone only credits part of the
          // second attack, since the opponent can leave after first contact.
          const boost = canEnter ? (loss + followUp(1200) * 0.5) * 0.25 : 0;
          spaceValue = denial + boost;
        }
        skill = spaceValue > 0;
        trace?.('combat', { alternative, action: 'space', contact, denial, canEnter, skill });
        break;
      }
    }
  }
  let skillValue = 0;
  if (skill && !maintainingShield && !player.isChargingSkill && !selectedCoilClear) {
    const { loss, followUp, opponentDamage } = opportunities();
    // Character-specific admission above establishes feasible contact, support
    // or defense. Count only additional opportunities beyond the base attack.
    switch (id) {
      case 'gladiator': skillValue = threatened || skillTurn !== undefined ? Math.max(opponentDamage, loss * 0.5) : opponentDamage; break;
      case 'archer': skillValue = followUp(1600) * 0.8; break;
      case 'mage': skillValue = loss * 0.9; break;
      case 'ninja': skillValue = loss; break; // Admission checked the escape or the strike from the landing point.
      case 'scientist': skillValue = loss * 0.8; break;
      case 'hunter': skillValue = loss * 0.7 + followUp(1000) * 0.25; break;
      case 'reaper': skillValue = loss * (0.55 + (1 - player.health / player.maxHealth) * 0.3); break;
      case 'ice-mage': skillValue = loss * 0.85 + followUp(1500) * smoothValue(opponent.freezeGauge, 1, 5) * 0.25; break;
      case 'hacker': skillValue = spaceValue; break;
      case 'rocketeer': skillValue = loss * 0.9; break;
    }
    skillCost = manaOpportunityCost(frame, player, reservedMana, loss, character.skill.cooldown, traits);
    skillValue -= skillCost;
    if (id !== 'gladiator' && !(id === 'ninja' && (threatened || strategy === 'escape'))) skill = skillValue > 0;
  }
  const protectSkill = maintainingShield || player.isChargingSkill || !!selectedCoilClear || coilCasts.length > 0 ||
    skill && ((id === 'gladiator' && (threatened || skillTurn !== undefined)) || (id === 'ninja' && strategy === 'escape'));
  if (!protectSkill && ultimateValue > Math.max(0, skill ? skillValue : 0) &&
      (!options || options.random() <= Math.min(1, traits.ultimate * (0.5 + understanding * 0.5)))) {
    ultimate = true;
    skill = false;
  }
  trace?.('combat', { alternative, stage: 'ability-value', skillValue, ultimateValue, skillCost, ultimateCost,
    protectSkill, selected: ultimate ? 'ultimate' : skill ? 'skill' : attack ? 'basic' : 'hold' });
  trace?.('combat', { alternative, stage: 'proposal', attack, skill, ultimate, facingTarget, targetVulnerable,
    canCast, attackCooldown: player.attackCooldownRemaining, skillCooldown: player.skillCooldownRemaining,
    mana: player.mana, reservedMana, ultimateMana: character.ultimate.manaCost, charging: player.isChargingSkill,
    threatened, maintainingShield, parry: parryTurn !== undefined, normalRocket, guidedRocket });
  // Held defense/charge inputs must not flicker just because a new decision was sampled.
  if ((skill || coilCasts.length > 0) && !player.isChargingSkill && !player.isShielding && options &&
      options.random() > Math.min(1, traits.skill * (0.5 + understanding * 0.5))) {
    trace?.('combat', { alternative, action: 'skill', result: 'chance' });
    skill = false; selectedCoilClear = undefined; coilCasts = [];
  }
  if (attack && traits.aggression < 1 && options && options.random() > traits.aggression) {
    trace?.('combat', { alternative, action: 'attack', result: 'chance' });
    attack = false;
  }
  const attackIntent = attack;
  const action: Readonly<Action> = { ...chosen, direction: skill && skillTurn !== undefined ? skillTurn
    : attack && parryTurn !== undefined ? parryTurn : chosen.direction };
  const resolveAttack = (action: Readonly<Action>, skill: boolean) => {
    if (!attackIntent || !isMelee(id)) return attackIntent;
    const finalInput = { left: action.direction < 0, right: action.direction > 0, jump: action.jump, down: action.drop };
    const finalRaw = player.isHacked ? { left: finalInput.right, right: finalInput.left, jump: finalInput.down, down: finalInput.jump } : finalInput;
    const finalLaunch = { ...player, ...predictActionStart(frame.world, player, finalRaw, skill) };
    const geometry = basicMeleeGeometry(finalLaunch)!;
    const target = { ...opponent, ...targetAt(frame.times[1]) };
    const hitsTarget = targetVulnerable && !shieldFacesX(target, finalLaunch.x + PLAYER_SIZE / 2) && playerOverlapsRect(target, geometry);
    return hitsTarget || (id === 'ninja' && findParryDirection(action) !== undefined);
  };
  attack = resolveAttack(action, skill);
  const alternatives: CombatProposal[] = [{ action, attack, skill, castValue: 0, coilClear: selectedCoilClear }];
  // Starting a charge is still optional. Once already charging, false releases
  // a paid orb and is handled separately below.
  if (id === 'scientist' && skill && !player.isChargingSkill)
    alternatives.push({ action, attack, skill: false, castValue: 0 });
  if (selectedCoilClear) alternatives.push({ action, attack, skill: false, castValue: 0 });
  for (const cast of coilCasts) if (!alternatives.some(p => p.skill && p.action.direction === cast.action.direction &&
      !p.action.jump && !p.action.drop && p.coilClear)) alternatives.push({ action: cast.action,
    attack: attack && cast.action.direction === action.direction && !action.jump && !action.drop,
    skill: true, castValue: 0, coilClear: cast.outcome });
  // Personality admission happens once above. Only legal variants of the
  // admitted movement skill compete; rejecting it never implies a free cast.
  if (skill && (id === 'gladiator' || id === 'ninja')) {
    const fallback: Readonly<Action> = { ...chosen, direction: attackIntent && parryTurn !== undefined ? parryTurn : chosen.direction };
    alternatives.push({ action: fallback, skill: false, attack: resolveAttack(fallback, false), castValue: 0 });
    if (id === 'gladiator') for (const direction of [-1, 0, 1] as const) {
      if (direction === action.direction) continue;
      const variant: Readonly<Action> = { ...chosen, direction };
      alternatives.push({ action: variant, skill: true, attack: resolveAttack(variant, true), castValue: 0 });
    }
  }
  if (id === 'scientist' && player.isChargingSkill && canCast && player.mana >= character.skill.manaCost) {
    const charge = now - (player.skillChargeStartTime ?? now);
    const input = options?.parameters.inputs.skill;
    const inputDelay = input?.useCommonDelay ? options?.parameters.inputDelayMaxMs ?? 0 : input?.delayMaxMs ?? 0;
    const nextOpportunity = Math.max(frame.world.deltaTime, options?.parameters.observationInterval ?? 0)
      + (options?.parameters.reactionMax ?? 0) + inputDelay + frame.world.deltaTime;
    const emergency = SCIENTIST_OVERCHARGE_MS - charge < nextOpportunity;
    alternatives.length = 0;
    // Holding is the safe default while there is time to recover aim. A release
    // spends mana even if the projectile misses.
    if (!emergency) alternatives.push({ action, attack, skill: true, castValue: 0 });
    if (charge >= SCIENTIST_FULL_CHARGE_MS || threatened || emergency) {
      const target = targetAt(frame.times[1]);
      for (const direction of [-1, 0, 1] as const) {
        const original = direction === action.direction;
        if (!targetVulnerable && !original) continue;
        const variant = original ? action : { ...action, direction };
        const movement = { left: direction < 0, right: direction > 0, jump: action.jump, down: action.drop };
        const raw = player.isHacked ? { left: movement.right, right: movement.left, jump: movement.down, down: movement.jump } : movement;
        const from = original ? launch : { ...player, ...predictActionStart(frame.world, player, raw, false) };
        const orb = scientistOrbLaunch(from, charge, character.attackDamage);
        const towardTarget = orb.velocityX * (target.x - from.x) >= 0;
        const overlapsSpawn = Math.abs(target.x - from.x) < (PLAYER_SIZE + orb.width) / 2;
        const hits = targetVulnerable && !from.isStunned && !from.isFrozen && (towardTarget || overlapsSpawn)
          && canHit(orb, 650, false, from);
        if (hits || emergency && (original || towardTarget)) {
          alternatives.push({ action: variant, attack: original && attack, skill: false,
            castValue: hits ? orb.damage * 1.3 * traits.skill : 0, aimedRelease: hits || towardTarget });
        }
      }
    }
    const primary = alternatives.find(p => p.action === action && !p.skill) ?? alternatives[0];
    return { ...primary, ultimate, alternatives };
  }
  return { attack, skill, ultimate, action, alternatives };
}
