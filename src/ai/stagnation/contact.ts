import { ARENA, PLAYER_SIZE, type Player } from '@/types/game';
import { getProjectileCollisionTime } from '@/types/projectile';
import { basicMeleeGeometry, shieldFacesX, LIGHTNING_RADIUS, LIGHTNING_WARNING_MS, playerOverlapsRect, stepProjectileMotion } from '@/types/combatPhysics';
import type { AIWorld } from '@/ai/observation/world';

export interface DamageEvidence {
  attack?: 'projectile' | 'melee' | 'zone';
  periodic?: 'poison' | 'burn';
  loss: number;
  possibleOpponent: boolean;
  environment: boolean;
  opponent: number;
  unknown: number;
}

type ContactWorld = Pick<AIWorld, 'now' | 'deltaTime' | 'mapId' | 'players' | 'projectiles' |
  'platforms' | 'attackHitboxes' | 'hazardZones' | 'lightningStrikes' | 'sandstormActive'>;

export function contactSnapshot(world: AIWorld): ContactWorld {
  const { now, deltaTime, mapId, players, projectiles, platforms, attackHitboxes, hazardZones, lightningStrikes, sandstormActive } = world;
  return { now, deltaTime, mapId, players, projectiles, platforms, attackHitboxes, hazardZones, lightningStrikes, sandstormActive };
}

export function observeDamage(world: ContactWorld, previous: ContactWorld | undefined, target: Player, allowMelee = true, exactZones = true): DamageEvidence | undefined {
  const before = previous?.players[target.id - 1];
  if (!previous || !before || before.health <= target.health) return;
  const loss = (before.health - target.health) / target.maxHealth;
  const elapsed = world.now - previous.now;
  if (elapsed <= 0 || elapsed > 250) return { loss, possibleOpponent: false, environment: false, opponent: 0, unknown: loss };

  const from = previous.now - previous.deltaTime;
  const to = world.now - world.deltaTime;
  const at = (x: number) => Math.abs(target.x + PLAYER_SIZE / 2 - x) < LIGHTNING_RADIUS ||
    Math.abs(before.x + PLAYER_SIZE / 2 - x) < LIGHTNING_RADIUS;
  const environment = world.lightningStrikes.some(s => s.struck && at(s.x) &&
      s.warningStart + LIGHTNING_WARNING_MS >= from && s.warningStart + LIGHTNING_WARNING_MS <= world.now) ||
    (target.isBurning && target.velocityY < 0 && target.y + PLAYER_SIZE >= ARENA.height - ARENA.padding - 5) ||
    ((world.sandstormActive || previous.sandstormActive) && Math.floor(from / 1500) !== Math.floor(to / 1500));
  // The engine may spawn and consume a basic hitbox in a single tick.
  const attacker = world.players[2 - target.id];
  const priorAttacker = previous.players[2 - target.id];
  const onset = attacker.isAttacking && !priorAttacker.isAttacking;
  const swing = allowMelee && onset && basicMeleeGeometry(attacker);
  const impulse = Math.abs(target.knockbackVelocityX - before.knockbackVelocityX) > 1 &&
    Math.abs(target.knockbackVelocityX) > Math.abs(before.knockbackVelocityX);
  const instant = swing && impulse && !shieldFacesX(target, swing.sourceX) &&
    (playerOverlapsRect(target, swing) || playerOverlapsRect(before, swing));
  // Only accept the public per-tick effect amount. A concurrent hit,
  // rounded health, or an uncertain source must not become a new attack.
  const poisonTick = 0.013 * elapsed / 1000;
  const poison = before.isPoisoned && target.isPoisoned && Math.abs(loss - poisonTick) < 1e-9;
  const burn = before.isBurning && before.burnOwner === attacker.id && before.burnDamagePerTick > 0 &&
    Math.abs(loss * target.maxHealth - before.burnDamagePerTick) < 1e-9;
  if (!environment && (poison || burn)) {
    return { loss, environment, periodic: poison ? 'poison' : 'burn', possibleOpponent: false, opponent: loss, unknown: 0 };
  }
  const melee = instant || previous.attackHitboxes.some(h => h.ownerId !== target.id &&
    h.createdAt + h.duration >= from && !world.attackHitboxes.some(current => current.id === h.id) &&
    (playerOverlapsRect(before, h) || playerOverlapsRect(target, h)));
  const projectile = previous.projectiles.some(p => {
    if (p.ownerId === target.id) return false;
    const current = world.projectiles.find(shot => shot.id === p.id);
    const lastContact = current?.lastHitTime?.[target.id];
    if (lastContact !== undefined && lastContact > (p.lastHitTime?.[target.id] ?? -Infinity) &&
        lastContact >= from && lastContact <= world.now) return true;
    // Without a contact timestamp, use a short observed sweep. Disappearance
    // alone could also mean expiry, interception or a hit on another body.
    if (current || elapsed > 3 * world.deltaTime + 1e-6 || p.type === 'homing-rocket' || p.isReturning) return false;
    const owner = previous.players[p.ownerId - 1];
    if (to - p.createdAt > p.lifetime) return false;
    const next = stepProjectileMotion({ ...p }, owner, to, elapsed / 1000);
    if (p.hasGravity && p.type !== 'meteor' && world.platforms.some(platform => getProjectileCollisionTime(next, p, platform) !== null)) return false;
    return getProjectileCollisionTime({
      x: next.x - target.x + before.x, y: next.y - target.y + before.y,
      width: p.width, height: p.height,
    }, p, { ...before, width: PLAYER_SIZE, height: PLAYER_SIZE }) !== null;
  });
  const zone = exactZones && world.hazardZones.some(z => z.ownerId === attacker.id &&
    z.lastTick > from && z.lastTick <= world.now && playerOverlapsRect(target, z) &&
    previous.hazardZones.some(old => old.id === z.id && old.lastTick < z.lastTick));
  const attack = projectile ? 'projectile' : melee ? 'melee' : zone ? 'zone' : undefined;
  // A newly applied status can accompany the impact itself. Only an
  // already active effect can explain an independent damage tick.
  const competing = environment || target.isUsingSkill ||
    before.isBurning || (before.isPoisoned && loss <= poisonTick + 1e-9) || before.isUsingSkill ||
    target.isEvading || target.isInvulnerable;
  const possibleOpponent = !environment && !target.isUsingSkill && !before.isUsingSkill &&
    !target.isInvulnerable && !target.isEvading &&
    (attack || impulse || (onset && Math.hypot(target.x - attacker.x, target.y - attacker.y) <= PLAYER_SIZE * 2) ||
      previous.projectiles.some(p => p.ownerId === attacker.id && playerOverlapsRect(target, p, PLAYER_SIZE)) ||
      world.hazardZones.some(z => z.ownerId === attacker.id && playerOverlapsRect(target, z)));
  return { loss, possibleOpponent: (!attack || competing) && !!possibleOpponent, attack, environment, opponent: attack && !competing ? loss : 0,
    unknown: attack && !competing || environment && !attack ? 0 : loss };
}
