import { expect, it } from 'vitest';
import { createAISettings, NEUTRAL_AI_TRAITS } from '@/types/ai';
import { CHARACTERS, createInitialPlayer, PLAYER_SIZE } from '@/types/game';
import { createPerceptionMemory, perceiveWorld } from '../observation/perception';
import { prepareAIFrame, type AIWorld } from '../observation/world';
import { basicProjectileLaunches, createProjectile, createHazardZone, projectileProperties } from '@/types/projectile';
import { applyDamageRaw } from '@/engine/round/combat';
import { createRound, LOGIC_TICK_MS } from '@/engine/round';
import { EMPTY_INPUT } from '@/engine/input';
import { chooseCombat } from '../decision/combat';
import { createMovementEvaluator } from '../decision/movementEvaluation';
import { createOpponentModel } from '../difficulty/learning';
import { atTime, basicPower, contactLoss, contactSequence, projectedStates, silenceLoss, straightShotArrival, swapValue, verticalOptions } from './combatValue';

function fixture(): AIWorld {
  return {
    players: [createInitialPlayer(1, CHARACTERS.hacker, 10000), createInitialPlayer(2, CHARACTERS.gladiator, 10000)],
    mapId: 'default', now: 10000, deltaTime: 1000 / 60, platforms: [], projectiles: [], attackHitboxes: [],
    hazardZones: [], sandstormActive: false, sandstormDirection: 'right', sandstormTimer: 0,
    lightningStrikes: [], soulZones: [], vineShields: [], roundTimeRemaining: 60, isOvertime: false,
  };
}

it.each(['gladiator', 'ninja', 'reaper'] as const)('%s attacks facing away only when the engine hitbox reaches', id => {
  for (const side of [1, 2] as const) for (const gap of [37, 60]) {
    const round = createRound({ players: [CHARACTERS[id], CHARACTERS[id]], roundTimeLimit: 60, seed: 731 });
    const self = round.state.players[side - 1], target = round.state.players[2 - side];
    Object.assign(self, { x: 400, y: 440, facingRight: side === 2, mana: 0 });
    Object.assign(target, { x: 400 + (side === 1 ? gap : -gap), y: 440, mana: 0 });
    const frame = prepareAIFrame({ ...fixture(), players: round.state.players });
    const { attack } = chooseCombat(frame, self, target, createOpponentModel(), { direction: 0, jump: false, drop: false },
      false, false, 'pressure', () => target);
    const after = round.step({ ...EMPTY_INPUT, f: side === 1, shift: side === 2 });
    expect(attack).toBe(gap === 37);
    expect(after.players[2 - side].health < target.health).toBe(attack);
  }
});

it('requires current facing for immediate fire and allows a later turn during recovery', () => {
  const world = fixture(), [player, opponent] = world.players;
  Object.assign(player, { x: 350, y: 440, facingRight: true, isGrounded: true });
  Object.assign(opponent, { x: 550, y: 440, isGrounded: true });
  const evaluator = () => createMovementEvaluator({
    frame: prepareAIFrame(world), player, opponent, id: player.character!.id,
    model: createOpponentModel(), goal: { x: 400, y: 440 }, strategy: 'pressure', ninjaSpacing: false,
    prediction: 1, parameters: createAISettings('perfect').parameters, traits: NEUTRAL_AI_TRAITS,
  });
  const damage = (direction: -1 | 0 | 1) => evaluator().evaluate({ direction, jump: false, drop: false }).outgoing;
  expect(damage(1)).toBeGreaterThan(0);
  expect(damage(0)).toBeGreaterThan(0);
  expect(damage(-1)).toBeGreaterThan(0);
  expect(damage(-1)).toBeLessThan(damage(0));
  player.attackCooldownRemaining = 300;
  expect(damage(-1)).toBeGreaterThan(0);
});

it.each([-1, 1])('requires horizontal contact within the forecast in direction %i', direction => {
  const frame = prepareAIFrame(fixture());
  const shot = basicProjectileLaunches(frame.world.players[0], 1)[0];
  const radius = (PLAYER_SIZE + projectileProperties(shot.type).width) / 2;
  const path = Array.from(frame.times, (_, i) => ({ x: 300 + direction * (radius + 35 + 6 * i), y: 0 }));
  const arrival = straightShotArrival(frame, shot, path, 5);
  // At 14 px/tick only the fifth step catches the retreating target.
  expect(arrival(1, 300, 1)).toBe(5);
  expect(arrival(2, 300, 5)).toBeGreaterThan(5);
  expect(arrival(2, path[2].x, 6)).toBe(2);
  expect(arrival(1, 300 + direction * 30, 5)).toBe(1);
});

