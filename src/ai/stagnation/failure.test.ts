import { describe, expect, it } from 'vitest';
import { trackFailure, confirmFailureInput, rejectedPlan, type FailureMemory, type FailureSample } from './failure';
import { compareFailurePlan, failurePlan } from './alternatives';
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
import { observeDamage } from './contact';
import { createRound } from '@/engine/round';
import { EMPTY_INPUT } from '@/engine/input';
import { createPerceptionMemory, perceiveWorld } from '@/ai/observation/perception';
import { LIGHTNING_WARNING_MS } from '@/types/combatPhysics';
import { trackStagnation } from './tracker';

const neutral: FailureSample = {
  now: 0, x: 0, y: 0, distance: 300, mana: 0, health: 1, enemyHealth: 1,
  cooldown: 0, strategy: 'pressure', waiting: false, constrained: false, exposed: false,
  ownAttack: false, ownPayload: false, enemyControlled: false, opportunity: false,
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
      health: 1 - Math.floor(i / 4) * 0.03, damage: i > 0 && i % 4 === 0 ? { loss: 0.03, possibleOpponent: false, attack: 'melee', opponent: 0.03, unknown: 0, environment: false } : undefined, contactAt: i * 200, exposed: true,
    })).kind).toBe('losing-exchange');
    expect(simulate(i => ({
      health: 1 - Math.floor(i / 4) * 0.03, contactAt: i * 200, exposed: true,
    })).kind).toBeUndefined();
  });

  it('uses plausible impacts only for precaution and never counts periodic ticks as strikes', () => {
    const unknown = { loss: 0.03, opponent: 0, unknown: 0.03, environment: false, possibleOpponent: true };
    const pressure = simulate(i => ({
      contactAt: i * 200, health: 1 - Math.floor(i / 4) * 0.03,
      damage: i > 0 && i % 4 === 0 ? unknown : undefined,
    }));
    expect(pressure.kind).toBe('pressure');
    expect(pressure.hits).toEqual([]);
    expect(pressure.last.received).toBe(0);
    expect(pressure.kind).not.toBe('losing-exchange');
    const ticks = simulate(i => ({
      contactAt: i * 200, health: 1 - i * 0.002, ongoingDamage: true,
      damage: { ...unknown, possibleOpponent: false, periodic: 'poison', opponent: 0.002, loss: 0.002, unknown: 0 },
    }));
    expect(ticks.hits).toEqual([]);
    expect(ticks.kind).toBeUndefined();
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
    const periodic = trackFailure(applied, { ...neutral, now: 4300, health: 0.99,
      damage: { loss: 0.01, possibleOpponent: false, periodic: 'burn', environment: false, opponent: 0.01, unknown: 0 },
    }, 800);
    expect(periodic.trial?.appliedAt).toBe(4200);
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

  it('permits a ready shot recheck after a movement-only veto without retrying a rejected shot', () => {
    const recent = prior.tacticalFailure;
    const frame = prepareAIFrame(world);
    const goal = { x: 250, y: 440 };
    const state: FailureMemory = { ...recent, kind: 'missed-opportunity', strength: 0.6, retryAt: world.now + 300,
      rejected: [{ mode: 'move', goal, until: world.now + 1000, applied: false }] };
    const [self, enemy] = world.players;
    expect(failurePlan(state, frame, self, enemy, goal, 200, false)).toEqual({ mode: 'recheck', goal });
    expect(failurePlan({ ...state, rejected: [{ mode: 'recheck', goal, until: world.now + 1000, applied: false }] },
      frame, self, enemy, goal, 200, false)).toBeUndefined();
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
    const hit = trackFailure(applied, { ...state.last, now: 4400, enemyDamage: { loss: 0.1, possibleOpponent: false, attack: 'projectile', opponent: 0.1, unknown: 0, environment: false }, enemyHealth: 0.8, ownPayload: true, contactAt: 4400 }, 1000);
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

  it('keeps an in-range attack setup when a defensive turn only shaves off fractional risk', () => {
    const turn = { ...base, risk: 9.97, commonCost: 2, endPoint: { x: 30, y: 0 } };
    expect(compareFailurePlan(base, turn, self, goal, state, true).adopt).toBe(false);
    expect(compareFailurePlan(base, turn, self, goal, state, true, true).adopt).toBe(true);
    expect(compareFailurePlan(base, turn, self, goal, { ...state, kind: 'pressure' }, true, true).adopt).toBe(false);
    expect(compareFailurePlan(base, { ...turn, incoming: 1 }, self, goal, state, true).adopt).toBe(true);
  });

  it('vetoes lethal or higher-risk alternatives even with high position value', () => {
    const better = { ...base, endPoint: { x: 30, y: 0 }, incoming: 1, risk: 8, commonCost: 5 };
    expect(compareFailurePlan(base, better, self, goal, state, true).adopt).toBe(true);
    expect(compareFailurePlan(base, { ...better, incoming: 10 }, self, goal, state, false).adopt).toBe(false);
    expect(compareFailurePlan(base, { ...better, risk: 16 }, self, goal, state, false).adopt).toBe(false);
  });
});

describe('observed damage attribution', () => {
  const deltaTime = 1000 / 60;
  const projectile = createProjectile('arrow', 2, 165, 215, 1200, 0, 12, { now: 1000, random: () => 0.5 });
  const projectileId = projectile.id;
  const hitbox = { id: 'swing', ownerId: 2 as const, x: 190, y: 205, width: 40, height: 30,
    damage: 10, createdAt: 1000, duration: 100, knockback: 15, canDeflectProjectiles: false };
  const self = { ...createInitialPlayer(1, CHARACTERS.archer, 0), x: 200, y: 200, isGrounded: false };
  const enemy = { ...createInitialPlayer(2, CHARACTERS.gladiator, 0), x: 450, y: 200, isAttacking: true };
  const before: AIWorld = {
    now: 1000, deltaTime, roundTimeRemaining: 40, isOvertime: false, mapId: 'graveyard',
    players: [self, enemy], platforms: MAPS.graveyard.platforms, hazardZones: [], projectiles: [],
    attackHitboxes: [], sandstormActive: false, sandstormDirection: 'right', sandstormTimer: 0,
    soulZones: [], vineShields: [], lightningStrikes: [],
  };
  const hurt = { ...self, health: self.health - 10 };
  const after = { ...before, now: before.now + deltaTime, players: [hurt, enemy] as const };
  const lightning = { x: self.x + 20, warningStart: before.now - LIGHTNING_WARNING_MS, struck: true };
  const loss = 10 / self.maxHealth;

  it('does not turn a distant swing, a miss or being airborne into an attributed hit', () => {
    expect(observeDamage(after, before, hurt)).toEqual({ loss, possibleOpponent: false, attack: undefined, environment: false, opponent: 0, unknown: loss });
    expect(observeDamage(after, { ...before, projectiles: [{ ...projectile, y: 100 }] }, hurt)?.opponent).toBe(0);
  });

  it('attributes an air hit from a disappearing projectile or a consumed melee hitbox', () => {
    expect(observeDamage(after, { ...before, projectiles: [{ ...projectile, id: projectileId, x: 185 }] }, hurt))
      .toMatchObject({ attack: 'projectile', environment: false, opponent: loss });
    expect(observeDamage(after, { ...before, attackHitboxes: [hitbox] }, hurt))
      .toMatchObject({ attack: 'melee', environment: false, opponent: loss });
    expect(observeDamage({ ...after, attackHitboxes: [hitbox] }, { ...before, attackHitboxes: [hitbox] }, hurt)?.opponent)
      .toBe(0);
  });

  it.each(['projectile', 'melee', 'environment', 'mixed'] as const)(
    'checks %s against damage actually resolved by the round engine', expected => {
      const round = createRound({ players: [CHARACTERS.archer, CHARACTERS.gladiator], collectDiagnostics: true,
        mapId: 'graveyard', seed: 204, startTime: before.now, roundTimeLimit: 60 });
      Object.assign(round.state.players[0], { x: self.x, y: self.y, isGrounded: false });
      if (expected === 'projectile') round.state.projectiles.push({ ...projectile, x: 185 });
      if (expected === 'melee' || expected === 'mixed') round.state.attackHitboxes.push({ ...hitbox });
      if (expected === 'environment' || expected === 'mixed') round.state.lightningStrikes.push({
        ...lightning, struck: false, id: 'test-strike', targetPlayerId: 1,
      });
      const read = (memory: ReturnType<typeof createPerceptionMemory>) => perceiveWorld({
        ...round.state, mapId: 'graveyard', deltaTime,
      }, createAISettings('perfect').parameters, memory, round.state.now, () => 0.5, 1);
      const prior = read(createPerceptionMemory());
      round.step(EMPTY_INPUT);
      const current = read(prior.memory).world;
      const evidence = observeDamage(current, prior.world, current.players[0]);
      const truth = round.state.diagnostics!.damageByOrigin;
      expect(truth.opponent[0] > 0).toBe(expected !== 'environment');
      expect(truth.environment[0] > 0).toBe(expected === 'environment' || expected === 'mixed');
      expect(evidence?.environment).toBe(truth.environment[0] > 0);
      expect(evidence?.opponent).toBeCloseTo(expected === 'mixed' ? 0 : truth.opponent[0] / self.maxHealth);
      if (expected === 'mixed') expect(evidence?.unknown).toBeGreaterThan(0);
    },
  );

  it('requires visible geometry and impulse for a one-frame melee attack', () => {
    const close = { ...enemy, x: 160, facingRight: true };
    const prior = { ...before, players: [self, { ...close, isAttacking: false }] as const };
    const pushed = { ...hurt, knockbackVelocityX: 500 };
    const impact = { ...after, players: [pushed, close] as const };
    expect(observeDamage(impact, prior, pushed)).toMatchObject({ attack: 'melee', opponent: loss });
    expect(observeDamage(impact, prior, pushed, false)?.opponent).toBe(0);
    expect(observeDamage({ ...impact, players: [hurt, close] }, prior, hurt)?.opponent).toBe(0);
  });

  it('separates a status-applying collision from later damage ticks', () => {
    const poisoned = { ...hurt, isPoisoned: true };
    const impact = { ...after, players: [poisoned, enemy] as const };
    expect(observeDamage(impact, { ...before, projectiles: [{ ...projectile, x: 185 }] }, poisoned))
      .toMatchObject({ attack: 'projectile', opponent: loss });
    const tick = { ...poisoned, health: poisoned.health - poisoned.maxHealth * 0.013 * deltaTime / 1000 };
    const next = { ...after, now: after.now + deltaTime, players: [tick, enemy] as const };
    const evidence = observeDamage(next, impact, tick);
    expect(evidence?.periodic).toBe('poison');
    expect(evidence?.attack).toBeUndefined();
    const hit = { ...tick, health: tick.health - 5 };
    expect(observeDamage(next, impact, hit)?.opponent).toBe(0);
    expect(observeDamage({ ...next, players: [hit, enemy] }, { ...impact, projectiles: [{ ...projectile, x: 185 }] }, hit))
      .toMatchObject({ attack: 'projectile', unknown: 0 });
  });

  it('records lightning and melee independently and keeps their combined damage uncertain', () => {
    const struck = { ...after, lightningStrikes: [lightning] };
    expect(observeDamage(struck, before, hurt)).toMatchObject({ attack: undefined, environment: true, opponent: 0, unknown: 0 });
    expect(observeDamage(struck, { ...before, attackHitboxes: [hitbox] }, hurt))
      .toMatchObject({ attack: 'melee', environment: true, opponent: 0, unknown: loss });
  });
});

describe('position value in tactical failure recovery', () => {
  const value = { risk: 8, incoming: 3, outgoing: 0, attack: false };
  const angle = { ...value, outgoing: 4, attack: true };
  const safer = { ...value, risk: 1, incoming: 0 };
  const move = (i: number, improvement = value) => ({
    strategy: 'approach' as const, x: i * 6, distance: 300, value: i >= 13 ? improvement : value,
  });

  it('recognizes sustained gains in attack quality or safety without a closer opponent', () => {
    expect(simulate(i => move(i)).kind).toBe('approach');
    expect(simulate(i => move(i, { ...angle, attack: false })).kind).toBe('approach');
    expect(simulate(i => move(i, angle)).kind).toBeUndefined();
    expect(simulate(i => ({ ...move(i, angle), platform: i >= 13 ? 'upper' : 'lower', y: i >= 13 ? 40 : 0 })).kind)
      .toBeUndefined();
    expect(simulate(i => ({ ...move(i, safer), strategy: 'kite', exposed: i < 13, distance: 300 + i * 6, outOfRange: true }), 20)
      .kind).toBeUndefined();
  });

  it('rejects distance change without combat gain and preserves oscillation detection', () => {
    expect(simulate(i => ({ ...move(i), distance: 300 + i * 6 })).kind).toBe('approach');
    expect(simulate(i => ({ ...move(i), x: Math.floor(i / 2) % 2 ? 45 : 0 })).kind).toBe('oscillation');
  });
});
