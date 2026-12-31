import { describe, expect, it } from 'vitest';
import { confirmStagnationInput, trackStagnation } from './tracker';
import { canAdoptStagnationPlan, observeStagnation, stagnationGoal, stagnationScore } from './policy';
import { decideAI, emptyAIKeys, type PositionDecision } from '@/ai/decision/controller';
import { createInitialPlayer, CHARACTERS } from '@/types/game';
import { MAPS } from '@/types/map';
import { createAISettings, NEUTRAL_AI_TRAITS } from '@/types/ai';
import { createProjectile } from '@/types/projectile';
import { prepareAIFrame, type AIWorld } from '@/ai/observation/world';
import { selectGoal } from '@/ai/navigation/navigation';
import { createAIMemory } from '@/ai/difficulty/state';
import { createOpponentModel } from '@/ai/difficulty/learning';
import { observeBehavior } from '@/ai/prediction/opponentBehavior';
import { seededRandom } from '@/ai/difficulty/random';
import type { StagnationMemory, StagnationSample } from './types';

const sample = (now: number, extra: Partial<StagnationSample> = {}): StagnationSample =>
  ({ now, x: 0, y: 0, enemyX: 300, enemyY: 0, health: 100, enemyHealth: 100,
    distance: 300, waiting: false, ownThreat: false, enemyThreat: false, ...extra });
function simulate(change: (now: number) => Partial<StagnationSample>) {
  let state: StagnationMemory | undefined;
  for (let now = 0; now <= 6000; now += 100) state = trackStagnation(state, sample(now, change(now)));
  return state!;
}
describe('tactical stagnation', () => {
  it('detects static inactivity without mutating its input', () => {
    const state = simulate(() => ({}));
    expect(state.kind).toBe('static'); expect(state.count).toBe(1);
    expect(state.totalMs).toBe(3000);
    const next = trackStagnation(state, sample(6100));
    expect(next.totalMs).toBe(3100); expect(state.totalMs).toBe(3000);
  });
  it('does not mistake repeated travel for contact', () => {
    const state = simulate(now => ({ x: now % 200 ? 20 : 0, distance: now % 200 ? 280 : 300 }));
    expect(state.kind).toBe('dynamic'); expect(state.totalMs).toBe(3000);
  });
  it('allows intentional waiting and ignores unsupported damage attribution', () => {
    expect(simulate(() => ({ waiting: true })).kind).toBe('strategic');
    expect(simulate(now => ({ health: 100 - now / 100 })).kind).toBe('static');
  });
  it('resets on observed contact and does not double count a successful attempt', () => {
    const state = { ...simulate(() => ({})), attemptAt: 6000, attempts: 1 };
    const next = trackStagnation(state, sample(6100, { enemyHealth: 90, ownThreat: true }));
    expect(next.kind).toBe('normal'); expect(next.resolved).toBe(1);
    expect(trackStagnation(next, sample(6200, { enemyHealth: 80, ownThreat: true })).resolved).toBe(1);
  });
  it('never changes the score of high-risk candidates', () => {
    const start = { x: 0, y: 0 }, goal = { x: 100, y: 0 };
    expect(stagnationScore(1, 35, start, goal, goal)).toBe(0);
    expect(stagnationScore(1, 0, start, goal, goal)).toBe(-8);
    expect(stagnationScore(0, 0, start, goal, goal)).toBe(0);
  });
});

