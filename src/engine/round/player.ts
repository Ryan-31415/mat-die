import { updateScientistCharge } from './abilities/scientist';
import { archerBurstLaunch,ARCHER_BURST_INTERVAL_MS } from '@/types/projectile';
import { captureBasicAttack,visualActorId,type CombatVisualState } from '@/types/combatVisual';
import { Player,PLAYER_SIZE } from '@/types/game';
import { Projectile,HazardZone,AttackHitbox,basicProjectileLaunches } from '@/types/projectile';
import { Platform } from '@/types/platform';
import type { KeyboardState } from '../input';
import {
recordHealthChange,
recordAction,
recordActivation,
diagnosticPlayerKey,
recordEntityAction,
recordAttackEmission,
recordMeleeCreation,
type CombatDiagnostics,
type CombatAction,
type DamageSource,
} from '@/ai/diagnostics';
import { createTickRandom,createEngineEntities,type EngineRuntimeOptions } from '@/types/engineRuntime';
import {
basicMeleeGeometry,
circleIntersectsRect,
stepPlayerForces,
stepPlayerMovement,
stepPlayerSlowAndRoot,
stepPlayerCrowdControl,
stepPlayerMobilityBuffs,
NAPALM_DURATION_MS,
NAPALM_POOL_DURATION_MS,
} from '@/types/combatPhysics';
import { canHoldShield,shieldUpkeepMana } from '@/types/combatPhysics';

import type { RoundScheduler } from './scheduler';
import { checkCollision,applyDamageRaw } from './combat';

import { abilities } from './abilities';

export interface PlayerUpdateServices {
  runtime: EngineRuntimeOptions;
  scheduler: RoundScheduler;
}

export function cancelBlockedScientistCharge(player: Player) {
  if (player.character?.id === 'scientist' && (player.isSilenced || player.isStunned || player.isFrozen)) {
    player.isChargingSkill = false;
    player.skillChargeStartTime = undefined;
  }
}

