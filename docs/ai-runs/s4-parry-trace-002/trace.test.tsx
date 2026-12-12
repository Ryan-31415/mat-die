import { act, cleanup, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { writeFileSync } from 'node:fs';
import { CHARACTERS } from '@/types/game';
import { createAISettings } from '@/types/ai';
import { useGameEngine } from '@/hooks/useGameEngine';
import { emptyAIKeys } from '@/hooks/ai/controller';
import { loadEvaluationBaseline, loadFrozenAI } from '@/test/aiBaseline';
import { deterministicEngineRandom, evaluationController, evaluationSeed } from '@/test/aiEvaluation';
import { initializeMeleeScene, meleeOpponentController } from '@/test/aiEvaluationMelee';

it('records the remaining actual parry opportunity without feeding diagnostic state to AI', () => {
  const reports = [];
  for (const version of ['baseline', 'candidate'] as const) {
    vi.useFakeTimers(); vi.setSystemTime(10000); const quiet = vi.spyOn(console, 'log').mockImplementation(() => {});
    const api = version === 'baseline' ? loadEvaluationBaseline().api : loadFrozenAI('docs/ai-runs/s4-finish-melee-001/candidate.cjs').api;
    const seed = evaluationSeed(1029682996, 'ninja', 'archer', 'wasteland', 'perfect:melee:parry');
    const self = evaluationController(api, createAISettings('perfect'), seed, 2);
    const frames = [];
    const controller = { ...self, step(world, previous) {
      const next = self.step(world, previous);
      if (frames.length < 45 && (world.now < 10200 || next.keys.shift || world.attackHitboxes.some(hitbox => hitbox.ownerId === 2))) {
        frames.push({ now: world.now, deltaTime: world.deltaTime, keys: next.keys,
          self: { x: world.players[1].x, y: world.players[1].y, vy: world.players[1].velocityY,
            facingRight: world.players[1].facingRight, cooldown: world.players[1].attackCooldownRemaining },
          enemy: { x: world.players[0].x, y: world.players[0].y },
          shots: world.projectiles.map(p => ({ type: p.type, ownerId: p.ownerId, x: p.x, y: p.y, vx: p.velocityX, vy: p.velocityY, width: p.width, height: p.height })),
          hitboxes: world.attackHitboxes.map(h => ({ x: h.x, y: h.y, width: h.width, height: h.height, ownerId: h.ownerId, createdAt: h.createdAt })) });
      }
      return next;
    } };
    const runtime = { random: deterministicEngineRandom(seed), controllers: { 1: meleeOpponentController('parry', 1, 10000), 2: controller } };
    const game = renderHook(() => useGameEngine(CHARACTERS.archer, CHARACTERS.ninja, 2, () => {}, 'multi', false, 1, 'wasteland', undefined, true, undefined, runtime));
    initializeMeleeScene(game.result.current.gameState, 'parry', 2, 10000, 'wasteland');
    act(() => game.result.current.setKeysRef({ current: emptyAIKeys() }));
    for (let tick = 0; tick < 130 && game.result.current.gameState.isRoundActive; tick++) act(() => { vi.advanceTimersByTime(17); });
    const state = game.result.current.gameState;
    expect(state.roundWinner).not.toBeNull();
    reports.push({ version, frames, finalHealth: state.players.map(player => player.health), metrics: state.diagnostics });
    game.unmount(); cleanup(); quiet.mockRestore(); vi.clearAllTimers(); vi.useRealTimers();
  }
  writeFileSync('docs/ai-runs/s4-parry-trace-002/results.json', JSON.stringify(reports, null, 2) + '\n');
});

