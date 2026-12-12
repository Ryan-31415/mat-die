import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { writeFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { CHARACTERS } from '@/types/game';
import { createAISettings } from '@/types/ai';
import { useGameEngine } from '@/hooks/useGameEngine';
import { loadEvaluationBaseline, loadFrozenAI } from '@/test/aiBaseline';
import { CURRENT_AI, deterministicEngineRandom, evaluationCloneController, evaluationController, evaluationSeed } from '@/test/aiEvaluation';
import { emptyAIKeys } from '@/hooks/ai/controller';

afterEach(() => { cleanup(); vi.clearAllTimers(); vi.useRealTimers(); vi.restoreAllMocks(); });
const old = loadFrozenAI('docs/ai-runs/s5-world-coil-control-001/candidate.cjs');
const corrected = loadFrozenAI('docs/ai-runs/s5-coil-clear-control-001/candidate.cjs');
const baseline = loadEvaluationBaseline();
const cases = [
  { enemy: 'rocketeer', seed: 1476252826, side: 1, scoreDelta: -1 },
  { enemy: 'rocketeer', seed: 1476252826, side: 2, scoreDelta: -1 },
  { enemy: 'rocketeer', seed: 2430541141, side: 1, scoreDelta: -1 },
  { enemy: 'scientist', seed: 1476252826, side: 1, scoreDelta: -1 },
  { enemy: 'scientist', seed: 2430541141, side: 1, scoreDelta: 1 },
] as const;
describe('first Scientist input divergence on an identical observed engine trajectory', () => {
  it.each(cases)('$enemy/$seed/P$side', condition => {
    vi.useFakeTimers(); vi.setSystemTime(10000);
    const { side, enemy, seed } = condition, other = side === 1 ? 2 : 1;
    const effectiveSeed = evaluationSeed(seed, 'scientist', enemy, 'graveyard', 'perfect');
    const settings = createAISettings('perfect');
    const primary = evaluationController(old.api, settings, effectiveSeed, side);
    const shadow = evaluationController(corrected.api, settings, effectiveSeed, side);
    let shadowState = shadow.initial();
    const experimental = evaluationController(CURRENT_AI, settings, effectiveSeed, side);
    let experimentalState = experimental.initial();
    let divergence: unknown;
    const controller = { initial: primary.initial, reset: primary.reset, step: (
      world: Parameters<typeof primary.step>[0], previous: Parameters<typeof primary.step>[1]) => {
      const priorExperimental = experimentalState, priorCorrected = shadowState;
      const before = primary.step(world, previous), after = shadow.step(world, shadowState);
      const current = experimental.step(world, experimentalState); experimentalState = current.state;
      shadowState = after.state;
      if (!divergence && (!isDeepStrictEqual(before.keys, after.keys) || !isDeepStrictEqual(after.keys, current.keys))) divergence = structuredClone({
        condition, effectiveSeed, beforeBundle: old.hash, afterBundle: corrected.hash,
        baseline: baseline.hash, world, beforeKeys: before.keys, afterKeys: after.keys,
        beforeRuntime: before.state, afterRuntime: after.state, experimentalKeys: current.keys, priorExperimental, priorCorrected,
      });
      return before;
    } };
    const opponent = evaluationController(baseline.api, settings, effectiveSeed, other);
    const runtime = { random: deterministicEngineRandom(effectiveSeed), controllers: {
      1: side === 1 ? controller : opponent, 2: side === 2 ? controller : opponent,
    }, cloneControllers: {
      1: evaluationCloneController(side === 1 ? old.api : baseline.api, 1),
      2: evaluationCloneController(side === 2 ? old.api : baseline.api, 2),
    } };
    const game = renderHook(() => useGameEngine(side === 1 ? CHARACTERS.scientist : CHARACTERS[enemy],
      side === 2 ? CHARACTERS.scientist : CHARACTERS[enemy], 60, () => {}, 'multi', false, 1, 'graveyard',
      undefined, true, undefined, runtime));
    act(() => game.result.current.setKeysRef({ current: emptyAIKeys() }));
    for (let tick = 0; tick < Math.ceil(62000 / 17) && game.result.current.gameState.isRoundActive && !divergence; tick++)
      act(() => { vi.advanceTimersByTime(17); });
    const path = `docs/ai-runs/s4-charge-start-divergence-001/${enemy}-${seed}-p${side}.json`;
    writeFileSync(path, JSON.stringify(divergence ?? { missing: true, condition }, null, 2) + '\n');
    expect(divergence).toBeDefined();
  }, 60000);
});
