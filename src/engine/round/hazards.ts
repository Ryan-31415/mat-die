import { Player,PLAYER_SIZE } from '@/types/game';
import { HazardZone } from '@/types/projectile';
import { Platform } from '@/types/platform';
import { entityDamageSource,finishAttack,markAttackStatus,type CombatDiagnostics,type DamageSource } from '@/ai/diagnostics';
import { createTickRandom,createEngineEntities } from '@/types/engineRuntime';
import {
circleIntersectsRect,
stepCoilMotion,
coilExplosionGeometry,
fireRingOverlapsPlayer,
playerOverlapsRect,
} from '@/types/combatPhysics';

import type { GameEngineState } from './state';
import { checkCollision,type ApplyDamage,type SetHealth } from './combat';

interface HazardUpdate {
  hazardZones: HazardZone[];
  now: number;
  platforms: Platform[];
  deltaTime: number;
  players: GameEngineState['players'];
  nextClones: Player[];
  random: ReturnType<typeof createTickRandom>;
  coilDamageMap: ReadonlyMap<string, number>;
  diagnostics?: CombatDiagnostics;
  applyDamage: ApplyDamage;
  setHealth: SetHealth;
  createHazardZone: ReturnType<typeof createEngineEntities>['createHazardZone'];
  setDiagnosticParent: (source: DamageSource) => void;
}

