import {
SCIENTIST_OVERCHARGE_MS,
SCIENTIST_OVERCHARGE_STUN_MS,
SCIENTIST_OVERCHARGE_SLOW,
} from '@/types/projectile';
import { PLAYER_SIZE,type Player,type Character } from '@/types/game';
import { Projectile,HazardZone,scientistOrbLaunch } from '@/types/projectile';
import { type CombatAction } from '@/ai/diagnostics';
import { createEngineEntities } from '@/types/engineRuntime';

import { checkCollision,type ApplyDamage } from '../combat';

import type { CharacterAbilities } from './context';

export const scientist: CharacterAbilities = {
  ultimate({ player, updatedPlayer, baseDamage, newHazards, createHazardZone }) {
    newHazards.push(createHazardZone(
      'tesla-coil',
      player.id,
      updatedPlayer.x,
      updatedPlayer.y,
      baseDamage * 0.1,
      30000
    ));
  },
};

interface ChargeUpdate {
  now: number;
  skillKey: boolean;
  player: Player;
  updatedPlayer: Player;
  otherPlayer: Player;
  character: Character;
  isOvertime: boolean;
  applyDamage: ApplyDamage;
  createHazardZone: ReturnType<typeof createEngineEntities>['createHazardZone'];
  createProjectile: ReturnType<typeof createEngineEntities>['createProjectile'];
  newHazards: HazardZone[];
  newProjectiles: Projectile[];
  recordPlayerAction: (action: CombatAction, mana?: number) => void;
}

export function updateScientistCharge({
  now, skillKey, player, updatedPlayer, otherPlayer, character, isOvertime, applyDamage, createHazardZone, createProjectile, newHazards, newProjectiles, recordPlayerAction,
}: ChargeUpdate): Player {
  const manaCost = character.skill.manaCost;

  // Start Charging
  if (skillKey && !updatedPlayer.isSilenced && !updatedPlayer.isChargingSkill && updatedPlayer.skillCooldownRemaining <= 0 && updatedPlayer.mana >= manaCost) {
    updatedPlayer.isChargingSkill = true;
    updatedPlayer.skillChargeStartTime = now;
  }

  // Continue Charging & Overcharge Check
  if (updatedPlayer.isChargingSkill) {
    // If mana drops below cost (e.g. drained), cancel charge
    if (updatedPlayer.mana < manaCost) {
      updatedPlayer.isChargingSkill = false;
      updatedPlayer.skillChargeStartTime = undefined;
    } else {
      const chargeDuration = now - (updatedPlayer.skillChargeStartTime ?? now);
      const overchargeTime = SCIENTIST_OVERCHARGE_MS; // 2 seconds after full charge

      // Overcharge Self-Destruct
      if (chargeDuration > overchargeTime) {
        updatedPlayer.isChargingSkill = false;
        updatedPlayer.skillChargeStartTime = undefined;
        updatedPlayer.skillCooldownRemaining = character.skill.cooldown;

        // Self Damage: 3.5x Attack Damage
        const damageMultiplier = isOvertime ? 2.0 : 1.0;
        const baseDamage = character.attackDamage * (1 + updatedPlayer.damageBoost) * damageMultiplier;
        const selfDamage = baseDamage * 3.5;

        // Apply Self Damage
        const selfDamageResult = applyDamage(updatedPlayer, selfDamage);
        updatedPlayer = selfDamageResult.player;
        // If survived, apply status effects
        if (updatedPlayer.health > 0) {
          updatedPlayer.isStunned = true;
          updatedPlayer.stunDuration = SCIENTIST_OVERCHARGE_STUN_MS;

          updatedPlayer.isSlowed = true;
          updatedPlayer.slowAmount = SCIENTIST_OVERCHARGE_SLOW;
          updatedPlayer.slowDuration = 6000;

          // Knockback backwards
          const facingDir = updatedPlayer.facingRight ? 1 : -1;
          updatedPlayer.knockbackVelocityX = -facingDir * 300;
          updatedPlayer.knockbackVelocityY = -200; // Slight pop up
          updatedPlayer.isGrounded = false;
        }

        // Area Damage to enemies
        // 2.5x Damage, Slow 30% 5s, Knockback 220
        const explosionDamage = baseDamage * 2.5;
        const explosion = createHazardZone(
          'electric-explosion',
          player.id,
          updatedPlayer.x,
          updatedPlayer.y,
          explosionDamage,
          200 // Instant duration
        );
        // Customizing hazard for explosion effect
        explosion.width = 250;
        explosion.height = 250;
        // Center it
        explosion.x = updatedPlayer.x + PLAYER_SIZE / 2 - explosion.width / 2;
        explosion.y = updatedPlayer.y + PLAYER_SIZE / 2 - explosion.height / 2;

        newHazards.push(explosion);

        if (checkCollision(explosion.x, explosion.y, explosion.width, explosion.height, otherPlayer.x, otherPlayer.y, PLAYER_SIZE, PLAYER_SIZE)) {
          const explosionProj = createProjectile(
            'electric-orb',
            player.id,
            updatedPlayer.x + PLAYER_SIZE / 2,
            updatedPlayer.y + PLAYER_SIZE / 2,
            0, 0,
            explosionDamage
          );
          explosionProj.width = 1; // Invisible center
          explosionProj.height = 1;
          explosionProj.isExplosive = true;
          explosionProj.explosionRadius = 125; // 250 diameter
          explosionProj.lifetime = 50; // Instant
          explosionProj.knockback = 220;
          explosionProj.slowAmount = 0.4;
          explosionProj.slowDuration = 5000;
          newProjectiles.push(explosionProj);
        }
      }
    }
  }

  // Fire (Release Key)
  if (!skillKey && updatedPlayer.isChargingSkill) {
    const chargeStartTime = updatedPlayer.skillChargeStartTime ?? now;
    const chargeDuration = now - chargeStartTime;

    updatedPlayer.isChargingSkill = false;
    updatedPlayer.skillChargeStartTime = undefined;

    // Consume Mana
    recordPlayerAction('skill', manaCost);
    updatedPlayer.mana -= manaCost;
    updatedPlayer.skillCooldownRemaining = character.skill.cooldown;

    // Calculate Stats
    const damageMultiplier = isOvertime ? 2.0 : 1.0;
    const baseDamage = character.attackDamage * (1 + updatedPlayer.damageBoost) * damageMultiplier;
    const shot = scientistOrbLaunch(updatedPlayer, chargeDuration, baseDamage);

    const projectile = createProjectile(
      shot.type,
      player.id,
      shot.x,
      shot.y,
      shot.velocityX,
      shot.velocityY,
      shot.damage
    );

    projectile.knockback = shot.knockback;
    projectile.slowAmount = shot.slowAmount;
    projectile.slowDuration = shot.slowDuration;
    projectile.stunDuration = shot.stunDuration;
    projectile.chargeLevel = shot.chargeLevel;
    projectile.width = shot.width;
    projectile.height = shot.height;
    // Adjust center after resize
    projectile.x = updatedPlayer.x + PLAYER_SIZE / 2 - projectile.width / 2;
    projectile.y = updatedPlayer.y + PLAYER_SIZE / 2 - projectile.height / 2;

    newProjectiles.push(projectile);
  }
  return updatedPlayer;
}
