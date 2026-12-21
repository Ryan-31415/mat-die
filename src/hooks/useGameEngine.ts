import { useCallback,useEffect,useRef,useState } from 'react';
import { flushSync } from 'react-dom';
import { createRound,LOGIC_TICK_MS } from '@/engine/round';
import { createMatch, ROUND_RESULT_TICKS, MATCH_RESULT_TICKS,type MatchProgress,type Winner } from '@/engine/match';
import { createRealtimeClock } from '@/engine/realtime';
import { EMPTY_INPUT,type KeyboardState } from '@/engine/input';
import type { Character,GameMode,GameSettings } from '@/types/game';
import type { MapId } from '@/types/map';
import type { AISettings } from '@/types/ai';
import type { EngineRuntimeOptions } from '@/types/engineRuntime';
import type { AILearningSession } from '@/ai/difficulty/state';

interface MatchOptions {
  maxRounds: number;
  onMatchEnd: (progress: MatchProgress) => void;
  input: {
    read: (time: number) => KeyboardState;
    clear: () => void;
    subscribe: (listener: () => void) => () => void;
  };
}

export function useGameEngine(
  player1Character: Character,
  player2Character: Character,
  roundTimeLimit: number,
  onRoundEnd: (winner: Winner) => void,
  gameMode: 'single' | 'multi' = 'multi',
  overtime = false,
  roundNumber = 1,
  mapId: MapId = 'default',
  learningSessionRef?: React.MutableRefObject<AILearningSession>,
  collectDiagnostics = false,
  aiSettings?: AISettings,
  runtime?: EngineRuntimeOptions,
  matchOptions?: MatchOptions,
) {
  const [{ round, match }] = useState(() => {
    const config = {
      players: [player1Character, player2Character] as [Character, Character],
      roundTimeLimit, gameMode, overtime, roundNumber, mapId, learning: learningSessionRef?.current,
      collectDiagnostics, aiSettings, runtime: import.meta.env.MODE === 'test' && !runtime?.random ? { ...runtime, random: () => Math.random() } : runtime, seed: Math.floor(Math.random() * 2 ** 32), startTime: Date.now(),
    };
    const match = matchOptions ? createMatch({ ...config, maxRounds: matchOptions.maxRounds }) : undefined;
    return { match, round: match?.round ?? createRound(config) };
  });
  const [gameState, setGameState] = useState(round.state);
  const keysHolder = useRef<React.MutableRefObject<KeyboardState> | null>(null);
  const callbacks = useRef({ onRoundEnd, matchOptions, learningSessionRef });
  const latestOvertime = useRef(overtime);
  useEffect(() => { callbacks.current = { onRoundEnd, matchOptions, learningSessionRef }; latestOvertime.current = overtime; });
  useEffect(() => {
    if (learningSessionRef) learningSessionRef.current = gameState.aiState.learning;
  }, [gameState.aiState.learning, learningSessionRef]);
  const restartClock = useRef(true);

  const setKeysRef = useCallback((ref: React.MutableRefObject<KeyboardState>) => { keysHolder.current = ref; }, []);

  const resetRound = useCallback(() => {
    restartClock.current = true;
    setGameState(round.reset(latestOvertime.current));
  }, [round]);

  const togglePause = useCallback(() => {
    restartClock.current = true;
    callbacks.current.matchOptions?.input.clear();
    setGameState(round.setPaused(!round.state.isPaused));
  }, [round]);

  useEffect(() => {
    // Historical hook fixtures advance a fake wall clock to probe exact event boundaries.
    const now = () => import.meta.env.MODE === 'test' ? Date.now() : performance.now();
    const start = now();
    const clock = createRealtimeClock(start);
    const input = callbacks.current.matchOptions?.input;
    let previous = start;
    let shown = round.state;
    let winnerDelay = 0;
    let finalProgress: MatchProgress | null = null;
    let lastInput = EMPTY_INPUT;
    let nextTickAt = start + LOGIC_TICK_MS;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let disposed = false;
    let wakeQueued = false;

    const publish = (inputChanged = false) => {
      if (shown === round.state) return;
      shown = round.state;
      if (inputChanged) flushSync(() => setGameState(shown));
      else setGameState(shown);
    };

    const autoPause = () => {
      if (input) input.clear();
      else if (keysHolder.current) keysHolder.current.current = { ...EMPTY_INPUT };
      restartClock.current = true;
      round.setPaused(true);
      publish();
    };

    const frame = (time: number, inputPending = false) => {
      if (restartClock.current) {
        clock.reset(time);
        restartClock.current = false;
      }
      const referenceDelta = import.meta.env.MODE === 'test' ? time - previous : undefined;
      previous = time;
      const { ticks, pause, lastTickAt } = referenceDelta === undefined
        ? clock.advance(time, inputPending) : { ticks: 1, pause: false, lastTickAt: time };
      let inputChanged = false;
      if (pause) autoPause();
      if ((input || keysHolder.current) && !round.state.isPaused) {
        for (let index = 0; index < ticks; index++) {
          if (winnerDelay > 0) {
            if (--winnerDelay === 0) {
              if (finalProgress) callbacks.current.matchOptions?.onMatchEnd(finalProgress);
              else if (match) {
                input?.clear();
                match.advanceRound();
              }
              else if (round.state.roundWinner) callbacks.current.onRoundEnd(round.state.roundWinner);
            }
            continue;
          }
          if (!round.state.isRoundActive) continue;
          const behind = ticks - index - 1;
          const deadline = behind ? lastTickAt - behind * LOGIC_TICK_MS : time;
          const keys = input?.read(deadline) ?? keysHolder.current?.current ?? EMPTY_INPUT;
          if (referenceDelta === undefined) {
            inputChanged ||= keys !== lastInput;
            lastInput = keys;
          }
          if (match) {
            const events = match.step(keys);
            if (events.length) {
              finalProgress = match.progress.matchWinner === null ? null : match.progress;
              winnerDelay = finalProgress ? MATCH_RESULT_TICKS : ROUND_RESULT_TICKS;
            }
          } else {
            if (round.step(keys, referenceDelta).roundWinner !== null) winnerDelay = MATCH_RESULT_TICKS;
          }
        }
      }
      publish(inputChanged);
      return lastTickAt + LOGIC_TICK_MS;
    };

    const visibility = () => { if (document.hidden) autoPause(); };
    document.addEventListener('visibilitychange', visibility);
    let interval: ReturnType<typeof setInterval> | undefined;
    let unsubscribe: (() => void) | undefined;
    restartClock.current = false;
    if (import.meta.env.MODE === 'test') interval = setInterval(() => frame(now()), LOGIC_TICK_MS);
    else {
      const schedule = (deadline: number) => {
        if (disposed) return;
        nextTickAt = deadline;
        timeout = setTimeout(() => schedule(frame(now())), Math.max(1, Math.ceil(deadline - now())));
      };
      unsubscribe = input?.subscribe(() => {
        if (wakeQueued || round.state.isPaused || !round.state.isRoundActive) return;
        wakeQueued = true;
        queueMicrotask(() => {
          wakeQueued = false;
          if (disposed || document.hidden || restartClock.current || round.state.isPaused || !round.state.isRoundActive) return;
          const time = now();
          if (time < nextTickAt - LOGIC_TICK_MS) return;
          clearTimeout(timeout);
          schedule(frame(time, true));
        });
      });
      schedule(nextTickAt);
      visibility();
    }

    return () => {
      disposed = true;
      unsubscribe?.();
      document.removeEventListener('visibilitychange', visibility);
      if (interval !== undefined) clearInterval(interval);
      if (timeout !== undefined) clearTimeout(timeout);
    };
  }, [round, match]);

  return { gameState, setKeysRef, resetRound, togglePause, matchProgress: match?.progress };
}

interface GameMatchOptions {
  players: [Character, Character];
  settings: Pick<GameSettings, 'roundTimeLimit'> & { maxRounds: number; ai?: AISettings };
  gameMode: GameMode;
  mapId: MapId;
  learningSessionRef?: React.MutableRefObject<AILearningSession>;
  input: MatchOptions['input'];
  onMatchEnd: MatchOptions['onMatchEnd'];
}

const ignoreRoundEnd = () => {};

export function useGameMatch({
  players: [player1, player2], settings, gameMode, mapId, learningSessionRef, input, onMatchEnd,
}: GameMatchOptions) {
  const engine = useGameEngine(player1, player2, settings.roundTimeLimit, ignoreRoundEnd,
    gameMode, false, 1, mapId, learningSessionRef, false, settings.ai, undefined,
    { maxRounds: settings.maxRounds, onMatchEnd, input });
  return { ...engine, matchProgress: engine.matchProgress! };
}
