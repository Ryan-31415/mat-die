import { describe, expect, it } from 'vitest';
import { trackFailure, confirmFailureInput, rejectedPlan, type FailureMemory, type FailureSample } from './failure';
import { compareFailurePlan } from './alternatives';
import { CHARACTERS, createInitialPlayer, type Player } from '@/types/game';
import { createOpponentModel } from '@/ai/difficulty/learning';
import { seededRandom } from '@/ai/difficulty/random';
import { createAIMemory } from '@/ai/difficulty/state';
import { createAISettings, NEUTRAL_AI_TRAITS } from '@/types/ai';
import { MAPS } from '@/types/map';
import { createProjectile } from '@/types/projectile';
import { prepareAIFrame, type AIWorld } from '@/ai/observation/world';
import { decideAI, type PositionDecision } from '@/ai/decision/controller';
import { observeFailure } from './policy';
import { trackStagnation } from './tracker';

const neutral: FailureSample = {
  now: 0, x: 0, y: 0, distance: 300, mana: 0, health: 1, enemyHealth: 1,
  cooldown: 0, strategy: 'pressure', waiting: false, constrained: false, exposed: false,
  opponentContact: false, ownAttack: false, ownPayload: false, enemyControlled: false, opportunity: false,
  overdueJump: false, outOfRange: false, stationary: true, contactAt: 0,
};
function simulate(update: (i: number) => Partial<FailureSample>, count = 20) {
  let state: FailureMemory | undefined;
  for (let i = 0; i <= count; i++) state = trackFailure(state, { ...neutral, now: i * 200, ...update(i) }, 800);
  return state!;
}

describe('round-local tactical failure', () => {
  it('distinguishes static, oscillating and protected movement', () => {
    expect(simulate(() => ({})).kind).toBe('static');
    const x = (i: number) => Math.floor(i / 2) % 2 ? 45 : 0;
    expect(simulate(i => ({ x: x(i) })).kind).toBe('oscillation');
    expect(simulate(i => ({ x: x(i), waiting: true })).kind).toBeUndefined();
    expect(simulate(i => ({ x: x(i), constrained: true })).kind).toBeUndefined();
  });

  it('counts vertical platform returns without treating an ordinary jump as a loop', () => {
    const y = (i: number) => Math.floor(i / 2) % 2 ? 60 : 0;
    expect(simulate(i => ({ y: y(i), platform: y(i) ? 'upper' : 'lower' })).kind).toBe('oscillation');
    expect(simulate(i => ({ y: y(i), platform: y(i) ? undefined : 'lower' })).kind).not.toBe('oscillation');
  });

  it('keeps losing exchanges separate from the legacy contact clock', () => {
    expect(simulate(i => ({
      health: 1 - Math.floor(i / 4) * 0.03, opponentContact: true, contactAt: i * 200, exposed: true,
    })).kind).toBe('losing-exchange');
    expect(simulate(i => ({
      health: 1 - Math.floor(i / 4) * 0.03, contactAt: i * 200, exposed: true,
    })).kind).toBeUndefined();
  });

  it('counts completed attacks once and keeps unobserved results unknown', () => {
    const attempts = (i: number): Partial<FailureSample> => ({
      cooldown: i % 6 === 1 ? 800 : 0, ownAttack: i % 6 === 1, ownPayload: i % 6 === 1 || i % 6 === 2,
      contactAt: i * 200,
    });
    expect(simulate(attempts).kind).toBe('attack');
    expect(simulate(i => ({ ...attempts(i), enemyHealth: undefined })).kind).toBeUndefined();
    expect(simulate(i => ({ ...attempts(i), ownPayload: true })).kind).toBeUndefined();
  });

  it('does not treat preparing a shot or gaining ground as a lost opportunity', () => {
    expect(simulate(i => ({ opportunity: true, cooldown: i < 20 ? 100 : 0 })).kind).toBeUndefined();
    expect(simulate(i => ({ opportunity: true, distance: 500 - i * 10 })).kind).toBeUndefined();
    expect(simulate(() => ({ opportunity: true })).kind).toBe('missed-opportunity');
  });

  it('recognizes retreat beyond reach only after a protected recovery has ended', () => {
    const retreat = { strategy: 'kite' as const, outOfRange: true };
    expect(simulate(() => ({ ...retreat, waiting: true })).kind).toBeUndefined();
    expect(simulate(() => retreat, 13).kind).toBeUndefined();
    expect(simulate(() => retreat).kind).toBe('retreat');
  });

  it('requires emitted input before marking a trial as applied and expires it once', () => {
    const state = simulate(() => ({}));
    const trial = { ...state, trial: { mode: 'move' as const, strength: 1, kind: 'static' as const, goal: { x: 42, y: 0 }, selectedAt: 4000,
      until: 5200, movement: [false, true, false, false], sample: state.last } };
    expect(confirmFailureInput(trial, [false, false, false, false], 4100)).toBe(trial);
    const applied = confirmFailureInput(trial, [false, true, false, false], 4200);
    expect(applied.trial?.appliedAt).toBe(4200);
    const expired = trackFailure(applied, { ...neutral, now: 5200 }, 800);
    expect(expired.outcome).toBe('expired');
    expect(expired.rejected).toHaveLength(1);
    expect(expired.trial).toBeUndefined();
    expect(rejectedPlan(expired, { mode: 'move', goal: { x: 40, y: 0 } })).toBe(true);
    expect(rejectedPlan(expired, { mode: 'move', goal: { x: 40, y: 0 } }, 'legacy')).toBe(true);
    expect(rejectedPlan(expired, { mode: 'move', goal: { x: 120, y: 0 } })).toBe(false);
    expect(rejectedPlan(trackFailure(expired, { ...neutral, now: 8300 }, 800), trial.trial)).toBe(false);
  });
});

