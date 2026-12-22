import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHARACTERS } from '@/types/game';
import { createAttackHitbox, createProjectile } from '@/types/projectile';
import { useGameEngine } from '../useGameEngine';
import { emptyAIKeys } from './controller';
import { deterministicEngineRandom } from '@/test/aiEvaluation';
import { finishAllAttacks, finishAttack, recordAttackEmission, recordHealthChange } from './diagnostics';

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

function renderMatch(p1 = CHARACTERS.hunter, p2 = CHARACTERS.gladiator) {
  vi.useFakeTimers(); vi.setSystemTime(10000);
  const runtime = { random: deterministicEngineRandom(731) };
  const game = renderHook(() => useGameEngine(p1, p2, 60, () => {}, 'multi', false, 1,
    'wasteland', undefined, true, undefined, runtime));
  act(() => game.result.current.setKeysRef({ current: emptyAIKeys() }));
  return game;
}

const sumOutcomes = (outcomes: Record<string, number>) =>
  Object.values(outcomes).reduce((sum, value) => sum + value, 0);

describe('attack outcome ledger', () => {
  it('classifies emitted entities by delivery and rolls up outcomes on finalize', () => {
    const game = renderMatch();
    const metrics = game.result.current.gameState.diagnostics!;
    const pellet = createProjectile('bullet', 1, 100, 440, 500, 0, 5);
    recordAttackEmission(metrics, pellet, 'projectile', 'attack');
    expect(metrics.attackDeliveries[0].shotgun.emitted).toBe(1);
    recordHealthChange(metrics, game.result.current.gameState.players[1], 100, 95,
      { kind: 'direct', ownerId: 1, entityId: pellet.id, action: 'attack' },
      { dealt: 5, rawDamage: 5, baseDamage: 5, blocked: null, dodged: false, frozen: false });
    finishAttack(metrics, pellet.id);
    expect(metrics.attackDeliveries[0].shotgun).toMatchObject({ emitted: 1, finished: 1, contacts: 1, hits: 1, dealtDamage: 5 });
    expect(metrics.attackDeliveries[0].shotgun.outcomes.hit).toBe(1);
    game.unmount();
  });

  it('separates passive dodges from natural misses and registers melee delivery', () => {
    const game = renderMatch();
    const metrics = game.result.current.gameState.diagnostics!;
    const arrow = createProjectile('arrow', 1, 300, 440, 400, 0, 10);
    recordAttackEmission(metrics, arrow, 'projectile', 'attack');
    recordHealthChange(metrics, game.result.current.gameState.players[1], 100, 100,
      { kind: 'direct', ownerId: 1, entityId: arrow.id, action: 'attack' },
      { dealt: 0, rawDamage: 10, baseDamage: 10, blocked: null, dodged: true, frozen: false });
    finishAttack(metrics, arrow.id);
    expect(metrics.attackDeliveries[0].single.outcomes.dodged_passive).toBe(1);

    const missed = createProjectile('arrow', 1, 300, 440, 400, 0, 10);
    recordAttackEmission(metrics, missed, 'projectile', 'attack');
    finishAttack(metrics, missed.id);
    expect(metrics.attackDeliveries[0].single.outcomes.miss_simple).toBe(1);

    const melee = createAttackHitbox(1, 300, 440, 90, 40, 12, 200);
    recordAttackEmission(metrics, melee, 'melee', 'attack');
    expect(metrics.attackDeliveries[0].melee.emitted).toBe(1);
    finishAttack(metrics, melee.id);
    expect(metrics.attackDeliveries[0].melee.outcomes.miss_simple).toBe(1);
    game.unmount();
  });

  it('censors in-flight attacks at round end instead of counting them as misses', () => {
    const game = renderMatch();
    const metrics = game.result.current.gameState.diagnostics!;
    const flying = createProjectile('arrow', 1, 300, 440, 400, 0, 10);
    recordAttackEmission(metrics, flying, 'projectile', 'attack');
    finishAllAttacks(metrics, [flying.id]);
    expect(metrics.attackDeliveries[0].single.outcomes.censored).toBe(1);
    expect(metrics.pendingAttacks[flying.id]).toBeUndefined();
    game.unmount();
  });

  it('finalizes every emitted shotgun pellet with one outcome each in a live match', () => {
    const game = renderMatch(CHARACTERS.hunter, CHARACTERS.gladiator);
    const state = game.result.current.gameState;
    Object.assign(state.players[0], { x: 100, y: 440, facingRight: true });
    Object.assign(state.players[1], { x: 500, y: 440 });
    act(() => { game.result.current.setKeysRef({ current: { ...emptyAIKeys(), f: true } }); });
    act(() => { vi.advanceTimersByTime(17); });
    act(() => game.result.current.setKeysRef({ current: emptyAIKeys() }));
    for (let tick = 0; tick < 30; tick++) act(() => { vi.advanceTimersByTime(17); });
    const metrics = game.result.current.gameState.diagnostics!;
    const shotgun = metrics.attackDeliveries[0].shotgun;
    expect(shotgun.emitted).toBeGreaterThanOrEqual(5);
    expect(shotgun.finished).toBe(shotgun.emitted);
    expect(sumOutcomes(shotgun.outcomes)).toBe(shotgun.finished);
    expect(shotgun.hits).toBe(shotgun.outcomes.hit);
    game.unmount();
  });

  it.each([false, true])('classifies both rocket types at launch with napalm active=%s', napalm => {
    const game = renderMatch(CHARACTERS.rocketeer, CHARACTERS.gladiator);
    const state = game.result.current.gameState;
    Object.assign(state.players[0], { x: 100, y: 440, mana: 100, napalmDuration: napalm ? 5000 : 0, facingRight: true });
    Object.assign(state.players[1], { x: 500, y: 440 });
    act(() => game.result.current.setKeysRef({ current: { ...emptyAIKeys(), f: true, g: true } }));
    act(() => { vi.advanceTimersByTime(17); });
    const { diagnostics, projectiles } = game.result.current.gameState;
    expect(projectiles.map(projectile => projectile.type).sort()).toEqual(['homing-rocket', 'rocket']);
    const delivery = napalm ? 'sustained' : 'single';
    for (const projectile of projectiles) {
      expect(diagnostics!.pendingAttacks[projectile.id].delivery).toBe(delivery);
    }
    expect(diagnostics!.attackDeliveries[0][delivery].emitted).toBe(2);
    expect(diagnostics!.attackDeliveries[0][napalm ? 'single' : 'sustained'].emitted).toBe(0);
    game.unmount();
  });

  it('records a gladiator shield block of a deflected arrow in a live match', () => {
    vi.useFakeTimers(); vi.setSystemTime(10000);
    const game = renderHook(() => useGameEngine(CHARACTERS.ninja, CHARACTERS.gladiator, 60, () => {}, 'multi', false, 1,
      'wasteland', undefined, true));
    const keys = { current: { ...emptyAIKeys(), f: true, enter: true } };
    act(() => game.result.current.setKeysRef(keys));
    const state = game.result.current.gameState;
    Object.assign(state.players[0], { x: 100, y: 440, facingRight: true });
    Object.assign(state.players[1], { x: 600, y: 440, facingRight: false, isShielding: true });
    const shot = createProjectile('arrow', 2, 170, 445, -600, 0, 10);
    state.projectiles.push(shot);
    recordAttackEmission(state.diagnostics, shot, 'projectile', 'attack');
    for (let tick = 0; tick < 30; tick++) act(() => { vi.advanceTimersByTime(17); });
    const metrics = game.result.current.gameState.diagnostics!;
    const single = metrics.attackDeliveries[1].single;
    expect(sumOutcomes(single.outcomes)).toBe(single.finished);
    expect(single.outcomes.reflected_katana).toBe(1);
    game.unmount();
  });

  it('counts gladiator damage reduction as mitigated damage with raw versus dealt attribution', () => {
    const game = renderMatch(CHARACTERS.gladiator, CHARACTERS.mage);
    const state = game.result.current.gameState;
    Object.assign(state.players[0], { x: 100, y: 440 });
    Object.assign(state.players[1], { x: 500, y: 440, damageReduction: 0.15, buffDuration: 5000 });
    const fireball = createProjectile('fireball', 1, 520, 460, 0, 0, 40);
    state.projectiles.push(fireball);
    recordAttackEmission(state.diagnostics, fireball, 'projectile', 'attack');
    for (let tick = 0; tick < 5; tick++) act(() => { vi.advanceTimersByTime(17); });
    const metrics = game.result.current.gameState.diagnostics!;
    expect(metrics.receivedDamage[1]).toBeGreaterThan(0);
    expect(metrics.damageMitigated[1]).toBeCloseTo(metrics.receivedDamage[1] * 0.15 / 0.85, 6);
    game.unmount();
  });

  it('counts ninja invisibility uptime without recording foreign status applications', () => {
    const game = renderMatch(CHARACTERS.gladiator, CHARACTERS.ninja);
    const state = game.result.current.gameState;
    Object.assign(state.players[1], { invisibleDuration: 4000, isInvisible: true, dodgesRemaining: 1 });
    for (let tick = 0; tick < 30; tick++) act(() => { vi.advanceTimersByTime(17); });
    const metrics = game.result.current.gameState.diagnostics!;
    expect(metrics.abilityTicks[1].invisible).toBeGreaterThan(400);
    expect(metrics.statusApplications[1].burning ?? 0).toBe(0);
    game.unmount();
  });
});
