import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { writeFileSync } from 'node:fs';
import { CHARACTERS } from '@/types/game';
import { createAISettings } from '@/types/ai';
import { createHazardZone } from '@/types/projectile';
import { useGameEngine } from '@/hooks/useGameEngine';
import { CURRENT_AI, deterministicEngineRandom, evaluationController } from '@/test/aiEvaluation';
import type { EngineController } from '@/types/engineRuntime';
import { emptyAIKeys } from '@/hooks/ai/controller';

afterEach(() => { cleanup(); vi.clearAllTimers(); vi.useRealTimers(); vi.restoreAllMocks(); });
const results: unknown[] = [];
const scenes = [
  { name: 'safe-low-health', coilHealth: 1 },
  { name: 'high-coil-health', coilHealth: 175 },
  { name: 'unsafe-explosion', coilHealth: 1, distance: 60 },
  { name: 'expires-before-second-beam', coilHealth: 1, duration: 80 },
  { name: 'basic-ready', coilHealth: 1, basicCooldown: 0 },
  { name: 'can-move', coilHealth: 1, root: 0 },
  { name: 'boosted-net', coilHealth: 4, boost: 1 },
  { name: 'expired-boost', coilHealth: 4, boost: 1, buffDuration: 8 },
] as const;
describe('C3 adaptive default-perfect paired clearing alternatives', () => {
  for (const side of [1, 2] as const) for (const scene of scenes.filter(s => ['can-move', 'high-coil-health', 'unsafe-explosion'].includes(s.name)))
    it.each(['current', 'stationary-first-net', 'face-coil-first-net'] as const)(`P${side}/${scene.name}/%s`, variant => {
      vi.useFakeTimers(); vi.setSystemTime(9984);
      const spec: { coilHealth: number; distance?: number; duration?: number; basicCooldown?: number;
        root?: number; boost?: number; buffDuration?: number } = scene;
      const other = side === 1 ? 2 : 1, direction = side === 1 ? 1 : -1;
      const ai = evaluationController(CURRENT_AI, createAISettings('perfect'), 1476252826, side);
      let frames = 0, skillFrames = 0, attackFrames = 0;
      let firstKeys: unknown;
      const controller: EngineController = { initial: ai.initial, reset: ai.reset,
        step: (world, previous) => {
          const result = ai.step(world, previous), keys = { ...result.keys };
          
          if (variant !== 'current' && frames === 0) {
            if (side === 1) { keys.g = true; keys.a = false; keys.d = variant === 'face-coil-first-net'; } else { keys.enter = true; keys.arrowRight = false; keys.arrowLeft = variant === 'face-coil-first-net'; }
          }
          if (frames === 0) firstKeys = keys;
          frames++;
          skillFrames += Number(side === 1 ? keys.g : keys.enter);
          attackFrames += Number(side === 1 ? keys.f : keys.shift);
          return { ...result, keys };
        } };
      const runtime = { random: deterministicEngineRandom(1476252826), controllers: { [side]: controller } };
      const game = renderHook(() => useGameEngine(side === 1 ? CHARACTERS.hunter : CHARACTERS.gladiator,
        side === 2 ? CHARACTERS.hunter : CHARACTERS.gladiator, 60, () => {}, 'multi', false, 1, 'wasteland',
        undefined, true, undefined, runtime));
      const state = game.result.current.gameState, self = state.players[side - 1], enemy = state.players[other - 1];
      Object.assign(self, { x: side === 1 ? 180 : 560, y: 440, isGrounded: true, facingRight: direction > 0,
        health: 3, mana: 80, rootDuration: spec.root ?? 5000, attackCooldownRemaining: spec.basicCooldown ?? 5000,
        damageBoost: spec.boost ?? 0, buffDuration: spec.buffDuration ?? (spec.boost ? 5000 : 0) });
      Object.assign(enemy, { x: self.x + direction * 250, y: 440, isGrounded: true,
        mana: 0, rootDuration: 5000, attackCooldownRemaining: 5000 });
      state.hazardZones.push({ ...createHazardZone('tesla-coil', other,
        self.x + direction * (spec.distance ?? (side === 1 ? 125 : 180)), 420, 2, spec.duration ?? 30000),
        id: 'coil', health: spec.coilHealth, createdAt: 10000, lastAttack: 10000, isGrounded: true });
      act(() => game.result.current.setKeysRef({ current: emptyAIKeys() }));
      for (let tick = 0; tick < 125; tick++) act(() => { vi.advanceTimersByTime(16); });
      const final = game.result.current.gameState;
      const result = { side, scene: scene.name, variant, frames, skillFrames, attackFrames, firstKeys,
        health: final.players[side - 1].health, mana: final.players[side - 1].mana,
        coilPresent: final.hazardZones.some(zone => zone.id === 'coil'), diagnostics: final.diagnostics };
      expect(Number.isFinite(result.health)).toBe(true);
      expect(frames).toBeGreaterThan(0);
      results.push(result);
      writeFileSync('docs/ai-runs/s5-coil-value-moving-001/results.json', JSON.stringify(results, null, 2) + '\n');
    }, 30000);
});