export function updatePlayer(
  { runtime, scheduler }: PlayerUpdateServices,
  now: number,
  isOvertime: boolean,
  player: Player,
  keys: KeyboardState,
  deltaTime: number,
  otherPlayer: Player,
  hazardZones: HazardZone[],
  platforms: Platform[],
  diagnostics?: CombatDiagnostics,
  randomScope?: string,
  visual?: CombatVisualState
): { player: Player; newProjectiles: Projectile[]; newHitboxes: AttackHitbox[]; newHazards: HazardZone[]; newClones: Player[] } {
  const random = createTickRandom(runtime?.random, randomScope ?? player.aiControllerId ?? 'player:' + player.id, now);
  let activeAction: CombatAction = 'attack';
  const playerKey = diagnosticPlayerKey(player);
  const recordPlayerAction = (action: CombatAction, mana = 0) => {
    recordAction(diagnostics, player.id, action, mana, player.isClone);
    if (diagnostics) {
      const actionId = playerKey + ':' + now + ':' + action;
      diagnostics.activeActionIds[playerKey + ':' + action] = actionId;
      if (runtime.combatEvidence) recordActivation(diagnostics, player.id, action, actionId, mana, player.isClone);
    }
  };
  const { createProjectile, createHazardZone, createAttackHitbox } = createEngineEntities(
    { now, random: () => random('id') },
    diagnostics ? (entity, kind) => {
      recordEntityAction(diagnostics, entity, activeAction,
        diagnostics.activeActionIds[playerKey + ':' + activeAction] ?? playerKey + ':' + now + ':' + activeAction, player.isClone);
      recordAttackEmission(diagnostics, entity, kind, activeAction, player.isClone);
      if (kind === 'melee' && activeAction === 'attack' && !player.isClone) recordMeleeCreation(diagnostics, entity);
    } : undefined);
  const applyDamage = (target: Player, damage: number, isHazard = false, source: DamageSource = { kind: 'self', ownerId: player.id, action: 'skill' }) => {
    const result = applyDamageRaw(target, damage, isHazard);
    recordHealthChange(diagnostics, target, target.health, result.player.health, source, result);
    return result;
  };
  const setHealth = (target: Player, health: number, source: DamageSource) => {
    recordHealthChange(diagnostics, target, target.health, health, source);
    target.health = health;
  };
  const isP1 = player.id === 1;
  const character = player.character!;
  const manaMultiplier = isOvertime ? 2.0 : 1.0;
  const newProjectiles: Projectile[] = [];
  const newHitboxes: AttackHitbox[] = [];
  const newHazards: HazardZone[] = [];
  const newClones: Player[] = [];

  // Movement keys - W/ArrowUp is now JUMP
  const jumpKey = isP1 ? keys.w : keys.arrowUp;
  const moveDown = isP1 ? keys.s : keys.arrowDown; // For dropping through platforms
  const moveLeft = isP1 ? keys.a : keys.arrowLeft;
  const moveRight = isP1 ? keys.d : keys.arrowRight;
  const attackKey = isP1 ? keys.f : keys.shift;
  const skillKey = isP1 ? keys.g : keys.enter;
  const ultimateKey = isP1 ? keys.h : keys.backslash;

  let updatedPlayer = { ...player };

  // HACKER ULTIMATE: System Override (Input Inversion)
  // If player is hacked, invert controls
  let effectiveMoveLeft = moveLeft;
  let effectiveMoveRight = moveRight;
  let effectiveJump = jumpKey;
  let effectiveMoveDown = moveDown;

  if (updatedPlayer.isHacked) {
    effectiveMoveLeft = moveRight;
    effectiveMoveRight = moveLeft;
    effectiveJump = moveDown;
    effectiveMoveDown = jumpKey;
  }

  // Use effective keys for movement logic
  // We need to override the variables used later
  // Logic below uses explicit checks like 'moveLeft', 'moveRight' etc.
  // So we'll use these effective variables in the movement section.

  // Update status effect durations
  if (updatedPlayer.poisonDuration > 0) {
    updatedPlayer.poisonDuration -= deltaTime;
    if (updatedPlayer.poisonDuration <= 0) {
      updatedPlayer.isPoisoned = false;
      updatedPlayer.poisonDuration = 0;
    }
  }
  stepPlayerSlowAndRoot(updatedPlayer, deltaTime);
  if (updatedPlayer.regenDuration > 0) {
    updatedPlayer.regenDuration -= deltaTime;
    const regenAmount = updatedPlayer.healthRegen * (deltaTime / 1000);
    setHealth(updatedPlayer, Math.min(updatedPlayer.maxHealth, updatedPlayer.health + regenAmount), { kind: 'direct', ownerId: player.id, action: 'ultimate' });
    if (updatedPlayer.regenDuration <= 0) {
      updatedPlayer.regenDuration = 0;
      updatedPlayer.healthRegen = 0;
    }
  }
  stepPlayerCrowdControl(updatedPlayer, otherPlayer, hazardZones, now, deltaTime);
  stepPlayerMobilityBuffs(updatedPlayer, deltaTime);
  if (updatedPlayer.markDuration && updatedPlayer.markDuration > 0) {
    updatedPlayer.markDuration -= deltaTime;
    if (updatedPlayer.markDuration <= 0) {
      updatedPlayer.isMarked = false;
      updatedPlayer.markDuration = 0;
      updatedPlayer.markOwnerId = undefined;
    }
  }
  if (updatedPlayer.hunterFocusedDuration && updatedPlayer.hunterFocusedDuration > 0) {
    updatedPlayer.hunterFocusedDuration -= deltaTime;
    if (updatedPlayer.hunterFocusedDuration <= 0) {
      updatedPlayer.hunterFocusedDuration = 0;
    }
  }
  if (updatedPlayer.evadeDuration > 0) {
    updatedPlayer.evadeDuration -= deltaTime;
    if (updatedPlayer.evadeDuration <= 0) {
      updatedPlayer.isEvading = false;
      updatedPlayer.evadeDuration = 0;
    }
  }

  // Mage ultimate duration
  if (updatedPlayer.mageUltimateDuration > 0) {
    updatedPlayer.mageUltimateDuration -= deltaTime;
    if (updatedPlayer.mageUltimateDuration <= 0) {
      updatedPlayer.mageUltimateDuration = 0;
      updatedPlayer.damageBoost = 0;
    }
  }

  // Hacker Status Effects
  if (updatedPlayer.silenceDuration > 0) {
    updatedPlayer.silenceDuration -= deltaTime;
    if (updatedPlayer.silenceDuration <= 0) {
      updatedPlayer.isSilenced = false;
      updatedPlayer.silenceDuration = 0;
    }
  }
  if (updatedPlayer.hackedDuration > 0) {
    updatedPlayer.hackedDuration -= deltaTime;
    if (updatedPlayer.hackedDuration <= 0) {
      updatedPlayer.isHacked = false;
      updatedPlayer.hackedDuration = 0;
    }
  }

  // Packet Block Zone Effect (Continuous Silence while inside)
  // Check if player is inside an ENEMY packet-block-zone
  const updatePacketBlockStatus = () => {
    const inPacketBlock = hazardZones.some(z =>
      z.type === 'packet-block-zone' &&
      z.ownerId !== updatedPlayer.id &&
      checkCollision(updatedPlayer.x, updatedPlayer.y, PLAYER_SIZE, PLAYER_SIZE, z.x, z.y, z.width, z.height)
    );

    if (inPacketBlock) {
      updatedPlayer.isSilenced = true;
      updatedPlayer.silenceDuration = 400; // Persist for small amount after leaving
    } else if (updatedPlayer.silenceDuration <= 0) {
      updatedPlayer.isSilenced = false;
    }

    // Clear the entire charge before regeneration, movement or skill release.
    cancelBlockedScientistCharge(updatedPlayer);
  };
  updatePacketBlockStatus();

  updatedPlayer.napalmDuration = Math.max(0, (updatedPlayer.napalmDuration ?? 0) - deltaTime);

  // Burn damage (from Mage or Rocketeer ultimate)
  if (updatedPlayer.isBurning && updatedPlayer.burnDuration > 0) {
    const origin = diagnostics?.dotSources['burn:' + playerKey];
    const burnSource: DamageSource = origin && origin.ownerId === updatedPlayer.burnOwner ? origin
      : { kind: 'burn', ownerId: updatedPlayer.burnOwner, action: updatedPlayer.burnIsNapalm ? 'ultimate' : undefined };
    updatedPlayer.burnDuration -= deltaTime;
    // Apply burn damage every 250ms
    if (updatedPlayer.burnIsNapalm) {
      const through = now + Math.min(0, updatedPlayer.burnDuration);
      while (through - updatedPlayer.lastBurnTick >= 250) {
        setHealth(updatedPlayer, Math.max(0, updatedPlayer.health - updatedPlayer.burnDamagePerTick), burnSource);
        updatedPlayer.lastBurnTick += 250;
      }
    } else if (now - updatedPlayer.lastBurnTick >= 250) {
      setHealth(updatedPlayer, Math.max(0, updatedPlayer.health - updatedPlayer.burnDamagePerTick), burnSource);
      updatedPlayer.lastBurnTick = now;
    }
    if (updatedPlayer.burnDuration <= 0) {
      updatedPlayer.isBurning = false;
      updatedPlayer.burnDuration = 0;
      updatedPlayer.burnDamagePerTick = 0;
      updatedPlayer.burnIsNapalm = false;
      updatedPlayer.burnOwner = null;
    }
  }

  // Poison damage
  if (updatedPlayer.isPoisoned) {
    const poisonDamage = (updatedPlayer.maxHealth * 0.013) * (deltaTime / 1000);
    setHealth(updatedPlayer, Math.max(0, updatedPlayer.health - poisonDamage), diagnostics?.dotSources['poison:' + playerKey]
      ?? { kind: 'poison', ownerId: diagnostics?.poisonOwners[playerKey] ?? null, action: 'skill' });
  }

  // Mana regeneration
  // Scientist only regenerates mana when NOT charging
  const isCharging = character.id === 'scientist' && updatedPlayer.isChargingSkill;
  const isShielding = character.id === 'gladiator' && updatedPlayer.isShielding;
  const manaRegen = isCharging || isShielding ? 0 : (character.manaRegen / 100) * (deltaTime / 1000) * updatedPlayer.maxMana * manaMultiplier * (updatedPlayer.mageUltimateDuration > 0 ? 1.5 : 1.0);
  updatedPlayer.mana = Math.min(updatedPlayer.maxMana, updatedPlayer.mana + manaRegen);

  // Cooldown reduction
  if (updatedPlayer.skillCooldownRemaining > 0) {
    updatedPlayer.skillCooldownRemaining = Math.max(0, updatedPlayer.skillCooldownRemaining - deltaTime);
  }
  if (updatedPlayer.attackCooldownRemaining > 0) {
    updatedPlayer.attackCooldownRemaining = Math.max(0, updatedPlayer.attackCooldownRemaining - deltaTime);
  }

  stepPlayerForces(updatedPlayer, deltaTime);

  // Skip movement/actions if stunned or frozen (but gravity was already applied)
  if (updatedPlayer.isStunned || updatedPlayer.isFrozen) {
    updatedPlayer.archerBurstRemaining = 0;
    updatedPlayer.archerBurstCooldown = 0;
    stepPlayerMovement(updatedPlayer, { left: effectiveMoveLeft, right: effectiveMoveRight, jump: effectiveJump, down: effectiveMoveDown }, platforms, false, now, deltaTime);
    updatePacketBlockStatus();
    return { player: updatedPlayer, newProjectiles, newHitboxes, newHazards, newClones };
  }

  // Shield handling for gladiator
  if (character.id === 'gladiator' && skillKey && !updatedPlayer.isSilenced) {
    if (canHoldShield(updatedPlayer.mana, character.skill.manaCost, updatedPlayer.isShielding)) {
      if (!updatedPlayer.isShielding) recordPlayerAction('defense');
      updatedPlayer.isShielding = true;
      const manaCost = Math.min(updatedPlayer.mana, shieldUpkeepMana(character.skill.manaCost, deltaTime));
      if (diagnostics) diagnostics.actions[player.id - 1].defense.mana += manaCost;
      updatedPlayer.mana -= manaCost;
    } else {
      updatedPlayer.isShielding = false;
    }
  } else if (character.id === 'gladiator') {
    updatedPlayer.isShielding = false;
  }

  const inBlizzard = hazardZones.some(z =>
    z.type === 'blizzard' &&
    z.ownerId !== updatedPlayer.id &&
    circleIntersectsRect(z, { x: updatedPlayer.x, y: updatedPlayer.y, width: PLAYER_SIZE, height: PLAYER_SIZE })
  );
  stepPlayerMovement(updatedPlayer, { left: effectiveMoveLeft, right: effectiveMoveRight, jump: effectiveJump, down: effectiveMoveDown }, platforms, inBlizzard, now, deltaTime);
  // Movement can enter a zone on the same tick that the skill key is released.
  updatePacketBlockStatus();

  // Silence interrupts the remaining rapid-fire shots.
  if (character.id === 'archer' && updatedPlayer.isSilenced) {
    updatedPlayer.archerBurstRemaining = 0;
    updatedPlayer.archerBurstCooldown = 0;
  }
  if ((updatedPlayer.archerBurstRemaining ?? 0) > 0) {
    updatedPlayer.archerBurstCooldown = (updatedPlayer.archerBurstCooldown ?? 0) - deltaTime;
  }

  // Snapshot napalm before either attack when inputs arrive together.
  if (character.id === 'rocketeer' && ultimateKey && updatedPlayer.mana >= 100 && !updatedPlayer.isSilenced && updatedPlayer.napalmDuration <= 0) {
    recordPlayerAction('ultimate', 100);
    updatedPlayer.mana -= 100;
    updatedPlayer.napalmDuration = NAPALM_DURATION_MS;
  }
  const launchRocket = (type: 'rocket' | 'homing-rocket', speed: number, damage: number) => {
    const configureNapalm = updatedPlayer.napalmDuration > 0 ? (rocket: Projectile) => {
      rocket.isNapalm = true;
      rocket.createsFirePool = true;
      rocket.firePoolDuration = NAPALM_POOL_DURATION_MS;
      rocket.firePoolDamage = damage * 0.075;
      rocket.burnDamage = damage * 0.075;
    } : undefined;
    newProjectiles.push(createProjectile(type, player.id, updatedPlayer.x + PLAYER_SIZE / 2,
      updatedPlayer.y + PLAYER_SIZE / 2, (updatedPlayer.facingRight ? 1 : -1) * speed, 0, damage, configureNapalm));
  };

  // Give a ready archer ultimate priority over a simultaneous basic attack.
  const startingArcherBurst = character.id === 'archer' && ultimateKey && updatedPlayer.mana >= 100 && !updatedPlayer.isSilenced;
  // Basic Attack
  if (attackKey && updatedPlayer.attackCooldownRemaining <= 0 && !(updatedPlayer.archerBurstRemaining > 0) && !startingArcherBurst) {
    recordPlayerAction('attack');
    updatedPlayer.attackCooldownRemaining = character.attackCooldown;
    updatedPlayer.isAttacking = true;

    const damageMultiplier = isOvertime ? 2.0 : 1.0;
    let damageBoost = updatedPlayer.damageBoost;
    // Hacker System Override: Reduce damage by 20%
    if (updatedPlayer.isHacked) {
      damageBoost -= 0.20;
    }

    // Hacker Packet Block: Check if standing in OWN packet-block-zone
    const inOwnPacketBlock = hazardZones.some(z =>
      z.type === 'packet-block-zone' &&
      z.ownerId === updatedPlayer.id &&
      checkCollision(updatedPlayer.x, updatedPlayer.y, PLAYER_SIZE, PLAYER_SIZE, z.x, z.y, z.width, z.height)
    );

    if (character.id === 'hacker' && inOwnPacketBlock) {
      damageBoost += 0.25;
    }

    const baseDamage = character.attackDamage * (1 + damageBoost) * damageMultiplier;

    const melee = basicMeleeGeometry(updatedPlayer);
    if (visual) captureBasicAttack(visual, updatedPlayer, now, melee, randomScope ?? visualActorId(player));
    if (melee) {
      const hitbox = createAttackHitbox(player.id, melee.x, melee.y, melee.width, melee.height,
        baseDamage, melee.duration, melee.canDeflectProjectiles, melee.sourceX);
      hitbox.knockbackDirection = updatedPlayer.facingRight ? 1 : -1;
      newHitboxes.push(hitbox);
    }
    else {
      for (const launch of basicProjectileLaunches(updatedPlayer, baseDamage)) {
        if (launch.type === 'rocket' || launch.type === 'homing-rocket') {
          launchRocket(launch.type, Math.abs(launch.velocityX), launch.damage);
        } else {
          const projectile = createProjectile(launch.type, player.id, updatedPlayer.x + PLAYER_SIZE / 2,
            updatedPlayer.y + PLAYER_SIZE / 2, launch.velocityX, launch.velocityY, launch.damage);
          if (character.id === 'hacker') projectile.isSwapMissile = inOwnPacketBlock;
          if (character.id === 'mage') projectile.isMageUltimateEnhanced = updatedPlayer.mageUltimateDuration > 0;
          newProjectiles.push(projectile);
        }
      }
      if (character.id === 'archer' && updatedPlayer.poisonArrowsRemaining > 0) updatedPlayer.poisonArrowsRemaining--;
    }

    scheduler.clearFlagAt(now + 200, player, 'isAttacking');
  }

  activeAction = 'skill';
  // Skills (non-gladiator and non-scientist)
  // Also block skill if Silenced
  if (skillKey && !character.id.match(/^(gladiator|scientist)$/) && updatedPlayer.skillCooldownRemaining <= 0 && !updatedPlayer.isSilenced) {
    const manaCost = character.skill.manaCost;
    if (updatedPlayer.mana >= manaCost) {
      recordPlayerAction('skill', manaCost);
      updatedPlayer.mana -= manaCost;
      updatedPlayer.skillCooldownRemaining = character.skill.cooldown;
      updatedPlayer.isUsingSkill = true;

      const attackDirection = updatedPlayer.facingRight ? 1 : -1;
      const damageMultiplier = isOvertime ? 2.0 : 1.0;
      const baseDamage = character.attackDamage * (1 + updatedPlayer.damageBoost) * damageMultiplier;

      abilities[character.id].skill?.({ now, player, updatedPlayer, otherPlayer, character, baseDamage, damageMultiplier, attackDirection, playerKey, scheduler, newProjectiles, newHazards, createProjectile, createHazardZone, launchRocket });

      scheduler.clearFlagAt(now + 300, player, 'isUsingSkill');
    }
  }

  if (character.id === 'scientist') {
    updatedPlayer = updateScientistCharge({
      now, skillKey, player, updatedPlayer, otherPlayer, character, isOvertime, applyDamage, createHazardZone, createProjectile, newHazards, newProjectiles, recordPlayerAction,
    });
  }

  activeAction = 'ultimate';
  // Ultimate
  // Block if Silenced
  if (character.id !== 'rocketeer' && ultimateKey && updatedPlayer.mana >= 100 && !updatedPlayer.isSilenced && !(updatedPlayer.archerBurstRemaining > 0)) {
    recordPlayerAction('ultimate', updatedPlayer.mana);
    updatedPlayer.mana = 0;
    updatedPlayer.isUsingUltimate = true;

    const damageMultiplier = isOvertime ? 2.0 : 1.0;
    const baseDamage = character.attackDamage * (1 + updatedPlayer.damageBoost) * damageMultiplier;

    abilities[character.id].ultimate?.({ player, updatedPlayer, otherPlayer, character, baseDamage, damageMultiplier, newProjectiles, newHazards, createProjectile, createHazardZone });

    scheduler.clearFlagAt(now + 500, player, 'isUsingUltimate');
  }

  if (character.id === 'archer') {
    while ((updatedPlayer.archerBurstRemaining ?? 0) > 0 && (updatedPlayer.archerBurstCooldown ?? 0) <= 0) {
      // Follow the archer's current facing while keeping each shot within a total ten-degree cone.
      const burst = archerBurstLaunch(updatedPlayer.facingRight, 0, random('combat'));
      const damageMultiplier = isOvertime ? 2 : 1;
      const damageBoost = updatedPlayer.damageBoost - (updatedPlayer.isHacked ? 0.20 : 0);
      newProjectiles.push(createProjectile(
        'arrow', player.id,
        updatedPlayer.x + PLAYER_SIZE / 2,
        updatedPlayer.y + PLAYER_SIZE / 2,
        burst.velocityX,
        burst.velocityY,
        character.attackDamage * (1 + damageBoost) * damageMultiplier
      ));
      updatedPlayer.archerBurstRemaining = (updatedPlayer.archerBurstRemaining ?? 0) - 1;
      updatedPlayer.archerBurstCooldown = (updatedPlayer.archerBurstCooldown ?? 0) + ARCHER_BURST_INTERVAL_MS;
    }
    if (!updatedPlayer.archerBurstRemaining) updatedPlayer.archerBurstCooldown = 0;
  }

  return { player: updatedPlayer, newProjectiles, newHitboxes, newHazards, newClones };
}
