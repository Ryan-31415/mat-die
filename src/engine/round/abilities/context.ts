import { Player,Character } from '@/types/game';
import { Projectile,HazardZone } from '@/types/projectile';
import { createEngineEntities } from '@/types/engineRuntime';

import type { RoundScheduler } from '../scheduler';

interface AbilityContext {
  now: number;
  player: Player;
  updatedPlayer: Player;
  otherPlayer: Player;
  character: Character;
  baseDamage: number;
  damageMultiplier: number;
  attackDirection: number;
  playerKey: string;
  scheduler: RoundScheduler;
  newProjectiles: Projectile[];
  newHazards: HazardZone[];
  createProjectile: ReturnType<typeof createEngineEntities>['createProjectile'];
  createHazardZone: ReturnType<typeof createEngineEntities>['createHazardZone'];
  launchRocket: (type: 'rocket' | 'homing-rocket', speed: number, damage: number) => void;
}

export interface CharacterAbilities {
  skill?: (context: AbilityContext) => void;
  ultimate?: (context: Omit<AbilityContext, 'now' | 'attackDirection' | 'playerKey' | 'scheduler' | 'launchRocket'>) => void;
}