describe('stagnation intervention safeguards', () => {
  const parameters = createAISettings('perfect').parameters;
  const world = (): AIWorld => ({
    now: 10000, deltaTime: 16, roundTimeRemaining: 60, isOvertime: false, mapId: 'default',
    players: [
      { ...createInitialPlayer(1, CHARACTERS.gladiator), x: 380, y: 440, health: 20, mana: 0, attackCooldownRemaining: 2000 },
      { ...createInitialPlayer(2, CHARACTERS.archer), x: 695, y: 440, mana: 0, attackCooldownRemaining: 2000 },
    ],
    platforms: MAPS.default.platforms, projectiles: [], hazardZones: [], attackHitboxes: [],
    sandstormActive: false, sandstormDirection: 'right', sandstormTimer: 0, soulZones: [], vineShields: [], lightningStrikes: [],
  });
  const stale = () => ({ ...simulate(() => ({})), last: sample(10000), lastContactAt: 4000, lastProgressAt: 4000, ageMs: 6000 });
  it('expires a settled counter wait at fractional spacing without surrendering recovery or an active dodge', () => {
    const self = { ...createInitialPlayer(1, CHARACTERS.ninja, 0), x: 300, y: 440, health: 45, isGrounded: true };
    const enemy = { ...self, id: 2 as const, x: 475.002, facingRight: false };
    function select(now: number, memory?: ReturnType<typeof createAIMemory>, stationary = true) {
      const frame = prepareAIFrame({ ...world(), players: [self, enemy], now });
      return selectGoal(self, enemy, frame, memory, 1, NEUTRAL_AI_TRAITS, undefined, undefined, undefined, stationary);
    }
    const start = select(10000);
    expect(start.goal.x).toBe(self.x);
    expect(start.ninjaSpacing).toBe(true);
    expect(select(10400, start.memory).ninjaSpacing).toBe(true);
    expect(select(10500, start.memory).ninjaSpacing).toBe(false);
    expect(select(10500, start.memory, false).ninjaSpacing).toBe(true);
    enemy.dodgesRemaining = 1;
    expect(select(10500, start.memory).ninjaSpacing).toBe(true);
    enemy.dodgesRemaining = 0;
    self.attackCooldownRemaining = 600;
    expect(select(10500, start.memory).preferred).toBeGreaterThan(self.character!.attackRange);
  });
  it.each([['ninja', 'scientist'], ['gladiator', 'ninja']] as const)(
    'turns %s to attack %s only when one real step and a timely release are safe', (fighter, target) => {
      const self = { ...createInitialPlayer(1, CHARACTERS[fighter], 0), x: 425, y: 220, isGrounded: true, facingRight: true, mana: 0 };
      const enemy = { ...createInitialPlayer(2, CHARACTERS[target], 0), x: 305, y: 220, isGrounded: true, facingRight: false, mana: 0 };
      const w: AIWorld = { ...world(), players: [self, enemy], deltaTime: 1000 / 60, mapId: 'volcano', platforms: MAPS.volcano.platforms,
        hazardZones: [{ id: 'acid', type: 'toxic-pool', ownerId: 2, x: 280, y: 205, width: 120, height: 120,
          damage: 1.1, tickRate: 100, createdAt: 9000, lastTick: 9900, duration: 3200 }] };
      const model = createOpponentModel();
      for (let now = 6000; now <= w.now; now += 50)
        model.behavior = observeBehavior(model.behavior, { ...w, now }, self, enemy, parameters.learningOptions);
      function run(width: number, reactionMax = 0) {
        const random = () => 0.5;
        const frame = prepareAIFrame({ ...w, hazardZones: [{ ...w.hazardZones[0], width }] },
          { forecasts: parameters.forecasts, random });
        const memory = createAIMemory(self, w.now);
        memory.stagnation = trackStagnation(undefined, { ...observeStagnation(frame, self, enemy, parameters), now: 6000 });
        return decideAI(frame, self, model, memory, { parameters: { ...parameters, reactionMax }, traits: NEUTRAL_AI_TRAITS, random });
      }
      expect(run(120)).toMatchObject({ risk: 0, keys: { a: true, f: true } });
      expect(run(142).keys.a).toBe(false);
      expect(run(120, 100).keys.a).toBe(false);
    });
  it('protects melee cooldown spacing and explicitly chosen tactical destinations', () => {
    const w = world();
    const self = { ...w.players[0], health: 100 };
    const enemy = { ...createInitialPlayer(2, CHARACTERS.gladiator), x: 460, y: 440, attackCooldownRemaining: 0 };
    const frame = prepareAIFrame({ ...w, players: [self, enemy] });
    const selected = selectGoal(self, enemy, frame, undefined, 1, NEUTRAL_AI_TRAITS);
    expect(selected.protectedGoal).toBe(true);
    const memory = { ...stale(), target: { x: 500, y: 440 }, targetUntil: 10600 };
    expect(stagnationGoal(memory, 1, frame, self, enemy, selected.goal, selected.preferred, selected.strategy, false, selected.protectedGoal)).toBeUndefined();
    expect(memory.target).toBeUndefined();
    const ranged = world(), rangedFrame = prepareAIFrame(ranged);
    expect(stagnationGoal({ ...stale() }, 1, rangedFrame, ranged.players[0], ranged.players[1], { x: 380, y: 440 }, 0, 'pressure', false, true)).toBeUndefined();
  });
  it('can turn on a short shared ledge when both spacing goals clamp to the edge', () => {
    const w = world(), [enemy, self] = w.players;
    Object.assign(self, { x: 456, facingRight: true, attackCooldownRemaining: 0 });
    enemy.x = 365;
    w.platforms = [{ id: 'ledge', x: 300, y: 480, width: 200, height: 10, type: 'one-way' }];
    const frame = prepareAIFrame(w);
    const propose = (memory: StagnationMemory) => stagnationGoal(memory, 1, frame, self, enemy, self, 330, 'kite', false);
    expect(propose(stale())).toEqual({ x: 416, y: 440 });
    expect(propose({ ...stale(), kind: 'dynamic' })).toBeUndefined();
    self.facingRight = false;
    expect(propose(stale())).toBeUndefined();
  });
  it('rejects risky or materially riskier fully coupled plans', () => {
    expect(canAdoptStagnationPlan(0, 5)).toBe(true);
    expect(canAdoptStagnationPlan(0, 5.01)).toBe(false);
    expect(canAdoptStagnationPlan(34, 35)).toBe(false);
    expect(canAdoptStagnationPlan(35, 1)).toBe(false);
    expect(canAdoptStagnationPlan(0, NaN)).toBe(false);
  });
  it('compares the actual controller decision against the ordinary plan in a projectile threat', () => {
    const w = world();
    const frame = prepareAIFrame({ ...w, projectiles: [
      createProjectile('bullet', 2, 400, 400, 0, 500, 10, { now: w.now, random: () => .5 }),
    ] }, { forecasts: parameters.forecasts, random: () => .5 });
    const self = frame.world.players[0], enemy = frame.world.players[1];
    const prior = { ...createAIMemory(self, w.now), stagnation: { ...stale(), target: { x: 500, y: 440 }, targetUntil: 10600 } };
    const snapshot = structuredClone(prior);
    const selected = selectGoal(self, enemy, frame, prior, 1, NEUTRAL_AI_TRAITS);
    expect(stagnationGoal({ ...prior.stagnation }, 1, frame, self, enemy, selected.goal, selected.preferred, selected.strategy, selected.ninjaSpacing, selected.protectedGoal)).toBeDefined();
    const run = (enabled: boolean) => {
      const rng = seededRandom(321);
      let diagnostic: PositionDecision | undefined;
      const decision = decideAI(frame, self, undefined, prior, {
        parameters, traits: NEUTRAL_AI_TRAITS, random: rng.next, randomPreview: () => seededRandom(rng.state()).next,
        stagnationEnabled: enabled,
      }, value => { diagnostic = value; });
      return { decision, diagnostic, rng: rng.state() };
    };
    const baseline = run(false), current = run(true);
    expect(prior).toEqual(snapshot);
    expect(current.diagnostic?.stagnation).toBeDefined();
    if (current.diagnostic?.stagnation?.alternateGoal) {
      expect(canAdoptStagnationPlan(baseline.decision.risk, current.decision.risk)).toBe(true);
    } else {
      expect(current.decision.keys).toEqual(baseline.decision.keys);
      expect(current.decision.risk).toBe(baseline.decision.risk);
      expect(current.rng).toBe(baseline.rng);
    }
    expect(run(true)).toEqual(current);
  });
});

