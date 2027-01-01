import { useCallback, useEffect, useRef, useState } from 'react';
import { LOGIC_TICK_MS, type GameEngineState } from '@/engine/round';
import { ROUND_RESULT_TICKS } from '@/engine/match';
import { createPlaybackRound, type PlaybackPoints, type PlaybackFile } from '@/engine/spectate/playback';

export function useReplayPlayback(onEnd: (round: number, tick: number) => boolean) {
  const onEndRef = useRef(onEnd);
  onEndRef.current = onEnd;
  const [file, setFile] = useState<PlaybackFile | null>(null);
  const [error, setError] = useState('');
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [actualSpeed, setActualSpeed] = useState(0);
  const [index, setIndex] = useState(0);
  const [tick, setTick] = useState(0);
  const [state, setState] = useState<GameEngineState | null>(null);
  const [seeking, setSeeking] = useState(false);
  const [seekTarget, setSeekTarget] = useState<number | null>(null);
  const ref = useRef<ReturnType<typeof createPlaybackRound> | null>(null);
  const cache = useRef<{ round?: PlaybackFile['rounds'][number]; points: PlaybackPoints }>({ points: new Map() });
  const indexRef = useRef(0);
  const delayRef = useRef(0);
  const seekFrame = useRef(0);
  const seekGeneration = useRef(0);
  const [generation, setGeneration] = useState(0);
  const publish = useCallback(() => { if (ref.current) { setState(ref.current.state); setTick(ref.current.tick); } }, []);
  const selectRound = useCallback((nextFile: PlaybackFile, nextIndex: number) => {
    cache.current = { round: nextFile.rounds[nextIndex], points: new Map() };
    ref.current = createPlaybackRound(nextFile, nextIndex, cache.current.points);
    indexRef.current = nextIndex;
    delayRef.current = 0;
    setIndex(nextIndex);
    publish();
  }, [publish]);
  const cancelSeek = useCallback(() => { seekGeneration.current++; cancelAnimationFrame(seekFrame.current); setSeeking(false); setSeekTarget(null); }, []);
  useEffect(() => () => { seekGeneration.current++; cancelAnimationFrame(seekFrame.current); }, []);

  const step = useCallback(() => {
    if (!file || !ref.current) return false;
    const game = ref.current;
    try {
      if (!game.ended) game.step();
      else if (indexRef.current + 1 < file.rounds.length) {
        if (++delayRef.current >= ROUND_RESULT_TICKS) selectRound(file, indexRef.current + 1);
      }
      if (game.ended && !game.verify()) {
        setError('기록된 경기 결과와 재생 결과가 일치하지 않습니다.');
        return false;
      }
      return !(ref.current.ended && indexRef.current === file.rounds.length - 1);
    } catch (cause) { setError(cause instanceof Error ? cause.message : '재생에 실패했습니다.'); return false; }
  }, [file, selectRound]);

  useEffect(() => {
    if (!playing || !file || seeking) return;
    let last = performance.now(), carry = 0, raf = 0;
    let sampleStart = last, sampleTicks = 0;
    setActualSpeed(0);
    const frame = (now: number) => {
      const elapsed = Math.max(0, now - last);
      last = now;
      if (elapsed >= 250 || document.hidden) { setPlaying(false); return; }
      carry = Math.min(carry + elapsed * speed, 32 * LOGIC_TICK_MS);
      let active = true;
      while (carry + 1e-7 >= LOGIC_TICK_MS && active) {
        carry -= LOGIC_TICK_MS;
        const before = ref.current?.tick;
        active = step();
        if (ref.current?.tick !== before && ref.current?.tick !== 0) sampleTicks++;
      }
      if (now - sampleStart >= 500) {
        setActualSpeed(sampleTicks * LOGIC_TICK_MS / (now - sampleStart));
        sampleStart = now;
        sampleTicks = 0;
      }
      publish();
      if (active) raf = requestAnimationFrame(frame);
      else {
        setPlaying(false);
        if (ref.current?.ended && indexRef.current === file.rounds.length - 1 && ref.current.verify()) onEndRef.current(indexRef.current, ref.current.tick);
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed, file, generation, step, publish, seeking]);

  const seek = (target: number, nextFile = file, nextIndex = index) => {
    if (!nextFile) return;
    setPlaying(false);
    cancelSeek();
    setError('');
    setSeekTarget(target);
    const request = seekGeneration.current;
    const round = nextFile.rounds[nextIndex];
    if (cache.current.round !== round) cache.current = { round, points: new Map() };
    const game = createPlaybackRound(nextFile, nextIndex, cache.current.points, target);
    setSeeking(true);
    const chunk = () => {
      if (request !== seekGeneration.current) return;
      try {
        const end = Math.min(target, game.tick + 120);
        const started = performance.now();
        while (game.tick < end && !game.ended && performance.now() - started < 4) game.step();
        if (game.tick < target && !game.ended) seekFrame.current = requestAnimationFrame(chunk);
        else {
          if (game.tick !== target || (game.ended && !game.verify())) {
            setPlaying(false);
            setSeeking(false);
            setSeekTarget(null);
            setError('기록된 경기 결과와 재생 결과가 일치하지 않습니다.');
            return;
          }
          ref.current = game;
          indexRef.current = nextIndex;
          delayRef.current = 0;
          setFile(nextFile);
          setIndex(nextIndex);
          publish();
          setSeeking(false);
          setSeekTarget(null);
        }
      } catch (cause) {
        setPlaying(false);
        setSeeking(false);
        setSeekTarget(null);
        setError(cause instanceof Error ? cause.message : '탐색에 실패했습니다.');
      }
    };
    chunk();
  };
  const open = (next: PlaybackFile, round = 0, target = 0) => {
    setPlaying(false);
    setError('');
    setGeneration(n => n + 1);
    seek(target, next, round);
  };
  const extend = (next: PlaybackFile, round: number, target: number) => {
    open(next, round, target);
    setPlaying(true);
  };
  const close = () => { cache.current = { points: new Map() }; ref.current = null; cancelSeek(); setPlaying(false); setFile(null); setState(null); };
  const chooseRound = (round: number) => { if (file) seek(0, file, round); };
  const toggle = () => {
    if (!file || seeking) return;
    if (ref.current?.ended && index === file.rounds.length - 1) {
      if (onEndRef.current(indexRef.current, ref.current.tick)) return;
      selectRound(file, 0);
    }
    setPlaying(v => !v);
  };
  const stepBack = () => {
    if (!file || playing || seeking) return;
    if (tick > 0) seek(tick - 1);
    else if (index > 0) seek(file.rounds[index - 1].ticks, file, index - 1);
  };
  const stepForward = () => {
    if (!file || playing || seeking) return;
    if (tick === file.rounds[index].ticks && index + 1 < file.rounds.length) seek(0, file, index + 1);
    else { step(); publish(); }
  };
  return { file, error, playing, speed, setSpeed, actualSpeed: playing && !seeking ? actualSpeed : 0, index, tick, state, seeking, seekTarget, open, extend, close, seek, chooseRound, toggle, stepBack, step: stepForward, restart: () => { if (file) seek(0, file, 0); } };
}
