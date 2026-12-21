import { Projectile,AttackHitbox } from '@/types/projectile';
import { MapId } from '@/types/map';
import { type CombatDiagnostics } from '@/ai/diagnostics';
import { createTickRandom } from '@/types/engineRuntime';

import type { GameEngineState } from '../state';
import { type ApplyDamage,type SetHealth } from '../combat';

export interface EnvironmentUpdate {
  prev: GameEngineState;
  mapId: MapId;
  players: GameEngineState['players'];
  now: number;
  deltaTime: number;
  diagnostics?: CombatDiagnostics;
  random: ReturnType<typeof createTickRandom>;
  projectiles: Projectile[];
  attackHitboxes: AttackHitbox[];
  emitExplosion: (projectile: Projectile, target: { x: number; y: number; width: number; height: number }) => void;
  brokenVines: ReadonlySet<string>;
  applyDamage: ApplyDamage;
  setHealth: SetHealth;
}

export type EnvironmentState = Pick<GameEngineState,
  'sandstormActive' | 'sandstormDirection' | 'sandstormTimer' | 'nextSandstormTime' | 'lightningStrikes' | 'nextLightningTime' | 'soulZones' | 'nextSoulZoneTime' | 'vineShields' | 'nextVineTime' | 'lastLavaDamage' | 'fallingLeaves'>;
