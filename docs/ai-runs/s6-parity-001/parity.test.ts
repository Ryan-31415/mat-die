import { describe, expect, it } from 'vitest';
import { CHARACTERS, createInitialPlayer } from '@/types/game';
import { MAPS } from '@/types/map';
import { createHazardZone, createProjectile, type ProjectileType } from '@/types/projectile';
import { createAISettings } from '@/types/ai';
import { loadFrozenAI } from '@/test/aiBaseline';
import { prepareAIFrame, type AIWorld } from '@/hooks/ai/world';
import { decideAI } from '@/hooks/ai/controller';

const before = loadFrozenAI('docs/ai-runs/s5-coil-clear-control-001/candidate.cjs');
const types: ProjectileType[] = ['arrow', 'fireball', 'flask', 'bat', 'rocket', 'homing-rocket', 'net', 'electric-orb'];
describe('S6 allocation optimization exact output parity against frozen current candidate', () => {
  for (const map of ['default', 'wasteland', 'graveyard', 'jungle', 'volcano'] as const)
    for (const count of [0, 20, 60, 120]) it(`${map}/${count}`, () => {
      const now = 10000;
      const world: AIWorld = {
        players: [{ ...createInitialPlayer(1, CHARACTERS.scientist), x: 200, y: 440 },
          { ...createInitialPlayer(2, CHARACTERS.hunter), x: 500, y: 440 }],
        projectiles: Array.from({ length: count }, (_, i) => ({
          ...createProjectile(types[i % types.length], i % 2 ? 1 : 2, 80 + i * 37 % 640,
            100 + i * 61 % 350, i % 2 ? 700 : -700, i % 3 ? 0 : 100, 10,
            { now, random: () => 0.3 }), id: 'shot-' + i })),
        hazardZones: count ? [0, 1, 2].map((i) => ({
          ...createHazardZone('tesla-coil', i % 2 ? 1 : 2, 200 + i * 120, i === 1 ? 200 : 420, 2, 30000),
          id: 'coil-' + i, createdAt: i === 2 ? -20001 : now, health: i === 1 ? 1 : 175 })) : [],
        attackHitboxes: [], platforms: MAPS[map].platforms, mapId: map, now, deltaTime: count === 60 ? 100 : 16,
        isOvertime: false, roundTimeRemaining: 60, sandstormActive: false, sandstormDirection: 'right',
        sandstormTimer: 0, lightningStrikes: [], soulZones: [],
        vineShields: map === 'jungle' ? [{ id: 'vine', x: 350, y: 100, width: 20, height: 350, hp: 2, createdAt: now, duration: 5000 }] : [],
      };
      const initial = structuredClone(world), settings = createAISettings('perfect');
      for (const noisy of [false, true]) {
        const forecasts = structuredClone(settings.parameters.forecasts);
        if (noisy) for (const forecast of Object.values(forecasts)) { forecast.positionError = 12; forecast.timingErrorMs = 30; }
        const options = { forecasts, random: () => 0.3 };
        const old = before.api.prepareAIFrame(world, options), current = prepareAIFrame(world, options);
        expect(current).toEqual(old);
        expect(decideAI(current, world.players[1])).toEqual(before.api.decideAI(old, world.players[1]));
      }
      expect(world).toEqual(initial);
    });
});
