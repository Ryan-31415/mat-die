import {
AI_TRAIT_LABELS,
AI_INPUT_LABELS,
NEUTRAL_AI_TRAITS,
type AISettings,
type AITraits,
type AITrait,
type AIInputKey,
} from '@/types/ai';
import type { DecisionTrace } from '@/ai/decision/trace';
import type { KeyboardState } from '@/engine/input';
import { decideAI,emptyAIKeys,type PositionDecision,type AIInternalTimingObserver } from '@/ai/decision/controller';
import type { OpponentForecast } from '@/ai/prediction/opponentForecast';
import { observeBehavior, rememberPositionForecast } from '@/ai/prediction/opponentBehavior';
import { createOpponentModel,observeOpponent,resetObservation,type OpponentModel } from '@/ai/difficulty/learning';
import { createPerceptionMemory,perceiveWorld,type PerceptionMemory } from '@/ai/observation/perception';
import { gaussian,seededRandom } from '@/ai/difficulty/random';
import type { AIMemory } from '@/ai/difficulty/state';
import { prepareAIFrame,type AIFrame,type AIWorld } from '@/ai/observation/world';
import { confirmFailureInput } from '@/ai/stagnation/failure';
import { movementKeys, confirmStagnationInput } from '@/ai/stagnation/tracker';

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
const inputKinds = Object.keys(AI_INPUT_LABELS) as AIInputKey[];

function flushInputs(inputs: PendingInput[], keys: KeyboardState, now: number, trace?: DecisionTrace) {
  const remaining: PendingInput[] = [];
  for (const input of inputs) {
    if (input.readyAt <= now) {
      trace?.('input', { group: inputKinds[input.group], result: 'applied', readyAt: input.readyAt, values: { ...input.values } });
      Object.assign(keys, input.values);
    }
    else remaining.push(input);
  }
  return remaining;
}

