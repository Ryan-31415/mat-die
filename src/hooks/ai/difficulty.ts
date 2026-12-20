import { AI_TRAIT_LABELS, AI_INPUT_LABELS, NEUTRAL_AI_TRAITS, type AISettings, type AITraits, type AITrait, type AIInputKey } from '@/types/ai';
import type { KeyboardState } from '../useKeyboard';
import { decideAI, emptyAIKeys, type PositionDecision, type AIInternalTimingObserver } from './controller';
import { createOpponentModel, observeOpponent, resetObservation, type OpponentModel } from './learning';
import { createPerceptionMemory, perceiveWorld, type PerceptionMemory } from './perception';
import { gaussian, seededRandom } from './random';
import type { AIMemory } from './state';
import { prepareAIFrame, type AIWorld } from './world';
import { actionBits, advise, type Assistance, type AssistanceState } from './ml/advice';

export type AITimingObserver = (phase: 'perception' | 'learning' | 'frame' | 'decision' | 'input', durationMs: number) => void;

export interface DifficultySession {
  automaticTraits: AITraits;
  model: OpponentModel;
  randomState: number;
}
export function createDifficultySession(seed = Math.floor(Math.random() * 4294967296)): DifficultySession {
  const rng = seededRandom(seed);
  const automaticTraits = { ...NEUTRAL_AI_TRAITS };
  for (const name of Object.keys(AI_TRAIT_LABELS) as AITrait[]) {
    let value: number;
    do { value = 1 + gaussian(rng.next) * 0.15; } while (value < 0 || value > 2);
    automaticTraits[name] = value;
  }
  return { automaticTraits, model: createOpponentModel(), randomState: rng.state() };
}
export function resolveTraits(settings: AISettings, session: DifficultySession): AITraits {
  const result = { ...NEUTRAL_AI_TRAITS };
  for (const name of Object.keys(AI_TRAIT_LABELS) as AITrait[]) result[name] = settings.traits[name].automatic ? session.automaticTraits[name] : settings.traits[name].value;
  return result;
}
interface PendingObservation { readyAt: number; world: AIWorld }
interface PendingInput { group: number; readyAt: number; values: Partial<KeyboardState> }
export interface DifficultyRuntime {
  assistance?: AssistanceState;
  session: DifficultySession;
  activeTime: number;
  lastObservedAt: number;
  perception: PerceptionMemory;
  observations: PendingObservation[];
  inputs: PendingInput[];
  keys: KeyboardState;
  memory?: AIMemory;
  observationsTaken: number;
  decisionsMade: number;
}
export const createDifficultyRuntime = (session: DifficultySession): DifficultyRuntime => ({
  session: { ...session, model: resetObservation(session.model) }, activeTime: 0, lastObservedAt: -Infinity,
  perception: createPerceptionMemory(), observations: [], inputs: [], keys: emptyAIKeys(), observationsTaken: 0, decisionsMade: 0,
});
const inputGroups: (keyof KeyboardState)[][] = [
  ['arrowLeft', 'arrowRight'], ['arrowUp', 'arrowDown'], ['shift'], ['enter'], ['backslash'],
];
const playerOneInputGroups: (keyof KeyboardState)[][] = [
  ['a', 'd'], ['w', 's'], ['f'], ['g'], ['h'],
];
function flushInputs(inputs: PendingInput[], keys: KeyboardState, now: number) {
  const remaining: PendingInput[] = [];
  for (const input of inputs) {
    if (input.readyAt <= now) Object.assign(keys, input.values);
    else remaining.push(input);
  }
  return remaining;
}

