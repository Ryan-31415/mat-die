import { act, cleanup, renderHook } from '@testing-library/react';
import { vi } from 'vitest';
import { loadAPI } from '../stage5/runner';
import { createStage5Collector } from '../stage5/collector';
import { digest } from '../stage5/lossless';
import type { Condition } from '../stage5/protocol';
import type { EngineRuntimeOptions } from '@/types/engineRuntime';
import { confirmRoundEnd } from './completion';

export type Terminal = 'evaluated-win' | 'evaluated-loss' | 'draw' | 'timeout-win' | 'timeout-draw' | 'clone-death';
/** Synthetic engine adapter: never starts a natural 60-second match. No tactic/engine source transform. */
export function runFixture(condition: Condition, tap: boolean, terminal?: Terminal, frames = 80) {
  if (!terminal && (!Number.isInteger(frames) || frames < 25 || frames > 160)) throw Error('Incomplete transition cap: 25..160');
  const engine = loadAPI('A'), evaluated = loadAPI(condition.policy), opponent = loadAPI('A');
  const apis = [...new Set([engine, evaluated, opponent])];
  vi.useFakeTimers(); vi.setSystemTime(1000000);
  vi.spyOn(Math, 'random').mockReturnValue(.5);
  let clock = 1000000;
  const trace = createStage5Collector(condition.side), commands: unknown[] = [], draws: unknown[] = [];
  const roles = [1, 2].map(side => ({ side, policy: side === condition.side ? condition.policy : 'A' }));
  for (const api of apis) api.setStage5Sink(tap ? event => trace.record(event, clock, api === engine ? 'engine/A' : 'candidate') : undefined);
  const settings = engine.createAISettings('perfect'), seed = engine.evaluationSeed(condition.seed, condition.character, condition.enemy, condition.map, 'perfect');
  const controllers: NonNullable<EngineRuntimeOptions['controllers']> = {}, cloneControllers: NonNullable<EngineRuntimeOptions['cloneControllers']> = {};
  for (const side of [1, 2] as const) {
    const api = side === condition.side ? evaluated : opponent;
    controllers[side] = { initial: () => api.createDifficultyRuntime(api.createDifficultySession((seed ^ (side === condition.side ? 0x51aa0123 : 0x7beed211)) >>> 0)),
      reset: previous => api.createDifficultyRuntime(previous.session),
      step(world, previous) {
        const state = api.stepDifficulty(world, settings, previous, side, tap ? decision => {
          if ('hackerSwap' in decision && Reflect.get(decision, 'hackerSwap')) trace.record({ kind: 'hacker-choice',
            payload: { actorSide: side, now: world.now, decision: Reflect.get(decision, 'hackerSwap') } }, clock, 'controller/' + side);
        } : undefined);
        commands.push(structuredClone({ side, keys: state.keys, state })); return { keys: state.keys, state };
      } };
    cloneControllers[side] = api.evaluationCloneController(api, side);
  }
  const random = engine.deterministicEngineRandom(condition.seed)!;
  const runtime: EngineRuntimeOptions = { controllers, cloneControllers, random: (...args) => {
    const result = random(...args); draws.push({ args, result }); return result;
  } };
  const onEnd = vi.fn(), character1 = condition.side === 1 ? condition.character : condition.enemy,
    character2 = condition.side === 2 ? condition.character : condition.enemy;
  let hook: ReturnType<typeof renderHook<ReturnType<typeof engine.useGameEngine>, unknown>> | undefined;
  try {
    hook = renderHook(() => engine.useGameEngine(engine.CHARACTERS[character1], engine.CHARACTERS[character2],
      60, onEnd, 'multi', false, 1, condition.map, undefined, true, undefined, runtime));
    const game = hook;
    const state = game.result.current.gameState, self = state.players[condition.side - 1], other = state.players[condition.side === 1 ? 1 : 0];
    if (terminal) {
      // The deliberately forced positions/health are not claimed reachable gameplay.
      for (const p of state.players) Object.assign(p, { x: p.id === 1 ? 80 : 1080, y: 440, health: 100,
        mana: 0, attackCooldownRemaining: 99999, skillCooldownRemaining: 99999, ultimateCooldownRemaining: 99999 });
      if (terminal === 'evaluated-win') other.health = 0;
      if (terminal === 'evaluated-loss') self.health = 0;
      if (terminal === 'draw') { self.health = 0; other.health = 0; }
      if (terminal === 'timeout-win') { self.health = 90; other.health = 50; }
      if (terminal === 'clone-death') state.clones.push({ ...structuredClone(other), isClone: true, health: 0,
        createdAt: clock, aiControllerId: 'synthetic-dead-clone' });
      if (terminal.startsWith('timeout')) {
        // Advance simulated wall clock only; exactly one engine callback evaluates timeout.
        // With no keys ref yet, this priming callback updates lastTickRef only.
        // The following real game callback therefore has deltaTime=16, not 60000.
        vi.setSystemTime(1059968); clock = 1059968;
        act(() => { vi.advanceTimersByTime(16); }); clock += 16;
      }
    } else if (condition.policy !== 'A') {
      Object.assign(self, { x: 500, y: 440, mana: 60, facingRight: true, isGrounded: true,
        lastGroundedTime: clock, attackCooldownRemaining: 5000 });
      Object.assign(other, { x: 250, y: 440, mana: 0, rootDuration: 5000, attackCooldownRemaining: 5000,
        isGrounded: true, lastGroundedTime: clock });
      if (condition.policy === 'S') {
        self.isChargingSkill = true; self.skillChargeStartTime = clock - 1600;
        other.rootDuration = 0; other.character = engine.CHARACTERS.archer;
      } else {
        self.mana = 0; self.attackCooldownRemaining = 0; self.facingRight = false;
        state.hazardZones.push(engine.createHazardZone('packet-block-zone', condition.side, 400, 300, 0, 5000));
      }
    }
    act(() => game.result.current.setKeysRef({ current: engine.emptyAIKeys() }));
    const initialHash = digest(structuredClone(state));
    for (let i = 0; i < (terminal ? 1 : frames); i++) {
      clock += 16; act(() => { vi.advanceTimersByTime(16); });
      if (!terminal && !game.result.current.gameState.isRoundActive) throw Error('Incomplete fixture unexpectedly completed a round');
    }
    const terminalState = structuredClone(game.result.current.gameState);
    if (terminal && terminal !== 'clone-death') {
      if (terminalState.isRoundActive || !terminalState.roundWinner) throw Error('No engine terminal state');
      confirmRoundEnd(terminalState.roundWinner, () => onEnd.mock.calls,
        ms => { clock += ms; act(() => { vi.advanceTimersByTime(ms); }); });
    } else if (onEnd.mock.calls.length) throw Error('Incomplete/clone-only fixture fired terminal callback');
    const final = structuredClone(game.result.current.gameState);
    return { synthetic: true, officialEvaluation: false, condition, roles, terminal, initialHash,
      final, finalHash: digest(final), terminalHash: digest(terminalState), commandsHash: digest(commands), commands,
      drawsHash: digest(draws), draws, callbackCount: onEnd.mock.calls.length, callbackWinner: onEnd.mock.calls[0]?.[0],
      events: trace.events, observed: trace.summary(), actualCallbacks: terminal ? 1 : frames,
      clockPrimingCallbacks: terminal?.startsWith('timeout') ? 1 : 0 };
  } finally {
    hook?.unmount(); cleanup(); apis.forEach(api => api.setStage5Sink(undefined)); vi.clearAllTimers(); vi.useRealTimers(); vi.restoreAllMocks();
  }
}
