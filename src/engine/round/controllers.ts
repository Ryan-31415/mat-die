import type { KeyboardState } from '../input';
import { decideAI,prepareAIFrame } from '@/hooks/gameAI';
import { observeOpponent } from '@/ai/difficulty/learning';
import { type AIWorld } from '@/ai/observation/world';
import { stepDifficulty } from '@/ai/difficulty/difficulty';
import { type AILearningSession,type AIRoundState } from '@/ai/difficulty/state';

import type { GameEngineState } from './state';
import type { GameMode } from '@/types/game';
import type { MapId } from '@/types/map';
import type { AISettings } from '@/types/ai';
import type { EngineRuntimeOptions } from '@/types/engineRuntime';

interface ControllerUpdate {
  prev: GameEngineState;
  keys: KeyboardState;
  now: number;
  deltaTime: number;
  mapId: MapId;
  gameMode: GameMode;
  aiSettings?: AISettings;
  runtime: EngineRuntimeOptions;
}

export function updateControllers({
  prev, keys, now, deltaTime, mapId, gameMode, aiSettings, runtime,
}: ControllerUpdate) {
  let world: AIWorld | undefined;
  const worldForEvaluation = () => world ??= {
    players: prev.players, projectiles: prev.projectiles, hazardZones: prev.hazardZones,
    attackHitboxes: prev.attackHitboxes, platforms: prev.platforms, mapId, now, deltaTime,
    isOvertime: prev.isOvertime, roundTimeRemaining: prev.roundTimeRemaining,
    hasTimeLimit: prev.hasTimeLimit, matchContext: prev.matchContext,
    sandstormActive: prev.sandstormActive, sandstormDirection: prev.sandstormDirection,
    sandstormTimer: prev.sandstormTimer, lightningStrikes: prev.lightningStrikes,
    soulZones: prev.soulZones, vineShields: prev.vineShields,
  };
  // Both controllers read the same start-of-tick state.
  const evaluationState = prev.evaluationState ? {
    controllers: { ...prev.evaluationState.controllers }, cloneModels: { ...prev.evaluationState.cloneModels },
  } : undefined;
  const evaluateController = (side: 1 | 2) => {
    const controller = runtime?.controllers?.[side];
    if (!controller) return undefined;
    if (typeof controller === 'function') return controller(worldForEvaluation());
    const previous = prev.evaluationState?.controllers[side];
    if (!previous || !evaluationState) throw new Error('Evaluation controller state is missing');
    const result = controller.step(worldForEvaluation(), previous);
    evaluationState.controllers[side] = result.state;
    return result.keys;
  };
  const overrideP1 = evaluateController(1);
  const overrideP2 = evaluateController(2);
  for (const side of [1, 2] as const) {
    const controller = runtime?.cloneControllers?.[side];
    if (!controller || !prev.clones.some(clone => clone.id === side && clone.health > 0 && now - clone.createdAt <= 6000)) continue;
    const previous = prev.evaluationState?.cloneModels[side];
    if (!previous || !evaluationState) throw new Error('Evaluation clone learning state is missing');
    evaluationState.cloneModels[side] = controller.observe(worldForEvaluation(), previous);
  }
  // Get player 1 keys from keyboard input
  const p1Keys = overrideP1 ?? keys;

  // Get player 2 keys from AI or keyboard
  const needsUnrestrictedAI = (!overrideP2 && gameMode === 'single' && !aiSettings) ||
    (!runtime.replayCloneInput && prev.clones.some(clone => !runtime?.cloneControllers?.[clone.id]));
  const aiFrame = needsUnrestrictedAI ? prepareAIFrame({ ...prev, mapId, now, deltaTime }) : null;
  const learning: AILearningSession = needsUnrestrictedAI ? { ...prev.aiState.learning, opponents: {
    1: observeOpponent(prev.aiState.learning.opponents[1], prev.players[0], prev.players[1], now),
    2: observeOpponent(prev.aiState.learning.opponents[2], prev.players[1], prev.players[0], now),
  } } : { ...prev.aiState.learning };
  const controllers: AIRoundState['controllers'] = {};
  const difficulty = !overrideP2 && gameMode === 'single' && aiSettings && prev.aiState.difficulty
    ? stepDifficulty({ ...prev, mapId, now, deltaTime }, aiSettings, prev.aiState.difficulty) : undefined;
  if (difficulty) learning.difficulty = difficulty.session;
  const p2Decision = difficulty ? { keys: difficulty.keys, memory: difficulty.memory }
    : !overrideP2 && gameMode === 'single' && aiFrame ? decideAI(aiFrame, prev.players[1], learning.opponents[1], prev.aiState.controllers.player2) : null;
  if (p2Decision?.memory) controllers.player2 = p2Decision.memory;
  const p2Keys = overrideP2 ?? p2Decision?.keys ?? p1Keys;

  return { p1Keys, p2Keys, worldForEvaluation, evaluationState, aiFrame, learning, controllers, difficulty };
}
