import type { Player } from '@/types/game';
import { PLAYER_SIZE } from '@/types/game';
import { COYOTE_TIME } from '@/types/platform';
import { playerOverlapsRect, stepPlayerMobilityBuffs, stepPlayerSlowAndRoot, stepProjectileMotion } from '@/types/combatPhysics';
import { projectileProperties, type Projectile, type ProjectileLaunch } from '@/types/projectile';
import { AI_DT, type AIFrame } from '@/ai/observation/world';
import { applyDamageRaw, damageAfterReduction } from '@/engine/round/combat';

type Point = Pick<Player, 'x' | 'y'>;

export function verticalOptions(p: Player, now: number) {
  return {
    phase: p.isGrounded ? 'ground' : p.velocityY < 0 ? 'rising' : p.velocityY > 0 ? 'falling' : 'apex',
    jump: !p.isFrozen && !p.isStunned && !p.isJumping && (p.isGrounded || now - p.lastGroundedTime < COYOTE_TIME),
    flight: p.isFlying,
  };
}

// Project only state changes visible to this observer. Zero can also be a masked timer.
function changesBy(p: Player, ms: number) {
  return p.buffDuration && p.buffDuration <= ms || p.invisibleDuration && p.invisibleDuration <= ms ||
    p.invulnerableDuration && p.invulnerableDuration <= ms || p.evadeDuration && p.evadeDuration <= ms ||
    p.stunDuration && p.stunDuration <= ms || p.frozenDuration && p.frozenDuration <= ms ||
    p.markDuration && p.markDuration <= ms || p.hackedDuration && p.hackedDuration <= ms ||
    p.mageUltimateDuration && p.mageUltimateDuration <= ms ||
    p.regenDuration || p.isPoisoned || p.isBurning || p.rootDuration;
}

export function projectedStates(p: Player, frame: AIFrame) {
  // Slowing affects movement, but by itself cannot change damage or disable an attack.
  if (!changesBy(p, frame.times[frame.steps] * 1000)) return undefined;
  const states: Player[] = [];
  return (step: number) => states[step] ??= atTime(p, frame.times[step] * 1000);
}

export function atTime(p: Player, ms: number) {
  if (!p.slowDuration && !changesBy(p, ms)) return p;
  const next = { ...p };
  stepPlayerMobilityBuffs(next, ms);
  stepPlayerSlowAndRoot(next, ms);
  if (p.evadeDuration > 0 && ms >= p.evadeDuration) next.isEvading = false;
  if (p.stunDuration > 0 && ms >= p.stunDuration) next.isStunned = false;
  if (p.frozenDuration > 0 && ms >= p.frozenDuration) next.isFrozen = false;
  if (p.markDuration && ms >= p.markDuration) next.isMarked = false;
  if (p.hackedDuration > 0 && ms >= p.hackedDuration) next.isHacked = false;
  if (p.mageUltimateDuration > 0 && ms >= p.mageUltimateDuration) next.damageBoost = 0;
  if (p.regenDuration > 0) next.health = Math.min(p.maxHealth, p.health + p.healthRegen * Math.min(ms, p.regenDuration) / 1000);
  if (p.isPoisoned) next.health -= p.maxHealth * 0.013 * Math.min(ms, p.poisonDuration) / 1000;
  // shortcut: lastBurnTick is hidden, use fractional ticks until the phase is observable.
  if (p.isBurning) next.health -= p.burnDamagePerTick * Math.min(ms, p.burnDuration) / 250;
  next.health = Math.max(0, next.health);
  return next;
}

export function basicPower(p: Player, overtime: boolean, inside = false) {
  return p.character!.attackDamage * (1 + p.damageBoost - (p.isHacked ? 0.2 : 0) +
    (inside && p.character!.id === 'hacker' ? 0.25 : 0)) * (overtime ? 2 : 1);
}

