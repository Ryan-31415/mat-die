import { useEffect, useRef, useState, useCallback } from 'react';
import { LOGIC_TICK_MS, type GameEngineState } from '@/engine/round';
import { initialMatchProgress, type MatchProgress } from '@/engine/match';
import { createSpectateSession } from '@/engine/spectate/session';
import type { SpectateConfig } from '@/engine/spectate/config';
import type { SideStats } from '@/engine/spectate/stats';

type Session = ReturnType<typeof createSpectateSession>;
export type SpectatePhase = 'ready' | 'running' | 'paused' | 'finished';
const MAX_TICKS_PER_FRAME = 32;
export function useSpectateMatch(speed: number) {
  const session = useRef<Session | null>(null);
  const [generation, setGeneration] = useState(0);
  const [phase, setPhase] = useState<SpectatePhase>('ready');
  const [actualSpeed, setActualSpeed] = useState(0);
  const [state, setState] = useState<GameEngineState | null>(null);
  const [progress, setProgress] = useState<MatchProgress>(initialMatchProgress);
  const [statistics, setStatistics] = useState<{ round: SideStats; total: SideStats }>({ round: [{}, {}], total: [{}, {}] });
  const publish = useCallback((s: Session, stats = false) => {
    setState(s.state);
    setProgress(s.progress);
    if (stats) setStatistics({ round: s.statistics(false), total: s.statistics(true) });
    if (s.finished) setPhase('finished');
  }, []);
  const start = useCallback((config: SpectateConfig) => {
    const next = createSpectateSession(config);
    session.current = next;
    setGeneration(n => n + 1);
    publish(next, true);
    setPhase('running');
  }, [publish]);
  const reset = useCallback(() => {
    session.current = null;
    setState(null);
    setProgress(initialMatchProgress());
    setPhase('ready');
  }, []);
  const pause = useCallback(() => {
    if (session.current) publish(session.current, true);
    setPhase(p => p === 'running' ? 'paused' : p === 'paused' ? 'running' : p);
  }, [publish]);
  const singleStep = useCallback(() => {
    if (phase !== 'paused' || !session.current || session.current.finished) return;
    session.current.step();
    publish(session.current, true);
  }, [phase, publish]);

  useEffect(() => {
    if (phase !== 'running') return;
    const s = session.current;
    if (!s) return;
    let frameId = 0, last = performance.now(), carry = 0, lastStats = last;
    let sampleStart = last, sampleTicks = 0;
    const frame = (now: number) => {
      if (session.current !== s) return;
      const elapsed = Math.max(0, now - last);
      last = now;
      if (elapsed >= 250 || document.hidden) {
        publish(s, true);
        setPhase('paused');
        return;
      }
      // Limit wall-time backlog, never skip simulation ticks. Slow down under load.
      carry = Math.min(carry + elapsed * speed, LOGIC_TICK_MS * MAX_TICKS_PER_FRAME);
      let count = 0;
      const round = s.state.combatVisual.roundId;
      const winner = s.state.roundWinner;
      while (carry + 1e-7 >= LOGIC_TICK_MS && !s.finished && count < MAX_TICKS_PER_FRAME) {
        s.step();
        carry -= LOGIC_TICK_MS;
        count++;
      }
      sampleTicks += count;
      if (now - sampleStart >= 500) {
        setActualSpeed(sampleTicks * LOGIC_TICK_MS / (now - sampleStart));
        sampleStart = now;
        sampleTicks = 0;
      }
      if (count) {
        const refresh = now - lastStats >= 200 || s.finished || round !== s.state.combatVisual.roundId || winner !== s.state.roundWinner;
        publish(s, refresh);
        if (refresh) lastStats = now;
      }
      if (!s.finished) frameId = requestAnimationFrame(frame);
    };
    const visibility = () => { if (document.hidden) { publish(s, true); setPhase('paused'); } };
    setActualSpeed(0);
    frameId = requestAnimationFrame(frame);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      cancelAnimationFrame(frameId);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [phase, speed, publish, generation]);
  return { session, phase, state, progress, statistics, actualSpeed: phase === 'running' ? actualSpeed : 0, start, reset, pause, singleStep };
}