export function updateHazards({
  hazardZones, now, platforms, deltaTime, players, nextClones, random, coilDamageMap, diagnostics, applyDamage, setHealth, createHazardZone, setDiagnosticParent,
}: HazardUpdate) {
  // Update hazard zones
  const explosions: HazardZone[] = [];

  hazardZones = hazardZones.map(zone => {
    setDiagnosticParent(entityDamageSource(diagnostics, zone, 'zone'));
    const zoneCopy = { ...zone };

    if (zoneCopy.type === 'tesla-coil' && zoneCopy.health !== undefined) {
      const damage = coilDamageMap.get(zoneCopy.id) || 0;
      if (damage > 0) {
        zoneCopy.health -= damage;
      }
      if (zoneCopy.health <= 0) {
        const targetIndex = zoneCopy.ownerId === 1 ? 1 : 0;
        const explosion = coilExplosionGeometry(zoneCopy, 'destroyed');
        if (playerOverlapsRect(players[targetIndex], explosion)) {
          const target = players[targetIndex];
          players[targetIndex] = applyDamage(target, zoneCopy.damage * explosion.damageMultiplier, true, { kind: 'zone', ownerId: zoneCopy.ownerId, entityId: zoneCopy.id, action: 'ultimate' }).player;
          const coilCenterX = zoneCopy.x + zoneCopy.width / 2;
          const playerCenterX = target.x + PLAYER_SIZE / 2;
          players[targetIndex].knockbackVelocityX = (playerCenterX >= coilCenterX ? 1 : -1) * explosion.knockbackX;
          players[targetIndex].knockbackVelocityY = explosion.knockbackY;
          players[targetIndex].isGrounded = false;
        }

        explosions.push(createHazardZone(
          'electric-explosion',
          zoneCopy.ownerId,
          zoneCopy.x + zoneCopy.width / 2 - 95,
          zoneCopy.y + zoneCopy.height / 2 - 95,
          0,
          300
        ));
        finishAttack(diagnostics, zoneCopy.id);
        return null;
      }
    }

    if (zoneCopy.isNapalm) {
      const through = Math.min(now, zoneCopy.createdAt + zoneCopy.duration);
      while (through - zoneCopy.lastTick >= zoneCopy.tickRate) {
        zoneCopy.lastTick += zoneCopy.tickRate;
        for (let i = 0; i < 2; i++) {
          if (i !== zoneCopy.ownerId - 1 && checkCollision(zoneCopy.x, zoneCopy.y, zoneCopy.width, zoneCopy.height,
            players[i].x, players[i].y, PLAYER_SIZE, PLAYER_SIZE)) players[i] = applyDamage(players[i], zoneCopy.damage, true, entityDamageSource(diagnostics, zoneCopy, 'zone')).player;
        }
        nextClones.forEach((clone, index) => {
          if (clone.id !== zoneCopy.ownerId && checkCollision(zoneCopy.x, zoneCopy.y, zoneCopy.width, zoneCopy.height,
            clone.x, clone.y, PLAYER_SIZE, PLAYER_SIZE)) nextClones[index] = applyDamage(clone, zoneCopy.damage, true, entityDamageSource(diagnostics, zoneCopy, 'zone')).player;
        });
      }
      if (now - zoneCopy.createdAt > zoneCopy.duration) {
        finishAttack(diagnostics, zoneCopy.id);
        return null;
      }
      return zoneCopy;
    }
    if (now - zoneCopy.createdAt > zoneCopy.duration) {
      if (zoneCopy.type === 'tesla-coil') {
        const targetIndex = zoneCopy.ownerId === 1 ? 1 : 0;
        const explosion = coilExplosionGeometry(zoneCopy, 'expired');
        if (playerOverlapsRect(players[targetIndex], explosion)) {
          const target = players[targetIndex];
          players[targetIndex] = applyDamage(target, zoneCopy.damage * explosion.damageMultiplier, true, { kind: 'zone', ownerId: zoneCopy.ownerId, entityId: zoneCopy.id, action: 'ultimate' }).player;
          const coilCenterX = zoneCopy.x + zoneCopy.width / 2;
          const playerCenterX = target.x + PLAYER_SIZE / 2;
          players[targetIndex].knockbackVelocityX = (playerCenterX >= coilCenterX ? 1 : -1) * explosion.knockbackX;
          players[targetIndex].knockbackVelocityY = explosion.knockbackY;
          players[targetIndex].isGrounded = false;
        }

        explosions.push(createHazardZone(
          'electric-explosion',
          zoneCopy.ownerId,
          zoneCopy.x + zoneCopy.width / 2 - 95,
          zoneCopy.y + zoneCopy.height / 2 - 95,
          0,
          300
        ));
      }
      finishAttack(diagnostics, zoneCopy.id);
      return null;
    }

    if (zoneCopy.type === 'tesla-coil' && zoneCopy.health !== undefined && zoneCopy.maxHealth !== undefined) {
      const selfDamageTick = zoneCopy.lastSelfDamage || zoneCopy.createdAt;
      if (now - selfDamageTick >= 250) {
        zoneCopy.health -= zoneCopy.maxHealth * 0.01;
        zoneCopy.lastSelfDamage = now;
      }
    }

    if (zoneCopy.type === 'tesla-coil') {
      stepCoilMotion(zoneCopy, platforms, deltaTime);

      const targetIndex = zoneCopy.ownerId === 1 ? 1 : 0;
      const target = players[targetIndex];
      const dist = Math.hypot(
        (zoneCopy.x + zoneCopy.width / 2) - (target.x + PLAYER_SIZE / 2),
        (zoneCopy.y + zoneCopy.height / 2) - (target.y + PLAYER_SIZE / 2)
      );

      if (dist < (zoneCopy.attackRange || 150)) {
        if (!(zoneCopy.lastAttack && now - zoneCopy.lastAttack < (zoneCopy.attackCooldown || 200))) {
          zoneCopy.lastAttack = now;
          zoneCopy.lastAttackTarget = { x: target.x, y: target.y };
          players[targetIndex] = applyDamage(target, zoneCopy.damage, true, entityDamageSource(diagnostics, zoneCopy, 'zone')).player;
        }
      }
    }

    // Bear Trap Trigger
    if (zoneCopy.type === 'bear-trap') {
      const targetIndex = zoneCopy.ownerId === 1 ? 1 : 0;
      const target = players[targetIndex];
      if (checkCollision(
        zoneCopy.x, zoneCopy.y, zoneCopy.width, zoneCopy.height,
        target.x, target.y, PLAYER_SIZE, PLAYER_SIZE
      )) {
        players[targetIndex] = applyDamage(target, zoneCopy.damage, true, entityDamageSource(diagnostics, zoneCopy, 'zone')).player;
        players[targetIndex].rootDuration = 2000;
        players[targetIndex].isSlowed = true;
        players[targetIndex].slowAmount = 0.5;
        players[targetIndex].slowDuration = 4000;
        finishAttack(diagnostics, zoneCopy.id);
        return null; // Remove trap
      }
    }

    if (zoneCopy.type === 'blizzard') {
      if (now - zoneCopy.lastTick >= zoneCopy.tickRate) {
        zoneCopy.lastTick = now;
        // Blizzard affects the opponent
        const targetIndex = zoneCopy.ownerId === 1 ? 1 : 0;
        const target = players[targetIndex];

        if (circleIntersectsRect(zoneCopy, { x: target.x, y: target.y, width: PLAYER_SIZE, height: PLAYER_SIZE })) {
          // Apply damage
          const damageRes = applyDamage(target, zoneCopy.damage, true, entityDamageSource(diagnostics, zoneCopy, 'zone'));
          players[targetIndex] = damageRes.player;

          // Apply freeze stack
          if (!players[targetIndex].isFrozen) {
            if (random('combat') <= 0.15) {
              players[targetIndex].freezeGauge = (players[targetIndex].freezeGauge || 0) + 1;
              markAttackStatus(diagnostics, zoneCopy.id);
            }
            players[targetIndex].lastHitByIceMage = now;
          }
        }
      }
    } else if (zoneCopy.type === 'fire-ring') {
      // Fire ring follows the Mage
      const owner = players[zoneCopy.ownerId - 1];
      zoneCopy.x = owner.x + PLAYER_SIZE / 2 - zoneCopy.width / 2;
      zoneCopy.y = owner.y + PLAYER_SIZE / 2 - zoneCopy.height / 2;

      // Apply damage every tick
      if (now - zoneCopy.lastTick >= zoneCopy.tickRate) {
        zoneCopy.lastTick = now;
        const targetIndex = zoneCopy.ownerId === 1 ? 1 : 0;
        const target = players[targetIndex];

        if (fireRingOverlapsPlayer(zoneCopy, target)) {
          players[targetIndex] = applyDamage(target, zoneCopy.damage, true, entityDamageSource(diagnostics, zoneCopy, 'zone')).player;
        }
      }
    } else if (zoneCopy.type !== 'tesla-coil' && zoneCopy.type !== 'bear-trap' && now - zoneCopy.lastTick >= zoneCopy.tickRate) {

      zoneCopy.lastTick = now;
      for (let i = 0; i < 2; i++) {
        if (i !== zoneCopy.ownerId - 1) {
          if (checkCollision(
            zoneCopy.x, zoneCopy.y, zoneCopy.width, zoneCopy.height,
            players[i].x, players[i].y, PLAYER_SIZE, PLAYER_SIZE
          )) {
            players[i] = applyDamage(players[i], zoneCopy.damage, true, entityDamageSource(diagnostics, zoneCopy, 'zone')).player;
          }
        }
      }
    }

    return zoneCopy;
  }).filter((zone): zone is HazardZone => zone !== null);

  hazardZones = [...hazardZones, ...explosions];

  return hazardZones;
}
