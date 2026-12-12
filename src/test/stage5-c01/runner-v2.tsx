import { act, cleanup, renderHook } from '@testing-library/react';
import { vi } from 'vitest';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import type { useGameEngine } from '@/hooks/useGameEngine';
import type * as difficulty from '@/hooks/ai/difficulty';
import type * as learning from '@/hooks/ai/learning';
import type * as controller from '@/hooks/ai/controller';
import type * as world from '@/hooks/ai/world';
import type * as evaluation from '@/test/aiEvaluation';
import type * as game from '@/types/game';
import type * as ai from '@/types/ai';
import type * as projectile from '@/types/projectile';
import type { EngineRuntimeOptions, EngineRandomStream } from '@/types/engineRuntime';
import type { Stage5Event } from '../stage5/observer';
import { createStage5Collector } from '../stage5/collector';
import { digest } from '../stage5/lossless';
import type { Condition } from '../stage5/protocol';
import { requirePanelApproval, score } from '../stage5/protocol';
import { officialGate, verifyFrozen } from './integrity.mjs';
import { confirmRoundEnd } from './completion';

interface API {
  useGameEngine: typeof useGameEngine; CHARACTERS: typeof game.CHARACTERS;
  createInitialPlayer: typeof game.createInitialPlayer; createAISettings: typeof ai.createAISettings;
  stepDifficulty: typeof difficulty.stepDifficulty; createDifficultyRuntime: typeof difficulty.createDifficultyRuntime;
  createDifficultySession: typeof difficulty.createDifficultySession; createOpponentModel: typeof learning.createOpponentModel;
  observeOpponent: typeof learning.observeOpponent; resetObservation: typeof learning.resetObservation;
  decideAI: typeof controller.decideAI; prepareAIFrame: typeof world.prepareAIFrame;
  deterministicEngineRandom: typeof evaluation.deterministicEngineRandom; evaluationSeed: typeof evaluation.evaluationSeed;
  evaluationCloneController: typeof evaluation.evaluationCloneController; emptyAIKeys: typeof controller.emptyAIKeys;
  createHazardZone: typeof projectile.createHazardZone;
  setStage5Sink: (sink?: (event: Stage5Event) => void) => void;
}
function assertAPI(value: unknown): asserts value is API {
  if (!value || typeof value !== 'object') throw Error('Missing API');
  for (const name of ['useGameEngine', 'createInitialPlayer', 'createAISettings', 'stepDifficulty', 'createDifficultyRuntime',
    'createDifficultySession', 'createOpponentModel', 'observeOpponent', 'resetObservation', 'decideAI', 'prepareAIFrame', 'deterministicEngineRandom',
    'evaluationSeed', 'evaluationCloneController', 'emptyAIKeys', 'createHazardZone', 'setStage5Sink'])
    if (typeof Reflect.get(value, name) !== 'function') throw Error('Missing API: ' + name);
  if (!Reflect.get(value, 'CHARACTERS')) throw Error('Missing character table');
}
export function loadAPI(policy: 'A' | 'S' | 'H', pristine = false): API {
  const freeze = JSON.parse(readFileSync('docs/stage5-c0/freeze.json', 'utf8'));
  const artifact: unknown = freeze.bundles[policy + (pristine ? '-pristine' : '')];
  if (!artifact || typeof artifact !== 'object') throw Error('Missing frozen bundle');
  const path: unknown = Reflect.get(artifact, 'path'), hash: unknown = Reflect.get(artifact, 'sha256');
  if (typeof path !== 'string' || typeof hash !== 'string') throw Error('Invalid bundle metadata');
  if (createHash('sha256').update(readFileSync(path)).digest('hex') !== hash) throw Error('Bundle changed');
  const value: unknown = createRequire(import.meta.url)(resolve(path)); assertAPI(value); return value;
}
export type Scene = 'initial' | 'scientist-release' | 'scientist-overcharge' | 'hacker-swap' | 'hacker-blocker';

