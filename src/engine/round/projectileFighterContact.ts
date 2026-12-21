import { ARCHER_DISTANCE_BONUS_MS } from '@/types/projectile';
import { Player,PLAYER_SIZE } from '@/types/game';
import { Projectile,HazardZone,getProjectileCollisionTime,projectilePierces } from '@/types/projectile';
import {
recordHit,
diagnosticPlayerKey,
recordEntityAction,
entityDamageSource,
recordBlocked,
recordShieldReflect,
markAttackStatus,
finishAttack,
recordAttackEmission,
type CombatDiagnostics,
} from '@/ai/diagnostics';
import { createTickRandom,createEngineEntities } from '@/types/engineRuntime';
import { advanceProjectile,BAT_RETURN_FRACTION,BAT_HIT_HEAL,BAT_ULTIMATE_HIT_HEAL,circleIntersectsRect,shieldFacesX } from '@/types/combatPhysics';

import type { GameEngineState } from './state';
import { type ApplyDamage,type SetHealth } from './combat';

interface FighterContact {
  proj: Projectile;
  previousPosition: { x: number; y: number };
  now: number;
  players: GameEngineState['players'];
  nextClones: Player[];
  diagnostics?: CombatDiagnostics;
  hazardZones: readonly HazardZone[];
  newlySpawnedProjectiles: Projectile[];
  random: ReturnType<typeof createTickRandom>;
  createProjectile: ReturnType<typeof createEngineEntities>['createProjectile'];
  applyDamage: ApplyDamage;
  setHealth: SetHealth;
  emitExplosion: (projectile: Projectile, target: { x: number; y: number; width: number; height: number }) => void;
  createImpactZone: (projectile: Projectile, centerX: number, centerY: number) => void;
}

