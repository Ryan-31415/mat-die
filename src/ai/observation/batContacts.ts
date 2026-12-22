import { PLAYER_SIZE } from '@/types/game';
import { getProjectileCollisionTime } from '@/types/projectile';
import { BAT_RETURN_FRACTION, playerOverlapsRect, shieldFacesX } from '@/types/combatPhysics';
import type { AIWorld } from '@/ai/observation/world';
import type { AIParameters } from '@/types/ai';

/** Conservative attribution from two permitted observations, not engine hit flags.
 * Missing or ambiguous evidence is not proof of a hit. Do not invent damage
 * from a collision alone or re-count the same observed loss. */
export function inferBatContacts(current: AIWorld, previous: AIWorld | undefined, parameters: AIParameters, observerId: 1 | 2) {
  if (!previous || current.now <= previous.now || current.now - previous.now > 1100) return;
  for (const bat of current.projectiles) {
    if (bat.type !== 'bat') continue;
    const old = previous.projectiles.find(p => p.id === bat.id && p.ownerId === bat.ownerId);
    if (!old) continue;
    const target = current.players[bat.ownerId === 1 ? 1 : 0];
    const before = previous.players[bat.ownerId === 1 ? 1 : 0];
    const owner = current.players[bat.ownerId - 1];
    const towardOwner = (owner.x + PLAYER_SIZE / 2 - bat.x - bat.width / 2) * (bat.x - old.x) +
      (owner.y + PLAYER_SIZE / 2 - bat.y - bat.height / 2) * (bat.y - old.y);
    // Return is irreversible; age is based on the observed launch time.
    if (old.returnPhase === 'returning' ||
        current.now - bat.createdAt > bat.lifetime * BAT_RETURN_FRACTION && towardOwner > 0)
      bat.returnPhase = 'returning';
    bat.hasHitForward = old.hasHitForward;
    bat.hasHitReturn = old.hasHitReturn;
    bat.hasLeftForwardTarget = old.hasLeftForwardTarget;
    bat.damageAccumulated = old.damageAccumulated ?? 0;

    // Sweep in the target's frame of reference so its displacement is included.
    const relativeStart = { x: old.x + target.x - before.x, y: old.y + target.y - before.y };
    const contact = getProjectileCollisionTime(bat, relativeStart, { ...target, width: PLAYER_SIZE, height: PLAYER_SIZE });
    if (contact === null) {
      if (bat.hasHitForward && !playerOverlapsRect(target, bat)) bat.hasLeftForwardTarget = true;
      continue;
    }
    // An observation interval spanning the turn cannot distinguish the two phases.
    const stablePhase = old.returnPhase === bat.returnPhase;
    if (!stablePhase) continue;
    const returning = bat.returnPhase === 'returning';
    if (returning ? bat.hasHitReturn || bat.hasHitForward && !bat.hasLeftForwardTarget : bat.hasHitForward) continue;
    if (target.id !== observerId && !parameters.information.health) continue;
    const loss = before.health - target.health;
    if (loss <= 0 || target.isInvulnerable || target.isEvading || shieldFacesX(target, old.x + bat.width / 2)) continue;
    // Conservative: another observed source or periodic damage makes attribution ambiguous.
    const competing = [previous, current].some(world =>
      world.projectiles.some(p => p.ownerId === bat.ownerId && p.id !== bat.id) ||
      world.attackHitboxes.some(h => h.ownerId === bat.ownerId && playerOverlapsRect(target, h)) ||
      world.hazardZones.some(z => z.ownerId !== target.id && playerOverlapsRect(target, z)) ||
      world.lightningStrikes.some(strike => strike.struck && Math.abs(strike.x - target.x - PLAYER_SIZE / 2) < 60) ||
      world.mapId === 'volcano' || world.sandstormActive);
    if (competing || before.isBurning || before.isPoisoned || target.isBurning || target.isPoisoned || owner.isFlying ||
        owner.isAttacking || previous.players[bat.ownerId - 1].isAttacking || previous.players[bat.ownerId - 1].isFlying) continue;
    // The observed integer HP loss is a proxy, not the true damage amount.
    if (returning) bat.hasHitReturn = true;
    else bat.hasHitForward = true;
    bat.damageAccumulated += Math.min(loss, Math.max(0, bat.damage) * 1.25 + 1);
  }
}