it('uses accelerated flight for a straight rocket', () => {
  const frame = prepareAIFrame(fixture());
  const shot = basicProjectileLaunches(createInitialPlayer(1, CHARACTERS.rocketeer, 10000), 1)[0];
  const path = Array.from(frame.times, () => ({ x: 400, y: 0 }));
  const arrival = straightShotArrival(frame, shot, path, frame.steps);
  expect(arrival(1, 0, 1)).toBeLessThan(Math.ceil((400 - (PLAYER_SIZE + projectileProperties(shot.type).width) / 2) / Math.abs(shot.velocityX) * 60));
});

it('projects repeated impacts and knockback independently for each movement candidate', () => {
  const world = fixture(), [player, opponent] = world.players;
  Object.assign(player, { x: 350, y: 240 });
  const shot = createProjectile('large-snowball', 2, 370, 260, 60, 0, 1, { now: world.now, random: () => 0 });
  const frame = prepareAIFrame({ ...world, projectiles: [shot] });
  frame.paths[0].endStep = 5;
  const { evaluate } = createMovementEvaluator({
    frame, player, opponent, id: player.character!.id, model: createOpponentModel(),
    goal: player, strategy: 'pressure', ninjaSpacing: false, prediction: 1,
    parameters: createAISettings('perfect').parameters, traits: NEUTRAL_AI_TRAITS,
  });
  const idle = () => evaluate({ direction: 0, jump: false, drop: false }, false, false, undefined, true);
  expect(idle().trajectory![2].x).toBeGreaterThan(player.x);
  shot.knockback = 0;
  expect(idle().incoming).toBe(2);
  expect(idle().incoming).toBe(2);
  expect(shot.lastHitTime).toEqual({});
  shot.lastHitTime[player.id] = world.now;
  expect(idle().incoming).toBe(1);
});

it('shares a projection only within a frame and preserves expiration at the horizon', () => {
  const frame = prepareAIFrame(fixture()), p = frame.world.players[1];
  expect(projectedStates(p, frame)).toBeUndefined();
  Object.assign(p, { buffDuration: frame.times[frame.steps] * 1000, damageReduction: 0.15 });
  const state = projectedStates(p, frame)!;
  expect(state(frame.steps - 1).damageReduction).toBe(0.15);
  expect(state(frame.steps).damageReduction).toBe(0);
  expect(state(frame.steps)).toBe(state(frame.steps));
  expect(p.damageReduction).toBe(0.15);
});

it('retains launch power but resolves mitigation, ice and hazard immunity at contact', () => {
  const [a, b] = fixture().players;
  Object.assign(b, { buffDuration: 100, damageReduction: 0.15 });
  const power = basicPower(a, false, true);
  expect(contactLoss(atTime(b, 99), power, a)).toBeCloseTo(11.6875);
  expect(contactLoss(atTime(b, 100), power, a)).toBe(13.75);
  Object.assign(b, { isFrozen: true, frozenDuration: 300, dodgesRemaining: 1 });
  expect(contactLoss(atTime(b, 101), power, a)).toBe(0);
  expect(contactLoss(atTime(b, 101), power)).toBeCloseTo(13.75 * 1.25);
  expect(b.dodgesRemaining).toBe(1);
});

it.each(['statuses', 'statusTimers'] as const)('masks timers before deriving values and remembering them without %s', mask => {
  const params = createAISettings('perfect').parameters;
  params.information[mask] = false;
  params.estimation.effects.mode = 'estimated';
  const world = fixture();
  const read = () => perceiveWorld(world, params, createPerceptionMemory(), world.now, () => 0.5, 1);
  const first = read();
  world.players[1].buffDuration = 2500;
  expect(read()).toEqual(first);
  expect(first.world.knowledge?.timers).toBe('unknown');
  params.information[mask] = true;
  expect(read().world.players[1].damageBoost).toBe(0.25);
});

it('values only the extra silence window and respects the ground grace period', () => {
  const w = fixture(), frame = prepareAIFrame(w), target = w.players[1];
  target.mana = 20;
  expect(silenceLoss(frame, target, 0, 400)).toBeGreaterThan(0);
  target.silenceDuration = 400;
  expect(silenceLoss(frame, target, 0, 400)).toBe(0);
  Object.assign(target, { isGrounded: false, lastGroundedTime: 9901, isJumping: false });
  expect(verticalOptions(target, 10000).jump).toBe(true);
  expect(verticalOptions(target, 10001).jump).toBe(false);
});

it('values entry before the next attack even when silence cannot interrupt a cast', () => {
  const world = fixture(), [self, target] = world.players;
  Object.assign(self, { x: 300, facingRight: true, mana: 40, attackCooldownRemaining: 300 });
  Object.assign(target, { x: 380, y: self.y, mana: 0, skillCooldownRemaining: 3000 });
  const cast = () => chooseCombat(prepareAIFrame(world), self, target, createOpponentModel(),
    { direction: 0, jump: false, drop: false }, true, false, 'pressure', () => target).skill;
  expect(cast()).toBe(true);
  self.attackCooldownRemaining = 0;
  expect(cast()).toBe(true);
  self.rootDuration = 500;
  expect(cast()).toBe(false);
  self.rootDuration = 0;
  target.x = 700;
  expect(cast()).toBe(false);
});

