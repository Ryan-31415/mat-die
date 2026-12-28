import { describe, expect, it } from 'vitest';
import { CHARACTERS, createInitialPlayer } from '@/types/game';
import { benchmarkPosition } from './position';

describe('benchmark projectile lanes', () => {
  it.each([
    { enemyY: 240, hits: false },
    { enemyY: 200, hits: true },
  ])('reports fireball contact at target y=$enemyY using the engine launch bounds', ({ enemyY, hits }) => {
    const mage = { ...createInitialPlayer(1, CHARACTERS.mage), x: 100, y: 200 };
    const enemy = { ...createInitialPlayer(2, CHARACTERS.gladiator), x: 300, y: enemyY };
    const world = { players: [mage, enemy] as const, platforms: [], hazardZones: [], lightningStrikes: [] };

    expect(benchmarkPosition(world, 0).line).toBe(hits);
    expect(benchmarkPosition(world, 1).exposed).toBe(hits);
  });
});
