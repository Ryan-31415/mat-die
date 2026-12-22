import { Player,PLAYER_SIZE } from '@/types/game';
import { HazardZone,AttackHitbox } from '@/types/projectile';
import {
recordHit,
diagnosticPlayerKey,
entityDamageSource,
recordBlocked,
recordMeleeContact,
markAttackStatus,
finishAttack,
finishMeleeTrials,
type CombatDiagnostics,
} from '@/ai/diagnostics';
import { findMeleeCoilContact,shieldFacesX } from '@/types/combatPhysics';

import type { GameEngineState } from './state';
import { checkCollision,type ApplyDamage,type SetHealth } from './combat';

interface MeleeUpdate {
  attackHitboxes: AttackHitbox[];
  now: number;
  players: GameEngineState['players'];
  nextClones: Player[];
  hazardZones: HazardZone[];
  coilDamageMap: Map<string, number>;
  diagnostics?: CombatDiagnostics;
  applyDamage: ApplyDamage;
  setHealth: SetHealth;
}

export function resolveMelee({
  attackHitboxes, now, players, nextClones, hazardZones, coilDamageMap, diagnostics, applyDamage, setHealth,
}: MeleeUpdate) {
  // Check melee attack hitboxes
  attackHitboxes = attackHitboxes.filter(hitbox => {
    if (now - hitbox.createdAt > hitbox.duration) {
      finishAttack(diagnostics, hitbox.id);
      return false;
    }

    const hitCoil = findMeleeCoilContact(hitbox, hazardZones);
    if (hitCoil) {
      coilDamageMap.set(hitCoil.id, (coilDamageMap.get(hitCoil.id) || 0) + hitbox.damage);
    }

    const targetIndex = hitbox.ownerId === 1 ? 1 : 0;
    const playerTarget = players[targetIndex];
    const playerContact = checkCollision(hitbox.x, hitbox.y, hitbox.width, hitbox.height,
      playerTarget.x, playerTarget.y, PLAYER_SIZE, PLAYER_SIZE);
    if (diagnostics?.pendingMelee[hitbox.id] || diagnostics?.pendingAttacks[hitbox.id]) {
      const cloneContact = nextClones.some(clone => clone.id !== hitbox.ownerId && checkCollision(hitbox.x, hitbox.y, hitbox.width, hitbox.height,
        clone.x, clone.y, PLAYER_SIZE, PLAYER_SIZE));
      recordMeleeContact(diagnostics, hitbox.id, playerContact || cloneContact,
        playerContact && playerTarget.isInvulnerable ? 'invulnerable'
          : playerContact && playerTarget.isEvading ? 'evaded' : undefined);
    }

    // Check collision with player
    const hitPlayer = playerContact && !playerTarget.isEvading && !playerTarget.isInvulnerable;

    // Check collision with clones
    let hitCloneIndex = -1;
    if (!hitPlayer) {
      hitCloneIndex = nextClones.findIndex(c => c.id !== hitbox.ownerId && !c.isEvading && !c.isInvulnerable && checkCollision(hitbox.x, hitbox.y, hitbox.width, hitbox.height, c.x, c.y, PLAYER_SIZE, PLAYER_SIZE));
    }

    if (hitPlayer || hitCloneIndex !== -1) {
      const target = hitPlayer ? playerTarget : nextClones[hitCloneIndex];
      let currentTarget = { ...target };

      if (currentTarget.isShielding) {
        const fromFront = shieldFacesX(currentTarget, hitbox.sourceX ?? players[hitbox.ownerId - 1].x + PLAYER_SIZE / 2);
        if (fromFront) {
          recordBlocked(diagnostics, currentTarget, hitbox.damage, 'defense', hitbox.id);
          return true;
        }
      }

      // Apply Mark Damage Boost
      let finalDamage = hitbox.damage;
      if (players[hitbox.ownerId - 1].character?.id === 'hunter' && currentTarget.health <= currentTarget.maxHealth * 0.5) {
        finalDamage *= 1.15;
      }
      if (currentTarget.isMarked && currentTarget.markOwnerId === hitbox.ownerId) {
        finalDamage *= 1.25;
      }

      const damageRes = applyDamage(currentTarget, finalDamage, false, entityDamageSource(diagnostics, hitbox, 'direct'));
      recordHit(diagnostics, hitbox.id, hitbox.ownerId, damageRes.dealt);
      currentTarget = damageRes.player;

      // Reaper Passive: Life steal 15%
      const ownerIndex = hitbox.ownerId - 1;
      if (players[ownerIndex].character?.id === 'reaper' && damageRes.dealt > 0) {
        const regenMultiplier = players[ownerIndex].isUsingUltimate ? 0.33 : 0.15;
        setHealth(players[ownerIndex], Math.min(
          players[ownerIndex].maxHealth,
          players[ownerIndex].health + damageRes.dealt * regenMultiplier
        ), entityDamageSource(diagnostics, hitbox, 'direct'));
      }

      // Mage Ultimate: Apply burn effect on melee attacks
      if (players[ownerIndex].character?.id === 'mage' && players[ownerIndex].mageUltimateDuration > 0 && damageRes.dealt > 0) {
        currentTarget.isBurning = true;
        currentTarget.burnDuration = 3000; // 3.0 seconds
        currentTarget.burnIsNapalm = false;
        currentTarget.burnDamagePerTick = players[ownerIndex].character.attackDamage * 0.075;
        currentTarget.burnOwner = hitbox.ownerId;
        markAttackStatus(diagnostics, hitbox.id);
        if (diagnostics) diagnostics.dotSources['burn:' + diagnosticPlayerKey(currentTarget)] = entityDamageSource(diagnostics, hitbox, 'burn');
        currentTarget.lastBurnTick = now;
      }

      // Preserve the swing direction even for overlapping targets or a later turn.
      const knockbackDirection = hitbox.knockbackDirection ?? (players[ownerIndex].facingRight ? 1 : -1);
      currentTarget.knockbackVelocityX = knockbackDirection * hitbox.knockback * 10;

      // Final target update
      if (hitPlayer) players[targetIndex] = currentTarget;
      else nextClones[hitCloneIndex] = currentTarget;

      finishAttack(diagnostics, hitbox.id);
      return false;
    }

    return true;
  });

  if (diagnostics) finishMeleeTrials(diagnostics, attackHitboxes.map(hitbox => hitbox.id));

  return attackHitboxes;
}
