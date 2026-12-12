import { act, cleanup, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { writeFileSync } from 'node:fs';
import { CHARACTERS } from '@/types/game';
import { createAISettings } from '@/types/ai';
import { useGameEngine } from '@/hooks/useGameEngine';
import { emptyAIKeys } from '@/hooks/ai/controller';
import { loadEvaluationBaseline, loadFrozenAI } from '@/test/aiBaseline';
import { CURRENT_AI, deterministicEngineRandom, evaluationCloneController, evaluationController, evaluationSeed, worldForSide } from '@/test/aiEvaluation';

  const before = loadFrozenAI('docs/ai-runs/s4-hysteresis-control-002/candidate.cjs').api;
  const baseline = loadEvaluationBaseline().api;
  const full = loadFrozenAI('docs/ai-runs/s4-charge-control-001/candidate.cjs').api;
  const reports = [];
  for (const seed of [1476252826]) for (const side of [1, 2] as const) for (const version of ['before', 'speed-only', 'current'] as const) it(`master${seed}/P${side}/${version}`, () => {
    vi.useFakeTimers(); vi.setSystemTime(10000); const quiet = vi.spyOn(console, 'log').mockImplementation(() => {});
    const effectiveSeed = evaluationSeed(seed, 'scientist', 'scientist', 'wasteland', 'perfect');
    const settings = createAISettings('perfect'), api = version === 'before' ? before : version === 'speed-only' ? loadFrozenAI('docs/ai-runs/s4-charge-ablation-001/speed-only.cjs').api : full;
    const candidate = evaluationController(api, settings, effectiveSeed, side), enemySide = side === 1 ? 2 : 1;
    const enemy = evaluationController(baseline, settings, effectiveSeed, enemySide);
    const differences = [];
    const controller = { ...candidate, step(world, previous) {
      if (differences.length < 40) {
const normalized = worldForSide(world, side);
      const old = before.stepDifficulty(normalized, settings, previous);
      const live = full.stepDifficulty(normalized, settings, previous);
      if (JSON.stringify(old.keys) !== JSON.stringify(live.keys) && differences.length < 40) {
        const observed = live.perception.last;
        const fields = ['x', 'y', 'velocityY', 'facingRight', 'health', 'mana', 'attackCooldownRemaining', 'skillCooldownRemaining', 'isChargingSkill', 'skillChargeStartTime', 'isGrounded'] as const;
        differences.push({ now: world.now, previousKeys: previous.keys, beforeKeys: old.keys, currentKeys: live.keys,
          self: Object.fromEntries(fields.map(field => [field, observed.players[1][field]])),
          enemy: Object.fromEntries(fields.map(field => [field, observed.players[0][field]])), strategy: live.memory?.strategy,
          hazards: observed.hazardZones.map(zone => ({ type: zone.type, x: zone.x, y: zone.y })) });
      }
      }
      return candidate.step(world, previous);
    } };
    const runtime = { random: deterministicEngineRandom(effectiveSeed), controllers: { 1: side === 1 ? controller : enemy, 2: side === 2 ? controller : enemy },
      cloneControllers: { 1: evaluationCloneController(side === 1 ? api : baseline, 1), 2: evaluationCloneController(side === 2 ? api : baseline, 2) } };
    const game = renderHook(() => useGameEngine(CHARACTERS.scientist, CHARACTERS.scientist, 60, () => {}, 'multi', false, 1, 'wasteland', undefined, true, undefined, runtime));
    act(() => game.result.current.setKeysRef({ current: emptyAIKeys() }));
    for (let tick = 0; tick < Math.ceil(62000 / 17) && game.result.current.gameState.isRoundActive; tick++) act(() => { vi.advanceTimersByTime(17); });
    const state = game.result.current.gameState;
    expect(state.roundWinner).not.toBeNull();
    reports.push({ seed, side, version, winner: state.roundWinner, finalHealth: state.players.map(player => player.health),
      actions: state.diagnostics.actions[side - 1], differences });
    game.unmount(); cleanup(); quiet.mockRestore(); vi.clearAllTimers(); vi.useRealTimers();
  writeFileSync('docs/ai-runs/s4-charge-ablation-001/results-attempt-3.json', JSON.stringify(reports, null, 2) + '\n');
}, 30000);


