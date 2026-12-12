import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { writeFileSync } from 'node:fs';
import { CHARACTERS, createInitialPlayer } from '@/types/game';
import { createAISettings } from '@/types/ai';
import * as projectiles from '@/types/projectile';
import { useGameEngine } from '@/hooks/useGameEngine';
import { predictActionStart } from '@/hooks/ai/actionStart';
import { emptyAIKeys } from '@/hooks/ai/controller';
import type { AIWorld } from '@/hooks/ai/world';
import type { EngineController } from '@/types/engineRuntime';
import { loadFrozenAI } from '@/test/aiBaseline';
import { deterministicEngineRandom, evaluationController } from '@/test/aiEvaluation';

afterEach(() => { cleanup(); vi.clearAllTimers(); vi.useRealTimers(); vi.restoreAllMocks(); });
const frozen = loadFrozenAI('docs/ai-runs/s4-flask-opportunity-control-001/before.cjs');
const rows: unknown[] = [];
const scenes = [
  { name: 'early-front', charge: 300, behind: false, coil: false, high: false },
  { name: 'early-behind', charge: 300, behind: true, coil: false, high: false },
  { name: 'full-behind', charge: 1600, behind: true, coil: false, high: false },
  { name: 'early-coil-retreat', charge: 300, behind: false, coil: true, high: false },
  { name: 'full-coil-retreat', charge: 1600, behind: false, coil: true, high: false },
  { name: 'overcharge-unreachable', charge: 3499, behind: false, coil: false, high: true },
];
const cases = [
  ...scenes.map(scene => ({ ...scene, variant: 'policy' as const })),
  ...scenes.filter(scene => scene.coil).flatMap(scene => (['turn-release', 'hold-retreat-until-safe'] as const)
    .map(variant => ({ ...scene, variant }))),
];
for (const side of [1, 2] as const) it.each(cases)(`P${side}/$name/$variant`, scene => {
  vi.useFakeTimers(); vi.setSystemTime(9984); vi.spyOn(Math, 'random').mockReturnValue(.3);
  const direction = side === 1 ? 1 : -1, other = side === 1 ? 2 : 1;
  const self = { ...createInitialPlayer(side, CHARACTERS.scientist), x: 400, y: 440, mana: 60,
    health: scene.coil ? 20 : CHARACTERS.scientist.maxHealth, facingRight: direction > 0,
    attackCooldownRemaining: 5000, isChargingSkill: true, skillChargeStartTime: 10000 - scene.charge };
  const enemy = { ...createInitialPlayer(other, CHARACTERS.gladiator),
    x: 400 + direction * (scene.behind ? -250 : 250), y: scene.high ? 40 : 440,
    isGrounded: !scene.high, mana: 0, rootDuration: 5000, attackCooldownRemaining: 5000 };
  const base = evaluationController(frozen.api, createAISettings('perfect'), 731, side);
  let last: { world: AIWorld; keys: ReturnType<typeof emptyAIKeys> } | undefined;
  const controller: EngineController = { initial: base.initial, reset: base.reset,
    step(world, previous) {
      const result = base.step(world, previous);
      const keys = { ...result.keys }, player = world.players[side - 1];
      const coil = world.hazardZones.find(zone => zone.id === 'retreat-coil');
      const inRange = coil && Math.hypot(player.x + 20 - coil.x - coil.width / 2,
        player.y + 20 - coil.y - coil.height / 2) < (coil.attackRange ?? 225);
      const forceRelease = scene.variant === 'turn-release' && previous.activeTime === 0;
      const forceHold = scene.variant === 'hold-retreat-until-safe' && inRange;
      if (player.isChargingSkill && (forceRelease || forceHold)) {
        const movement = forceRelease ? direction : -direction;
        if (side === 1) Object.assign(keys, { a: movement < 0, d: movement > 0, w: false, s: false, g: !!forceHold });
        else Object.assign(keys, { arrowLeft: movement < 0, arrowRight: movement > 0,
          arrowUp: false, arrowDown: false, enter: !!forceHold });
      }
      last = { world: structuredClone(world), keys };
      return { keys, state: { ...result.state, keys } };
    } };
  const game = renderHook(() => useGameEngine(side === 1 ? CHARACTERS.scientist : CHARACTERS.gladiator,
    side === 2 ? CHARACTERS.scientist : CHARACTERS.gladiator, 60, () => {}, 'multi', false, 1, 'wasteland',
    undefined, true, undefined, { random: deterministicEngineRandom(731), controllers: { [side]: controller } }));
  game.result.current.gameState.players = side === 1 ? [self, enemy] : [enemy, self];
  if (scene.coil) game.result.current.gameState.hazardZones.push({
    ...projectiles.createHazardZone('tesla-coil', other, self.x + direction * 100, 420, 1.4, 30000),
    id: 'retreat-coil', isGrounded: true });
  act(() => game.result.current.setKeysRef({ current: emptyAIKeys() }));
  const created = vi.spyOn(projectiles, 'createProjectile');
  const frames = [], releases = [];
  for (let tick = 0; tick < 125 && game.result.current.gameState.isRoundActive; tick++) {
    const begin = created.mock.calls.length;
    act(() => { vi.advanceTimersByTime(16); });
    expect(last).toBeDefined();
    const { world, keys } = last!, before = world.players[side - 1];
    const after = game.result.current.gameState.players[side - 1];
    const target = game.result.current.gameState.players[other - 1];
    const skill = side === 1 ? keys.g : keys.enter;
    frames.push({ now: world.now, x: before.x, y: before.y, facingRight: before.facingRight,
      charging: before.isChargingSkill, chargeMs: world.now - (before.skillChargeStartTime ?? world.now),
      skill, keys, after: { x: after.x, y: after.y, facingRight: after.facingRight, health: after.health,
        mana: after.mana, charging: after.isChargingSkill, cooldown: after.skillCooldownRemaining } });
    for (const call of created.mock.calls.slice(begin).filter(call => call[0] === 'electric-orb' && call[1] === side)) {
      const input = side === 1 ? { left: keys.a, right: keys.d, jump: keys.w, down: keys.s }
        : { left: keys.arrowLeft, right: keys.arrowRight, jump: keys.arrowUp, down: keys.arrowDown };
      const from = { ...before, ...predictActionStart(world, before, input, skill) };
      const predicted = projectiles.scientistOrbLaunch(from, world.now - (before.skillChargeStartTime ?? world.now),
        CHARACTERS.scientist.attackDamage);
      expect([call[2], call[3], call[4], call[5]]).toEqual([predicted.x, predicted.y, predicted.velocityX, predicted.velocityY]);
      releases.push({ now: world.now, world, keys, chargeMs: world.now - (before.skillChargeStartTime ?? world.now),
        actual: { x: call[2], y: call[3], vx: call[4], vy: call[5], damage: call[6] },
        target: { x: target.x, y: target.y },
        reverse: Math.sign(call[4]) !== Math.sign(target.x + 20 - call[2]),
        classification: 'unclassified: candidate comparison and outcome are required to judge justification' });
    }
  }
  rows.push({ side, scene: scene.name, variant: scene.variant, frames, releases,
    final: structuredClone(game.result.current.gameState.players),
    damage: game.result.current.gameState.diagnostics?.effectiveDamage,
    coils: game.result.current.gameState.hazardZones.filter(zone => zone.type === 'tesla-coil')
      .map(zone => ({ id: zone.id, health: zone.health, maxHealth: zone.maxHealth, x: zone.x, y: zone.y })),
    metrics: game.result.current.gameState.diagnostics });
  writeFileSync('docs/ai-runs/s5-charge-direction-diagnostic-001/review.json', JSON.stringify({
    candidateSha256: frozen.hash, preset: 'perfect', seed: 731, completed: rows.length, expected: 20, rows,
    limitations: ['Two-second controlled local scenes, not strength/adoption evidence.',
      'A reverse projectile is an observation, not proof of a bad decision or an optimal emergency release.',
      'Counterfactuals override legal current inputs: turn+release on the first callback, or retreat+hold until outside observed coil range; later policy is unchanged.',
      'Only two seconds of counterfactual outcome are compared; later cast/position value and globally optimal choices are unproven.',
      'Uses retained predecessor policy, independent of the live flask-reward duel trial.',
      'Actual creation origin/velocity matches shared movement and charged-launch prediction on observed releases.'] }, null, 2) + '\n');
  game.unmount();
});
