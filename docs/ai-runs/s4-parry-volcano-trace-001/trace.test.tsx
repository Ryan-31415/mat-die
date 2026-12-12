import { act, cleanup, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { writeFileSync } from 'node:fs';
import { CHARACTERS } from '@/types/game';
import { createAISettings } from '@/types/ai';
import { useGameEngine } from '@/hooks/useGameEngine';
import { emptyAIKeys } from '@/hooks/ai/controller';
import { CURRENT_AI, deterministicEngineRandom, evaluationController, evaluationSeed } from '@/test/aiEvaluation';
import { initializeMeleeScene, meleeOpponentController } from '@/test/aiEvaluationMelee';

it('records the unresolved Ninja volcano parry without feeding engine outcomes to AI', () => {
  vi.useFakeTimers(); vi.setSystemTime(10000);
  const quiet = vi.spyOn(console, 'log').mockImplementation(() => {});
  const seed = evaluationSeed(1029682996, 'ninja', 'archer', 'volcano', 'perfect:melee:parry');
  const self = evaluationController(CURRENT_AI, createAISettings('perfect'), seed, 2);
  const frames = [];
  const controller = { ...self, step(world, previous) {
    const decision = self.step(world, previous);
    frames.push({ now: world.now, keys: decision.keys, players: world.players.map(p => ({ x: p.x, y: p.y,
      vy: p.velocityY, facing: p.facingRight, cooldown: p.attackCooldownRemaining })),
      projectiles: world.projectiles.map(p => ({ x: p.x, y: p.y, owner: p.ownerId })),
      hitboxes: world.attackHitboxes.map(h => ({ x: h.x, y: h.y, createdAt: h.createdAt, owner: h.ownerId })) });
    return decision;
  } };
  const runtime = { random: deterministicEngineRandom(seed), controllers: {
    1: meleeOpponentController('parry', 1, 10000), 2: controller } };
  const game = renderHook(() => useGameEngine(CHARACTERS.archer, CHARACTERS.ninja, 2, () => {}, 'multi', false, 1,
    'volcano', undefined, true, undefined, runtime));
  initializeMeleeScene(game.result.current.gameState, 'parry', 2, 10000, 'volcano');
  act(() => game.result.current.setKeysRef({ current: emptyAIKeys() }));
  const events = [];
  let prior = '';
  for (let tick = 0; tick < 240 && game.result.current.gameState.isRoundActive; tick++) {
    act(() => { vi.advanceTimersByTime(17); });
    const state = game.result.current.gameState, geometry = state.diagnostics!.meleeGeometry[1];
    const signature = JSON.stringify(geometry);
    if (signature !== prior) events.push({ now: Date.now(), geometry: { ...geometry },
      health: state.players.map(p => p.health), pending: structuredClone(state.diagnostics!.pendingMelee) });
    prior = signature;
  }
  const state = game.result.current.gameState;
  expect(state.roundWinner).not.toBeNull();
  const report = { seed, winner: state.roundWinner, geometry: state.diagnostics!.meleeGeometry[1], frames, events };
  writeFileSync('docs/ai-runs/s4-parry-volcano-trace-001/results-detail.json', JSON.stringify(report, null, 2) + '\n');
  console.info(JSON.stringify({ geometry: report.geometry, events }, null, 2));
  game.unmount(); cleanup(); quiet.mockRestore(); vi.clearAllTimers(); vi.useRealTimers();
}, 30000);
