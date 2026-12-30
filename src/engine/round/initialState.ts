import { createCombatVisualState } from '@/types/combatVisual';
import { Player,PLAYER_SIZE,createInitialPlayer } from '@/types/game';
import { MAPS } from '@/types/map';
import { createCombatDiagnostics } from '@/ai/diagnostics';
import { createDifficultyRuntime,createDifficultySession } from '@/ai/difficulty/difficulty';
import {
createTickRandom,
createEngineEvaluationState,
type EngineEvaluationState,
type EngineRuntimeOptions,
} from '@/types/engineRuntime';
import { createAIRoundState } from '@/ai/difficulty/state';

import type { GameEngineState,RoundConfig } from './state';

export function createInitialEngineState(
  config: RoundConfig, runtime: EngineRuntimeOptions, now: number, isOvertime: boolean,
  previousEvaluationState?: EngineEvaluationState, visualRoundId = 1, learning = config.learning,
): GameEngineState {
  const { players: [player1Character, player2Character], mapId = 'default', gameMode = 'multi',
    roundTimeLimit, collectDiagnostics = false, aiSettings, seed } = config;
  const map = MAPS[mapId];
  const random = createTickRandom(runtime?.random, 'initial', now);
  const players: [Player, Player] = [
    createInitialPlayer(1, player1Character, now),
    createInitialPlayer(2, player2Character, now),
  ];

  // On volcano map, spawn players on platforms instead of the ground (which is lava)
  if (mapId === 'volcano') {
    const leftPlatform = map.platforms.find(p => p.id === 'platform-left');
    const rightPlatform = map.platforms.find(p => p.id === 'platform-right');

    if (leftPlatform) {
      players[0].x = leftPlatform.x + (leftPlatform.width / 2) - (PLAYER_SIZE / 2);
      players[0].y = leftPlatform.y - PLAYER_SIZE;
    }

    if (rightPlatform) {
      players[1].x = rightPlatform.x + (rightPlatform.width / 2) - (PLAYER_SIZE / 2);
      players[1].y = rightPlatform.y - PLAYER_SIZE;
    }
  }

  return {
    now,
    combatVisual: createCombatVisualState(visualRoundId),
    ...(runtime?.controllers || runtime?.cloneControllers ? { evaluationState: createEngineEvaluationState(runtime, previousEvaluationState) } : {}),
    aiState: {
      ...createAIRoundState(learning),
      ...(gameMode === 'single' && aiSettings ? { difficulty: createDifficultyRuntime(learning?.difficulty ?? createDifficultySession(seed)) } : {}),
    },
    diagnostics: collectDiagnostics ? createCombatDiagnostics() : undefined,
    players,
    clones: [],
    projectiles: [],
    explosionEffects: [],
    hazardZones: [],
    attackHitboxes: [],
    hasTimeLimit: isOvertime || roundTimeLimit > 0,
    ...(config.matchContext && { matchContext: config.matchContext }),
    roundTimeRemaining: isOvertime ? 30 : (roundTimeLimit === 0 ? 999 : roundTimeLimit),
    isRoundActive: true,
    roundWinner: null,
    isPaused: false,
    platforms: map.platforms,
    isOvertime: isOvertime,
    // Map environment state
    sandstormActive: false,
    sandstormDirection: 'right',
    sandstormTimer: 0,
    nextSandstormTime: now + 8000 + random('environment') * 7000,
    lightningStrikes: [],
    nextLightningTime: now + 6000 + random('environment') * 6000,
    soulZones: [],
    nextSoulZoneTime: now + 10000 + random('environment') * 8000,
    vineShields: [],
    nextVineTime: now + 7000 + random('environment') * 8000,
    lastLavaDamage: [0, 0],
    fallingLeaves: [],
  };
}