/** Hard-capped diagnostics only: never completes a round or writes game/checkpoint rows. */
export function runShortTransition(condition: Condition, mode: 'pristine' | 'off' | 'on', scene: Scene = 'initial', steps = 8,
  aiSeedOffset = 0) {
  if (!Number.isInteger(steps) || steps < 1 || steps > 24) throw Error('Short transition cap is 24 callbacks');
  return runTransition(condition, mode, scene, steps, aiSeedOffset);
}
export interface ExecutionApproval { panel: 'development' | 'holdout'; reference: string;
  cpuGatePassed: boolean; explicitStage5Exception: boolean }
/** Prepared for a later explicitly approved run. Never called by preparation tests. */
export function runApprovedMatch(condition: Condition, approval: ExecutionApproval, checkBudget: () => void) {
  officialGate(approval, verifyFrozen()); // Remains blocked by frozen executionApproval:null.
  requirePanelApproval(approval.cpuGatePassed, approval.explicitStage5Exception,
    approval.panel === condition.panel && approval.reference.trim().length > 0);
  const result = runTransition(condition, 'on', 'initial', 3752, 0, checkBudget);
  const winner = result.final.roundWinner;
  if (result.completedGames !== 1 || (winner !== 1 && winner !== 2 && winner !== 'draw')) throw Error('Incomplete match');
  return { ...result, winner, score: score(winner, condition.side) };
}
function runTransition(condition: Condition, mode: 'pristine' | 'off' | 'on', scene: Scene, steps: number,
  aiSeedOffset: number, checkBudget?: () => void) {
  const pristine = mode === 'pristine', engine = loadAPI('A', pristine), selected = loadAPI(condition.policy, pristine), opponent = loadAPI('A', pristine);
  const apis = [...new Set([engine, selected, opponent])]; apis.forEach(api => api.setStage5Sink(undefined));
  vi.useFakeTimers(); vi.setSystemTime(1000000);
  const initialRandom = vi.spyOn(Math, 'random').mockReturnValue(.5);
  const collector = createStage5Collector(condition.side), inputs: unknown[] = [], draws: { stream: EngineRandomStream; scope: string; now: number; index: number; value: number }[] = [];
  let clock = 1000000;
  if (mode === 'on') for (const api of apis) api.setStage5Sink(event => collector.record(event, clock, api === engine ? 'engine/A' : 'selected/' + condition.policy));
  const roleSeed = engine.evaluationSeed(condition.seed, condition.character, condition.enemy, condition.map, 'perfect');
  const settings = engine.createAISettings('perfect');
  const spec = JSON.parse(readFileSync('docs/stage5-c0/spec.json', 'utf8'));
  if (digest(settings) !== digest(spec.settings)) throw Error('Difficulty snapshot changed');
  if (scene !== 'initial') for (const trait of Object.values(settings.traits)) { trait.automatic = false; trait.value = 1; }
  const side = condition.side, other = side === 1 ? 2 : 1;
  const controllers: NonNullable<EngineRuntimeOptions['controllers']> = {};
  const cloneControllers: NonNullable<EngineRuntimeOptions['cloneControllers']> = {};
  for (const actorSide of [1, 2] as const) {
    const api = actorSide === side ? selected : opponent;
    const seed = (roleSeed ^ (actorSide === side ? 0x51aa0123 : 0x7beed211) ^ aiSeedOffset) >>> 0;
    controllers[actorSide] = {
      initial: () => api.createDifficultyRuntime(api.createDifficultySession(seed)),
      reset: previous => api.createDifficultyRuntime(previous.session),
      step(actualWorld, previous) {
        const state = api.stepDifficulty(actualWorld, settings, previous, actorSide, mode === 'on' ? decision => {
          if ('hackerSwap' in decision && Reflect.get(decision, 'hackerSwap')) collector.record({ kind: 'hacker-choice',
            payload: { actorSide, now: actualWorld.now, decision: Reflect.get(decision, 'hackerSwap') } }, clock, 'controller/' + actorSide);
        } : undefined);
        inputs.push(structuredClone(checkBudget
          ? { now: actualWorld.now, actorSide, policy: actorSide === side ? condition.policy : 'A', keys: state.keys,
            randomState: state.session.randomState, decisionsMade: state.decisionsMade }
          : { now: actualWorld.now, actorSide, policy: actorSide === side ? condition.policy : 'A',
            initialWorld: actualWorld, previous, keys: state.keys, state }));
        return { keys: state.keys, state };
      },
    };
    cloneControllers[actorSide] = api.evaluationCloneController(api, actorSide);
  }
  const random = engine.deterministicEngineRandom(condition.seed)!;
  const runtime: EngineRuntimeOptions = { controllers, cloneControllers, random: (stream, scope, now, index) => {
    const value = random(stream, scope, now, index); draws.push({ stream, scope, now, index, value }); return value;
  } };
  const onEnd = vi.fn();
  const first = side === 1 ? condition.character : condition.enemy, second = side === 2 ? condition.character : condition.enemy;
  let hook: ReturnType<typeof renderHook<ReturnType<typeof engine.useGameEngine>, unknown>> | undefined;
  try {
    hook = renderHook(() => engine.useGameEngine(engine.CHARACTERS[first], engine.CHARACTERS[second],
      60, onEnd, 'multi', false, 1, condition.map, undefined, true, undefined, runtime));
    if (scene !== 'initial') {
      const state = hook.result.current.gameState, self = state.players[side - 1], enemy = state.players[other - 1];
      Object.assign(self, { x: 500, y: 440, mana: 60, facingRight: true, isGrounded: true, lastGroundedTime: clock, attackCooldownRemaining: 5000 });
      Object.assign(enemy, { x: 250, y: 440, mana: 0, rootDuration: 5000, attackCooldownRemaining: 5000,
        isGrounded: true, lastGroundedTime: clock });
      if (scene.startsWith('scientist')) {
        Object.assign(self, { isChargingSkill: true, skillChargeStartTime: clock - (scene === 'scientist-overcharge' ? 3501 : 1600) });
        enemy.rootDuration = 0;
        enemy.character = engine.CHARACTERS.archer; // Diagnostic reproduction only, not an evaluation condition.
      }
      else {
        self.attackCooldownRemaining = 0; self.facingRight = false; self.mana = 0;
        state.hazardZones.push(engine.createHazardZone('packet-block-zone', side, 400, 300, 0, 5000));
        if (scene === 'hacker-blocker') state.vineShields.push({ id: 'preflight-vine', x: 380, y: 400, width: 30, height: 80, hp: 100, createdAt: clock, duration: 5000 });
      }
    }
    const initial = structuredClone(hook.result.current.gameState), initialHash = digest(initial);
    act(() => hook.result.current.setKeysRef({ current: engine.emptyAIKeys() }));
    for (let step = 0; step < steps; step++) {
      checkBudget?.();
      clock = 1000000 + (step + 1) * 16;
      act(() => { vi.advanceTimersByTime(16); });
      if (!hook.result.current.gameState.isRoundActive || hook.result.current.gameState.roundWinner || onEnd.mock.calls.length) {
        if (checkBudget) break;
        throw Error('A short transition reached a completed round; not an authorized game');
      }
    }
    const winner = hook.result.current.gameState.roundWinner;
    if (checkBudget && winner) confirmRoundEnd(winner, () => onEnd.mock.calls,
      ms => { checkBudget(); clock += ms; act(() => { vi.advanceTimersByTime(ms); }); });
    const final = structuredClone(hook.result.current.gameState);
    return { condition, scene, initial, initialHash, final, finalHash: digest(final), inputs,
      inputHash: digest(inputs), draws, drawHash: digest(draws), fixtureMathRandomCalls: initialRandom.mock.calls.length,
      observed: collector.summary(), events: collector.events, completedGames: final.roundWinner ? 1 : 0,
      callbackCount: onEnd.mock.calls.length, callbackWinner: onEnd.mock.calls[0]?.[0] };
  } finally {
    hook?.unmount(); cleanup(); apis.forEach(api => api.setStage5Sink(undefined)); vi.clearAllTimers(); vi.useRealTimers(); vi.restoreAllMocks();
  }
}