function adjustedDamage(target: Player, damage: number, attacker?: Player) {
  if (attacker) {
    if (attacker.character?.id === 'hunter' && target.health <= target.maxHealth / 2) damage *= 1.15;
    if (target.isMarked && target.markOwnerId === attacker.id) damage *= 1.25;
  }
  return damage;
}

export function contactLoss(target: Player, damage: number, attacker?: Player) {
  damage = adjustedDamage(target, damage, attacker);
  if (!target.isInvulnerable && !target.isEvading && !target.dodgesRemaining && !target.isFrozen)
    return Math.min(target.health, damageAfterReduction(target, damage));
  return target.health - applyDamageRaw(target, damage, !attacker).player.health;
}

export function contactSequence() {
  let lost = 0, dodged = 0, evadeUntil = 0, thawed = false;
  return {
    evading: (ms: number) => ms < evadeUntil,
    hit(p: Player, ms: number, damage: number, attacker?: Player) {
      const target = lost || dodged || thawed ? {
        ...p, health: Math.max(0, p.health - lost), isFrozen: p.isFrozen && !thawed,
        dodgesRemaining: Math.max(0, p.dodgesRemaining - dodged), isEvading: p.isEvading || ms < evadeUntil,
      } : p;
      const result = applyDamageRaw(target, adjustedDamage(target, damage, attacker), !attacker);
      if (result.dodged) {
        dodged++;
        evadeUntil = ms + result.player.evadeDuration;
      }
      if (target.isFrozen && !result.player.isFrozen) thawed = true;
      const loss = target.health - result.player.health;
      lost += loss;
      return loss;
    },
  };
}

export function inOwnSpace(frame: AIFrame, p: Player, point: Point, ageMs: number) {
  return p.character?.id === 'hacker' && frame.zones.some(z => z.type === 'packet-block-zone' &&
    z.ownerId === p.id && frame.world.now + ageMs - z.createdAt <= z.duration && playerOverlapsRect(point, z));
}

export function silenceLoss(frame: AIFrame, p: Player, start: number, duration: number) {
  const c = p.character!;
  const end = Math.min(start + duration, frame.forecasts?.environment.horizonMs ?? frame.times[frame.steps] * 1000);
  const free = Math.max(start, p.silenceDuration, p.stunDuration, p.frozenDuration);
  if (end <= free || p.isClone) return 0;
  const mana = p.mana + (p.isChargingSkill || p.isShielding ? 0 :
    c.manaRegen * p.maxMana / 100 * end / 1000 * (frame.world.isOvertime ? 2 : 1));
  const ready = Math.max(free, p.skillCooldownRemaining);
  const skill = mana >= c.skill.manaCost || p.isShielding && p.mana > 0;
  const known = frame.world.knowledge?.observerId === p.id ? undefined : frame.world.knowledge;
  const blocked = known?.mana === 'unknown' ? 0 :
    Math.max(0, end - (mana >= c.ultimate.manaCost ? free : skill && known?.skill !== 'unknown' ? ready : end));
  const charge = p.isChargingSkill ? Math.min(1, (frame.world.now + start - (p.skillChargeStartTime ?? frame.world.now)) / 1750) : 0;
  const interrupted = Math.max(charge, Math.min(1, p.archerBurstRemaining ?? 0));
  return c.attackDamage * Math.max(interrupted, blocked / c.attackCooldown);
}

