import { act, cleanup, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { writeFileSync } from 'node:fs';
import { CHARACTERS, type Player } from '@/types/game';
import { createAISettings } from '@/types/ai';
import { useGameEngine } from '@/hooks/useGameEngine';
import { emptyAIKeys } from '@/hooks/ai/controller';
import { basicMeleeGeometry, playerOverlapsRect } from '@/types/combatPhysics';
import { loadEvaluationBaseline } from '@/test/aiBaseline';
import { CURRENT_AI, deterministicEngineRandom, evaluationController, evaluationSeed } from '@/test/aiEvaluation';
import { initializeMeleeScene, meleeOpponentController } from '@/test/aiEvaluationMelee';

const position = (p: Player) => ({ x: p.x, y: p.y, vx: p.velocityX, vy: p.velocityY,
  facingRight: p.facingRight, grounded: p.isGrounded, cooldown: p.attackCooldownRemaining, health: p.health });

it('records volcano miss regressions through actual engine execution without feedback to AI', () => {
  const reports = [];
  for (const [character, scene, side] of [['gladiator', 'outside', 1], ['ninja', 'behind', 1], ['reaper', 'retreat', 2]] as const) {
    for (const version of ['baseline', 'current'] as const) {
      vi.useFakeTimers(); vi.setSystemTime(10000); const quiet = vi.spyOn(console, 'log').mockImplementation(() => {});
      const api = version === 'baseline' ? loadEvaluationBaseline().api : CURRENT_AI;
      const seed = evaluationSeed(1029682996, character, 'gladiator', 'volcano', 'perfect:melee:' + scene);
      const self = evaluationController(api, createAISettings('perfect'), seed, side);
      const frames = [];
      const controller = { ...self, step(world, previous) {
        const next = self.step(world, previous);
        const attacks = side === 1 ? next.keys.f : next.keys.shift;
        if (attacks && frames.length < 35) frames.push({ now: world.now, deltaTime: world.deltaTime, keys: next.keys,
          before: world.players.map(position) });
        return next;
      } };
      const other = side === 1 ? 2 : 1;
      const runtime = { random: deterministicEngineRandom(seed), controllers: { [side]: controller, [other]: meleeOpponentController(scene, other, 10000) } };
      const game = renderHook(() => useGameEngine(CHARACTERS[side === 1 ? character : 'gladiator'], CHARACTERS[side === 2 ? character : 'gladiator'],
        2, () => {}, 'multi', false, 1, 'volcano', undefined, true, undefined, runtime));
      initializeMeleeScene(game.result.current.gameState, scene, side, 10000, 'volcano');
      act(() => game.result.current.setKeysRef({ current: emptyAIKeys() }));
      const swords = [];
      const seen = new Set<string>();
      for (let tick = 0; tick < 130 && game.result.current.gameState.isRoundActive; tick++) {
        act(() => { vi.advanceTimersByTime(17); });
        const state = game.result.current.gameState;
        for (const sword of state.attackHitboxes) if (sword.ownerId === side && !seen.has(sword.id)) {
          seen.add(sword.id);
          swords.push({ at: Date.now(), sword: { x: sword.x, y: sword.y, width: sword.width, height: sword.height },
            after: state.players.map(position), overlapsEnemy: playerOverlapsRect(state.players[other - 1], sword),
            currentGeometry: basicMeleeGeometry(state.players[side - 1]) });
        }
      }
      const state = game.result.current.gameState;
      expect(state.roundWinner).not.toBeNull();
      reports.push({ character, scene, side, version, seed, frames, swords, metrics: state.diagnostics });
      game.unmount(); cleanup(); quiet.mockRestore(); vi.clearAllTimers(); vi.useRealTimers();
    }
  }
  writeFileSync('docs/ai-runs/s4-volcano-miss-trace-001/results.json', JSON.stringify(reports, null, 2) + '\n');
});
