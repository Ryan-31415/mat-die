import { describe, expect, it } from 'vitest';
import { createFutureTactics } from './futureTactics';
import type { Player } from '@/types/game';
import { abilityOpportunities, hackValue, manaOpportunityCost } from './abilityValue';
import { chooseCombat } from './combat';
import { prepareAIFrame, type AIWorld } from '@/ai/observation/world';
import { createOpponentModel } from '@/ai/difficulty/learning';
import { CHARACTERS, createInitialPlayer, PLAYER_SIZE, type CharacterType } from '@/types/game';
import { MAPS } from '@/types/map';
import { AI_PRESETS } from '@/types/ai';
import { createOpponentForecast } from '@/ai/prediction/opponentForecast';
import { observeBehavior } from '@/ai/prediction/opponentBehavior';

function frameFor(character: CharacterType) {
  const player = createInitialPlayer(1, CHARACTERS[character]);
  const enemy = createInitialPlayer(2, CHARACTERS.gladiator);
  Object.assign(player, { x: 200, y: 440, mana: player.maxMana, facingRight: true });
  Object.assign(enemy, { x: 270, y: 440, facingRight: false });
  const world: AIWorld = {
    players: [player, enemy], platforms: MAPS.default.platforms, mapId: 'default',
    projectiles: [], hazardZones: [], attackHitboxes: [], lightningStrikes: [], soulZones: [], vineShields: [],
    now: 10000, deltaTime: 1000 / 60, isOvertime: false, roundTimeRemaining: 60, hasTimeLimit: true,
    sandstormActive: false, sandstormDirection: 'right', sandstormTimer: 0,
  };
  return { world, player, enemy };
}

describe('ability decisions', () => {
  it.each(['gladiator', 'mage'] as const)('uses the first legal callback only for immediate melee contact (%s)', character => {
    const { world, player, enemy } = frameFor(character);
    const params = AI_PRESETS.perfect;
    const frame = prepareAIFrame(world, { forecasts: params.forecasts, random: () => 0.5 });
    const history = observeBehavior(undefined, world, player, enemy, params.learningOptions);
    const forecast = createOpponentForecast(frame, player, enemy, history, 1, params.learningOptions.halfLifeMs, 0);
    const use = (enabled: boolean) => chooseCombat(frame, player, enemy, createOpponentModel(),
      { direction: 0, jump: false, drop: false }, true, false, 'pressure', () => enemy,
      false, undefined, undefined, undefined, false, undefined, enabled ? forecast : undefined).attack;
    player.mana = 0;
    player.attackCooldownRemaining = world.deltaTime + 0.01;
    expect(use(true)).toBe(false);
    player.attackCooldownRemaining = world.deltaTime;
    expect(use(false)).toBe(false);
    expect(use(true)).toBe(character === 'gladiator');
    player.attackCooldownRemaining = 0;
    expect(use(true)).toBe(true);
    enemy.isInvulnerable = true;
    expect(use(true)).toBe(false);
  });

  it.each(Object.keys(CHARACTERS) as CharacterType[])('respects silence and mana admission for %s', character => {
    const { world, player, enemy } = frameFor(character);
    const decision = () => chooseCombat(prepareAIFrame(world), player, enemy, createOpponentModel(),
      { direction: 0, jump: false, drop: false }, true, true, 'pressure', () => enemy);
    player.isSilenced = true;
    expect(decision()).toMatchObject({ skill: false, ultimate: false });
    player.isSilenced = false;
    player.mana = 0;
    expect(decision()).toMatchObject({ skill: false, ultimate: false });
  });

  it('charges less for mana when a skill cooldown provides time to recover it', () => {
    const { world, player } = frameFor('mage');
    player.mana = player.character!.skill.manaCost;
    const frame = prepareAIFrame(world);
    expect(manaOpportunityCost(frame, player, player.mana, 20, 6000))
      .toBeLessThan(manaOpportunityCost(frame, player, player.mana, 20));
  });

  it('credits attack reduction independently of inversion for a stationary enemy', () => {
    const { world, player, enemy } = frameFor('hacker');
    const frame = prepareAIFrame(world);
    const value = hackValue(frame, player, enemy, abilityOpportunities(frame, player, enemy, player));
    expect(value.damageReduction).toBeGreaterThan(0);
    expect(value.inversion).toBe(0);
  });
});