// The engine sweeps the projectile against the target's post-movement rectangle.
export function straightShotArrival(frame: AIFrame, shot: ProjectileLaunch, targets: readonly Point[], last: number) {
  const projectile: Projectile = {
    ...projectileProperties(shot.type, shot.velocityX, shot.velocityY), ...shot,
    id: 'forecast', ownerId: 1, x: 0, y: 0, createdAt: 0, lastHitTime: {},
  };
  const width = PLAYER_SIZE + projectile.width, halfHeight = (PLAYER_SIZE + projectile.height) / 2;
  function distances(first: number) {
    const p = { ...projectile };
    const reach = new Float64Array(last + 1);
    reach[0] = width / 2;
    for (let i = 1; i <= last; i++) {
      stepProjectileMotion(p, p, frame.times[i] * 1000, i === 1 ? first : AI_DT);
      reach[i] = Math.abs(p.x) + width / 2;
    }
    return reach;
  }
  const future = distances(AI_DT);
  const immediate = frame.times[1] === AI_DT ? future : distances(frame.times[1]);
  // Reuse only the horizontal entry, never a later vertical hit or a miss.
  let monotone = true, entry = 1;
  for (let i = 2; i <= last; i++) {
    if (Math.abs(targets[i].x - targets[i - 1].x) > Math.abs(shot.velocityX) * AI_DT) { monotone = false; break; }
  }
  return (step: number, origin: Point, facingRight: boolean) => {
    if (step > last) return last + 1;
    const reach = step === 1 ? immediate : future;
    const direction = facingRight ? 1 : -1;
    entry = monotone ? Math.max(step, entry) : step;
    while (entry > step && (targets[entry - 1].x - origin.x) * direction <= reach[entry - step]) entry--;
    while (entry <= last && (targets[entry].x - origin.x) * direction > reach[entry - step + 1]) entry++;
    for (let i = entry; i <= last; i++) {
      const x = (targets[i].x - origin.x) * direction;
      if (x < reach[i - step] - width && monotone) break;
      if (x >= reach[i - step] - width && x <= reach[i - step + 1] && Math.abs(targets[i].y - origin.y) <= halfHeight) return i;
    }
    return last + 1;
  };
}

export function overlapWeight(distance: number, reach: number, error: number) {
  return error > 0 ? Math.max(0, Math.min(1, (reach + error - Math.abs(distance)) / (2 * error))) :
    Number(Math.abs(distance) < reach);
}

export function swapValue(frame: AIFrame, self: Player, enemy: Player, from: Point, to: Point, step: number) {
  const ms = frame.times[step] * 1000;
  const age = ms - frame.times[1] * 1000;
  const remaining = Math.max(0, Math.min(...Object.values(frame.forecasts ?? {}).map(f => f.horizonMs),
    frame.times[frame.steps] * 1000) - ms);
  const target = atTime(enemy, ms);
  const hit = contactLoss(target, basicPower(atTime(self, frame.world.deltaTime), frame.world.isOvertime, true), self);
  const value = (p: Player, point: Point) => {
    let loss = 0, silence = 0;
    for (const z of frame.zones) {
      const time = Math.min(remaining, z.duration - (frame.world.now + age - z.createdAt));
      if (time <= 0 || z.ownerId === p.id) continue;
      if (z.type === 'tesla-coil') {
        if (Math.hypot(point.x - z.x, point.y - z.y) < (z.attackRange ?? 150))
          loss += contactLoss(p, z.damage) * time / Math.max(1, z.attackCooldown ?? 200);
      } else if (playerOverlapsRect(point, z)) {
        if (z.type === 'packet-block-zone') {
          const exit = Math.min(point.x + PLAYER_SIZE - z.x, z.x + z.width - point.x);
          const stay = Math.min(time, Math.max(0, p.rootDuration - ms) + exit / (p.character!.speed * 75) * 1000);
          silence = Math.max(silence, silenceLoss(frame, p, ms, stay + 400));
        } else loss += contactLoss(p, z.damage) * (z.type === 'bear-trap' ? 1 : time / Math.max(1, z.tickRate));
      }
    }
    return loss + silence;
  };
  const lostBoost = inOwnSpace(frame, self, from, age) && !inOwnSpace(frame, self, to, age)
    ? self.character!.attackDamage * 0.25 * Math.min(1, remaining / self.character!.attackCooldown) : 0;
  const selfRisk = value(self, to) - value(self, from) + lostBoost;
  const enemyRisk = value(enemy, from) - value(enemy, to);
  return { hit, selfRisk, enemyRisk, ms };
}
