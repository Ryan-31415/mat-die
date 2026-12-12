import { z } from 'zod';
import { hazardOverlapsPlayer } from '@/hooks/ai/world';
import type { Stage5Event } from './observer';
import { digest } from './lossless';

const projectile = z.object({ id: z.string(), ownerId: z.union([z.literal(1), z.literal(2)]), type: z.string(),
  velocityX: z.number(), velocityY: z.number(), isSwapMissile: z.boolean().optional() }).passthrough();
const point = z.object({ x: z.number(), y: z.number() });
const player = point.extend({ id: z.union([z.literal(1), z.literal(2)]), isClone: z.boolean().optional(),
  isChargingSkill: z.boolean(), facingRight: z.boolean() }).passthrough();
const proposal = z.object({ action: z.object({ direction: z.number(), jump: z.boolean(), drop: z.boolean() }),
  skill: z.boolean(), attack: z.boolean(), castValue: z.number() });
const choice = z.object({ now: z.number(), playerId: z.number(), self: player, opponent: point,
  originalIndex: z.number(), selectedIndex: z.number(), choices: z.array(z.object({ proposal, risk: z.number(), score: z.number() })) });
export interface ObservedAttack {
  id: string; actionId?: string; ownerId: 1 | 2; type: string; velocityX: number; velocityY: number;
  swapMissile?: boolean; firstContact?: string; contacts: string[]; damage: number;
  effectiveEnemyHit: boolean; swap?: { before: unknown; after: unknown; overlappingHazards: string[] };
  decisionKey?: string;
}
export function createStage5Collector(evaluatedSide: 1 | 2) {
  const events: { clock: number; origin: string; event: Stage5Event }[] = [];
  const seen = new Set<string>(), attacks = new Map<string, ObservedAttack>();
  const scientist = { choices: 0, releases: 0, holds: 0, baselineOppositeRelease: 0, protectedHits: 0,
    releasedWithoutPredictedHit: 0, overcharges: 0, overchargeSelfDamage: 0, receivedWhileCharging: 0 };
  const swaps: { now: number; ownerId: number; projectileId: string }[] = [];
  let postSwapEnvironmentDamage = 0;
  const hacker = { observations: 0, guardReached: 0, legacyGuardReached: 0, overlapChanged: 0,
    releasedRejection: 0, addedRejection: 0, finalAttack: 0 };
  const hackerDecisions = new Set<string>();
  function record(event: Stage5Event, clock: number, origin: string) {
    const key = digest({ clock, origin, event });
    if (seen.has(key)) return; // React updater replay must not multiply observed events.
    seen.add(key); events.push({ clock, origin, event });
    if (event.kind === 'spawn') {
      const value = z.object({ projectile, actionId: z.string().optional() }).parse(event.payload);
      const p = value.projectile;
      attacks.set(p.id, { id: p.id, actionId: value.actionId, ownerId: p.ownerId, type: p.type,
        velocityX: p.velocityX, velocityY: p.velocityY, swapMissile: p.isSwapMissile,
        contacts: [], damage: 0, effectiveEnemyHit: false,
        decisionKey: hackerDecisions.has(`${p.ownerId}:${clock}`) ? `${p.ownerId}:${clock}` : undefined });
    } else if (event.kind === 'hacker-choice') {
      const value = z.object({ actorSide: z.number(), now: z.number(), decision: z.object({
        guardReached: z.boolean(), legacyGuardReached: z.boolean(), swapBeforeMovement: z.boolean(), swapAtLaunch: z.boolean(),
        legacyAttack: z.boolean(), attackAfterGuard: z.boolean(), finalAttack: z.boolean() }).passthrough() }).parse(event.payload);
      const d = value.decision;
      if (value.actorSide !== evaluatedSide) return;
      hackerDecisions.add(`${value.actorSide}:${value.now}`); hacker.observations++;
      hacker.guardReached += Number(d.guardReached); hacker.legacyGuardReached += Number(d.legacyGuardReached);
      hacker.overlapChanged += Number(d.swapBeforeMovement !== d.swapAtLaunch);
      hacker.releasedRejection += Number(!d.legacyAttack && d.attackAfterGuard);
      hacker.addedRejection += Number(d.legacyAttack && !d.attackAfterGuard); hacker.finalAttack += Number(d.finalAttack);
    } else if (event.kind === 'contact') {
      const value = z.object({ projectile, contact: z.string(), targetIsClone: z.boolean().optional() }).parse(event.payload);
      const attack = attacks.get(value.projectile.id);
      if (attack) { attack.firstContact ??= value.contact; attack.contacts.push(value.contact); }
    } else if (event.kind === 'health') {
      const value = z.object({ target: player, before: z.number(), after: z.number(),
        source: z.object({ kind: z.string(), ownerId: z.number().nullable(), entityId: z.string().optional() }).passthrough() }).parse(event.payload);
      const damage = Math.max(0, value.before - value.after);
      const attack = value.source.entityId ? attacks.get(value.source.entityId) : undefined;
      if (attack && value.source.ownerId !== value.target.id && !value.target.isClone) {
        attack.damage += damage; attack.effectiveEnemyHit ||= damage > 0;
      }
      if (value.target.id === evaluatedSide && !value.target.isClone && value.target.isChargingSkill) scientist.receivedWhileCharging += damage;
      if (value.target.id === evaluatedSide && value.source.kind === 'environment' && swaps.some(s => s.ownerId === value.target.id && clock >= s.now && clock - s.now <= 500))
        postSwapEnvironmentDamage += damage;
    } else if (event.kind === 'swap') {
      const value = z.object({ now: z.number(), projectileId: z.string(), ownerId: z.number(),
        before: z.object({ attacker: point, victim: point }), after: z.object({ attacker: point, victim: point }),
        hazards: z.array(z.unknown()) }).parse(event.payload);
      const attack = attacks.get(value.projectileId);
      // The tap is at the actual swap assignment, never inferred from displacement.
      if (attack) {
        const hazards = z.array(z.object({ id: z.string(), type: z.string(), ownerId: z.number(),
          x: z.number(), y: z.number(), width: z.number(), height: z.number() })).parse(value.hazards);
        const destination = { x: z.number().parse(value.after.attacker.x), y: z.number().parse(value.after.attacker.y) };
        attack.swap = { before: value.before, after: value.after, overlappingHazards: hazards
          .filter(zone => zone.ownerId !== value.ownerId && hazardOverlapsPlayer(destination,
            { x: z.number().parse(zone.x), y: z.number().parse(zone.y), width: z.number().parse(zone.width),
              height: z.number().parse(zone.height), type: zone.type === 'blizzard' ? 'blizzard' : undefined })).map(zone => zone.id) };
      }
      swaps.push({ now: value.now, ownerId: value.ownerId, projectileId: value.projectileId });
    } else if (event.kind === 'overcharge') {
      const value = z.object({ damage: z.number(), playerId: z.number() }).parse(event.payload);
      if (value.playerId !== evaluatedSide) return;
      scientist.overcharges++; scientist.overchargeSelfDamage += value.damage;
    } else if (event.kind === 'scientist-choice') {
      const value = choice.parse(event.payload), original = value.choices[value.originalIndex], selected = value.choices[value.selectedIndex];
      if (value.self.isClone || value.playerId !== evaluatedSide) return;
      scientist.choices++; scientist.releases += Number(!selected.proposal.skill); scientist.holds += Number(selected.proposal.skill);
      const facing = original.proposal.action.direction || (value.self.facingRight ? 1 : -1);
      scientist.baselineOppositeRelease += Number(!original.proposal.skill && facing * (value.opponent.x - value.self.x) < 0);
      scientist.protectedHits += Number(value.originalIndex !== value.selectedIndex && !selected.proposal.skill &&
        original.proposal.castValue === 0 && selected.proposal.castValue > 0 && selected.risk <= original.risk);
      scientist.releasedWithoutPredictedHit += Number(!selected.proposal.skill && selected.proposal.castValue === 0);
    }
  }
  return { record, events, attacks, summary: () => ({ evaluatedSide, scientist: { ...scientist }, hacker: { ...hacker }, attacks: [...attacks.values()].filter(a => a.ownerId === evaluatedSide),
    confirmedSwaps: swaps.filter(s => s.ownerId === evaluatedSide).length, postSwapEnvironmentDamage,
    unmeasured: ['counterfactual unshot damage', 'causal opportunity loss', 'counterfactual survival',
      'whether a no-hit release was necessary beyond the recorded existing risk comparison'] }) };
}
