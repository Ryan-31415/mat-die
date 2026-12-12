import { act, cleanup, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { writeFileSync } from 'node:fs';
import { CHARACTERS } from '@/types/game';
import { createAISettings } from '@/types/ai';
import { useGameEngine } from '@/hooks/useGameEngine';
import { emptyAIKeys } from '@/hooks/ai/controller';
import { loadEvaluationBaseline, loadFrozenAI } from '@/test/aiBaseline';
import { CURRENT_AI, deterministicEngineRandom, evaluationController, evaluationSeed } from '@/test/aiEvaluation';

it('compares the mirror regression against the immediately preceding frozen candidate', () => {
  const reports = [];
  for (const version of ['previous', 'current'] as const) {
    vi.useFakeTimers(); vi.setSystemTime(10000); const quiet = vi.spyOn(console, 'log').mockImplementation(() => {});
    const seed = evaluationSeed(2430541141, 'gladiator', 'gladiator', 'wasteland', 'perfect');
    const api = version === 'previous' ? loadFrozenAI('docs/ai-runs/s4-melee-target-development-001/candidate.cjs').api : CURRENT_AI;
    const self = evaluationController(api, createAISettings('perfect'), seed, 1);
    const other = evaluationController(loadEvaluationBaseline().api, createAISettings('perfect'), seed, 2);
    const frames = [];
    const controller = { ...self, step(world, previous) {
      const decision = self.step(world, previous);
      frames.push({ now: world.now, keys: decision.keys, players: world.players.map(p => ({ x: p.x, y: p.y, vy: p.velocityY,
        health: p.health, mana: p.mana, facingRight: p.facingRight, shielding: p.isShielding, cooldown: p.attackCooldownRemaining })) });
      return decision;
    } };
    const runtime = { random: deterministicEngineRandom(seed), controllers: { 1: controller, 2: other } };
    const game = renderHook(() => useGameEngine(CHARACTERS.gladiator, CHARACTERS.gladiator, 60, () => {}, 'multi', false, 1,
      'wasteland', undefined, true, undefined, runtime));
    act(() => game.result.current.setKeysRef({ current: emptyAIKeys() }));
    for (let tick = 0; tick < Math.ceil(62000 / 17) && game.result.current.gameState.isRoundActive; tick++)
      act(() => { vi.advanceTimersByTime(17); });
    const state = game.result.current.gameState;
    expect(state.roundWinner).not.toBeNull();
    reports.push({ version, seed, frames, winner: state.roundWinner, health: state.players.map(p => p.health), metrics: state.diagnostics });
    game.unmount(); cleanup(); quiet.mockRestore(); vi.clearAllTimers(); vi.useRealTimers();
  }
  const index = reports[0].frames.findIndex((frame, i) => JSON.stringify(frame.keys) !== JSON.stringify(reports[1].frames[i]?.keys));
  const first = index < 0 ? null : { index, previous: reports[0].frames[index], current: reports[1].frames[index] };
  writeFileSync('docs/ai-runs/s4-proposal-mirror-trace-001/results.json', JSON.stringify({ reports, first }, null, 2) + '\n');
  console.info(JSON.stringify({ outcomes: reports.map(({ version, winner, health }) => ({ version, winner, health })), first }, null, 2));
}, 30000);
