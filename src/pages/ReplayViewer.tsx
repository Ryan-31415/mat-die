import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CHARACTERS } from '@/types/game';
import { MAPS } from '@/types/map';
import { LOGIC_TICK_MS, type GameEngineState } from '@/engine/round';
import { ROUND_RESULT_TICKS } from '@/engine/match';
import { createPlaybackRound, parseReplay, difficultyLabel, type PlaybackFile } from '@/engine/spectate/playback';
import { SPEEDS } from '@/engine/spectate/config';
import ArenaView from '@/components/game/ArenaView';
import ScaledArena from '@/components/game/ScaledArena';
import GameUI from '@/components/game/GameUI';
import SpectateStats from '@/components/game/SpectateStats';
import { STAGNATION_LABELS, stagnationAt } from '@/engine/spectate/stagnation';
import { readReplayDiagnostics, type ReplayDiagnostics } from '@/engine/spectate/replayDiagnostics';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const ReplayViewer = () => {
  const navigate = useNavigate();
  const [file, setFile] = useState<PlaybackFile | null>(null);
  const [diagnostics, setDiagnostics] = useState<ReplayDiagnostics | null>(null);
  const replayText = useRef('');
  const [error, setError] = useState('');
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [index, setIndex] = useState(0);
  const [tick, setTick] = useState(0);
  const [state, setState] = useState<GameEngineState | null>(null);
  const [seeking, setSeeking] = useState(false);
  const [total, setTotal] = useState(false);
  const ref = useRef<ReturnType<typeof createPlaybackRound> | null>(null);
  const indexRef = useRef(0);
  const delayRef = useRef(0);
  const seekFrame = useRef(0);
  const loadGeneration = useRef(0);
  const [generation, setGeneration] = useState(0);
  const publish = useCallback(() => { if (ref.current) { setState(ref.current.state); setTick(ref.current.tick); } }, []);
  const selectRound = useCallback((nextFile: PlaybackFile, nextIndex: number) => {
    ref.current = createPlaybackRound(nextFile, nextIndex);
    indexRef.current = nextIndex;
    delayRef.current = 0;
    setIndex(nextIndex);
    publish();
  }, [publish]);
  const cancelSeek = useCallback(() => { cancelAnimationFrame(seekFrame.current); setSeeking(false); }, []);
  useEffect(() => () => { cancelAnimationFrame(seekFrame.current); loadGeneration.current++; }, []);

  const loadFile = (source: File) => {
    setPlaying(false);
    cancelSeek();
    const id = ++loadGeneration.current;
    if (source.size > 64 * 1024 * 1024) { setError('리플레이 파일이 너무 큽니다.'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      if (id !== loadGeneration.current) return;
      try {
        const next = parseReplay(JSON.parse(String(reader.result)));
        selectRound(next, 0);
        setFile(next);
        replayText.current = String(reader.result).trim();
        setDiagnostics(null);
        setError('');
        setGeneration(n => n + 1);
      } catch (cause) { setError(cause instanceof Error ? cause.message : '리플레이를 읽을 수 없습니다.'); }
    };
    reader.onerror = () => { if (id === loadGeneration.current) setError('리플레이를 읽을 수 없습니다.'); };
    reader.readAsText(source);
  };
  const loadDiagnostics = async (source: File) => {
    const id = loadGeneration.current;
    try {
      const next = await readReplayDiagnostics(source, replayText.current, file?.rounds[0].ticks ?? 0);
      if (id !== loadGeneration.current) return;
      setDiagnostics(next);
      setError('');
    } catch (cause) {
      if (id === loadGeneration.current) setError(cause instanceof Error ? cause.message : '진단 파일을 읽을 수 없습니다.');
    }
  };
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
    if (!playing || !file) return;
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
      else setPlaying(false);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed, file, generation, step, publish]);

  const seek = (target: number) => {
    if (!file) return;
    setPlaying(false);
    cancelSeek();
    selectRound(file, index);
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
          if (game.ended && !game.verify()) setError('기록된 경기 결과와 재생 결과가 일치하지 않습니다.');
        }
      } catch (cause) {
        setSeeking(false);
        setError(cause instanceof Error ? cause.message : '탐색에 실패했습니다.');
      }
    };
    chunk();
  };
  const toggle = () => {
    if (!file || seeking) return;
    if (ref.current?.ended && index === file.rounds.length - 1) selectRound(file, 0);
    setPlaying(v => !v);
  };
  const scores: [number, number] = [0, 0];
  if (file) for (const r of file.rounds.slice(0, index)) if (r.winner === 1 || r.winner === 2) scores[r.winner - 1]++;
  if (state?.roundWinner === 1 || state?.roundWinner === 2) scores[state.roundWinner - 1]++;
  const statistics = total ? file?.statistics : file?.rounds[index]?.statistics;
  const stagnationEvents = file?.rounds[index]?.stagnationEvents;
  return <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-b from-background to-muted p-4 gap-3">
    <div className="flex flex-wrap items-center justify-center gap-3">
      <h1 className="text-2xl font-bold">리플레이</h1>
      <Button variant="ghost" onClick={() => navigate('/')}>메인 메뉴로</Button>
      <Input type="file" accept="application/json,.json" aria-label="리플레이 파일" className="max-w-xs" onChange={e => { if (e.target.files?.[0]) loadFile(e.target.files[0]); }}/>
    </div>
    {!file && <p className="text-muted-foreground">벤치마크 또는 AI 관전 리플레이 JSON 파일을 선택하세요.</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {file?.warning && <p className="text-sm text-amber-600">{file.warning}</p>}
    {file && state && <>
      <div className="flex flex-wrap justify-center gap-3 text-sm">
        <span className="text-primary font-semibold">P1 {file.characters[0]} ({difficultyLabel(file.difficulties[0])})</span>
        <span>vs</span>
        <span className="text-destructive font-semibold">P2 {file.characters[1]} ({difficultyLabel(file.difficulties[1])})</span>
        <span>{MAPS[file.map].nameKo} · 시드 {file.seed}</span>
        {!file.complete && <span className="text-muted-foreground">부분 리플레이</span>}
      </div>
      <div className="w-full max-w-[1400px] grid grid-cols-1 min-[1240px]:grid-cols-[minmax(0,1fr)_800px_minmax(0,1fr)] gap-3 items-center">
        <aside className="order-2 min-[1240px]:order-1">{statistics && <section className="max-h-[500px] overflow-auto rounded-lg border p-3"><h2 className="font-bold text-primary mb-3">P1 기록 통계</h2><SpectateStats stats={statistics[0]}/></section>}</aside>
        <main className="order-1 min-[1240px]:order-2 min-w-0 flex flex-col items-center">
          <GameUI players={state.players} currentRound={state.combatVisual.roundId} maxRounds={file.maxRounds} scores={scores}
            timeRemaining={state.roundTimeRemaining} isPaused={!playing} onPause={toggle} onReturnToMenu={() => navigate('/')} isOvertime={state.isOvertime}
            pauseDisabled={seeking} playerLabels={file.difficulties.map(difficultyLabel) as [string, string]}/>
          <ScaledArena><ArenaView state={{ ...state, isPaused: !playing }} mapId={file.map} player1Character={CHARACTERS[file.characters[0]]} player2Character={CHARACTERS[file.characters[1]]}>
            {!state.isRoundActive && <div className="absolute inset-0 bg-background/80 flex items-center justify-center"><div className="text-center">
              <h2 className="text-3xl font-bold">{index === file.rounds.length - 1 && file.complete ? '경기 종료' : '라운드 종료'}</h2>
              <p className="text-xl font-bold text-primary">{(index === file.rounds.length - 1 && file.complete ? file.winner : state.roundWinner) === 'draw' ? '무승부' : '플레이어 ' + (index === file.rounds.length - 1 && file.complete ? file.winner : state.roundWinner) + ' 승리'}</p>
            </div></div>}
          </ArenaView></ScaledArena>
          <div className="flex flex-wrap gap-2 justify-center mt-3 items-center">
            <Button onClick={toggle} disabled={seeking}>{playing ? '일시 정지' : '재생'}</Button>
            <Button variant="outline" onClick={() => { setPlaying(false); cancelSeek(); selectRound(file, 0); }}>처음부터</Button>
            <Button variant="outline" disabled={playing || seeking || !!ref.current?.ended && index === file.rounds.length - 1} onClick={() => { step(); publish(); }}>한 틱 진행</Button>
            <label className="text-sm">배속 <select className="border rounded bg-background p-1" value={speed} onChange={e => setSpeed(Number(e.target.value))}>{SPEEDS.map(n => <option key={n} value={n}>{n}x</option>)}</select></label>
            <label className="text-sm">라운드 <select className="border rounded bg-background p-1" value={index} onChange={e => { setPlaying(false); cancelSeek(); selectRound(file, Number(e.target.value)); }}>{file.rounds.map((r, i) => <option value={i} key={i}>{r.overtime ? '연장전' : r.number}</option>)}</select></label>
            <span className="text-sm text-muted-foreground">{tick} / {file.rounds[index].ticks} 틱</span>
          </div>
          <input type="range" min={0} max={file.rounds[index].ticks} value={tick} aria-label="재생 위치" className="w-full max-w-md mt-2" onChange={e => seek(Number(e.target.value))}/>
          {index === 0 && file.version === 1 && <details className="w-full max-w-md text-xs border rounded p-2">
            <summary className="cursor-pointer">AI 판단 진단</summary>
            <Input type="file" accept="application/json,.json" aria-label="AI 진단 파일" onChange={e => { if (e.target.files?.[0]) void loadDiagnostics(e.target.files[0]); }}/>
            {diagnostics && <>
              <p>{diagnostics.first}–{diagnostics.last}틱{diagnostics.truncated ? ' · 일부 기록 생략' : ''}</p>
              <label>기록된 틱 <select value={diagnostics.rows.some(row => row.tick === tick) ? tick : ''}
                onChange={e => { if (e.target.value) seek(Number(e.target.value)); }}>
                <option value="">선택</option>{diagnostics.rows.map(row => <option key={row.tick} value={row.tick}>{row.tick}</option>)}
              </select></label>
              <pre className="max-h-80 overflow-auto whitespace-pre-wrap">{JSON.stringify(diagnostics.rows.find(row => row.tick === tick), null, 2) ?? '이 틱의 진단 기록이 없습니다.'}</pre>
            </>}
          </details>}
          {stagnationEvents && <details className="w-full max-w-md text-xs border rounded p-2">
            <summary className="cursor-pointer">전술적 교착 기록 (AI 관측 기준)</summary>
            {file.rounds[index].stagnationTruncated && <p>기록 한도에 도달하여 일부 전환 기록이 생략됐습니다.</p>}
            {stagnationEvents.map((events, side) => <div key={side} className="mt-2">
              <p>P{side + 1}: {STAGNATION_LABELS[stagnationAt(events, tick)]}</p>
              <div className="relative h-3 bg-muted rounded overflow-hidden" aria-label={'P' + (side + 1) + ' 교착 타임라인'}>
                {events.map((event, j) => (event.kind === 'static' || event.kind === 'dynamic') &&
                  <button key={event.tick} type="button" disabled={seeking}
                    title={(event.tick * LOGIC_TICK_MS / 1000).toFixed(1) + '초: ' + STAGNATION_LABELS[event.kind]}
                    aria-label={'P' + (side + 1) + ' ' + STAGNATION_LABELS[event.kind] + ' ' + event.tick + '틱'}
                    className={'absolute h-full ' + (event.kind === 'static' ? 'bg-red-500' : 'bg-amber-500')}
                    style={{ left: (100 * event.tick / Math.max(1, file.rounds[index].ticks)) + '%',
                      width: (100 * ((events[j + 1]?.tick ?? file.rounds[index].ticks) - event.tick) / Math.max(1, file.rounds[index].ticks)) + '%' }}
                    onClick={() => seek(event.tick)}/>)}
              </div>
            </div>)}
          </details>}
          {seeking && <p className="text-sm text-muted-foreground">탐색 중</p>}
          {statistics && <div className="flex gap-2 mt-2"><Button variant={total ? 'ghost' : 'secondary'} onClick={() => setTotal(false)}>라운드 최종 통계</Button><Button variant={total ? 'secondary' : 'ghost'} onClick={() => setTotal(true)}>전체 경기 통계</Button></div>}
        </main>
        <aside className="order-3">{statistics && <section className="max-h-[500px] overflow-auto rounded-lg border p-3"><h2 className="font-bold text-destructive mb-3">P2 기록 통계</h2><SpectateStats stats={statistics[1]}/></section>}</aside>
      </div>
    </>}
  </div>;
};
export default ReplayViewer;
