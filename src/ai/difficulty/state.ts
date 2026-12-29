import type { FailureMemory } from '@/ai/stagnation/failure';
import type { TacticalAdaptation } from '@/ai/navigation/tacticalAdaptation';
import type { Player } from '@/types/game';
import type { KeyboardState } from '@/engine/input';
import { createOpponentModel,resetObservation,type OpponentModel } from '@/ai/difficulty/learning';
import type { DifficultyRuntime,DifficultySession } from '@/ai/difficulty/difficulty';

export type Strategy = 'approach' | 'pressure' | 'kite' | 'recover' | 'escape' | 'flank';
import type { StagnationMemory } from '@/ai/stagnation/types';

export interface AIMemory {
  stagnation?: StagnationMemory;
  tacticalFailure?: FailureMemory;
  attackOpportunity?: boolean;
  goal?: { x: number; y: number };
  goalUntil: number;
  preferredAtGoal?: number;
  goalSignature: string;
  strategy: Strategy;
  progressX: number;
  progressY: number;
  progressAt: number;
  bestDistance: number;
  escapeUntil: number;
  failedJumps: number;
  jumpOrigin?: { x: number; y: number };
  wasGrounded: boolean;
  failedPlatform?: string;
  lastKeys?: KeyboardState;
  rangedHold?: boolean;
  tacticalAdaptation?: TacticalAdaptation;
  ninjaBaitSince?: number;
  movement?: { direction: -1 | 0 | 1; selectedAt: number; score: number; goalSignature: string };
}
export interface AILearningSession {
  opponents: Record<1 | 2, OpponentModel>;
  difficulty?: DifficultySession;
}
export interface AIRoundState {
  learning: AILearningSession;
  controllers: Record<string, AIMemory>;
  difficulty?: DifficultyRuntime;
}
export const createAILearningSession = (): AILearningSession => ({ opponents: { 1: createOpponentModel(), 2: createOpponentModel() } });
export const resetAILearningObservations = (session: AILearningSession): AILearningSession => ({
  ...session,
  opponents: { 1: resetObservation(session.opponents[1]), 2: resetObservation(session.opponents[2]) },
});
export const createAIRoundState = (learning = createAILearningSession()): AIRoundState => ({ learning: resetAILearningObservations(learning), controllers: {} });
export const createAIMemory = (player: Player, now: number): AIMemory => ({
  goalUntil: 0, goalSignature: '', strategy: 'approach', progressX: player.x, progressY: player.y,
  progressAt: now, bestDistance: Infinity, escapeUntil: 0, failedJumps: 0, wasGrounded: player.isGrounded,
});
