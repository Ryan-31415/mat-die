import { ARENA,PLAYER_SIZE,type CharacterType,type Player } from './game';
import { COYOTE_TIME,GRAVITY,JUMP_FORCE,MAX_FALL_SPEED,type Platform } from './platform';
import type { HazardZone } from './projectile';

export const FLOOR_Y = ARENA.height - ARENA.padding - PLAYER_SIZE;
export const NINJA_DASH_DISTANCE = 280;
export const NINJA_PARRY_MS = 120;
export const GLADIATOR_ENRAGE = { damageBoost: 0.25, speedBoost: 0.25, damageReduction: 0.15 } as const;
export const NINJA_STEALTH = { damageBoost: 0.25, speedBoost: 0.40 } as const;
const BASIC_MELEE_RULES: Record<CharacterType, Readonly<{
  xOffset: number; yOffset: number; extraWidth: number; height: number; duration: number; canDeflectProjectiles: boolean;
}> | null> = {
  gladiator: { xOffset: 0, yOffset: 0, extraWidth: PLAYER_SIZE, height: PLAYER_SIZE, duration: 200, canDeflectProjectiles: false },
  ninja: { xOffset: 0, yOffset: -10, extraWidth: PLAYER_SIZE, height: PLAYER_SIZE * 1.1, duration: NINJA_PARRY_MS, canDeflectProjectiles: true },
  reaper: { xOffset: -10, yOffset: -10, extraWidth: PLAYER_SIZE + 20, height: PLAYER_SIZE + 20, duration: 250, canDeflectProjectiles: false },
  archer: null, mage: null, scientist: null, hunter: null, 'ice-mage': null, hacker: null, rocketeer: null,
};
export interface BasicMeleeGeometry {
  x: number; y: number; width: number; height: number; duration: number; canDeflectProjectiles: boolean; sourceX: number;
}
/** Pure public rules. The original attacks include the fighter's body for overlapping targets. */
export function basicMeleeGeometry(player: Pick<Player, 'character' | 'x' | 'y' | 'facingRight'>): BasicMeleeGeometry | null {
  if (!player.character) return null;
  const rule = BASIC_MELEE_RULES[player.character.id];
  if (!rule) return null;
  return { x: (player.facingRight ? player.x : player.x - player.character.attackRange) + rule.xOffset,
    y: player.y + rule.yOffset, width: player.character.attackRange + rule.extraWidth, height: rule.height,
    duration: rule.duration, canDeflectProjectiles: rule.canDeflectProjectiles, sourceX: player.x + PLAYER_SIZE / 2 };
}
export const clampPlayerX = (x: number) => Math.max(ARENA.padding, Math.min(ARENA.width - ARENA.padding - PLAYER_SIZE, x));
export const shieldFacesX = (defender: Pick<Player, 'x' | 'facingRight' | 'isShielding'>, sourceCenterX: number) =>
  defender.isShielding && (sourceCenterX - defender.x - PLAYER_SIZE / 2) * (defender.facingRight ? 1 : -1) > 0;

export const canHoldShield = (mana: number, activationCost: number, isShielding: boolean) =>
  isShielding ? mana > 0 : mana >= activationCost;

export const shieldUpkeepMana = (activationCost: number, elapsedMs: number) => activationCost * elapsedMs / 100;

export function stepCoilMotion(next: HazardZone, platforms: readonly Platform[], deltaTime: number) {
  if (next.isGrounded) return next;
  next.velocityY = Math.min(MAX_FALL_SPEED, (next.velocityY || 0) + GRAVITY * (deltaTime / 1000));
  const nextY = next.y + next.velocityY * (deltaTime / 1000);
  const landing = platforms.find(platform => next.x + next.width > platform.x && next.x < platform.x + platform.width &&
    next.y + next.height <= platform.y + (platform.type === 'one-way' ? 10 : 0) && nextY + next.height >= platform.y);
  if (landing) {
    next.y = landing.y - next.height; next.velocityY = 0; next.isGrounded = true;
  } else {
    next.y = Math.min(ARENA.height - ARENA.padding - next.height, nextY);
    if (next.y >= ARENA.height - ARENA.padding - next.height) { next.velocityY = 0; next.isGrounded = true; }
  }
  return next;
}

/** World units per second; matches the engine's original speed * dt / 16 * 1.2. */
export function playerMoveSpeed(player: Pick<Player, 'character' | 'rootDuration' | 'isShielding' |
  'isChargingSkill' | 'skillChargeStartTime' | 'isSlowed' | 'slowAmount' | 'freezeGauge' | 'speedBoost'>, now: number,
  isShielding = player.isShielding): number {
  if (!player.character || player.rootDuration > 0) return 0;
  let speed = player.character.speed * 75;
  if (isShielding) speed *= 0.33;
  if (player.isChargingSkill) speed *= now - (player.skillChargeStartTime ?? now) >= 875 ? 0.6 : 0.67;
  if (player.isSlowed) speed *= 1 - player.slowAmount;
  speed *= Math.max(0, 1 - player.freezeGauge * 0.1);
  return speed * (1 + player.speedBoost);
}

export function sandstormImpulse(now: number, dt: number, direction: 'left' | 'right'): number {
  return (direction === 'right' ? 120 : -120) * (1 + Math.sin(now / 500) * 0.5) * dt * 10;
}

export function platformCollision(point: { x: number; y: number }, newY: number, vy: number, platforms: readonly Platform[]) {
  for (const platform of platforms) {
    if (point.x + PLAYER_SIZE <= platform.x || point.x >= platform.x + platform.width) continue;
    if (vy >= 0 && point.y + PLAYER_SIZE <= platform.y + (platform.type === 'one-way' ? 10 : 0) && newY + PLAYER_SIZE >= platform.y) {
      return { y: platform.y - PLAYER_SIZE, isGrounded: true, platform };
    }
    if (platform.type === 'solid' && vy < 0 && point.y >= platform.y + platform.height && newY < platform.y + platform.height) {
      return { y: platform.y + platform.height, isGrounded: false, platform: null };
    }
  }
  return { y: newY, isGrounded: false, platform: null };
}