describe('stagnation input accounting', () => {
  it('counts only matching applied movement, ignores expired intent and prevents double counting', () => {
    const pending: StagnationMemory = { ...simulate(() => ({})), last: sample(10000), attempts: 1, attemptAt: 10000,
      pendingAttempt: { selectedAt: 10000, movement: [false, true, false, false] } };
    const idle = emptyAIKeys();
    expect(confirmStagnationInput(pending, idle, 1, 10100)).toBe(pending);
    expect(confirmStagnationInput(pending, { ...idle, arrowRight: true }, 1, 10100)).toBe(pending);
    const expired = confirmStagnationInput(pending, idle, 1, 11201);
    expect(expired.pendingAttempt).toBeUndefined();
    expect(expired.appliedAttempts).toBe(0);
    const applied = confirmStagnationInput(pending, { ...idle, d: true }, 1, 10400);
    expect(applied.appliedAttempts).toBe(1);
    expect(confirmStagnationInput(applied, { ...idle, d: true }, 1, 10500)).toBe(applied);
    expect(pending.appliedAttempts).toBe(0);
    const oldContact = trackStagnation(applied, sample(10200, { enemyHealth: 90, ownThreat: true }));
    expect(oldContact.appliedResolved).toBe(0);
    const newContact = trackStagnation(oldContact, sample(10500, { enemyHealth: 80, ownThreat: true }));
    expect(newContact.appliedResolved).toBe(1);
    expect(trackStagnation(newContact, sample(10600, { enemyHealth: 70, ownThreat: true })).appliedResolved).toBe(1);
    expect(confirmStagnationInput(pending, { ...idle, arrowRight: true }, 2, 10400).appliedAttempts).toBe(1);
  });
});