describe('resource windows', () => {
  it('preserves an imminent ultimate but discounts a cast after timeout', () => {
    const { world, player } = frameFor('archer');
    const cost = () => manaOpportunityCost(prepareAIFrame(world), player, 50, 13, 6000);
    const full = cost();
    player.mana = 85;
    expect(cost()).toBeLessThan(full);
    world.roundTimeRemaining = 1;
    expect(cost()).toBe(0);
  });

  it('cannot debuff a shot already launched or one after the hack expires', () => {
    const { world, player, enemy } = frameFor('hacker');
    const reduction = () => {
      const frame = prepareAIFrame(world);
      return hackValue(frame, player, enemy, abilityOpportunities(frame, player, enemy, player)).damageReduction;
    };
    enemy.attackCooldownRemaining = 4000;
    expect(reduction()).toBe(0);
    enemy.attackCooldownRemaining = 0;
    world.roundTimeRemaining = world.deltaTime / 1000;
    expect(reduction()).toBe(0);
  });

  it.each(Object.keys(CHARACTERS) as CharacterType[])('compares legal alternatives without spending twice for %s', id => {
    const { world, player, enemy } = frameFor(id);
    for (const dx of [65, 240, 470]) {
      enemy.x = player.x + dx;
      for (const mana of [player.character!.skill.manaCost, player.maxMana]) {
        player.mana = mana;
        const frame = prepareAIFrame(world);
        const decision = chooseCombat(frame, player, enemy, createOpponentModel(),
          { direction: 0, jump: false, drop: false }, true, false, 'pressure', () => enemy);
        expect(decision.skill && decision.ultimate).toBe(false);
        if (mana < player.character!.ultimate.manaCost) expect(decision.ultimate).toBe(false);
        expect(player.mana).toBe(mana);
      }
    }
  });
});

