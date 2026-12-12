import { it } from 'vitest';
import { CHARACTERS, createInitialPlayer } from '@/types/game';
import { createAISettings, NEUTRAL_AI_TRAITS } from '@/types/ai';
import { MAPS } from '@/types/map';
import { createProjectile } from '@/types/projectile';
import { decideAI } from '@/hooks/ai/controller';
import { prepareAIFrame, type AIWorld } from '@/hooks/ai/world';
import { createOpponentModel } from '@/hooks/ai/learning';

it('finds a small-score opposite-direction case with full perfect forecasts', () => {
  const parameters = createAISettings('perfect').parameters;
  for (const character of ['gladiator', 'ninja', 'reaper', 'archer'] as const)
    for (const health of [20, 100]) for (let x = 80; x <= 720; x += 5) {
      const self = { ...createInitialPlayer(2, CHARACTERS[character]), x: 380, y: 440, mana: 0, health,
        attackCooldownRemaining: 2000 };
      const enemy = { ...createInitialPlayer(1, CHARACTERS.archer), x, y: 440, mana: 0, attackCooldownRemaining: 2000 };
      const world: AIWorld = { players: [enemy, self], projectiles: [createProjectile('bullet', 1, 400, 400, 0, 500, 10, { now: 10000, random: () => .5 })], attackHitboxes: [], hazardZones: [], platforms: MAPS.wasteland.platforms,
        now: 10000, deltaTime: 16, mapId: 'wasteland', roundTimeRemaining: 60, isOvertime: false, sandstormActive: false,
        sandstormDirection: 'right', sandstormTimer: 0, soulZones: [], lightningStrikes: [], vineShields: [] };
      const frame = prepareAIFrame(world, { forecasts: parameters.forecasts, random: () => .5 });
      const options = { parameters, traits: NEUTRAL_AI_TRAITS, random: () => .5 };
      const free = decideAI(frame, self, createOpponentModel(), undefined, options);
      const direction = Number(free.keys.arrowRight) - Number(free.keys.arrowLeft);
      if (!direction) continue;
      const previous = { ...free.memory, movement: { direction: (direction === 1 ? -1 : 1) as -1 | 1,
        selectedAt: 9984, score: 1e6, goalSignature: free.memory.goalSignature } };
      const held = decideAI(frame, self, createOpponentModel(), previous, options);
      if (held.keys.arrowLeft !== free.keys.arrowLeft || held.keys.arrowRight !== free.keys.arrowRight) {
        console.info(JSON.stringify({ character, health, x, free: free.keys, held: held.keys, previous, score: held.memory.movement?.score }));
        return;
      }
    }
  console.info('No retained direction found in grid');
}, 30000);