/** Pure transition. Every random draw and queue update is local to the returned state. */
export function stepDifficulty(world: AIWorld, settings: AISettings, previous: DifficultyRuntime, observerId: 1 | 2 = 2,
  diagnosePosition?: (decision: PositionDecision) => void, profile?: AITimingObserver, internalProfile?: AIInternalTimingObserver, trace?: DecisionTrace,
  capture?: (replay: () => { decision: ReturnType<typeof decideAI>; randomState: number }, expected: { decision: ReturnType<typeof decideAI>; randomState: number }, frame: AIFrame) => void): DifficultyRuntime {
  const parameters = settings.parameters;
  const activeTime = previous.activeTime + Math.max(0, world.deltaTime);
  const rng = seededRandom(previous.session.randomState);
  const keys = { ...previous.keys };
  let inputs = flushInputs(previous.inputs, keys, activeTime, trace);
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
    trace?.('observation', { stage: 'sampled', observedAt: sample.world.now, readyAt });
    lastObservedAt = activeTime;
    observationsTaken++;
    if (profile) profile('perception', performance.now() - perceptionStarted);
  }
  let latest: AIWorld | undefined;
  let observationAge = 0;
  const forecastEnabled = (settings.opponentForecast === true || settings.futureTactics === true) && parameters.learning > 0 && parameters.prediction > 0 &&
    parameters.forecasts.opponent.horizonMs > 0;
  let model = previous.session.model;
  if (!forecastEnabled && model.behavior) model = { ...model, behavior: undefined, observationAge: undefined };
  const learningStarted = profile ? performance.now() : 0;
  while (observations.length && observations[0].readyAt <= activeTime) {
    const sample = observations.shift();
    latest = sample.world;
    observationAge = Math.max(0, world.now - latest.now);
    trace?.('observation', { stage: 'matured', observedAt: latest.now, readyAt: sample.readyAt });
    // Only matured observations teach P2; clone learning is never used here.
    model = observeOpponent(model, latest.players[observerId === 1 ? 1 : 0], latest.players[observerId - 1], latest.now, parameters.learningOptions);
    if (forecastEnabled) {
      model = { ...model, observationAge, behavior: observeBehavior(model.behavior, latest,
        latest.players[observerId - 1], latest.players[observerId === 1 ? 1 : 0], parameters.learningOptions) };
    }
  }
  if (profile && latest) profile('learning', performance.now() - learningStarted);
  let memory = previous.memory;
  let decisionsMade = previous.decisionsMade;
  if (latest) {
    const frameStarted = profile ? performance.now() : 0;
    const forecasts = parameters.prediction > 0 ? parameters.forecasts : {
      opponent: { ...parameters.forecasts.opponent, horizonMs: 0 },
      projectiles: { ...parameters.forecasts.projectiles, horizonMs: 0 },
      environment: { ...parameters.forecasts.environment, horizonMs: 0 },
    };
    const seed = capture ? rng.state() : 0;
    const frame = prepareAIFrame(latest, { forecasts, random: rng.next });
    const traits = resolveTraits(settings, previous.session);
    if (profile) profile('frame', performance.now() - frameStarted);
    const decisionStarted = profile ? performance.now() : 0;
    const policy = { parameters, traits, futureTactics: settings.futureTactics, tacticalFailure: settings.tacticalFailure, stagnationEnabled: settings.stagnationEnabled };
    let forecast: OpponentForecast | undefined;
    const decision = decideAI(frame, latest.players[observerId - 1], model, memory, {
      ...policy, random: rng.next, randomPreview: () => seededRandom(rng.state()).next,
    }, diagnosePosition, internalProfile, trace, value => { forecast = value; });
    if (capture) {
      const observed = latest, prior = memory, learned = model;
      capture(() => {
        const replay = seededRandom(seed);
        const decision = decideAI(prepareAIFrame(observed, { forecasts, random: replay.next }), observed.players[observerId - 1],
          learned, prior, { ...policy, random: replay.next, randomPreview: () => seededRandom(replay.state()).next });
        return { decision, randomState: replay.state() };
      }, { decision, randomState: rng.state() }, frame);
    }
    if (model.behavior && forecast) {
      const validationStarted = internalProfile ? performance.now() : 0;
      const issued = forecast;
      const behavior = rememberPositionForecast(model.behavior, latest.now, issued.horizonMs,
        parameters.learningOptions.sampleIntervalMs, ms => issued.at(ms).representative);
      if (behavior !== model.behavior) model = { ...model, behavior };
      if (internalProfile) internalProfile('opponentForecast', performance.now() - validationStarted);
    }
    if (profile) profile('decision', performance.now() - decisionStarted);
    memory = decision.memory;
    decisionsMade++;
    const inputStarted = profile ? performance.now() : 0;
    (observerId === 1 ? playerOneInputGroups : inputGroups).forEach((group, index) => {
      const kind = inputKinds[index];
      const input = parameters.inputs[kind];
      const min = input.useCommonPrecision ? parameters.precisionMin : input.precisionMin;
      const max = input.useCommonPrecision ? parameters.precisionMax : input.precisionMax;
      const precision = (min + rng.next() * (max - min)) / 100;
      const pending = inputs.find(i => i.group === index);
      if (pending && group.every(key => pending.values[key] === decision.keys[key])) {
        trace?.('input', { group: kind, result: 'pending-retained', readyAt: pending.readyAt });
        return;
      }
      if (pending) trace?.('input', { group: kind, result: 'replaced', readyAt: pending.readyAt });
      inputs = inputs.filter(i => i.group !== index);
      if (group.every(key => keys[key] === decision.keys[key])) {
        trace?.('input', { group: kind, result: 'unchanged' });
        return;
      }
      if (precision < 1 && rng.next() >= precision) {
        trace?.('input', { group: kind, result: 'omitted', precision });
        return;
      }
      const values: Partial<KeyboardState> = {};
      group.forEach(key => { values[key] = decision.keys[key]; });
      const delayMaxMs = input.useCommonDelay ? parameters.inputDelayMaxMs : input.delayMaxMs;
      const readyAt = activeTime + (delayMaxMs > 0 ? rng.next() * delayMaxMs : 0);
      inputs.push({ group: index, readyAt, values });
      trace?.('input', { group: kind, result: 'queued', readyAt, values: { ...values } });
    });
    inputs = flushInputs(inputs, keys, activeTime, trace);
    if (profile) profile('input', performance.now() - inputStarted);
  }
  if (memory?.tacticalFailure?.trial) {
    const state = memory.tacticalFailure;
    const confirmed = confirmFailureInput(state, movementKeys(keys, observerId), world.now, observerId === 1 ? keys.f : keys.shift);
    if (confirmed !== state) {
      memory = { ...memory, tacticalFailure: confirmed };
      trace?.('input', { stage: 'tactical-failure', result: 'applied', now: world.now, kind: confirmed.trial?.kind });
    }
  }
  if (memory?.stagnation?.pendingAttempt) {
    const confirmed = confirmStagnationInput(memory.stagnation, keys, observerId, world.now);
    if (confirmed !== memory.stagnation) memory = { ...memory, stagnation: confirmed };
  }
  return {
    session: { ...previous.session, model, randomState: rng.state() }, activeTime, lastObservedAt,
    perception, observations, inputs, keys, memory, observationsTaken, decisionsMade,
  };
}
