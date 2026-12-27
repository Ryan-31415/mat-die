import { expect, it } from 'vitest';
import { decideAI } from '../decision/controller';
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

it('keeps a blocked swing active until shield mana runs out', () => {
  const world = fixture(), [player, opponent] = world.players;
  Object.assign(player, { character: CHARACTERS.gladiator, x: 350, y: 440, facingRight: true, isGrounded: true, isShielding: true, mana: 0.01 });
  Object.assign(opponent, { x: 550, y: 440, isGrounded: true });
  const incoming = () => createMovementEvaluator({
    frame: prepareAIFrame({ ...world, attackHitboxes: [{
      id: 'swing', ownerId: 2, x: 340, y: 420, width: 150, height: 150, damage: 10,
      duration: 300, createdAt: world.now, knockback: 0, canDeflectProjectiles: false,
    }] }),
    player, opponent, id: 'gladiator',
    model: createOpponentModel(), goal: { x: 400, y: 440 }, strategy: 'pressure', ninjaSpacing: false,
    prediction: 1, parameters: createAISettings('perfect').parameters, traits: NEUTRAL_AI_TRAITS,
  }).evaluate({ direction: 0, jump: false, drop: false }, true).incoming;
  expect(incoming()).toBeGreaterThan(0);
  player.mana = 100;
  expect(incoming()).toBe(0);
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

it('keeps the approach direction until a platform transfer allows a turn', () => {
  const world = fixture(), [player, opponent] = world.players;
  world.platforms = [
    { id: 'upper', type: 'one-way', x: 382, y: 350, width: 180, height: 15 },
    { id: 'lower', type: 'one-way', x: 160, y: 480, width: 185, height: 15 },
  ];
  Object.assign(player, { x: 350, y: 310, isGrounded: true, facingRight: true });
  Object.assign(opponent, { x: 360, y: 310, isGrounded: true });
  const damage = (ticks: number, goalY = 440) => {
    const parameters = createAISettings('perfect').parameters;
    parameters.forecasts.opponent.horizonMs = ticks * world.deltaTime;
    const frame = prepareAIFrame(world, { forecasts: parameters.forecasts, random: () => 0.5 });
    return createMovementEvaluator({
      frame, player, opponent, id: player.character!.id, model: createOpponentModel(),
      goal: { x: 340, y: goalY }, strategy: 'pressure', ninjaSpacing: false,
      prediction: 1, parameters, traits: NEUTRAL_AI_TRAITS,
    }).evaluate({ direction: -1, jump: false, drop: false }).outgoing;
  };
  // Even a shot overlapping the opponent at spawn needs a valid attack input.
  expect(damage(1)).toBe(0);
  expect(damage(2)).toBe(0);
  expect(damage(3)).toBeGreaterThan(0);
  world.platforms[0].x = 300;
  expect(damage(2, 310)).toBeGreaterThan(0);
});

it('counts alternative launches as at most one shot and loses opportunities during recovery', () => {
  const world = fixture();
  world.players = [createInitialPlayer(1, CHARACTERS.rocketeer, world.now), world.players[1]];
  const [player, opponent] = world.players;
  Object.assign(player, { x: 300, y: 440, facingRight: true, isGrounded: true });
  Object.assign(opponent, { x: 550, y: 440, isGrounded: true });
  const outgoing = (cooldown: number) => {
    player.attackCooldownRemaining = cooldown;
    return createMovementEvaluator({
      frame: prepareAIFrame(world), player, opponent, id: player.character!.id,
      model: createOpponentModel(), goal: opponent, strategy: 'pressure', ninjaSpacing: false,
      prediction: 1, parameters: createAISettings('perfect').parameters, traits: NEUTRAL_AI_TRAITS,
    }).evaluate({ direction: 1, jump: false, drop: false }).outgoing;
  };
  const ready = outgoing(0), delayed = outgoing(500);
  expect(ready).toBeLessThanOrEqual(player.character!.attackDamage + 1e-9);
  expect(delayed).toBeGreaterThan(0);
  expect(delayed).toBeLessThan(ready);
  expect(outgoing(900)).toBe(0);
});

it('waits for a ready input and requires contact inside both forecasts', () => {
  const world = fixture(), [player, opponent] = world.players;
  Object.assign(player, { x: 300, y: 440, facingRight: true, attackCooldownRemaining: world.deltaTime / 2 });
  Object.assign(opponent, { x: 335, y: 440 });
  const action = { direction: 0, jump: false, drop: false } as const;
  const model = createOpponentModel();
  const estimate = (opponentTicks: number, projectileTicks: number) => {
    const parameters = createAISettings('perfect').parameters;
    parameters.forecasts.opponent.horizonMs = opponentTicks * world.deltaTime;
    parameters.forecasts.projectiles.horizonMs = projectileTicks * world.deltaTime;
    const frame = prepareAIFrame(world, { forecasts: parameters.forecasts, random: () => 0.5 });
    const { evaluate, targetAt } = createMovementEvaluator({
      frame, player, opponent, id: player.character!.id, model, goal: player,
      strategy: 'pressure', ninjaSpacing: false, prediction: 1, parameters, traits: NEUTRAL_AI_TRAITS,
    });
    expect(chooseCombat(frame, player, opponent, model, action, true, false, 'pressure', targetAt).attack).toBe(false);
    return evaluate(action);
  };
  expect(estimate(1, 2).outgoing).toBe(0);
  expect(estimate(2, 1).outgoing).toBe(0);
  const early = estimate(4, 4);
  player.attackCooldownRemaining += 2 * world.deltaTime;
  const late = estimate(4, 4);
  // Only the last launch remains. Its damage is unchanged, but it arrives at the horizon.
  expect(late.outgoing).toBeGreaterThan(0);
  expect(early.outgoing).toBeCloseTo(3 * late.outgoing);
  expect(early.benefit / early.outgoing).toBeCloseTo(2 * late.benefit / late.outgoing);
});

it.each([-1, 1])('requires horizontal contact within the forecast in direction %i', direction => {
  const frame = prepareAIFrame(fixture());
  const shot = basicProjectileLaunches(frame.world.players[0], 1)[0];
  const radius = (PLAYER_SIZE + projectileProperties(shot.type).width) / 2;
  const path = Array.from(frame.times, (_, i) => ({ x: 300 + direction * (radius + 35 + 6 * i), y: 0 }));
  const arrival = straightShotArrival(frame, shot, path, 5);
  // At 14 px/tick only the fifth step catches the retreating target.
  const facing = direction > 0;
  expect(arrival(1, { x: 300, y: 0 }, facing)).toBe(5);
  expect(arrival(2, { x: 300, y: 0 }, facing)).toBeGreaterThan(5);
  expect(arrival(2, path[2], facing)).toBe(2);
  expect(arrival(1, { x: 300 + direction * 30, y: 0 }, facing)).toBe(1);
  expect(arrival(1, { x: 300, y: 0 }, !facing)).toBeGreaterThan(5);
});

it('keeps checking height through the swept contact window without leaking the last candidate', () => {
  const frame = prepareAIFrame(fixture());
  const shot = basicProjectileLaunches(frame.world.players[0], 1)[0];
  const path = Array.from(frame.times, (_, i) => ({ x: 400, y: i < 7 ? 100 : 40 }));
  const arrival = straightShotArrival(frame, shot, path, 12);
  expect(arrival(1, { x: 300, y: 40 }, true)).toBe(7);
  expect(arrival(1, { x: 300, y: 0 }, true)).toBeGreaterThan(12);
  expect(arrival(1, { x: 300, y: 100 }, true)).toBe(5);
  expect(arrival(1, { x: 300, y: 40 }, true)).toBe(7);
  expect(straightShotArrival(frame, shot, path, 6)(1, { x: 300, y: 40 }, true)).toBeGreaterThan(6);
});

it('uses the long first callback once and handles discontinuous target motion', () => {
  const frame = prepareAIFrame({ ...fixture(), deltaTime: 50 });
  const shot = basicProjectileLaunches(frame.world.players[0], 1)[0];
  const gap = (PLAYER_SIZE + projectileProperties(shot.type).width) / 2 + 35;
  const origin = { x: 300, y: 0 };
  const path = Array.from(frame.times, () => ({ x: origin.x + gap, y: 0 }));
  const arrival = straightShotArrival(frame, shot, path, 5);
  expect(arrival(1, origin, true)).toBe(1);
  expect(arrival(2, origin, true)).toBe(4);
  path[2].x = 100;
  expect(straightShotArrival(frame, shot, path, 5)(2, origin, true)).toBe(4);
});

it('uses accelerated flight for a straight rocket', () => {
  const frame = prepareAIFrame(fixture());
  const shot = basicProjectileLaunches(createInitialPlayer(1, CHARACTERS.rocketeer, 10000), 1)[0];
  const path = Array.from(frame.times, () => ({ x: 400, y: 0 }));
  const arrival = straightShotArrival(frame, shot, path, frame.steps);
  expect(arrival(1, { x: 0, y: 0 }, true)).toBeLessThan(Math.ceil((400 - (PLAYER_SIZE + projectileProperties(shot.type).width) / 2) / Math.abs(shot.velocityX) * 60));
});

it('keeps a lethal delayed contact threatening when remaining health caps its loss', () => {
  const world = fixture(), [player] = world.players;
  Object.assign(player, { x: 350, y: 240, health: 3 });
  const coil = createHazardZone('tesla-coil', 2, player.x, player.y, 4, 30000, { now: world.now, random: () => 0 });
  world.hazardZones = [{ ...coil, damage: 4, attackCooldown: 1000, lastAttack: world.now - 900 }];
  const threats: boolean[] = [];
  for (const health of [3, 100]) {
    player.health = health;
    decideAI(prepareAIFrame(world), player, undefined, undefined, undefined, undefined, undefined, (stage, event) => {
      if (stage === 'combat' && event.stage === 'proposal') threats.push(Boolean(event.threatened));
    });
  }
  expect(threats).toEqual([true, false]);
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
  // Knockback carries us past the goal. Steering back cannot erase the displacement in a single callback.
  const goal = { x: player.x + 8, y: player.y };
  const moving = createMovementEvaluator({
    frame, player, opponent, id: player.character!.id, model: createOpponentModel(),
    goal, strategy: 'pressure', ninjaSpacing: false, prediction: 1,
    parameters: createAISettings('perfect').parameters, traits: NEUTRAL_AI_TRAITS,
  }).evaluate({ direction: 1, jump: false, drop: false }, false, false, undefined, true).trajectory!;
  expect(moving[2].x).toBeGreaterThan(goal.x);
  expect(moving[3].x).toBeGreaterThan(moving[2].x);
  shot.knockback = 0;
  const round = createRound({ players: [CHARACTERS.hacker, CHARACTERS.gladiator], roundTimeLimit: 60, seed: 731, startTime: world.now });
  Object.assign(round.state.players[0], player);
  round.state.projectiles.push({ ...shot, lastHitTime: { [player.id]: world.now } });
  for (let tick = 0; tick < frame.paths[0].endStep; tick++) round.step(EMPTY_INPUT);
  const damage = player.health - round.state.players[0].health;
  expect(damage).toBe(5);
  const forecast = idle();
  expect(forecast.incoming).toBe(damage);
  expect(idle().incoming).toBe(damage);
  expect(shot.lastHitTime).toEqual({});
  shot.lastHitTime[player.id] = world.now;
  expect(idle().incoming).toBe(damage);
  frame.paths[0].endStep = 1;
  const first = idle();
  expect(first.incoming).toBe(1);
  expect(forecast.risk).toBeGreaterThan(first.risk);
  expect(forecast.risk).toBeLessThan(2 * first.risk);
});

it('shares a projection only within a frame and preserves expiration at the horizon', () => {
  const frame = prepareAIFrame(fixture()), p = frame.world.players[1];
  expect(projectedStates(p, frame)).toBeUndefined();
  Object.assign(p, { isSlowed: true, slowDuration: 100 });
  expect(projectedStates(p, frame)).toBeUndefined();
  expect(atTime(p, 100).isSlowed).toBe(false);
  expect(p.isSlowed).toBe(true);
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

it('recognizes flying Reaper immunity with hidden timers', () => {
  const params = createAISettings('perfect').parameters;
  params.information.statusTimers = false;
  params.estimation.properties.mode = 'estimated';
  const world = fixture();
  Object.assign(world.players[1], { character: CHARACTERS.reaper, isFlying: true, invulnerableDuration: 1500 });
  const observed = perceiveWorld(world, params, createPerceptionMemory(), world.now, () => 0.5, 1);
  expect(observed.world.players[1]).toMatchObject({ isInvulnerable: true, invulnerableDuration: 0 });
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
