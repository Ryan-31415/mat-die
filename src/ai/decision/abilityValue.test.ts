import { describe, expect, it } from 'vitest';
import { abilityOpportunities, hackValue, manaOpportunityCost } from './abilityValue';
import { chooseCombat } from './combat';
import { prepareAIFrame, type AIWorld } from '@/ai/observation/world';
import { createOpponentModel } from '@/ai/difficulty/learning';
import { CHARACTERS, createInitialPlayer, type CharacterType } from '@/types/game';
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