describe('repeatedly withheld grounded shot', () => {
  const world: AIWorld = {
    now: 4200, deltaTime: 1000 / 60, roundTimeRemaining: 45, isOvertime: false, mapId: 'default',
    players: [
      { ...createInitialPlayer(1, CHARACTERS['ice-mage'], 0), x: 200, y: 440, mana: 0 },
      { ...createInitialPlayer(2, CHARACTERS.hacker, 0), x: 470, y: 440, mana: 0 },
    ],
    platforms: MAPS.default.platforms, projectiles: [], hazardZones: [], attackHitboxes: [],
    sandstormActive: false, sandstormDirection: 'right', sandstormTimer: 0, soulZones: [], vineShields: [], lightningStrikes: [],
  };
  const parameters = createAISettings('perfect').parameters;
  const model = { ...createOpponentModel(), jumpCadenceCount: 4, lastJumpAt: 800, jumpInterval: 1200 };
  const prior = {
    ...createAIMemory(world.players[0], 4000),
    stagnation: trackStagnation(undefined, { now: 0, x: 200, y: 440, enemyX: 470, enemyY: 440,
      health: 100, enemyHealth: 100, ownThreat: false, enemyThreat: false, waiting: false, distance: 270 }),
    tacticalFailure: simulate(() => ({ x: 200, y: 440, distance: 270, overdueJump: true })),
  };
  const run = (mode: 'active' | 'off' | 'observe', source = world, diagnose?: (value: PositionDecision) => void) => {
    const random = seededRandom(901);
    const frame = prepareAIFrame(source, { forecasts: parameters.forecasts, random: random.next });
    return decideAI(frame, frame.world.players[0], model, prior, {
      parameters, traits: NEUTRAL_AI_TRAITS, random: random.next,
      randomPreview: () => seededRandom(random.state()).next, tacticalFailure: mode,
    }, diagnose);
  };

  it('protects mana recovery toward a usable skill without treating every passive tick as a wait', () => {
    const [self, enemy] = world.players;
    const frame = prepareAIFrame(world);
    const waiting = (mana: number) => observeFailure(frame, { ...self, mana }, enemy, model,
      prior, prior.stagnation, 'kite', false).waiting;
    expect(waiting(self.character!.skill.manaCost - 1)).toBe(true);
    expect(waiting(self.character!.skill.manaCost + 1)).toBe(false);
  });

  it('preserves an emergency dodge when an otherwise eligible retry is pending', () => {
    const danger = { ...world, projectiles: [
      createProjectile('bullet', 2, 220, 370, 0, 500, 15, { now: world.now, random: () => 0.5 }),
    ] };
    let evidence: PositionDecision | undefined;
    const current = run('active', danger, value => { evidence = value; });
    const ordinary = run('off', danger);
    const idle = evidence!.movementCandidates.find(c => !c.action.direction && !c.action.jump && !c.action.drop)!;
    expect(idle.risk).toBeGreaterThan(35);
    expect(current.risk).toBeLessThan(idle.risk);
    expect(current.keys).toEqual(ordinary.keys);
    expect(current.memory.tacticalFailure?.trial).toBeUndefined();
  });

  it('keeps a safe short step available when a longer approach is vetoed before use', () => {
    const fighter = (side: 1 | 2, x: number) => ({
      ...createInitialPlayer(side, CHARACTERS.gladiator, 0), x, y: 220, health: 30, mana: 0,
    });
    const self = fighter(1, 305), enemy = fighter(2, 458);
    const sample = { now: 0, x: self.x, y: self.y, enemyX: enemy.x, enemyY: enemy.y,
      health: self.health, enemyHealth: enemy.health, ownThreat: false, enemyThreat: false,
      waiting: false, distance: enemy.x - self.x };
    const attempt = (now: number, memory: ReturnType<typeof createAIMemory>, mode: 'off' | 'active') => {
      const random = seededRandom(901);
      const frame = prepareAIFrame({ ...world, now, players: [self, enemy],
        platforms: [{ id: 'ledge', type: 'one-way', x: 300, y: 260, width: 200, height: 15 }],
      }, { forecasts: parameters.forecasts, random: random.next });
      return decideAI(frame, self, createOpponentModel(), memory, {
        parameters, traits: NEUTRAL_AI_TRAITS, random: random.next,
        randomPreview: () => seededRandom(random.state()).next, tacticalFailure: mode,
      });
    };
    const memory = { ...createAIMemory(self, 4000), stagnation: trackStagnation(undefined, sample),
      tacticalFailure: simulate(() => ({ strategy: 'kite', outOfRange: true, x: self.x, y: self.y,
        distance: sample.distance, health: 0.25, enemyHealth: 0.25 })) };
    const baseline = attempt(4200, memory, 'off');
    expect(baseline.keys.d).toBe(true);
    const first = attempt(4200, memory, 'active');
    expect(first.memory.tacticalFailure?.trial).toBeUndefined();
    expect(first.memory.tacticalFailure?.rejected).toHaveLength(1);
    const second = attempt(4217, first.memory, 'active');
    expect(second.keys).toEqual(baseline.keys);
    expect(second.risk).toBeLessThanOrEqual(baseline.risk);
  });

  it('checks a shot through normal combat rules only after an overdue jump failed to occur', () => {
    const before = structuredClone({ model, prior });
    expect(run('off').keys.f).toBe(false);
    expect(run('observe').keys.f).toBe(false);
    const decision = run('active');
    expect(decision.keys.f).toBe(true);
    const state = decision.memory.tacticalFailure!;
    expect(state.trial?.mode).toBe('recheck');
    const idle = [false, false, false, false];
    expect(confirmFailureInput(state, idle, world.now, false)).toBe(state);
    const applied = confirmFailureInput(state, idle, world.now, true);
    expect(applied.trial?.appliedAt).toBe(world.now);
    const hit = trackFailure(applied, { ...state.last, now: 4400, enemyHealth: 0.8, ownPayload: true, contactAt: 4400 }, 1000);
    expect(hit.outcome).toBe('improved');
    expect(hit.trial).toBeUndefined();
    expect({ model, prior }).toEqual(before);
  });

  it('keeps invulnerability, airborne motion and a protected lead out of the retry path', () => {
    const [player, enemy] = world.players;
    for (const opponent of [{ ...enemy, isInvulnerable: true }, { ...enemy, isGrounded: false, velocityY: -300 }]) {
      expect(run('active', { ...world, players: [player, opponent] }).memory.tacticalFailure?.trial).toBeUndefined();
    }
    expect(run('active', { ...world, roundTimeRemaining: 5,
      players: [player, { ...enemy, health: 30 }] }).memory.tacticalFailure?.trial).toBeUndefined();
  });
});

