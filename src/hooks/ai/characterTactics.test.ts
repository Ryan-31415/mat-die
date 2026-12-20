import { describe, expect, it } from 'vitest';
import { CHARACTERS, createInitialPlayer, type CharacterType } from '@/types/game';
import { createProjectile } from '@/types/projectile';
import { MAPS } from '@/types/map';
import { chooseCombat } from './combat';
import { decideAI } from './controller';
import { createOpponentModel } from './learning';
import { selectGoal } from './navigation';
import { prepareAIFrame, type AIWorld } from './world';

const now = 10000;
function scene(id: CharacterType, dx: number): AIWorld {
  const player = { ...createInitialPlayer(2, CHARACTERS[id]), x: 220, y: 440, facingRight: true,
    lastGroundedTime: now, mana: 99 };
  const opponent = { ...createInitialPlayer(1, CHARACTERS.archer), x: player.x + dx, y: 440,
    lastGroundedTime: now, mana: 0 };
  return { players: [opponent, player], platforms: MAPS.wasteland.platforms, projectiles: [], hazardZones: [],
    attackHitboxes: [], mapId: 'wasteland', now, deltaTime: 16, roundTimeRemaining: 60, isOvertime: false,
    sandstormActive: false, sandstormDirection: 'right', sandstormTimer: 0, lightningStrikes: [], soulZones: [], vineShields: [] };
}

function combat(world: AIWorld, targetAt = (_time: number) => world.players[0]) {
  return chooseCombat(prepareAIFrame(world), world.players[1], world.players[0], createOpponentModel(),
    { direction: 0, jump: false, drop: false }, true, false, 'pressure', targetAt);
}

describe('AI decisions use character-specific opportunities', () => {
  it('raises the shield at the activation cost and holds it with any positive mana against a blockable orb', () => {
    const world = scene('gladiator', 310);
    const defender = world.players[1];
    defender.mana = CHARACTERS.gladiator.skill.manaCost;
    world.projectiles = [createProjectile('electric-orb', 1, 298, 460, -850, 0, 25,
      { now, random: () => 0.5 })];
    expect(combat(world).skill).toBe(true);
    defender.mana = 0.25;
    expect(combat(world).skill).toBe(false);
    defender.isShielding = true;
    expect(combat(world).skill).toBe(true);
    defender.mana = 0;
    expect(combat(world).skill).toBe(false);
    Object.assign(defender, { mana: 0.25, isSilenced: true });
    expect(combat(world).skill).toBe(false);
  });

  it('saves poison arrows while the existing poison will still be active', () => {
    const world = scene('archer', 170);
    expect(combat(world).skill).toBe(true);
    Object.assign(world.players[0], { isPoisoned: true, poisonDuration: 4500 });
    expect(combat(world).skill).toBe(false);
  });

  it('uses a mage fireball to cover a nearby landing with lingering fire', () => {
    const world = scene('mage', 230);
    const [opponent] = world.players;
    const landing = { ...opponent, x: opponent.x + 65 };
    expect(combat(world, () => landing).skill).toBe(true);
    expect(combat(world, () => ({ ...landing, x: landing.x + 75 })).skill).toBe(false);
  });

  it('uses a ninja dash for a reachable landing position', () => {
    const world = scene('ninja', 300);
    expect(combat(world).skill).toBe(true);
    expect(combat(world, () => ({ ...world.players[0], x: 720 })).skill).toBe(false);
  });

  it('keeps hunter spacing stable across attack cooldown against a marked target', () => {
    const world = scene('hunter', 290);
    const [enemy, player] = world.players;
    const spacing = () => selectGoal(player, enemy, prepareAIFrame(world)).preferred;
    expect(spacing()).toBe(180);
    Object.assign(enemy, { isMarked: true, markOwnerId: 2, markDuration: 2000 });
    expect(spacing()).toBe(180);
    player.attackCooldownRemaining = 600;
    expect(spacing()).toBe(180);
    player.hunterFocusedDuration = 5000;
    expect(spacing()).toBe(240);
    player.attackCooldownRemaining = 0;
    expect(spacing()).toBe(240);
  });

  it('values reaper contact while flying even with a basic attack on cooldown', () => {
    const world = scene('reaper', 85);
    const [enemy, player] = world.players;
    Object.assign(player, { isFlying: true, isInvulnerable: true, invulnerableDuration: 2200,
      attackCooldownRemaining: 1000 });
    let pressureBenefit = 0;
    decideAI(prepareAIFrame(world), player, createOpponentModel(), undefined, undefined, decision => {
      pressureBenefit = decision.movementCandidates.find(candidate => candidate.action.direction === 1 &&
        !candidate.action.jump && !candidate.action.drop)?.benefit ?? 0;
    });
    expect(enemy.health).toBe(enemy.maxHealth);
    expect(pressureBenefit).toBeGreaterThan(0);
  });

  it('uses the avalanche at the forecast height and conserves mana when the target is out of reach', () => {
    const world = scene('ice-mage', 140);
    expect(combat(world).skill).toBe(true);
    expect(combat(world, () => ({ ...world.players[0], y: 200 })).skill).toBe(false);
  });

  it('lets the ice mage cast in the direction the target crosses during movement', () => {
    const world = scene('ice-mage', -6);
    const [opponent, player] = world.players;
    const crossing = { x: player.x + 50, y: opponent.y };
    const decision = chooseCombat(prepareAIFrame(world), player, opponent, createOpponentModel(),
      { direction: 0, jump: false, drop: false }, false, false, 'pressure', () => crossing);
    expect(decision.skill).toBe(true);
  });

  it('places the hacker zone when the target can enter its real footprint', () => {
    const world = scene('hacker', 340);
    expect(combat(world).skill).toBe(false);
    expect(combat(world, time => ({ ...world.players[0], x: time > 0.1 ? 465 : 560 })).skill).toBe(true);
  });

  it('keeps mana for a guided rocket until a normal rocket can use napalm', () => {
    const world = scene('rocketeer', 180);
    world.players[1].attackCooldownRemaining = 600;
    expect(combat(world)).toMatchObject({ attack: false, skill: true });
    world.players[1].mana = 100;
    expect(combat(world)).toMatchObject({ ultimate: false, skill: true });
    world.players[1].attackCooldownRemaining = 0;
    expect(combat(world)).toMatchObject({ attack: true, ultimate: true });
  });
});