describe('future tactical opportunity', () => {
  function tacticalForecast(enemy: Player, horizonMs = 2000) {
    const point = { ...enemy, phase: 'ground', canMove: true, canJump: true, canDrop: false, platformId: 'ground', weight: 1 };
    return {
      horizonMs, hasMotionEvidence: true,
      at: () => ({
        representative: enemy, primary: point, bounds: { minX: enemy.x, maxX: enemy.x, minY: enemy.y, maxY: enemy.y },
        confidence: 1, hitProbability: 1, unresolvedProbability: 0,
        points: [point],
      }),
      ability: (kind: 'attack' | 'skill' | 'ultimate') => ({
        kind, evidence: 'confirmed' as const, earliestReadyMs: 0, currentReady: true, confidence: 1,
        activationProbability: [1], noActivationProbability: 0, readyProbability: [1], readyWithoutUseProbability: [1],
      }),
    };
  }

  it('compares multiple legal attacks in the effect and caps them at the round end', () => {
    const { world, player, enemy } = frameFor('gladiator');
    player.attackCooldownRemaining = 150;
    const value = () => createFutureTactics(prepareAIFrame(world), player, enemy, tacticalForecast(enemy), 1).ultimate(() => player)!;
    expect(value().now.opportunities).toBe(3);
    expect(value().now.outgoing).toBeGreaterThan(value().later.outgoing);
    world.roundTimeRemaining = 0.3;
    expect(value().now.opportunities).toBe(1);
    expect(value().later.outgoing).toBe(0);
  });

  it('compares holding under a potential fireball with moving out of its path', () => {
    const { world, player } = frameFor('gladiator');
    const mage = createInitialPlayer(2, CHARACTERS.mage);
    player.y = 150;
    const frame = prepareAIFrame({ ...world, players: [player, mage] });
    const forecast = tacticalForecast(mage);
    const evaluate = createFutureTactics(frame, player, mage, forecast, 1);
    expect(evaluate.skillRisk(() => player)).toBeGreaterThan(0);
    expect(evaluate.skillRisk(ms => ({ ...player, x: player.x + Math.max(0, ms - 100) * 0.6 }))).toBe(0);
    const unknown = { ...forecast, ability: (kind: 'attack' | 'skill' | 'ultimate') => ({ ...forecast.ability(kind), confidence: 0 }) };
    expect(createFutureTactics(frame, player, mage, unknown, 1).skillRisk(() => player)).toBe(0);
  });

  it('uses the speed gain only along a demonstrated support', () => {
    const { world, player, enemy } = frameFor('gladiator');
    const ground = world.platforms.find(platform => platform.id === 'ground')!;
    player.y = enemy.y = ground.y - PLAYER_SIZE;
    player.attackCooldownRemaining = 200;
    enemy.x = player.x + 155;
    const assess = createFutureTactics(prepareAIFrame(world), player, enemy, tacticalForecast(enemy, 300), 1);
    const hold = assess.ultimate(() => player)!;
    const approach = assess.ultimate(ms => ({ x: player.x + Math.min(60, ms * 0.3), y: player.y }))!;
    expect(hold.now.opportunities).toBe(0);
    expect(approach.now.opportunities).toBe(1);
  });

  it('feeds the duration comparison into the actual ultimate choice', () => {
    const { world, player, enemy } = frameFor('gladiator');
    player.attackCooldownRemaining = 150;
    enemy.attackCooldownRemaining = 3000;
    player.skillCooldownRemaining = 3000;
    const frame = prepareAIFrame(world);
    const assess = createFutureTactics(frame, player, enemy, tacticalForecast({ ...enemy, x: 700 }), 1);
    const events: unknown[] = [];
    const decide = (future = false) => chooseCombat(frame, player, enemy, createOpponentModel(),
      { direction: 0, jump: false, drop: false }, true, false, 'pressure', () => enemy, false,
      undefined, undefined, (stage, event) => { if (stage === 'combat' && event.stage === 'future-ultimate') events.push(event); },
      false, undefined, undefined, future ? { assess, path: () => () => player } : undefined);
    expect(decide().ultimate).toBe(true);
    expect(decide(true).ultimate).toBe(false);
    expect(events).toHaveLength(1);
  });

  it('requires projectile forecast time for a ranged follow-up', () => {
    const { world, player, enemy } = frameFor('mage');
    player.attackCooldownRemaining = 150;
    const forecasts = AI_PRESETS.perfect.forecasts;
    const frame = (horizonMs: number) => prepareAIFrame(world, {
      forecasts: { ...forecasts, projectiles: { ...forecasts.projectiles, horizonMs } },
      random: () => 0.5,
    });
    const gain = (horizonMs: number) => createFutureTactics(frame(horizonMs), player, enemy, tacticalForecast(enemy), 1)
      .futureAttack(() => player);
    expect(gain(250)).toBe(0);
    expect(gain(400)).toBeGreaterThan(0);
  });

  it('never queries a future position outside the configured horizon', () => {
    const { world, player, enemy } = frameFor('gladiator');
    player.attackCooldownRemaining = 400;
    const forecast = tacticalForecast(enemy, 300);
    const evaluate = createFutureTactics(prepareAIFrame(world), player, enemy, {
      ...forecast,
      at: (ms: number) => {
        expect(ms).toBeLessThanOrEqual(300);
        return forecast.at();
      },
    }, 1);
    expect(evaluate.futureAttack(() => player)).toBe(0);
    expect(evaluate.ultimate(() => player)?.now.opportunities).toBe(0);
  });
});
