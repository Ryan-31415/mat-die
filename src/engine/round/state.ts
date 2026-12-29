import type { PublicMatchContext } from '@/engine/matchProgress';
import { type CombatVisualState } from '@/types/combatVisual';
import { Player,Character } from '@/types/game';
import { Projectile,HazardZone,AttackHitbox,ExplosionEffect } from '@/types/projectile';
import { Platform } from '@/types/platform';
import { MapId } from '@/types/map';
import { type CombatDiagnostics } from '@/ai/diagnostics';
import type { AISettings } from '@/types/ai';
import { type EngineEvaluationState,type EngineRuntimeOptions } from '@/types/engineRuntime';
import { type AILearningSession,type AIRoundState } from '@/ai/difficulty/state';

export interface GameEngineState {
  now: number;
  combatVisual: CombatVisualState;
  evaluationState?: EngineEvaluationState;
  aiState: AIRoundState;
  diagnostics?: CombatDiagnostics;
  players: [Player, Player];
  clones: Player[];
  projectiles: Projectile[];
  explosionEffects: ExplosionEffect[];
  hazardZones: HazardZone[];
  attackHitboxes: AttackHitbox[];
  roundTimeRemaining: number;
  hasTimeLimit?: boolean;
  matchContext?: PublicMatchContext;
  isRoundActive: boolean;
  roundWinner: 1 | 2 | 'draw' | null;
  isPaused: boolean;
  platforms: Platform[];
  isOvertime: boolean;
  // Map environment state
  sandstormActive: boolean;
  sandstormDirection: 'left' | 'right';
  sandstormTimer: number;
  nextSandstormTime: number;
  lightningStrikes: Array<{
    id: string;
    x: number;
    targetPlayerId: 1 | 2;
    warningStart: number;
    struck: boolean;
  }>;
  nextLightningTime: number;
  soulZones: Array<{
    id: string;
    x: number;
    y: number;
    width: number;
    height: number;
    createdAt: number;
    duration: number;
  }>;
  nextSoulZoneTime: number;
  vineShields: Array<{
    id: string;
    x: number;
    y: number;
    width: number;
    height: number;
    createdAt: number;
    duration: number;
    hp: number;
    destroyedAt?: number;
  }>;
  nextVineTime: number;
  lastLavaDamage: [number, number];
  fallingLeaves: Array<{ id: string; x: number; y: number; vx: number; vy: number; rotation: number }>;
}

export interface RoundConfig {
  players: [Character, Character];
  roundTimeLimit: number;
  gameMode?: 'single' | 'multi';
  overtime?: boolean;
  roundNumber?: number;
  matchContext?: PublicMatchContext;
  mapId?: MapId;
  learning?: AILearningSession;
  collectDiagnostics?: boolean;
  aiSettings?: AISettings;
  runtime?: EngineRuntimeOptions;
  seed: number;
  startTime?: number;
}
