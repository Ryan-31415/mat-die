import { act, cleanup, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { writeFileSync } from 'node:fs';
import { CHARACTERS } from '@/types/game';
import { createAISettings } from '@/types/ai';
import { useGameEngine } from '@/hooks/useGameEngine';
import { emptyAIKeys } from '@/hooks/ai/controller';
import { loadEvaluationBaseline, loadFrozenAI } from '@/test/aiBaseline';
import { CURRENT_AI, deterministicEngineRandom, evaluationController, evaluationSeed } from '@/test/aiEvaluation';
import { initializeMeleeScene, meleeOpponentController } from '@/test/aiEvaluationMelee';

it('isolates the resource-enabled Reaper counter exposure', () => {
  const reports = [];
  for (const version of ['baseline', 'before-opportunities', 'current'] as const) {
    vi.useFakeTimers(); vi.setSystemTime(10000);
    const quiet = vi.spyOn(console, 'log').mockImplementation(() => {});
    const seed = evaluationSeed(1029682996, 'reaper', 'gladiator', 'wasteland', 'perfect:melee:armed-enemy-ready');
    const api = version === 'baseline' ? loadEvaluationBaseline().api : version === 'before-opportunities'
      ? loadFrozenAI('docs/ai-runs/s4-coupled-control-002/candidate.cjs').api : CURRENT_AI;
    const self = evaluationController(api, createAISettings('perfect'), seed, 1);
    const frames = [];
    const controller = { ...self, step(world, previous) {
      const decision = self.step(world, previous);
      frames.push({ now: world.now, keys: decision.keys, players: world.players.map(p => ({ x: p.x, y: p.y,
        health: p.health, mana: p.mana, kx: p.knockbackVelocityX, facing: p.facingRight, cooldown: p.attackCooldownRemaining })) });
      return decision;
    } };
    const runtime = { random: deterministicEngineRandom(seed), controllers: {
      1: controller, 2: meleeOpponentController('armed-enemy-ready', 2, 10000) } };
    const game = renderHook(() => useGameEngine(CHARACTERS.reaper, CHARACTERS.gladiator, 3, () => {}, 'multi', false, 1,
      'wasteland', undefined, true, undefined, runtime));
    initializeMeleeScene(game.result.current.gameState, 'armed-enemy-ready', 1, 10000, 'wasteland');
    act(() => game.result.current.setKeysRef({ current: emptyAIKeys() }));
    for (let tick = 0; tick < 300 && game.result.current.gameState.isRoundActive; tick++) act(() => { vi.advanceTimersByTime(17); });
    const state = game.result.current.gameState;
    expect(state.roundWinner).not.toBeNull();
    reports.push({ version, winner: state.roundWinner, health: state.players.map(p => p.health), frames, metrics: state.diagnostics });
    game.unmount(); cleanup(); quiet.mockRestore(); vi.clearAllTimers(); vi.useRealTimers();
  }
  const index = reports[1].frames.findIndex((frame, i) => JSON.stringify(frame.keys) !== JSON.stringify(reports[2].frames[i]?.keys));
  const first = { index, before: reports[1].frames[index], current: reports[2].frames[index] };
  writeFileSync('docs/ai-runs/s4-counter-trace-002/results.json', JSON.stringify({ reports, first }, null, 2) + '\n');
  console.info(JSON.stringify({ outcomes: reports.map(({ version, winner, health }) => ({ version, winner, health })), first }, null, 2));
}, 30000);

