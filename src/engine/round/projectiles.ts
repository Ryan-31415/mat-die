import { resolveProjectileFighterContact } from './projectileFighterContact';
import { Player,ARENA,PLAYER_SIZE } from '@/types/game';
import {
Projectile,
HazardZone,
AttackHitbox,
checkProjectileCollision,
getProjectileCollisionTime,
createExplosionEffect,
projectileImpactZone,
projectilePierces,
} from '@/types/projectile';
import { MapId } from '@/types/map';
import {
recordEntityAction,
entityDamageSource,
recordBlocked,
recordMeleeDeflection,
recordKatanaDeflect,
markAttackPayload,
recordProjectileProximity,
finishAttack,
recordAttackEmission,
type CombatDiagnostics,
type DamageSource,
} from '@/ai/diagnostics';
import { activeVine } from '@/ai/observation/world';
import { createTickRandom,createEngineEntities } from '@/types/engineRuntime';
import {
advanceProjectile,
BAT_RETURN_FRACTION,
BAT_CATCH_HEAL,
circleIntersectsRect,
findProjectileCoilContact,
} from '@/types/combatPhysics';

import type { GameEngineState } from './state';
import { checkCollision,type ApplyDamage,type SetHealth } from './combat';

interface ProjectileUpdate {
  projectiles: Projectile[];
  projectileStartPositions: ReadonlyMap<string, { x: number; y: number }>;
  prev: GameEngineState;
  now: number;
  deltaTime: number;
  mapId: MapId;
  players: GameEngineState['players'];
  nextClones: Player[];
  attackHitboxes: AttackHitbox[];
  hazardZones: HazardZone[];
  brokenVines: Set<string>;
  coilDamageMap: Map<string, number>;
  diagnostics?: CombatDiagnostics;
  random: ReturnType<typeof createTickRandom>;
  applyDamage: ApplyDamage;
  setHealth: SetHealth;
  createProjectile: ReturnType<typeof createEngineEntities>['createProjectile'];
  createHazardZone: ReturnType<typeof createEngineEntities>['createHazardZone'];
  setDiagnosticParent: (source: DamageSource) => void;
}

