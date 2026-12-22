import { describe, expect, it } from 'vitest';
import { CHARACTERS, createInitialPlayer } from '@/types/game';
import { MAPS } from '@/types/map';
import { createAISettings, NEUTRAL_AI_TRAITS } from '@/types/ai';
import { decideAI, type PositionDecision } from '@/ai/decision/controller';
import { createOpponentModel } from '@/ai/difficulty/learning';
import { prepareAIFrame, type AIWorld } from '@/ai/observation/world';
import { predictActionStart } from '@/ai/prediction/actionStart';
import { selectGoal } from '@/ai/navigation/navigation';
import type { TacticalAdaptation } from '@/ai/navigation/tacticalAdaptation';
import { createRound } from '@/engine/round';

const now = 10000;
const parameters = createAISettings('perfect').parameters;
const options = { parameters, traits: NEUTRAL_AI_TRAITS, random: () => 0.5 };
function worldFor(side: 1 | 2, id: 'archer' | 'mage' = 'archer'): AIWorld {
  const self = { ...createInitialPlayer(side, CHARACTERS[id], now), x: side === 1 ? 180 : 540, y: 440,
    facingRight: side === 2, mana: 0, attackCooldownRemaining: 500 };
  const opponent = { ...createInitialPlayer(side === 1 ? 2 : 1, CHARACTERS.archer, now),
    x: side === 1 ? 540 : 180, y: 440, mana: 0, attackCooldownRemaining: 5000 };
  return { players: side === 1 ? [self, opponent] : [opponent, self], now, deltaTime: 16,
    platforms: MAPS.default.platforms.filter(p => p.id === 'ground'), mapId: 'default',
    projectiles: [], hazardZones: [], attackHitboxes: [], isOvertime: false, roundTimeRemaining: 60,
    sandstormActive: false, sandstormDirection: 'right', sandstormTimer: 0, lightningStrikes: [], soulZones: [], vineShields: [] };
}
describe('tactical adaptation in real controller and engine', () => {
  it.each([1, 2] as const)('P%s automatic burst faces the enemy when a safe turn exists', side => {
    const world = worldFor(side), self = world.players[side - 1], opponent = world.players[side === 1 ? 1 : 0];
    self.archerBurstRemaining = 4; self.archerBurstCooldown = 0;
    let detail: PositionDecision | undefined;
    const result = decideAI(prepareAIFrame(world, { forecasts: parameters.forecasts, random: () => 0.5 }),
      self, undefined, undefined, options, d => { detail = d; });
    const input = side === 1
      ? { left: result.keys.a, right: result.keys.d, jump: result.keys.w, down: result.keys.s }
      : { left: result.keys.arrowLeft, right: result.keys.arrowRight, jump: result.keys.arrowUp, down: result.keys.arrowDown };
    const launch = predictActionStart(world, self, input, false);
    expect(launch.facingRight).toBe(opponent.x >= launch.x);
    expect(detail?.tactical?.automaticFireDue).toBe(true);
    const round = createRound({ players: [CHARACTERS.archer, CHARACTERS.archer],
      roundTimeLimit: 60, seed: 731, mapId: 'default', gameMode: 'multi', startTime: now });
    round.state.players = structuredClone([...world.players]) as typeof round.state.players;
    round.state.platforms = [...world.platforms];
    const next = round.step(result.keys, 16);
    const shot = next.projectiles.find(p => p.ownerId === side && p.type === 'arrow');
    expect(shot).toBeDefined();
    expect(Math.sign(shot!.velocityX)).toBe(side === 1 ? 1 : -1);
    expect(next.players[side - 1].archerBurstRemaining).toBe(3);
  });

  it('a non-Archer ranged fighter retains a supported independent height while the target moves', () => {
    const world = worldFor(1, 'mage');
    const [self, opponent] = world.players;
    opponent.x = 430; opponent.y = 400;
    const tactical: TacticalAdaptation = { sampledAt: now, selfHealth: self.health, enemyHealth: opponent.health,
      holdUntil: now + 500, retryAt: now + 1400, mode: 'hold-height' };
    const first = selectGoal(self, opponent, prepareAIFrame(world), undefined, 1, NEUTRAL_AI_TRAITS, tactical);
    expect(first.memory.tacticalAdaptation?.position?.platformId).toBe('ground');
    expect(first.goal.y).toBe(self.y);
    const nextOpponent = { ...opponent, y: 350 };
    const later = { ...world, now: now + 100, players: [self, nextOpponent] as const };
    const next = selectGoal(self, nextOpponent, prepareAIFrame(later), first.memory, 1,
      NEUTRAL_AI_TRAITS, first.memory.tacticalAdaptation);
    expect(next.goal).toEqual(first.goal);
    expect(tactical.position).toBeUndefined();
  });

  it('observed repeated vertical movement activates the shared policy, not an Archer-only branch', () => {
    const world = worldFor(1, 'mage');
    const [self, opponent] = world.players;
    opponent.x = 430; opponent.y = 400;
    const model = createOpponentModel();
    model.samples = [440, 400, 360, 400, 440, 400, 360].map((y, i) => ({
      time: now - 700 + 100 * i, x: opponent.x, y, vx: 0, direction: 0,
      grounded: false, health: opponent.health, attackCooldown: 0, observerCooldown: 0,
      observerX: self.x, knockbackX: 0, disabled: false,
    }));
    const initial = decideAI(prepareAIFrame(world), self, model, undefined, options);
    const later = { ...world, now: now + 16 };
    const next = decideAI(prepareAIFrame(later), self, model, initial.memory, options);
    expect(next.memory.tacticalAdaptation?.mode).toBe('hold-height');
    expect(next.memory.tacticalAdaptation?.position?.platformId).toBe('ground');
    expect(initial.memory.tacticalAdaptation?.mode).toBeUndefined();
  });
});