/** Pure transition. Every random draw and queue update is local to the returned state. */
export function stepDifficulty(world: AIWorld, settings: AISettings, previous: DifficultyRuntime, observerId: 1 | 2 = 2,
  diagnosePosition?: (decision: PositionDecision) => void, profile?: AITimingObserver, internalProfile?: AIInternalTimingObserver,
  assistance?: Assistance): DifficultyRuntime {
  const parameters = settings.parameters;
  const activeTime = previous.activeTime + Math.max(0, world.deltaTime);
  const rng = seededRandom(previous.session.randomState);
  const keys = { ...previous.keys };
  let inputs = flushInputs(previous.inputs, keys, activeTime);
  const observations = [...previous.observations];
  let perception = previous.perception;
  let lastObservedAt = previous.lastObservedAt;
  let observationsTaken = previous.observationsTaken;
  if (activeTime - lastObservedAt >= parameters.observationInterval) {
    const perceptionStarted = profile ? performance.now() : 0;
    const sample = perceiveWorld(world, parameters, perception, activeTime, rng.next, observerId);
    perception = sample.memory;
    const delay = parameters.reactionMin + rng.next() * (parameters.reactionMax - parameters.reactionMin);
    const readyAt = Math.max(activeTime + delay, observations[observations.length - 1]?.readyAt ?? 0);
    observations.push({ readyAt, world: sample.world });
    lastObservedAt = activeTime;
    observationsTaken++;
    if (profile) profile('perception', performance.now() - perceptionStarted);
  }
  let latest: AIWorld | undefined;
  let earlier = previous.assistance?.actions, onsets = 0;
  let model = previous.session.model;
  const learningStarted = profile ? performance.now() : 0;
  while (observations.length && observations[0].readyAt <= activeTime) {
    const sample = observations.shift();
    latest = sample.world;
    if (assistance?.timing && (observations[0]?.readyAt <= activeTime || earlier !== previous.assistance?.actions)) {
      const bits = actionBits(latest, observerId, settings);
      onsets |= bits & ~(earlier ?? bits);
      earlier = bits;
    }
    // Only matured observations teach P2; clone learning is never used here.
    model = observeOpponent(model, latest.players[observerId === 1 ? 1 : 0], latest.players[observerId - 1], latest.now, parameters.learningOptions);
  }
  if (profile && latest) profile('learning', performance.now() - learningStarted);
  let memory = previous.memory;
  let learned = assistance ? previous.assistance : undefined;
  let decisionsMade = previous.decisionsMade;
  if (latest) {
    const frameStarted = profile ? performance.now() : 0;
    const forecasts = parameters.prediction > 0 ? parameters.forecasts : {
      opponent: { ...parameters.forecasts.opponent, horizonMs: 0 },
      projectiles: { ...parameters.forecasts.projectiles, horizonMs: 0 },
      environment: { ...parameters.forecasts.environment, horizonMs: 0 },
    };
    const frame = prepareAIFrame(latest, { forecasts, random: rng.next });
    const traits = resolveTraits(settings, previous.session);
    if (profile) profile('frame', performance.now() - frameStarted);
    const decisionStarted = profile ? performance.now() : 0;
    const suggestion = assistance && advise(latest, world.now, observerId, settings, model, learned, assistance, onsets);
    learned = suggestion?.state;
    const decision = decideAI(frame, latest.players[observerId - 1], model, memory, { parameters, traits, random: rng.next },
      diagnosePosition, internalProfile, suggestion?.advice);
    if (profile) profile('decision', performance.now() - decisionStarted);
    memory = decision.memory;
    if (learned?.tactic && !assistance?.shadow && memory.appliedTactic !== learned.tactic) {
      // A tactic vetoed by safety rules must not silently start on a later tick.
      learned.tactic = undefined;
    }
    if (suggestion?.sample) {
      if (suggestion.sample.choice) suggestion.sample.applied = memory.appliedTactic === suggestion.sample.choice;
      assistance!.record!(suggestion.sample);
    }
    if (suggestion && assistance!.cost) assistance!.cost(suggestion.cost, suggestion.ranTiming, suggestion.ranStrategy);
    decisionsMade++;
    const inputStarted = profile ? performance.now() : 0;
    (observerId === 1 ? playerOneInputGroups : inputGroups).forEach((group, index) => {
      const kind = (Object.keys(AI_INPUT_LABELS) as AIInputKey[])[index];
      const input = parameters.inputs[kind];
      const min = input.useCommonPrecision ? parameters.precisionMin : input.precisionMin;
      const max = input.useCommonPrecision ? parameters.precisionMax : input.precisionMax;
      const precision = (min + rng.next() * (max - min)) / 100;
      const pending = inputs.find(i => i.group === index);
      if (pending && group.every(key => pending.values[key] === decision.keys[key])) return;
      inputs = inputs.filter(i => i.group !== index);
      if (group.every(key => keys[key] === decision.keys[key])) return;
      if (precision < 1 && rng.next() >= precision) return;
      const values: Partial<KeyboardState> = {};
      group.forEach(key => { values[key] = decision.keys[key]; });
      const delayMaxMs = input.useCommonDelay ? parameters.inputDelayMaxMs : input.delayMaxMs;
      inputs.push({ group: index, readyAt: activeTime + (delayMaxMs > 0 ? rng.next() * delayMaxMs : 0), values });
    });
    inputs = flushInputs(inputs, keys, activeTime);
    if (profile) profile('input', performance.now() - inputStarted);
  }
  const result: DifficultyRuntime = {
    session: { ...previous.session, model, randomState: rng.state() }, activeTime, lastObservedAt,
    perception, observations, inputs, keys, memory, observationsTaken, decisionsMade,
  };
  if (learned) result.assistance = learned;
  return result;
}
