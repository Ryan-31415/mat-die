import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { writeFileSync } from 'node:fs';
import { CHARACTERS } from '@/types/game';
import { createAISettings } from '@/types/ai';
import { createHazardZone } from '@/types/projectile';
import { useGameEngine } from '@/hooks/useGameEngine';
import { CURRENT_AI, evaluationController } from '@/test/aiEvaluation';
import { emptyAIKeys } from '@/hooks/ai/controller';
import type { AIWorld } from '@/hooks/ai/world';

afterEach(() => { cleanup(); vi.clearAllTimers(); vi.useRealTimers(); vi.restoreAllMocks(); });
const results: { side: number; variant: string; health: number; mana: number; coilPresent: boolean; skillPressed: boolean }[] = [];
describe('C3 rooted Hunter coil-clearing value counterexample', () => {
  for (const side of [1, 2] as const) it.each(['current', 'hold', 'force skill'] as const)(`P${side}/%s`, variant => {
    vi.useFakeTimers(); vi.setSystemTime(9984); vi.spyOn(Math, 'random').mockReturnValue(0.3);
    const other = side === 1 ? 2 : 1, direction = side === 1 ? 1 : -1;
    const game = renderHook(() => useGameEngine(side === 1 ? CHARACTERS.hunter : CHARACTERS.gladiator,
      side === 2 ? CHARACTERS.hunter : CHARACTERS.gladiator, 60, () => {}, 'multi', false, 1, 'wasteland'));
    const state = game.result.current.gameState, self = state.players[side - 1], enemy = state.players[other - 1];
    Object.assign(self, { x: side === 1 ? 180 : 560, y: 440, isGrounded: true, facingRight: direction > 0,
      health: 3, mana: 80, rootDuration: 5000, attackCooldownRemaining: 5000 });
    Object.assign(enemy, { x: self.x + direction * 250, y: 440, isGrounded: true,
      mana: 0, rootDuration: 5000, attackCooldownRemaining: 5000 });
    // Current engine destruction rectangle is asymmetric: use a safe firing
    // distance on EACH side, rather than assuming mirrored blast coordinates.
    state.hazardZones.push({ ...createHazardZone('tesla-coil', other,
      self.x + direction * (side === 1 ? 125 : 180), 420, 2, 30000),
      id: 'coil', health: 1, createdAt: 10000, lastAttack: 10000, isGrounded: true });
    const world: AIWorld = { players: state.players, projectiles: [], hazardZones: state.hazardZones,
      attackHitboxes: [], platforms: state.platforms, mapId: 'wasteland', now: 10000, deltaTime: 16,
      roundTimeRemaining: 60, isOvertime: false, sandstormActive: false, sandstormDirection: 'right', sandstormTimer: 0,
      lightningStrikes: [], soulZones: [], vineShields: [] };
    const controller = evaluationController(CURRENT_AI, createAISettings('perfect'), 1476252826, side);
    const keys = variant === 'current' ? controller.step(world, controller.initial()).keys : emptyAIKeys();
    if (variant === 'force skill') { if (side === 1) keys.g = true; else keys.enter = true; }
    const skillPressed = side === 1 ? keys.g : keys.enter;
    act(() => game.result.current.setKeysRef({ current: keys }));
    for (let tick = 0; tick < 125; tick++) act(() => { vi.advanceTimersByTime(16); });
    const final = game.result.current.gameState, result = { side, variant,
      health: final.players[side - 1].health, mana: final.players[side - 1].mana,
      coilPresent: final.hazardZones.some(zone => zone.id === 'coil'), skillPressed };
    results.push(result);
    writeFileSync('docs/ai-runs/s5-coil-value-rescue-001/results.json', JSON.stringify(results, null, 2) + '\n');
    expect(result.health > 0).toBe(variant === 'force skill');
    expect(skillPressed).toBe(variant === 'force skill');
    if (variant === 'force skill') expect(result.coilPresent).toBe(false);
  });
});