/** Returns whether to keep a resolved projectile, or undefined if it made no contact. */
export function resolveProjectileFighterContact({
  proj, previousPosition, now, players, nextClones, diagnostics, hazardZones, newlySpawnedProjectiles, random,
  createProjectile, applyDamage, setHealth, emitExplosion, createImpactZone,
}: FighterContact): boolean | undefined {
  // Check player collision
  const timeSinceCreated = now - proj.createdAt;
  const isReturningToOwner = proj.isReturning && (proj.type === 'bat' ? proj.returnPhase === 'returning' : timeSinceCreated > proj.lifetime * BAT_RETURN_FRACTION);

  const opponentId = proj.ownerId === 1 ? 2 : 1;
  const targetPlayerIndex = opponentId - 1;
  const playerTarget = players[targetPlayerIndex];

  // For bat projectiles: allow damage on both forward and return path, but only once per direction
  if (proj.type === 'bat') {
    const targetTime = getProjectileCollisionTime(proj, previousPosition,
      { x: playerTarget.x, y: playerTarget.y, width: PLAYER_SIZE, height: PLAYER_SIZE });
    // A boundary turnaround while still touching the forward target is
    // the same contact. Arm return damage only after separation.
    if (proj.hasHitForward && targetTime === null) proj.hasLeftForwardTarget = true;
    const phaseAlreadyHit = isReturningToOwner
      ? proj.hasHitReturn || (proj.hasHitForward && !proj.hasLeftForwardTarget)
      : proj.hasHitForward;
    const contacts = !phaseAlreadyHit && !playerTarget.isEvading && !playerTarget.isInvulnerable && targetTime !== null
      ? [{ target: playerTarget as Player, playerIndex: targetPlayerIndex as number, cloneIndex: -1,
        time: targetTime }]
      : [];
    if (!isReturningToOwner && !phaseAlreadyHit) nextClones.forEach((clone, cloneIndex) => {
      if (clone.id === proj.ownerId || clone.isEvading || clone.isInvulnerable) return;
      const time = getProjectileCollisionTime(proj, previousPosition,
        { x: clone.x, y: clone.y, width: PLAYER_SIZE, height: PLAYER_SIZE });
      if (time !== null) contacts.push({ target: clone, playerIndex: -1, cloneIndex, time });
    });
    contacts.sort((a, b) => a.time - b.time);
    const contact = contacts[0];
    if (contact) {
      const target = contact.target;
      if (target.isShielding && shieldFacesX(target, previousPosition.x + proj.width / 2)) {
        recordBlocked(diagnostics, target, proj.damage, 'defense', proj.id);
        proj.x = previousPosition.x + (proj.x - previousPosition.x) * contact.time;
        proj.y = previousPosition.y + (proj.y - previousPosition.y) * contact.time;
        proj.returnPhase = 'returning';
        // A blocked bat cannot damage the defender again during its return.
        proj.hasHitReturn = true;
        Object.assign(proj, advanceProjectile(proj, players[proj.ownerId - 1], now, 0));
        return true;
      }
      const damageRes = applyDamage(target, proj.damage, false, entityDamageSource(diagnostics, proj, 'direct'));
      recordHit(diagnostics, proj.id, proj.ownerId, damageRes.dealt);
      if (contact.playerIndex >= 0) players[contact.playerIndex] = damageRes.player;
      else nextClones[contact.cloneIndex] = damageRes.player;
      if (isReturningToOwner) proj.hasHitReturn = true;
      else proj.hasHitForward = true;

      const ownerIndex = proj.ownerId - 1;
      if (players[ownerIndex].character?.id === 'reaper' && damageRes.dealt > 0) {
        const regenMultiplier = players[ownerIndex].isUsingUltimate ? BAT_ULTIMATE_HIT_HEAL : BAT_HIT_HEAL;
        setHealth(players[ownerIndex], Math.min(players[ownerIndex].maxHealth,
          players[ownerIndex].health + damageRes.dealt * regenMultiplier), entityDamageSource(diagnostics, proj, 'direct'));
        proj.damageAccumulated = (proj.damageAccumulated || 0) + damageRes.dealt;
      }
      return true;
    }
  } else {
    // Non-bat projectiles: original logic
    if (!isReturningToOwner) {
      const playerTime = !playerTarget.isEvading && !playerTarget.isInvulnerable
        ? getProjectileCollisionTime(proj, previousPosition,
          { x: playerTarget.x, y: playerTarget.y, width: PLAYER_SIZE, height: PLAYER_SIZE }) ?? Infinity
        : Infinity;
      let hitCloneIndex = -1;
      let cloneTime = Infinity;
      nextClones.forEach((clone, index) => {
        if (clone.id === proj.ownerId || clone.isEvading || clone.isInvulnerable) return;
        const time = getProjectileCollisionTime(proj, previousPosition,
          { x: clone.x, y: clone.y, width: PLAYER_SIZE, height: PLAYER_SIZE });
        if (time !== null && time < cloneTime) { cloneTime = time; hitCloneIndex = index; }
      });
      const hitPlayer = playerTime <= cloneTime && playerTime < Infinity;
      if (hitPlayer) {
        hitCloneIndex = -1;
      }

      if (hitPlayer || hitCloneIndex !== -1) {
        const target = hitPlayer ? playerTarget : nextClones[hitCloneIndex];
        let currentTarget = { ...target };

        if (currentTarget.isShielding) {
          const fromFront = shieldFacesX(currentTarget, previousPosition.x + proj.width / 2);
          if (fromFront) {
            recordBlocked(diagnostics, currentTarget, proj.damage, 'defense', proj.id);
            if (proj.canBeDeflected) {
              recordShieldReflect(diagnostics, proj.id);
              finishAttack(diagnostics, proj.id);
              proj.velocityX *= -1;
              proj.ownerId = currentTarget.id as 1 | 2;
              recordEntityAction(diagnostics, proj, 'defense',
                diagnostics?.activeActionIds[diagnosticPlayerKey(currentTarget) + ':defense'] ?? 'defense:' + now + ':' + currentTarget.id,
                currentTarget.isClone);
              // The reflected projectile continues as the defender's attack.
              recordAttackEmission(diagnostics, proj, 'projectile', 'defense', currentTarget.isClone);
              return true;
            }
            emitExplosion(proj, { x: target.x, y: target.y, width: PLAYER_SIZE, height: PLAYER_SIZE });
            finishAttack(diagnostics, proj.id);
            return false;
          }
        }

        const targetRect = { x: target.x, y: target.y, width: PLAYER_SIZE, height: PLAYER_SIZE };
        emitExplosion(proj, targetRect);
        const impactTime = getProjectileCollisionTime(proj, previousPosition, targetRect) ?? 1;
        const impactX = previousPosition.x + (proj.x - previousPosition.x) * impactTime + proj.width / 2;
        const impactY = previousPosition.y + (proj.y - previousPosition.y) * impactTime + proj.height / 2;
        createImpactZone(proj, impactX, impactY);
        if (proj.type === 'blizzard-stone' && hazardZones.at(-1)?.type === 'blizzard' &&
          circleIntersectsRect(hazardZones.at(-1)!, { x: currentTarget.x, y: currentTarget.y, width: PLAYER_SIZE, height: PLAYER_SIZE })) {
          currentTarget.isFrozen = true;
          currentTarget.frozenDuration = 1000;
          markAttackStatus(diagnostics, proj.id);
        }

        // Archer Passive: Long range shots deal 15% bonus damage
        if (players[proj.ownerId - 1].character?.id === 'archer' && now - proj.createdAt > ARCHER_DISTANCE_BONUS_MS) {
          // Check if it's an arrow
          if (proj.type === 'arrow' || proj.type === 'poison-arrow') {
            const bonusDamage = proj.damage * 0.15;
            const bonusRes = applyDamage(currentTarget, bonusDamage, false, entityDamageSource(diagnostics, proj, 'direct'));
            currentTarget = bonusRes.player;
          }
        }

        // Apply Mark Damage Boost
        let finalDamage = proj.damage;
        if (players[proj.ownerId - 1].character?.id === 'hunter' && currentTarget.health <= currentTarget.maxHealth * 0.5) {
          finalDamage *= 1.15;
        }
        if (currentTarget.isMarked && currentTarget.markOwnerId === proj.ownerId) {
          finalDamage *= 1.25;
        }

        const damageRes = applyDamage(currentTarget, finalDamage, false, entityDamageSource(diagnostics, proj, 'direct'));
        recordHit(diagnostics, proj.id, proj.ownerId, damageRes.dealt);
        currentTarget = damageRes.player;

        // Record hit time
        const ownerIndex = proj.ownerId - 1;
        proj.lastHitTime[currentTarget.id] = now;

        // Ice Mage Passive
        if (players[proj.ownerId - 1].character?.id === 'ice-mage' && !currentTarget.isFrozen) {
          if (proj.type === 'snowball') {
            currentTarget.freezeGauge = (currentTarget.freezeGauge || 0) + 1;
            currentTarget.lastHitByIceMage = now;
          } else if (proj.type === 'large-snowball') {
            if (random('combat') < 0.25) {
              currentTarget.freezeGauge = (currentTarget.freezeGauge || 0) + 1;
            }
            currentTarget.lastHitByIceMage = now;
          }
        }

        // Reaper Passive: Life steal 15%
        if (players[ownerIndex].character?.id === 'reaper' && damageRes.dealt > 0) {
          const regenMultiplier = players[ownerIndex].isUsingUltimate ? 0.33 : 0.15;
          setHealth(players[ownerIndex], Math.min(
            players[ownerIndex].maxHealth,
            players[ownerIndex].health + damageRes.dealt * regenMultiplier
          ), entityDamageSource(diagnostics, proj, 'direct'));
          // Accumulate damage for extra healing on return
          proj.damageAccumulated = (proj.damageAccumulated || 0) + damageRes.dealt;
        }

        // Net Logic: Pull + Mark
        if (proj.type === 'net') {
          currentTarget.isMarked = true;
          currentTarget.markDuration = 5000;
          currentTarget.markOwnerId = proj.ownerId;
          markAttackStatus(diagnostics, proj.id);

          // Pull target towards owner
          const owner = players[proj.ownerId - 1];

          // Calculate pull direction
          const pullDirX = owner.x - currentTarget.x;
          // Add weak vertical pull (mostly horizontal)
          const pullDirY = (owner.y - currentTarget.y) * 0.5;

          const dist = Math.sqrt(pullDirX * pullDirX + pullDirY * pullDirY);

          if (dist > 20) { // Don't pull if already very close
            const pullForce = 1200;

            // Use knockback velocity slots which are added to movement
            currentTarget.knockbackVelocityX = (pullDirX / dist) * pullForce;
            currentTarget.knockbackVelocityY = -300; // Tiny hop to ensure they get off ground

            // Reset regular velocity to prevent fighting against the pull
            currentTarget.velocityX = 0;
            // Don't reset velocityY entirely so gravity still works naturally after hop

            currentTarget.isGrounded = false;

            // Brief stun to preventing immediate counter-movement
            currentTarget.isStunned = true;
            currentTarget.stunDuration = 200;
          }
        }

        // Hunter Mark Passive: Slow on hit by Hunter
        if (currentTarget.isMarked && currentTarget.markOwnerId === proj.ownerId) {
          // Apply 20% slow for 1s
          const existingSlow = currentTarget.isSlowed ? currentTarget.slowAmount : 0;
          if (existingSlow < 0.20) {
            currentTarget.isSlowed = true;
            currentTarget.slowAmount = 0.20;
            currentTarget.slowDuration = 1000;
          } else if (currentTarget.isSlowed && currentTarget.slowAmount === 0.20) {
            // Refresh duration if same strength
            currentTarget.slowDuration = 1000;
          }
          // If already slowed more (e.g. 50%), don't reduce it.
        }

        // Mage Skill: Large-fireball improvements
        if (proj.type === 'large-fireball' && players[ownerIndex].character?.id === 'mage') {
          // 0% bonus damage if target is airborne
          if (!currentTarget.isGrounded) {
            const bonusDamage = proj.damage * 0.0; // Remaining former logic. but not used.
            const bonusRes = applyDamage(currentTarget, bonusDamage, false, entityDamageSource(diagnostics, proj, 'direct'));
            currentTarget = bonusRes.player;
          }
          // Spawn 5 meteors at hit location with random offsets
          for (let i = 0; i < 5; i++) {
            const xOffset = 0 + (i - 2) * 42;
            const meteorProj = createProjectile(
              'meteor',
              proj.ownerId,
              proj.x + proj.width / 2 + xOffset,
              0, // Start from top
              0,
              800,
              proj.damage * 0.33 // Adjusted damage for 5 meteors
            );
            meteorProj.isMageUltimateEnhanced = proj.isMageUltimateEnhanced;
            newlySpawnedProjectiles.push(meteorProj);
          }
        }

        if (proj.isNapalm && damageRes.dealt > 0) {
          currentTarget.isBurning = true;
          currentTarget.burnDuration = 3000;
          currentTarget.burnDamagePerTick = proj.burnDamage ?? proj.damage * 0.075;
          currentTarget.burnIsNapalm = true;
          currentTarget.burnOwner = proj.ownerId;
          markAttackStatus(diagnostics, proj.id);
          if (diagnostics) diagnostics.dotSources['burn:' + diagnosticPlayerKey(currentTarget)] = entityDamageSource(diagnostics, proj, 'burn');
          currentTarget.lastBurnTick = now;
        }

        // Mage Ultimate: Apply burn effect on any attack
        if (players[ownerIndex].character?.id === 'mage' && players[ownerIndex].mageUltimateDuration > 0 && damageRes.dealt > 0) {
          currentTarget.isBurning = true;
          currentTarget.burnDuration = 3000; // 3 seconds
          currentTarget.burnIsNapalm = false;
          currentTarget.burnDamagePerTick = players[ownerIndex].character.attackDamage * 0.10; // 10% of mage attack per tick (40% per second)
          currentTarget.burnOwner = proj.ownerId;
          if (diagnostics) diagnostics.dotSources['burn:' + diagnosticPlayerKey(currentTarget)] = entityDamageSource(diagnostics, proj, 'burn');
          currentTarget.lastBurnTick = now;
        }

        if (proj.isPoisonous) {
          if (diagnostics) {
            diagnostics.poisonOwners[diagnosticPlayerKey(currentTarget)] = proj.ownerId;
            diagnostics.dotSources['poison:' + diagnosticPlayerKey(currentTarget)] = entityDamageSource(diagnostics, proj, 'poison');
          }
            currentTarget.isPoisoned = true;
          currentTarget.poisonDuration = proj.poisonDuration;
          markAttackStatus(diagnostics, proj.id);
        }

        if (proj.slowAmount > 0) {
          currentTarget.isSlowed = true;
          currentTarget.slowAmount = proj.slowAmount;
          currentTarget.slowDuration = proj.slowDuration;
        }
        if (proj.stunDuration > 0 && proj.type === 'electric-orb') {
          currentTarget.isStunned = true;
          currentTarget.stunDuration = proj.stunDuration;
          markAttackStatus(diagnostics, proj.id);
        }
        if (proj.knockback > 0) {
          const knockbackDir = proj.velocityX > 0 ? 1 : -1;
          // Apply smooth knockback force instead of instant teleport
          let kbForce = proj.knockback * 10;

          // Ice Mage Blizzard: Increased knockback
          const inBlizzard = hazardZones.some(z =>
            z.type === 'blizzard' &&
            circleIntersectsRect(z, { x: currentTarget.x, y: currentTarget.y, width: PLAYER_SIZE, height: PLAYER_SIZE })
          );
          if (inBlizzard) {
            kbForce *= 1.5;
          }

          currentTarget.knockbackVelocityX = knockbackDir * kbForce;
        }

        // Hacker Position Swap
        if (proj.isSwapMissile) {
          // Swap positions!
          const attacker = players[proj.ownerId - 1];
          const victim = currentTarget;

          // Temp store
          const tempX = attacker.x;
          const tempY = attacker.y;

          // Apply swap
          // We need to update the attacker in the `players` array too.
          players[proj.ownerId - 1].x = victim.x;
          players[proj.ownerId - 1].y = victim.y;

          currentTarget.x = tempX;
          currentTarget.y = tempY;
        }

        // Hacker Ultimate Instant Hit
        if (proj.isHackUltimate) {
          currentTarget.isHacked = true;
          currentTarget.hackedDuration = 4000;
          markAttackStatus(diagnostics, proj.id);
        }

        // Final target update
        if (hitPlayer) players[targetPlayerIndex] = currentTarget;
        else nextClones[hitCloneIndex] = currentTarget;

        if (proj.isHackUltimate) {
          finishAttack(diagnostics, proj.id);
          return false;
        }

        // Returning projectiles don't disappear immediately on hit if they haven't returned yet
        if (proj.isReturning) {
          if (timeSinceCreated < proj.lifetime * 0.35) {
            return true;
          }
        }

        if (projectilePierces(proj, 'player')) {
          return true;
        }

        finishAttack(diagnostics, proj.id);
        return false;
      }
    }
  }

}
