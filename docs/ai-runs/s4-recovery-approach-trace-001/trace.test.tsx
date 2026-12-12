import { act, cleanup, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { writeFileSync } from 'node:fs';
import { CHARACTERS } from '@/types/game';
import { createAISettings } from '@/types/ai';
import { useGameEngine } from '@/hooks/useGameEngine';
import { emptyAIKeys } from '@/hooks/ai/controller';
import { loadFrozenAI } from '@/test/aiBaseline';
import { deterministicEngineRandom, evaluationController, evaluationSeed } from '@/test/aiEvaluation';
import { initializeMeleeScene, meleeOpponentController } from '@/test/aiEvaluationMelee';

it('isolates recovery spacing approach losses without feeding future inputs to AI', () => {
  const reports = [];
  for (const [master, side] of [[4127276169, 1], [1029682996, 2]] as const) {
    const pair = [];
    for (const version of ['before', 'after'] as const) {
      vi.useFakeTimers(); vi.setSystemTime(10000);
      const quiet = vi.spyOn(console, 'log').mockImplementation(() => {});
      const seed = evaluationSeed(master, 'reaper', 'gladiator', 'wasteland', 'perfect:melee:approach');
      const api = loadFrozenAI(version === 'before' ? 'docs/ai-runs/s4-orb-control-001/candidate.cjs'
        : 'docs/ai-runs/s4-counter-control-003/candidate.cjs').api;
      const self = evaluationController(api, createAISettings('perfect'), seed, side);
      const frames = [];
      const controller = { ...self, step(world, previous) {
        const decision = self.step(world, previous);
        frames.push({ now: world.now, keys: decision.keys, players: world.players.map(p => ({ x: p.x, y: p.y,
          health: p.health, mana: p.mana, kx: p.knockbackVelocityX, facing: p.facingRight, cooldown: p.attackCooldownRemaining })),
          goal: decision.state.memory?.goal, strategy: decision.state.memory?.strategy });
        return decision;
      } };
      const other = side === 1 ? 2 : 1;
      const runtime = { random: deterministicEngineRandom(seed), controllers: {
        [side]: controller, [other]: meleeOpponentController('approach', other, 10000) } };
      const game = renderHook(() => useGameEngine(side === 1 ? CHARACTERS.reaper : CHARACTERS.gladiator,
        side === 1 ? CHARACTERS.gladiator : CHARACTERS.reaper, 2, () => {}, 'multi', false, 1,
        'wasteland', undefined, true, undefined, runtime));
      initializeMeleeScene(game.result.current.gameState, 'approach', side, 10000, 'wasteland');
      act(() => game.result.current.setKeysRef({ current: emptyAIKeys() }));
      for (let tick = 0; tick < 240 && game.result.current.gameState.isRoundActive; tick++) act(() => { vi.advanceTimersByTime(17); });
      const state = game.result.current.gameState;
      expect(state.roundWinner).not.toBeNull();
      pair.push({ version, winner: state.roundWinner, health: state.players.map(p => p.health), frames });
      game.unmount(); cleanup(); quiet.mockRestore(); vi.clearAllTimers(); vi.useRealTimers();
    }
    const index = pair[0].frames.findIndex((frame, i) => JSON.stringify(frame.keys) !== JSON.stringify(pair[1].frames[i]?.keys));
    reports.push({ master, side, pair, first: { index, before: pair[0].frames[index], after: pair[1].frames[index] } });
  }
  writeFileSync('docs/ai-runs/s4-recovery-approach-trace-001/results.json', JSON.stringify(reports, null, 2) + '\n');
  console.info(JSON.stringify(reports.map(({ master, side, pair, first }) => ({ master, side,
    outcomes: pair.map(({ version, winner, health }) => ({ version, winner, health })), first })), null, 2));
}, 30000);