it('keeps launch power when a packet zone disappears before the swap', () => {
  const world = fixture(), [self, target] = world.players;
  const zone = createHazardZone('packet-block-zone', 1, self.x, self.y, 0, 5000, { now: world.now, random: () => 0 });
  world.hazardZones = [zone];
  target.mana = 50;
  const exchange = () => swapValue(prepareAIFrame(world), self, target, self, target, 6);
  expect(exchange().enemyRisk).toBeGreaterThan(0);
  zone.duration = 50;
  expect(exchange()).toMatchObject({ hit: 13.75, enemyRisk: 0, selfRisk: 0 });
});

it.each([40, 800])('agrees with a real swap after a %i ms defensive buff', buffDuration => {
  const round = createRound({ players: [CHARACTERS.hacker, CHARACTERS.gladiator], roundTimeLimit: 60, seed: 731 });
  const [source, target] = round.state.players;
  Object.assign(source, { x: 150, facingRight: true });
  Object.assign(target, { x: 350, buffDuration, damageReduction: 0.15 });
  const zone = createHazardZone('packet-block-zone', 1, source.x, source.y, 0, 50,
    { now: round.state.now, random: () => 0 });
  zone.x = source.x + 50 - zone.width;
  round.state.hazardZones.push(zone);
  const power = basicPower(source, false, true);
  const launched = round.step({ ...EMPTY_INPUT, f: true }).projectiles[0];
  expect(launched).toMatchObject({ isSwapMissile: true, damage: power });
  while (round.tick < 30 && round.state.players[1].health === target.health) round.step(EMPTY_INPUT);
  const [after, victim] = round.state.players;
  expect(after.x).toBeGreaterThan(victim.x);
  expect(victim.isSilenced).toBe(false);
  const predicted = contactLoss(atTime(target, round.tick * LOGIC_TICK_MS), power, source);
  expect(target.health - victim.health).toBeCloseTo(predicted, 8);
  expect(predicted).toBeCloseTo(buffDuration === 40 ? 13.75 : 11.6875, 8);
});

it.each(['easy', 'medium', 'hard', 'expert', 'perfect'] as const)('keeps hidden resource changes out of %s observations on either seat', preset => {
  const params = createAISettings(preset).parameters;
  Object.assign(params.information, { mana: false, attackCooldowns: false, skillCooldowns: false, statusTimers: false });
  for (const seat of [1, 2] as const) {
    const observe = (hidden: number) => {
      const w = fixture();
      Object.assign(w.players[2 - seat], { mana: hidden, attackCooldownRemaining: hidden, skillCooldownRemaining: hidden,
        isChargingSkill: true, skillChargeStartTime: w.now - hidden });
      let calls = 0, memory = createPerceptionMemory();
      return [0, 1, 2].map(() => {
        w.now += 100;
        const seen = perceiveWorld(w, params, memory, w.now, () => { calls++; return 0.4; }, seat);
        memory = seen.memory;
        return { ...seen, calls };
      });
    };
    expect(observe(0)).toEqual(observe(90));
  }
});

it('matches the engine for overlapping reduction, freeze, dodge and lethal damage', () => {
  const [source, target] = fixture().players;
  for (const health of [2, 80]) for (const isFrozen of [false, true]) for (const dodgesRemaining of [0, 1]) {
    Object.assign(target, { health, isFrozen, dodgesRemaining, damageReduction: 0.15 });
    for (const hazard of [false, true]) {
      const actual = applyDamageRaw(target, 20, hazard);
      expect(contactLoss(target, 20, hazard ? undefined : source)).toBeCloseTo(health - actual.player.health, 8);
    }
  }
});

it('consumes a dodge, breaks freeze only on a direct hit and caps cumulative HP loss', () => {
  const [source, target] = fixture().players;
  Object.assign(target, { isFrozen: true, dodgesRemaining: 1, health: 30 });
  const path = contactSequence();
  expect(path.hit(target, 10, 8, source)).toBe(0);
  expect(path.hit(target, 20, 8, source)).toBe(0);
  expect(path.hit(target, 20, 8)).toBe(10);
  expect(path.hit(target, 510, 8, source)).toBe(10);
  expect(path.hit(target, 520, 8, source)).toBe(8);
  expect(path.hit(target, 530, 8)).toBe(2);
  expect(target).toMatchObject({ health: 30, isFrozen: true, dodgesRemaining: 1 });
});
