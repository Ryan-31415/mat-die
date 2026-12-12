import { act, cleanup, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { writeFileSync } from 'node:fs';
import { CHARACTERS } from '@/types/game';
import { createAISettings } from '@/types/ai';
import { useGameEngine } from '@/hooks/useGameEngine';
import { emptyAIKeys } from '@/hooks/ai/controller';
import { loadEvaluationBaseline, loadFrozenAI } from '@/test/aiBaseline';
import { deterministicEngineRandom, evaluationCloneController, evaluationController, evaluationSeed } from '@/test/aiEvaluation';

it('isolates basic launch and charge launch on the original four perfect conditions', () => {
  const baseline = loadEvaluationBaseline().api;
  const reports = [];
  for (const variant of ['legacy-basic', 'legacy-charge']) {
    const api = loadFrozenAI(`docs/ai-runs/s4-scientist-ablation-001/${variant}.cjs`).api;
    for (const seed of [1476252826, 2430541141]) for (const side of [1, 2] as const) {
      vi.useFakeTimers(); vi.setSystemTime(10000);
      const quiet = vi.spyOn(console, 'log').mockImplementation(() => {});
      const effectiveSeed = evaluationSeed(seed, 'scientist', 'scientist', 'wasteland', 'perfect');
      const settings = createAISettings('perfect'), other = side === 1 ? 2 : 1;
      const self = evaluationController(api, settings, effectiveSeed, side);
      const enemy = evaluationController(baseline, settings, effectiveSeed, other);
      const runtime = { random: deterministicEngineRandom(effectiveSeed), controllers: { 1: side === 1 ? self : enemy, 2: side === 2 ? self : enemy },
        cloneControllers: { 1: evaluationCloneController(side === 1 ? api : baseline, 1), 2: evaluationCloneController(side === 2 ? api : baseline, 2) } };
      const game = renderHook(() => useGameEngine(CHARACTERS.scientist, CHARACTERS.scientist, 60, () => {}, 'multi', false, 1, 'wasteland', undefined, true, undefined, runtime));
      act(() => game.result.current.setKeysRef({ current: emptyAIKeys() }));
      for (let tick = 0; tick < Math.ceil(62000 / 17) && game.result.current.gameState.isRoundActive; tick++) act(() => { vi.advanceTimersByTime(17); });
      const state = game.result.current.gameState;
      expect(state.roundWinner).not.toBeNull();
      reports.push({ variant, seed, effectiveSeed, side, winner: state.roundWinner, finalHealth: state.players.map(player => player.health),
        actions: state.diagnostics.actions[side - 1] });
      game.unmount(); cleanup(); quiet.mockRestore(); vi.clearAllTimers(); vi.useRealTimers();
    }
  }
  writeFileSync('docs/ai-runs/s4-scientist-ablation-001/results.json', JSON.stringify(reports, null, 2) + '\n');
});