export interface PlayerMovementInput {
  left: boolean; right: boolean; jump: boolean; down: boolean;
}

/** Mutates a caller-owned copy after status timers, before shield upkeep and movement. */
export function stepPlayerForces(next: Player, deltaTime: number) {
  if (!next.isFlying && (!next.isGrounded || next.velocityY < 0)) {
    next.velocityY += GRAVITY * (deltaTime / 1000);
    next.velocityY = Math.min(MAX_FALL_SPEED, next.velocityY);
  } else if (next.isFlying) next.velocityY = 0;
  const decayX = Math.abs(next.knockbackVelocityX) > 10;
  const decayY = Math.abs(next.knockbackVelocityY) > 10;
  const decay = decayX || decayY ? Math.pow(0.9, deltaTime / 16) : 0;
  next.knockbackVelocityX = decayX ? next.knockbackVelocityX * decay : 0;
  next.knockbackVelocityY = decayY ? next.knockbackVelocityY * decay : 0;
  return next;
}

/** Post-force movement with already resolved controls and shield/charge state. No action or status updates. */
export function stepPlayerMovement(next: Player, input: Readonly<PlayerMovementInput>, platforms: readonly Platform[],
  inBlizzard: boolean, now: number, deltaTime: number) {
  if (next.isStunned || next.isFrozen) {
    next.x = clampPlayerX(next.x + next.knockbackVelocityX * (deltaTime / 1000));
    let newY = next.y + (next.velocityY + next.knockbackVelocityY) * (deltaTime / 1000);
    const result = !next.isFlying ? platformCollision(next, newY, next.velocityY + next.knockbackVelocityY, platforms) : null;
    if (result?.isGrounded && !next.isFlying) {
      newY = result.y;
      next.velocityY = 0; next.knockbackVelocityY = 0; next.isGrounded = true;
    } else next.isGrounded = false;
    // Preserve this branch's original floor/coyote bookkeeping, distinct from normal movement.
    next.y = Math.max(ARENA.padding, Math.min(FLOOR_Y, newY));
    return next;
  }

  const speed = playerMoveSpeed(next, now) / 75;
  let dx = Number(input.right) - Number(input.left), dy = 0;
  if (next.isFlying) {
    dy = Number(input.down) - Number(input.jump);
    if (dx === 0) dx = next.facingRight ? 1 : -1;
    const length = Math.sqrt(dx * dx + dy * dy);
    if (length > 0) { dx /= length; dy /= length; }
  }
  if (dx > 0) next.facingRight = true;
  else if (dx < 0) next.facingRight = false;
  const moveAmount = speed * (deltaTime / 16) * 1.2;
  if (inBlizzard) {
    next.velocityX += dx * (speed * 100) * (deltaTime / 1000);
    next.velocityX *= Math.pow(0.99, deltaTime / 16);
    let newX = next.x + next.velocityX * (deltaTime / 1000);
    newX += next.knockbackVelocityX * (deltaTime / 1000);
    next.x = clampPlayerX(newX);
    if (next.x <= ARENA.padding || next.x >= ARENA.width - ARENA.padding - PLAYER_SIZE) next.velocityX *= -0.5;
  } else {
    let newX = next.x + dx * moveAmount;
    newX += next.knockbackVelocityX * (deltaTime / 1000);
    next.x = clampPlayerX(newX);
    next.velocityX = 0;
  }
  const canJump = next.isGrounded || now - next.lastGroundedTime < COYOTE_TIME;
  if (input.jump && canJump && !next.isJumping) {
    next.velocityY = JUMP_FORCE; next.isJumping = true; next.isGrounded = false;
  }
  if (!input.jump) next.isJumping = false;
  let newY = next.y;
  if (next.isFlying) newY += dy * moveAmount;
  else newY += next.velocityY * (deltaTime / 1000);
  newY += next.knockbackVelocityY * (deltaTime / 1000);
  const result = !next.isFlying ? platformCollision(next, newY, next.velocityY + next.knockbackVelocityY, platforms) : null;
  if (result?.isGrounded) {
    newY = result.y;
    next.velocityY = 0; next.knockbackVelocityY = 0; next.isGrounded = true; next.lastGroundedTime = now;
    if (input.down && result.platform?.type === 'one-way' && !next.isJumping) {
      next.isGrounded = false; newY += 25; next.velocityY = 300;
    }
  } else next.isGrounded = false;
  newY = Math.max(ARENA.padding, Math.min(FLOOR_Y, newY));
  if (newY >= FLOOR_Y) {
    newY = FLOOR_Y;
    next.velocityY = 0; next.knockbackVelocityY = 0; next.isGrounded = true; next.lastGroundedTime = now;
  }
  next.y = newY;
  return next;
}

export function fallStep(point: { x: number; y: number }, velocityY: number, dt: number, platforms: readonly Platform[]) {
  const vy = Math.min(MAX_FALL_SPEED, velocityY + GRAVITY * dt);
  const result = platformCollision(point, point.y + vy * dt, vy, platforms);
  return { y: Math.max(ARENA.padding, Math.min(FLOOR_Y, result.y)), vy: result.isGrounded || result.y >= FLOOR_Y ? 0 : vy };
}

export * from '@/game/rules/combatConstants';
export * from '@/game/rules/projectileMotion';
export * from '@/game/rules/playerStatus';
export * from '@/game/rules/combatGeometry';
