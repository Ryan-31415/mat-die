import { describe, expect, it } from 'vitest';
import { CHARACTERS, createInitialPlayer } from '@/types/game';
import { createProjectile } from '@/types/projectile';
import { MAPS } from '@/types/map';
import { createAISettings, NEUTRAL_AI_TRAITS } from '@/types/ai';
import { createBatCandidate } from '@/ai/tactics/reaperBat';
import { createPerceptionMemory, perceiveWorld } from '@/ai/observation/perception';
import { prepareAIFrame, type AIWorld } from '@/ai/observation/world';

function scene(): AIWorld {
  const owner = { ...createInitialPlayer(1, CHARACTERS.reaper), x: 100, y: 400 };
  const enemy = { ...createInitialPlayer(2, CHARACTERS.archer), x: 300, y: 400 };
  const bat = { ...createProjectile('bat', 1, 330, 430, -650, 0, 10, { now: 10000, random: () => 0.5 }),
    x: 320, y: 400, returnPhase: 'returning' as const, hasHitForward: true, hasLeftForwardTarget: true, damageAccumulated: 10 };
  return { players: [owner, enemy], projectiles: [bat], now: 10200, deltaTime: 1000 / 60,
    platforms: MAPS.wasteland.platforms, mapId: 'wasteland', isOvertime: false, roundTimeRemaining: 60,
    hazardZones: [], attackHitboxes: [], sandstormActive: false, sandstormDirection: 'right',
    sandstormTimer: 0, lightningStrikes: [], soulZones: [], vineShields: [] };
}
function evaluate(w: AIWorld) {
  const frame = prepareAIFrame(w);
  return createBatCandidate(frame, frame.paths[0], w.players[0], w.players[1], createAISettings('perfect').parameters, NEUTRAL_AI_TRAITS);
}

describe('reaper bat candidate evaluation', () => {
  it('values a second hit without re-counting the first or mutating the observed projectile', () => {
    const w = scene(), original = structuredClone(w.projectiles[0]);
    const step = evaluate(w);
    expect(step(1, w.players[0], w.players[1])).toBeCloseTo(13);
    expect(step(2, w.players[0], w.players[1])).toBe(0);
    expect(w.projectiles[0]).toEqual(original);
  });

  it('requires separation and rejects a spent or shielded return', () => {
    const w = scene();
    w.projectiles[0].hasLeftForwardTarget = false;
    expect(evaluate(w)(1, w.players[0], w.players[1])).toBe(0);
    w.projectiles[0].hasLeftForwardTarget = true;
    w.projectiles[0].hasHitReturn = true;
    expect(evaluate(w)(1, w.players[0], w.players[1])).toBe(0);
    w.projectiles[0].hasHitReturn = false;
    Object.assign(w.players[1], { isShielding: true, facingRight: true });
    expect(evaluate(w)(1, w.players[0], w.players[1])).toBe(0);
  });

  it('values a successful catch only up to missing health ', () => {
    const w = scene(), owner = w.players[0];
    Object.assign(w.projectiles[0], { x: owner.x, y: owner.y, damageAccumulated: 20, hasHitReturn: true });
    owner.health = owner.maxHealth - 5;
    const step = evaluate(w);
    expect(step(1, owner, w.players[1])).toBe(5);
    expect(step(2, owner, w.players[1])).toBe(0);
    owner.health = owner.maxHealth;
    expect(evaluate(w)(1, owner, w.players[1])).toBe(0);
  });

  it('distinguishes candidate paths that steer a returning bat toward a target', () => {
    const w = scene();
    Object.assign(w.projectiles[0], { x: 450, y: 400 });
    const through = evaluate(w), away = evaluate(w);
    let throughScore = 0, awayScore = 0;
    for (let i = 1; i <= 30; i++) {
      throughScore += through(i, w.players[0], w.players[1]);
      awayScore += away(i, { x: 450, y: 400 }, w.players[1]);
    }
    expect(throughScore).toBeGreaterThan(awayScore);
  });
});

describe('bat observation permissions', () => {
  it('copies separation only in the exact property group', () => {
    const w = scene();
    const exact = perceiveWorld(w, createAISettings('perfect').parameters, createPerceptionMemory()).world;
    expect(exact.projectiles[0]).toMatchObject({ hasHitForward: true, hasLeftForwardTarget: true, damageAccumulated: 10 });
    const parameters = createAISettings('expert').parameters;
    const changed = structuredClone(w);
    Object.assign(changed.projectiles[0], { hasHitForward: false, hasLeftForwardTarget: false, hasHitReturn: true, damageAccumulated: 999 });
    expect(perceiveWorld(w, parameters, createPerceptionMemory())).toEqual(
      perceiveWorld(changed, parameters, createPerceptionMemory()));
  });

  it('uses observed contact and HP loss once, and keeps the result across observations', () => {
    const w = scene(), parameters = createAISettings('hard').parameters;
    Object.assign(w.projectiles[0], { x: 210, returnPhase: 'outbound', velocityX: 680 });
    const first = perceiveWorld(w, parameters, createPerceptionMemory());
    w.now += 100; w.projectiles[0].x = 280;
    w.players[1].health -= 5;
    const second = perceiveWorld(w, parameters, first.memory);
    expect(second.world.projectiles[0]).toMatchObject({ hasHitForward: true, damageAccumulated: 5 });
    w.now += 100; w.projectiles[0].x = 430;
    const third = perceiveWorld(w, parameters, second.memory);
    expect(third.world.projectiles[0]).toMatchObject({ hasHitForward: true, damageAccumulated: 5 });
    w.now += 100; w.projectiles[0].x = 480;
    const fourth = perceiveWorld(w, parameters, third.memory);
    expect(fourth.world.projectiles[0].hasLeftForwardTarget).toBe(true);
  });
});
