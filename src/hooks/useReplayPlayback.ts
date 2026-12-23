import { useCallback, useEffect, useRef, useState } from 'react';
import { LOGIC_TICK_MS, type GameEngineState } from '@/engine/round';
import { ROUND_RESULT_TICKS } from '@/engine/match';
import { createPlaybackRound, type PlaybackFile } from '@/engine/spectate/playback';

export function useReplayPlayback(onEnd: (round: number, tick: number) => boolean) {
  const onEndRef = useRef(onEnd);
  onEndRef.current = onEnd;
  const [file, setFile] = useState<PlaybackFile | null>(null);
  const [error, setError] = useState('');
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [index, setIndex] = useState(0);
  const [tick, setTick] = useState(0);
  const [state, setState] = useState<GameEngineState | null>(null);
  const [seeking, setSeeking] = useState(false);
  const [seekTarget, setSeekTarget] = useState<number | null>(null);
  const ref = useRef<ReturnType<typeof createPlaybackRound> | null>(null);
  const indexRef = useRef(0);
  const delayRef = useRef(0);
  const seekFrame = useRef(0);
  const [generation, setGeneration] = useState(0);
  const publish = useCallback(() => { if (ref.current) { setState(ref.current.state); setTick(ref.current.tick); } }, []);
  const selectRound = useCallback((nextFile: PlaybackFile, nextIndex: number) => {
    ref.current = createPlaybackRound(nextFile, nextIndex);
    indexRef.current = nextIndex;
    delayRef.current = 0;
    setIndex(nextIndex);
    publish();
  }, [publish]);
  const cancelSeek = useCallback(() => { cancelAnimationFrame(seekFrame.current); setSeeking(false); setSeekTarget(null); }, []);
  useEffect(() => () => { cancelAnimationFrame(seekFrame.current); }, []);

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
    const frame = (now: number) => {
      const elapsed = Math.max(0, now - last);
      last = now;
      if (elapsed >= 250 || document.hidden) { setPlaying(false); return; }
      carry = Math.min(carry + elapsed * speed, 32 * LOGIC_TICK_MS);
      let active = true;
      while (carry + 1e-7 >= LOGIC_TICK_MS && active) {
        carry -= LOGIC_TICK_MS;
        active = step();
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
    setSeekTarget(target);
    selectRound(nextFile, nextIndex);
    const game = ref.current!;
    setSeeking(true);
    const chunk = () => {
      try {
        const end = Math.min(target, game.tick + 120);
        while (game.tick < end && !game.ended) game.step();
        publish();
        if (game.tick < target && !game.ended) seekFrame.current = requestAnimationFrame(chunk);
        else {
          setSeeking(false);
          setSeekTarget(null);
          if (game.ended && !game.verify()) setError('기록된 경기 결과와 재생 결과가 일치하지 않습니다.');
        }
      } catch (cause) {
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
    setFile(next);
    setGeneration(n => n + 1);
    seek(target, next, round);
  };
  const extend = (next: PlaybackFile, round: number, target: number) => {
    open(next, round, target);
    setPlaying(true);
  };
  const close = () => { cancelSeek(); setPlaying(false); setFile(null); setState(null); };
  const chooseRound = (round: number) => { if (file) seek(0, file, round); };
  const toggle = () => {
    if (!file || seeking) return;
    if (ref.current?.ended && index === file.rounds.length - 1) {
      if (onEndRef.current(indexRef.current, ref.current.tick)) return;
      selectRound(file, 0);
    }
    setPlaying(v => !v);
  };
  return { file, error, playing, speed, setSpeed, index, tick, state, seeking, seekTarget, open, extend, close, seek, chooseRound, toggle, step: () => { step(); publish(); }, restart: () => { if (file) seek(0, file, 0); } };
}