export function updateProjectiles({
  projectiles, projectileStartPositions, prev, now, deltaTime, mapId, players, nextClones, attackHitboxes,
  hazardZones, brokenVines, coilDamageMap, diagnostics, random, applyDamage, setHealth, createProjectile,
  createHazardZone, setDiagnosticParent,
}: ProjectileUpdate) {
  // Update projectiles
  projectiles = projectiles.map(proj => advanceProjectile(proj, players[proj.ownerId - 1], now, deltaTime / 1000, players[proj.ownerId === 1 ? 1 : 0]));

  const newlySpawnedProjectiles: Projectile[] = [];
  const explosionEffects = prev.explosionEffects.filter(effect => now - effect.createdAt < effect.duration);
  const emitExplosion = (
    proj: Projectile,
    target?: { x: number; y: number; width: number; height: number }
  ) => {
    if (!proj.isExplosive) return;
    const start = projectileStartPositions.get(proj.id) ?? proj;
    const hitTime = target ? getProjectileCollisionTime(proj, start, target) ?? 1 : 1;
    const centerX = start.x + (proj.x - start.x) * hitTime + proj.width / 2;
    const centerY = start.y + (proj.y - start.y) * hitTime + proj.height / 2;
    // Clamp to the struck surface, including hits that cross it within a tick.
    const bounds = target ?? { x: 0, y: 0, width: ARENA.width, height: ARENA.height - ARENA.padding };
    const effect = createExplosionEffect(
      proj,
      Math.max(bounds.x, Math.min(centerX, bounds.x + bounds.width)),
      Math.max(bounds.y, Math.min(centerY, bounds.y + bounds.height)),
      now
    );
    explosionEffects.push(effect);
  };
  const createImpactZone = (proj: Projectile, centerX: number, centerY: number,
    surface?: { x: number; y: number; width: number; height: number }) => {
    const impact = projectileImpactZone(proj);
    if (!impact) return undefined;
    markAttackPayload(diagnostics, proj.id);
    const zone = createHazardZone(impact.type, proj.ownerId, 0, 0, impact.damage, impact.duration);
    if (impact.isNapalm) {
      zone.width = Math.max(proj.explosionRadius, proj.width / 2, proj.height / 2) * 2;
      zone.height = zone.width;
      zone.isNapalm = true;
    }
    zone.x = centerX - zone.width / 2;
    zone.y = surface ? surface.y - zone.height / 2 : centerY - zone.height / 2;
    if (surface && impact.type === 'toxic-pool') {
      zone.x = Math.max(surface.x, Math.min(zone.x, surface.x + surface.width - zone.width));
    }
    hazardZones.push(zone);
    if (impact.type === 'blizzard') {
      for (const player of players) {
        if (player.id !== proj.ownerId && circleIntersectsRect(zone,
          { x: player.x, y: player.y, width: PLAYER_SIZE, height: PLAYER_SIZE })) {
          player.isFrozen = true;
          player.frozenDuration = 1000;
        }
      }
      nextClones.forEach((clone, index) => {
        if (clone.id !== proj.ownerId && circleIntersectsRect(zone,
          { x: clone.x, y: clone.y, width: PLAYER_SIZE, height: PLAYER_SIZE })) {
          nextClones[index].isFrozen = true;
          nextClones[index].frozenDuration = 1000;
        }
      });
    }
    return zone;
  };

  // Check projectile collisions
  projectiles = projectiles.filter(proj => {
    setDiagnosticParent(entityDamageSource(diagnostics, proj, 'direct'));
    // Check lifetime
    if (now - proj.createdAt > proj.lifetime) {
      finishAttack(diagnostics, proj.id);
      return false;
    }
    const previousPosition = projectileStartPositions.get(proj.id) ?? { x: proj.x, y: proj.y };
    if (diagnostics) {
      // Passes through or near the opposing fighter without damage classify the outcome.
      const opponent = players[proj.ownerId === 1 ? 1 : 0];
      recordProjectileProximity(diagnostics, proj, previousPosition,
        { x: opponent.x, y: opponent.y, width: PLAYER_SIZE, height: PLAYER_SIZE },
        opponent.isEvading, opponent.isInvulnerable);
    }

    // Check projectile-platform collision
    for (const platform of prev.platforms) {
      if (checkProjectileCollision(proj, previousPosition, platform)) {
        if (proj.type === 'flask') {
          emitExplosion(proj, platform);
          const contact = getProjectileCollisionTime(proj, previousPosition, platform) ?? 1;
          createImpactZone(proj,
            previousPosition.x + (proj.x - previousPosition.x) * contact + proj.width / 2,
            previousPosition.y + (proj.y - previousPosition.y) * contact + proj.height / 2,
            platform);
          finishAttack(diagnostics, proj.id);
          return false; // Remove the flask
        }

        // For now, only projectiles with gravity are blocked by platforms (except meteors)
        if (proj.hasGravity && proj.type !== 'meteor') {
          emitExplosion(proj, platform);
          const contact = getProjectileCollisionTime(proj, previousPosition, platform) ?? 1;
          createImpactZone(proj,
            previousPosition.x + (proj.x - previousPosition.x) * contact + proj.width / 2,
            previousPosition.y + (proj.y - previousPosition.y) * contact + proj.height / 2,
            platform);
          finishAttack(diagnostics, proj.id);
          return false;
        }
      }
    }

    // Blizzard Stone ground collision
    if (proj.type === 'blizzard-stone' && proj.y + proj.height >= ARENA.height - ARENA.padding) {
      emitExplosion(proj, { x: 0, y: ARENA.height - ARENA.padding, width: ARENA.width, height: ARENA.padding });
      createImpactZone(proj, proj.x + proj.width / 2,
        ARENA.height - ARENA.padding - proj.height / 2,
        { x: 0, y: ARENA.height - ARENA.padding, width: ARENA.width, height: ARENA.padding });
      finishAttack(diagnostics, proj.id);
      return false;
    }

    // Defer removing out-of-bounds projectiles until edge-crossing player hits are checked.
    const isOutOfBounds =
      proj.x + proj.width < 0 ||
      proj.x > ARENA.width ||
      proj.y + proj.height < 0 ||
      proj.y > ARENA.height;
    if (isOutOfBounds) {
      const targetPlayer = players[proj.ownerId === 1 ? 1 : 0];
      const hitsPlayer = !targetPlayer.isEvading &&
        !targetPlayer.isInvulnerable &&
        checkProjectileCollision(proj, previousPosition, {
          x: targetPlayer.x,
          y: targetPlayer.y,
          width: PLAYER_SIZE,
          height: PLAYER_SIZE,
        });
      const hitsClone = nextClones.some(clone =>
        clone.id !== proj.ownerId &&
        !clone.isEvading &&
        !clone.isInvulnerable &&
        checkProjectileCollision(proj, previousPosition, {
          x: clone.x,
          y: clone.y,
          width: PLAYER_SIZE,
          height: PLAYER_SIZE,
        })
      );

      if (!hitsPlayer && !hitsClone) {
        emitExplosion(proj);
        const impactX = proj.x + proj.width / 2;
        const impactY = proj.y + proj.height / 2;
        createImpactZone(proj, impactX, impactY);
        finishAttack(diagnostics, proj.id);
        return false;
      }
    }

    const victim = players[proj.ownerId === 1 ? 1 : 0];
    const canHitVictim = !victim.isEvading && !victim.isInvulnerable &&
      !(projectilePierces(proj, 'player') && now - (proj.lastHitTime[victim.id] || 0) < (proj.type === 'large-snowball' ? 50 : 100)) &&
      (proj.type !== 'bat' || !(proj.returnPhase === 'returning' ? proj.hasHitReturn : proj.hasHitForward));
    let bodyTime = canHitVictim
      ? getProjectileCollisionTime(proj, previousPosition, { ...victim, width: PLAYER_SIZE, height: PLAYER_SIZE }) ?? Infinity
      : Infinity;
    for (const clone of nextClones) {
      if (clone.id !== proj.ownerId && !clone.isEvading && !clone.isInvulnerable &&
        !(projectilePierces(proj, 'player') && now - (proj.lastHitTime[clone.id] || 0) < (proj.type === 'large-snowball' ? 50 : 100)) &&
        (proj.type !== 'bat' || !proj.hasHitForward)) {
        bodyTime = Math.min(bodyTime, getProjectileCollisionTime(proj, previousPosition,
          { ...clone, width: PLAYER_SIZE, height: PLAYER_SIZE }) ?? Infinity);
      }
    }
    let firstSword: AttackHitbox | undefined;
    let swordTime = Infinity;
    if (proj.canBeDeflected) {
      for (const hitbox of attackHitboxes) {
        if (hitbox.ownerId === proj.ownerId || !hitbox.canDeflectProjectiles || now - hitbox.createdAt > hitbox.duration) continue;
        const time = getProjectileCollisionTime(proj, previousPosition, hitbox);
        if (time !== null && time < swordTime) { swordTime = time; firstSword = hitbox; }
      }
    }

    let vine: GameEngineState['vineShields'][number] | undefined;
    let vineTime = Infinity;
    if (mapId === 'jungle') {
      for (const candidate of prev.vineShields) {
        if (!activeVine(candidate, now) || brokenVines.has(candidate.id)) continue;
        const time = getProjectileCollisionTime(proj, previousPosition, candidate);
        if (time !== null && time < vineTime) { vineTime = time; vine = candidate; }
      }
    }
    const hitCoil = findProjectileCoilContact(proj, hazardZones, previousPosition);
    const coilTime = hitCoil ? getProjectileCollisionTime(proj, previousPosition, hitCoil) ?? Infinity : Infinity;
    const worldContacts = [
      ...(vine ? [{ kind: 'vine' as const, time: vineTime }] : []),
      ...(hitCoil ? [{ kind: 'coil' as const, time: coilTime }] : []),
    ].sort((a, b) => a.time - b.time);
    const bodyBlockTime = projectilePierces(proj, 'player') ? Infinity : bodyTime;
    for (const contact of worldContacts) {
      if (contact.time >= Math.min(bodyBlockTime, swordTime)) break;
      if (contact.kind === 'vine' && vine) {
        brokenVines.add(vine.id);
        const x = previousPosition.x + (proj.x - previousPosition.x) * vineTime + proj.width / 2;
        const y = previousPosition.y + (proj.y - previousPosition.y) * vineTime + proj.height / 2;
        emitExplosion(proj, vine);
        createImpactZone(proj, x, y);
        if (!projectilePierces(proj, 'vine')) {
          finishAttack(diagnostics, proj.id);
          return false;
        }
      } else if (contact.kind === 'coil' && hitCoil) {
        const x = previousPosition.x + (proj.x - previousPosition.x) * coilTime + proj.width / 2;
        const y = previousPosition.y + (proj.y - previousPosition.y) * coilTime + proj.height / 2;
        emitExplosion(proj, hitCoil);
        createImpactZone(proj, x, y);
        coilDamageMap.set(hitCoil.id, (coilDamageMap.get(hitCoil.id) || 0) + proj.damage);
        if (projectilePierces(proj, 'coil')) {
          proj.hitCoilIds = [...(proj.hitCoilIds || []), hitCoil.id];
        } else {
          finishAttack(diagnostics, proj.id);
          return false;
        }
      }
    }

    // Resolve a sword reached before the body; fast projectiles cannot tunnel past it.
    if (firstSword && swordTime < bodyTime) {
      recordBlocked(diagnostics, { id: firstSword.ownerId, isClone: diagnostics?.entityClones[firstSword.id] }, proj.damage, 'attack');
      recordKatanaDeflect(diagnostics, proj.id);
      finishAttack(diagnostics, proj.id);
      proj.x = previousPosition.x + (proj.x - previousPosition.x) * swordTime;
      proj.y = previousPosition.y + (proj.y - previousPosition.y) * swordTime;
      proj.velocityX *= -1;
      proj.ownerId = firstSword.ownerId;
      recordMeleeDeflection(diagnostics, firstSword.id);
      const source = entityDamageSource(diagnostics, firstSword, 'direct');
      if (source.action) {
        recordEntityAction(diagnostics, proj, source.action, source.actionId ?? firstSword.id, source.isClone);
        // The deflected projectile continues as the defender's attack.
        recordAttackEmission(diagnostics, proj, 'projectile', source.action, source.isClone ?? false);
      }
      return true;
    }

    const contact = resolveProjectileFighterContact({
      proj, previousPosition, now, players, nextClones, diagnostics, hazardZones, newlySpawnedProjectiles, random,
      createProjectile, applyDamage, setHealth, emitExplosion, createImpactZone,
    });
    if (contact !== undefined) return contact;

    // If it's a returning projectile, check if it hits the owner to heal
    if (proj.isReturning) {
      const owner = players[proj.ownerId - 1];
      const timeSinceCreated = now - proj.createdAt;
      if (proj.type === 'bat' ? proj.returnPhase === 'returning' : timeSinceCreated > proj.lifetime * BAT_RETURN_FRACTION) {
        if (checkCollision(
          proj.x, proj.y, proj.width, proj.height,
          owner.x, owner.y, PLAYER_SIZE, PLAYER_SIZE
        )) {
          // For bat: heal base 67% of damage + bonus from hits
          if (proj.type === 'bat') {
            const baseHeal = 0;
            const bonusHeal = (proj.damageAccumulated || 0) * BAT_CATCH_HEAL;
            const totalHeal = baseHeal + bonusHeal;
            if (totalHeal > 0) {
              setHealth(players[proj.ownerId - 1], Math.min(
                players[proj.ownerId - 1].maxHealth,
                players[proj.ownerId - 1].health + totalHeal
              ), entityDamageSource(diagnostics, proj, 'direct'));
            }
          } else {
            // Other returning projectiles: heal only from accumulated damage
            const healAmount = (proj.damageAccumulated || 0) * 0.67;
            if (healAmount > 0) {
              setHealth(players[proj.ownerId - 1], Math.min(
                players[proj.ownerId - 1].maxHealth,
                players[proj.ownerId - 1].health + healAmount
              ), entityDamageSource(diagnostics, proj, 'direct'));
            }
          }
          finishAttack(diagnostics, proj.id);
          return false; // Remove projectile immediately
        }
      }
    }

    return true;
  });

  projectiles = [...projectiles, ...newlySpawnedProjectiles];

  return { projectiles, attackHitboxes, explosionEffects, emitExplosion };
}