describe('final combined candidate comparison', () => {
  const self = { health: 10, maxHealth: 20, x: 0, y: 0 } as Player;
  const base = { risk: 10, incoming: 2, commonCost: 7, endPoint: self };
  const goal = { x: 60, y: 0 };
  const state = simulate(() => ({}));

  it('requires a combat improvement for in-range movement and defensive retries', () => {
    const closer = { ...base, endPoint: { x: 30, y: 0 } };
    const far = simulate(() => ({ outOfRange: true }));
    expect(compareFailurePlan(base, closer, self, goal, state, false).adopt).toBe(false);
    expect(compareFailurePlan(base, closer, self, goal, far, true).adopt).toBe(false);
    expect(compareFailurePlan(base, closer, self, goal, far, false).adopt).toBe(true);
    expect(compareFailurePlan(base, { ...closer, risk: 8 }, self, goal, state, true).adopt).toBe(true);
    expect(compareFailurePlan(base, { ...closer, commonCost: 5 }, self, goal, state, false).adopt).toBe(true);
  });

  it('vetoes lethal or higher-risk alternatives even with high position value', () => {
    const better = { ...base, endPoint: { x: 30, y: 0 }, incoming: 1, risk: 8, commonCost: 5 };
    expect(compareFailurePlan(base, better, self, goal, state, true).adopt).toBe(true);
    expect(compareFailurePlan(base, { ...better, incoming: 10 }, self, goal, state, false).adopt).toBe(false);
    expect(compareFailurePlan(base, { ...better, risk: 16 }, self, goal, state, false).adopt).toBe(false);
  });
});
