import { useEffect, useMemo, useRef, useState } from 'react';
import { useBlocker, useNavigate } from 'react-router-dom';
import { Dices, Copy, Maximize, Minimize, RotateCcw, Download, StepForward } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { CHARACTERS, type CharacterType } from '@/types/game';
import { AI_PRESET_IDS, AI_PRESET_LABELS, AI_PRESET_COLORS, AI_TRAIT_LABELS, selectAIPreset, type AISettings, type AIPreset, type AITrait } from '@/types/ai';
import { MAPS, type MapId } from '@/types/map';
import ArenaView from '@/components/game/ArenaView';
import GameUI from '@/components/game/GameUI';
import AIDifficultySelect from '@/components/game/AIDifficultySelect';
import ScaledArena from '@/components/game/ScaledArena';
import SpectateStats from '@/components/game/SpectateStats';
import StagnationTimeline from '@/components/game/StagnationTimeline';
import { STAGNATION_LABELS } from '@/engine/spectate/stagnation';
import { useSpectateMatch } from '@/hooks/useSpectateMatch';
import { defaultConfig, loadConfig, saveConfig, randomSeed, validSeed, ROUND_COUNTS, TIME_LIMITS, SPEEDS, type SpectateConfig } from '@/engine/spectate/config';
import { aiSeeds, preview, type SpectateReplay } from '@/engine/spectate/session';
import { parseReplay } from '@/engine/spectate/playback';
import { readReplayDiagnostics, type ReplayDiagnostics } from '@/engine/spectate/replayDiagnostics';
import { useReplayPlayback } from '@/hooks/useReplayPlayback';
import { createDifficultySession } from '@/ai/difficulty/difficulty';

const selectClass = 'w-full h-9 rounded-md border bg-background px-2 text-sm';
const Spectate = ({ startInReplay = false }: { startInReplay?: boolean }) => {
  const [config, setConfig] = useState(loadConfig);
  const [seedText, setSeedText] = useState(String(config.seed));
  const [advanced, setAdvanced] = useState<0 | 1 | null>(null);
  const [focus, setFocus] = useState(false);
  const [total, setTotal] = useState(false);
  const [notice, setNotice] = useState('');
  const [fileError, setFileError] = useState('');
  const [replaySource, setReplaySource] = useState<'file' | 'live' | null>(null);
  const [diagnostics, setDiagnostics] = useState<ReplayDiagnostics | null>(null);
  const [diagnosticsError, setDiagnosticsError] = useState('');
  const replayText = useRef('');
  const diagnosticsGeneration = useRef(0);
  const clearDiagnostics = () => {
    diagnosticsGeneration.current++;
    replayText.current = '';
    setDiagnostics(null);
    setDiagnosticsError('');
  };
  const fileInput = useRef<HTMLInputElement>(null);
  const loadGeneration = useRef(0);
  const preloadWorker = useRef<Worker | null>(null);
  const preloadedReplay = useRef<SpectateReplay | null>(null);
  const [preloadedRounds, setPreloadedRounds] = useState<{ number: number; overtime: boolean; ticks: number }[]>([]);
  const [saved, setSaved] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const game = useSpectateMatch(config.speed);
  const playback = useReplayPlayback((round, tick) => {
    if (replaySource !== 'live' || game.phase !== 'paused') return false;
    const live = game.session.current;
    if (!live) return false;
    const future = preloadedReplay.current;
    if (future && (future.rounds.length - 1 > round || future.rounds[round]?.ticks > tick)) {
      try {
        playback.extend(parseReplay(future), round, tick);
        return true;
      } catch { setNotice('미리 계산한 경기를 불러오지 못했습니다.'); }
    }
    if (round !== live.state.combatVisual.roundId - 1 || tick !== live.tick) return true;
    playback.close();
    setReplaySource(null);
    game.pause();
    return true;
  });
  const ready = game.phase === 'ready';
  const paused = game.phase === 'paused';
  const finished = game.phase === 'finished';
  const limited = game.session.current?.limitReached === true;
  const valid = seedText.trim() !== '' && validSeed(Number(seedText));
  const initial = useMemo(() => preview(config), [config]);
  const automaticTraits = useMemo(() => aiSeeds(config.seed).map(seed => createDifficultySession(seed).automaticTraits), [config.seed]);
  const state = playback.state ?? game.state ?? initial;
  const displayed = playback.file ? { ...state, isPaused: !playback.playing } : paused || ready ? { ...state, isPaused: true } : state;
  const liveConfig = game.session.current?.config ?? config;
  const replayFile = playback.file;
  const replayMatchEnded = replayFile?.complete && playback.index === replayFile.rounds.length - 1;
  const replayWinner = replayMatchEnded ? replayFile.winner : state.roundWinner;
  const replayStats = total ? replayFile?.statistics : replayFile?.rounds[playback.index]?.statistics;
  const liveRound = game.session.current?.state.combatVisual.roundId ?? state.combatVisual.roundId;
  const liveTick = game.session.current?.tick ?? 0;
  const availableRounds = preloadedRounds.length >= liveRound ? preloadedRounds :
    Array.from({ length: liveRound }, (_, i) => ({ number: i + 1, overtime: i === liveConfig.maxRounds, ticks: i === liveRound - 1 ? liveTick : 0 }));
  const currentMaxTick = Math.max(liveTick, preloadedRounds[liveRound - 1]?.ticks ?? 0);
  const futureRound = preloadedReplay.current?.rounds[liveRound - 1];
  const timelineRound = replayFile ? replayFile.rounds[playback.index] :
    futureRound?.stagnationEvents && futureRound.ticks >= liveTick ? futureRound : game.session.current?.stagnationTimeline;
  const scores: [number, number] = [0, 0];
  if (replayFile) {
    for (const round of replayFile.rounds.slice(0, playback.index)) if (round.winner === 1 || round.winner === 2) scores[round.winner - 1]++;
    if (state.roundWinner === 1 || state.roundWinner === 2) scores[state.roundWinner - 1]++;
  }
  const patch = (update: Partial<SpectateConfig>) => setConfig(old => ({ ...old, ...update }));
  useEffect(() => { saveConfig(config); }, [config]);
  useEffect(() => {
    const change = () => { if (!document.fullscreenElement) setFocus(false); };
    document.addEventListener('fullscreenchange', change);
    return () => document.removeEventListener('fullscreenchange', change);
  }, []);
  const unsaved = !ready && !(finished && saved);
  const blocker = useBlocker(unsaved);
  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    if (window.confirm('현재 경기 기록이 사라집니다. 계속하시겠습니까?')) blocker.proceed();
    else blocker.reset();
  }, [blocker]);
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsaved]);

  const confirmDiscard = () => ready || (finished && saved) || window.confirm('현재 경기 기록이 사라집니다. 계속하시겠습니까?');
  const updateSeed = (value: number) => { setSeedText(String(value)); patch({ seed: value }); };
  const changeAI = (i: 0 | 1, ai: AISettings) => setConfig(old => {
    const next: [AISettings, AISettings] = [...old.ai];
    next[i] = ai;
    return { ...old, ai: next };
  });
  const stopPreload = () => {
    preloadWorker.current?.terminate();
    preloadWorker.current = null;
    preloadedReplay.current = null;
    setPreloadedRounds([]);
  };
  useEffect(() => () => { preloadWorker.current?.terminate(); }, []);
  const start = (newSeed = false) => {
    if (!valid || !confirmDiscard()) return;
    const seed = newSeed ? randomSeed(config.seed) : Number(seedText);
    const next = { ...config, seed };
    setConfig(next);
    setSeedText(String(seed));
    setSaved(false);
    setNotice('');
    stopPreload();
    game.start(next);
    try {
      const worker = new Worker(new URL('../engine/spectate/preload.worker.ts', import.meta.url), { type: 'module' });
      preloadWorker.current = worker;
      worker.onmessage = (event: MessageEvent<{ replay?: SpectateReplay; error?: boolean; done?: boolean }>) => {
        if (preloadWorker.current !== worker) return;
        if (event.data.error) { worker.terminate(); preloadWorker.current = null; setNotice('미래 경기 미리 계산을 중단했습니다.'); return; }
        if (event.data.replay) {
          preloadedReplay.current = event.data.replay;
          setPreloadedRounds(event.data.replay.rounds.map(({ number, overtime, ticks }) => ({ number, overtime, ticks })));
        }
        if (event.data.done) { worker.terminate(); preloadWorker.current = null; }
      };
      worker.onerror = () => { if (preloadWorker.current === worker) { worker.terminate(); preloadWorker.current = null; setNotice('미래 경기 미리 계산을 시작하지 못했습니다.'); } };
      worker.postMessage(next);
    } catch { setNotice('미래 경기 미리 계산을 시작하지 못했습니다.'); }
  };
  const reset = () => { if (confirmDiscard()) { stopPreload(); game.reset(); setSaved(false); setNotice(''); } };
  const goHome = () => navigate('/');
  const toggleFocus = async () => {
    if (focus) {
      setFocus(false);
      if (document.fullscreenElement === root.current) await document.exitFullscreen().catch(() => undefined);
    } else {
      setFocus(true);
      try { await root.current?.requestFullscreen?.(); } catch { /* In-page focus mode remains available. */ }
    }
  };
  const download = () => {
    if (!game.session.current) return;
    try {
      const replay = game.session.current.replay();
      const url = URL.createObjectURL(new Blob([JSON.stringify(replay)], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'mat-die-spectate-' + replay.config.seed + (replay.complete ? '' : '-partial') + '.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      if (replay.complete || limited) setSaved(true);
      setNotice('리플레이 파일 저장을 요청했습니다.');
    } catch { setNotice('리플레이를 저장하지 못했습니다.'); }
  };

  useEffect(() => () => { loadGeneration.current++; diagnosticsGeneration.current++; }, []);
  const loadFile = (source: File) => {
    const id = ++loadGeneration.current;
    if (source.size > 64 * 1024 * 1024) { setFileError('리플레이 파일이 너무 큽니다.'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      if (id !== loadGeneration.current) return;
      try {
        const file = parseReplay(JSON.parse(String(reader.result)));
        if (game.phase === 'running') game.pause();
        playback.open(file);
        clearDiagnostics();
        replayText.current = String(reader.result).trim();
        setReplaySource('file');
        setFileError('');
        setNotice('');
      } catch (error) { setFileError(error instanceof Error ? error.message : '리플레이를 읽을 수 없습니다.'); }
    };
    reader.onerror = () => { if (id === loadGeneration.current) setFileError('리플레이를 읽을 수 없습니다.'); };
    reader.readAsText(source);
  };
  const loadDiagnostics = async (source: File) => {
    if (!replayFile || replaySource !== 'file' || replayFile.version !== 1) return;
    const id = ++diagnosticsGeneration.current;
    try {
      const next = await readReplayDiagnostics(source, replayText.current, replayFile.rounds[0].ticks);
      if (id !== diagnosticsGeneration.current) return;
      setDiagnostics(next);
      setDiagnosticsError('');
    } catch (cause) {
      if (id === diagnosticsGeneration.current) setDiagnosticsError(cause instanceof Error ? cause.message : '진단 파일을 읽을 수 없습니다.');
    }
  };
  const watchRecording = (round?: number, tick = 0) => {
    const session = game.session.current;
    if (!session) return;
    try {
      const currentRound = session.state.combatVisual.roundId - 1;
      const future = preloadedReplay.current;
      const futureCoversLive = future && (future.rounds.length - 1 > currentRound ||
        future.rounds.length - 1 === currentRound && future.rounds[currentRound].ticks >= session.tick);
      const file = parseReplay(futureCoversLive ? future : session.replay());
      if (game.phase === 'running') game.pause();
      setNotice('');
      clearDiagnostics();
      setReplaySource('live');
      playback.open(file, round ?? 0, tick);
    } catch { setNotice('리플레이를 열지 못했습니다.'); }
  };

  const sidePanel = (i: 0 | 1) => {
    const ai = liveConfig.ai[i];
    if (replayFile) return <section aria-label={'P' + (i + 1) + ' 패널'} className={'min-w-0 max-h-[500px] overflow-y-auto rounded-lg border bg-card p-3 space-y-3 ' + (i === 0 ? 'border-primary/50' : 'border-destructive/50')}>
      <h2 className={'font-bold ' + (i === 0 ? 'text-primary' : 'text-destructive')}>P{i + 1} {CHARACTERS[replayFile.characters[i]].nameKo}</h2>
      {config.showStats && replayStats && <><h3>{total ? '전체 경기 누적 통계' : '라운드 최종 통계'}</h3><SpectateStats stats={replayStats[i]}/></>}
    </section>;
    const color = AI_PRESET_COLORS[ai.difficulty];
    const memory = state.evaluationState?.controllers[i === 0 ? 1 : 2]?.memory;
    const stagnation = memory?.stagnation;
    return <section aria-label={'P' + (i + 1) + ' 패널'} className={'min-w-0 max-h-[500px] overflow-y-auto rounded-lg border bg-card p-3 space-y-3 ' + (i === 0 ? 'border-primary/50' : 'border-destructive/50')}>
      <h2 className={'font-bold ' + (i === 0 ? 'text-primary' : 'text-destructive')}>P{i + 1} {ready ? '설정' : CHARACTERS[liveConfig.characters[i]].nameKo}</h2>
      {ready ? <>
        <label className="block text-sm space-y-1">캐릭터
          <select className={selectClass} value={config.characters[i]} aria-label={'P' + (i + 1) + ' 캐릭터'} onChange={e => {
            const characters: [CharacterType, CharacterType] = [...config.characters]; characters[i] = e.target.value as CharacterType; patch({ characters });
          }}>{Object.values(CHARACTERS).map(c => <option value={c.id} key={c.id}>{c.nameKo}</option>)}</select>
        </label>
        <label className="block text-sm space-y-1">난이도
          <select aria-label={'P' + (i + 1) + ' 난이도'} className={selectClass} value={ai.difficulty} onChange={e => changeAI(i, selectAIPreset(ai, e.target.value as AIPreset))}>
            {AI_PRESET_IDS.map(id => <option value={id} key={id}>{AI_PRESET_LABELS[id]}</option>)}
            {ai.difficulty === 'custom' && <option value="custom" disabled>사용자 지정</option>}
          </select>
        </label>
        <div className="rounded text-center py-1 text-xs font-bold" style={{ background: color, color: ai.difficulty === 'medium' ? '#1c1917' : 'white' }}>{AI_PRESET_LABELS[ai.difficulty]}</div>
        <Button variant="outline" className="w-full" onClick={() => setAdvanced(i)}>AI 세부 설정</Button>
        {i === 0 ? <>
          <label className="block text-sm space-y-1">맵<select className={selectClass} value={config.map} onChange={e => patch({ map: e.target.value as MapId })}>{Object.values(MAPS).map(m => <option value={m.id} key={m.id}>{m.nameKo}</option>)}</select></label>
          <label htmlFor="spectate-seed" className="block text-sm">시드</label>
          <div className="flex items-center gap-1">
            <Input id="spectate-seed" className="min-w-0" type="number" min={0} max={0xffffffff} step={1} value={seedText} aria-invalid={!valid} onChange={e => {
              const v = e.target.value; setSeedText(v); if (v.trim() && validSeed(Number(v))) patch({ seed: Number(v) });
            }} />
            <Button variant="outline" size="icon" className="shrink-0" aria-label="무작위 시드" onClick={() => updateSeed(randomSeed(config.seed))}><Dices className="h-4 w-4"/></Button>
            <Button variant="ghost" size="icon" className="shrink-0" disabled={!valid} aria-label="시드 복사" onClick={async () => {
              try { await navigator.clipboard.writeText(seedText); setNotice('시드를 복사했습니다.'); } catch { setNotice('시드를 직접 복사하세요.'); }
            }}><Copy className="h-4 w-4"/></Button>
          </div>
          {!valid && <p className="text-xs text-destructive">0~4294967295 사이의 정수를 입력하세요.</p>}
        </> : <>
          <label className="block text-sm space-y-1">라운드 수<select className={selectClass} value={config.maxRounds} onChange={e => patch({ maxRounds: Number(e.target.value) })}>{ROUND_COUNTS.map(n => <option key={n} value={n}>{n} 라운드</option>)}</select></label>
          <label className="block text-sm space-y-1">라운드 제한 시간<select className={selectClass} value={config.seconds} onChange={e => patch({ seconds: Number(e.target.value) })}>{TIME_LIMITS.map(n => <option key={n} value={n}>{n ? n + '초' : '무제한'}</option>)}</select></label>
        </>}
      </> : <>
        <div className="text-xs font-bold rounded px-2 py-1" style={{ background: color, color: ai.difficulty === 'medium' ? '#1c1917' : 'white' }}>{AI_PRESET_LABELS[ai.difficulty]}</div>
        <details className="text-xs"><summary className="cursor-pointer">적용된 AI 성격</summary>
          <dl className="space-y-1 mt-2">{(Object.keys(AI_TRAIT_LABELS) as AITrait[]).map(k => <div className="flex justify-between gap-1" key={k}>
            <dt>{AI_TRAIT_LABELS[k]}</dt><dd>{game.session.current?.traits[i][k].toFixed(2)}배</dd>
          </div>)}</dl>
        </details>
        {config.showStats && stagnation && <div className="text-xs space-y-1 border rounded p-2">
          <p>전술 진단: {STAGNATION_LABELS[stagnation.kind]} ({(stagnation.ageMs / 1000).toFixed(1)}초)</p>
          <p>기본 전략: {memory.strategy} · 해소 압력: {Math.round((stagnation.pressure ?? 0) * 100)}%</p>
          {stagnation.target && <p>대체 교전 위치 검토 중</p>}
        </div>}
        {config.showStats && <div className="space-y-2">
          <h3 className="text-sm font-semibold">{total ? '전체 경기 누적 통계' : '현재 라운드 통계'}</h3>
          <SpectateStats stats={(total ? game.statistics.total : game.statistics.round)[i]}/>
        </div>}
      </>}
    </section>;
  };

  const layout = 'min-h-screen flex flex-col items-center justify-start bg-gradient-to-b from-background to-muted p-4 gap-3 overflow-auto ' + (focus ? 'h-screen' : '');
  return <div ref={root} className={layout}>
    <h1 className="text-2xl font-bold">AI 관전</h1>
    <input ref={fileInput} type="file" accept="application/json,.json" aria-label="리플레이 파일" className="sr-only" onChange={e => { const source = e.target.files?.[0]; if (source) loadFile(source); e.target.value = ''; }}/>
    {startInReplay && !replayFile && <p className="text-sm">리플레이 열기를 눌러 파일을 선택하세요.</p>}
    <div className={'w-full grid gap-3 items-start mx-auto ' + (focus ? 'max-w-full grid-cols-1' : 'max-w-[1400px] grid-cols-1 min-[1240px]:grid-cols-[minmax(0,1fr)_800px_minmax(0,1fr)]')}>
      {!focus && <aside className="order-2 min-[1240px]:order-1 min-[1240px]:mt-[228px]">{sidePanel(0)}</aside>}
      <main className="min-w-0 flex flex-col items-center order-1 min-[1240px]:order-2">
        <GameUI players={state.players} currentRound={state.combatVisual.roundId} maxRounds={replayFile?.maxRounds ?? liveConfig.maxRounds} scores={replayFile ? scores : game.progress.scores} timeRemaining={state.roundTimeRemaining}
          isPaused={replayFile ? !playback.playing : paused} onPause={replayFile ? playback.toggle : game.pause} onReturnToMenu={goHome} isOvertime={state.isOvertime} pauseDisabled={replayFile ? playback.seeking : ready || finished} playerLabels={replayFile ? replayFile.difficulties.map(d => AI_PRESET_LABELS[d as AIPreset] ?? d) as [string, string] : liveConfig.ai.map(a => AI_PRESET_LABELS[a.difficulty]) as [string, string]}/>
        <ScaledArena focus={focus}>
          <ArenaView state={displayed} mapId={replayFile?.map ?? liveConfig.map} player1Character={CHARACTERS[replayFile?.characters[0] ?? liveConfig.characters[0]]} player2Character={CHARACTERS[replayFile?.characters[1] ?? liveConfig.characters[1]]}>
            {playback.seeking && <div role="status" className="absolute z-10 bottom-4 right-4 rounded bg-background/80 px-2 py-1 text-sm font-semibold pointer-events-none">탐색 중</div>}
            {replayFile && !state.isRoundActive && <div className="absolute inset-0 bg-background/80 flex items-center justify-center">
              <div className="text-center"><h2 className="text-3xl font-bold">{replayMatchEnded ? '경기 종료' : '라운드 종료'}</h2>
              <p className="text-xl font-bold text-primary">{replayWinner === 'draw' ? '무승부' : '플레이어 ' + replayWinner + ' 승리'}</p></div>
            </div>}
            {!replayFile && paused && state.isRoundActive && <div className="absolute top-4 right-4 px-2 py-1 rounded bg-background/80 text-sm font-semibold pointer-events-none">일시 정지됨</div>}
            {!replayFile && ready && <div className="absolute top-4 inset-x-0 text-center text-muted-foreground font-semibold pointer-events-none">대전 준비</div>}
            {!replayFile && !ready && (!state.isRoundActive || finished) && <div className="absolute inset-0 bg-background/80 flex items-center justify-center">
              <div className="text-center p-4 space-y-3">
                <h2 className="text-3xl font-bold">{limited ? '기록 한도 도달' : finished ? '경기 종료' : '라운드 종료!'}</h2>
                {!state.isRoundActive && <p className="text-xl font-bold text-primary">{(finished ? game.progress.matchWinner : state.roundWinner) === 'draw' ? '무승부' : '플레이어 ' + (finished ? game.progress.matchWinner : state.roundWinner) + ' 승리!'}</p>}
                {finished && <>
                  {limited && <p className="text-sm text-destructive">기록 한도에 도달해 중단했습니다. 부분 리플레이를 저장할 수 있습니다.</p>}
                  <p className="text-2xl font-mono">{game.progress.scores.join(' : ')}</p>
                  <p>{CHARACTERS[liveConfig.characters[0]].nameKo} ({AI_PRESET_LABELS[liveConfig.ai[0].difficulty]}) vs {CHARACTERS[liveConfig.characters[1]].nameKo} ({AI_PRESET_LABELS[liveConfig.ai[1].difficulty]})</p>
                  <div className="flex flex-wrap gap-2 justify-center">
                    <Button onClick={() => start()}>동일 시드로 재경기</Button><Button variant="outline" onClick={() => start(true)}>새 시드로 재경기</Button>
                    <Button variant="outline" onClick={() => watchRecording()}>리플레이 보기</Button>
                    <Button variant="outline" onClick={download}>리플레이 저장</Button><Button variant="outline" onClick={reset}>설정으로 돌아가기</Button>
                  </div>
                </>}
              </div>
            </div>}
          </ArenaView>
        </ScaledArena>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2 w-full">
          {replayFile ? <>
            <Button onClick={playback.toggle} disabled={playback.seeking}>{playback.playing ? '일시 정지' : '재생'}</Button>
            <Button variant="outline" onClick={playback.restart}>처음부터</Button>
            {replaySource === 'live' && preloadedReplay.current && (preloadedReplay.current.rounds.length > replayFile.rounds.length || (preloadedReplay.current.rounds[playback.index]?.ticks ?? 0) > replayFile.rounds[playback.index].ticks) &&
              <Button variant="outline" onClick={() => {
                try { playback.open(parseReplay(preloadedReplay.current!), playback.index, playback.tick); }
                catch { setNotice('미리 계산한 경기를 불러오지 못했습니다.'); }
              }}>미리 계산 갱신</Button>}
            <Button variant="outline" disabled={playback.playing || playback.seeking} onClick={playback.step}>한 틱 진행</Button>
            <Button variant="outline" onClick={() => { playback.close(); clearDiagnostics(); setReplaySource(null); if (startInReplay) navigate('/spectate', { replace: true }); }}>{replaySource === 'live' ? '현재 시점으로' : '관전으로 돌아가기'}</Button>
          </> : ready ? <Button disabled={!valid} onClick={() => start()}>관전 시작</Button> : !finished && <>
            <Button variant="outline" onClick={game.pause}>{paused ? '계속' : '일시 정지'}</Button>
            <Button variant="outline" disabled={!paused} onClick={game.singleStep}><StepForward className="w-4 h-4 mr-1"/>한 틱 진행</Button>
          </>}
          <label className="flex items-center gap-1 text-sm">배속
            <select className="h-9 rounded-md border bg-background px-2" value={replayFile ? playback.speed : config.speed} onChange={e => replayFile ? playback.setSpeed(Number(e.target.value)) : patch({ speed: Number(e.target.value) })}>{SPEEDS.map(n => <option key={n} value={n}>{n}x</option>)}</select>
          </label>
          {!replayFile && !ready && !finished && <span className="text-xs text-muted-foreground" title="최근 0.5초간 실제 진행된 시뮬레이션 틱 기준">실제 {game.actualSpeed.toFixed(2)}x</span>}
          <Button variant="outline" onClick={toggleFocus}>{focus ? <Minimize className="w-4 h-4 mr-1"/> : <Maximize className="w-4 h-4 mr-1"/>}{focus ? '전체 화면 종료' : '전체 화면'}</Button>
          {!replayFile && !ready && !finished && <><Button variant="outline" onClick={download}><Download className="w-4 h-4 mr-1"/>리플레이 저장</Button><Button variant="outline" onClick={reset}>설정으로 돌아가기</Button></>}
          {ready && !replayFile && <Button variant="outline" onClick={() => fileInput.current?.click()}>리플레이 열기</Button>}
          {ready && !replayFile && <Button variant="ghost" onClick={() => { const c = defaultConfig(); setConfig(c); setSeedText(String(c.seed)); }}><RotateCcw className="w-4 h-4 mr-1"/>기본값</Button>}
        </div>
        {(replayFile || !ready) && <div className="w-full max-w-md mt-2 space-y-2">
          <label className="text-sm">라운드 <select aria-label="라운드" className="border rounded bg-background p-1" value={replayFile ? playback.index : state.combatVisual.roundId - 1} onChange={e => {
            const index = Number(e.target.value);
            if (replayFile) playback.chooseRound(index);
            else watchRecording(index, 0);
          }}>{(replayFile?.rounds ?? availableRounds).map((round, i) => <option value={i} key={i}>{round.overtime ? '연장전' : round.number}</option>)}</select></label>
          <span className="text-sm text-muted-foreground ml-3">{replayFile ? playback.tick : liveTick} / {replayFile ? replayFile.rounds[playback.index].ticks : currentMaxTick} 틱</span>
          <input type="range" min={0} max={replayFile ? replayFile.rounds[playback.index].ticks : currentMaxTick} value={replayFile ? playback.seekTarget ?? playback.tick : liveTick} aria-label="재생 위치" className="w-full" onChange={e => {
            const tick = Number(e.target.value);
            if (replayFile) playback.seek(tick);
            else watchRecording(state.combatVisual.roundId - 1, tick);
          }}/>
          {!replayFile && preloadedRounds.length > 0 && <p className="text-xs text-muted-foreground">미리 계산된 경기 구간까지 탐색할 수 있습니다.</p>}
          {replaySource === 'file' && replayFile?.version === 1 && playback.index === 0 && <details className="w-full text-xs border rounded p-2">
            <summary className="cursor-pointer">AI 판단 진단</summary>
            <Input type="file" accept="application/json,.json" aria-label="AI 진단 파일" onChange={e => { const source = e.target.files?.[0]; if (source) void loadDiagnostics(source); e.target.value = ''; }}/>
            {diagnosticsError && <p role="alert" className="text-destructive">{diagnosticsError}</p>}
            {diagnostics && <>
              <p>{diagnostics.first}–{diagnostics.last}틱{diagnostics.truncated ? ' · 일부 기록 생략' : ''}</p>
              <label>기록된 틱 <select value={diagnostics.rows.some(row => row.tick === playback.tick) ? playback.tick : ''}
                disabled={playback.seeking} onChange={e => { if (e.target.value) playback.seek(Number(e.target.value)); }}>
                <option value="">선택</option>{diagnostics.rows.map(row => <option key={row.tick} value={row.tick}>{row.tick}</option>)}
              </select></label>
              <pre className="max-h-80 overflow-auto whitespace-pre-wrap">{JSON.stringify(diagnostics.rows.find(row => row.tick === playback.tick), null, 2) ?? '이 틱의 진단 기록이 없습니다.'}</pre>
            </>}
          </details>}
          {timelineRound?.stagnationEvents && <StagnationTimeline events={timelineRound.stagnationEvents}
            ticks={timelineRound.ticks} tick={replayFile ? playback.tick : liveTick}
            truncated={timelineRound.stagnationTruncated} seeking={playback.seeking}
            onSeek={tick => {
              if (replayFile) playback.seek(tick);
              else watchRecording(liveRound - 1, tick);
            }}/>}
          {replayFile?.warning && <p className="text-sm text-amber-600">{replayFile.warning}</p>}
          {replayFile && !replayFile.complete && <p className="text-sm">부분 리플레이</p>}
          {playback.error && <p role="alert" className="text-sm text-destructive">{playback.error}</p>}
        </div>}
        {(replayFile || !ready) && !focus && <div className="flex flex-wrap justify-center gap-2 mt-2">
          <Button size="sm" variant="ghost" onClick={() => patch({ showStats: !config.showStats })}>{config.showStats ? '통계 숨기기' : '통계 표시'}</Button>
          <Button size="sm" variant={!total ? 'default' : 'outline'} aria-pressed={!total} onClick={() => setTotal(false)}>{!total && <span aria-hidden="true">✓ </span>}{replayFile ? '라운드 최종 통계' : '현재 라운드'}</Button>
          <Button size="sm" variant={total ? 'default' : 'outline'} aria-pressed={total} onClick={() => setTotal(true)}>{total && <span aria-hidden="true">✓ </span>}전체 경기</Button>
          <span className="text-xs self-center text-muted-foreground">시드 {replayFile?.seed ?? liveConfig.seed} · {MAPS[replayFile?.map ?? liveConfig.map].nameKo}</span>
        </div>}
        {fileError && <p role="alert" className="text-xs text-destructive mt-2">{fileError}</p>}
        {notice && <p role="status" className="text-xs text-muted-foreground mt-2">{notice}</p>}
      </main>
      {!focus && <aside className="order-3 min-[1240px]:mt-[228px]">{sidePanel(1)}</aside>}
    </div>
    <Dialog open={advanced !== null} onOpenChange={open => { if (!open) setAdvanced(null); }}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>P{(advanced ?? 0) + 1} AI 세부 설정</DialogTitle></DialogHeader>
        {advanced !== null && <>
          <div className="flex flex-wrap gap-2">
            {[false, true].map(automatic => <Button key={String(automatic)} variant="outline" onClick={() => {
              const ai = config.ai[advanced];
              const traits = { ...ai.traits };
              for (const name of Object.keys(traits) as AITrait[]) traits[name] = { automatic, value: 1 };
              changeAI(advanced, { ...ai, traits });
            }}>{automatic ? '모두 자동' : '모두 1배 고정'}</Button>)}
          </div>
          <AIDifficultySelect key={advanced} embedded settings={config.ai[advanced]} automaticTraits={automaticTraits[advanced]} onChange={ai => changeAI(advanced, ai)} onBack={() => setAdvanced(null)} onConfirm={() => setAdvanced(null)}/>
          <Button onClick={() => setAdvanced(null)}>확인</Button>
        </>}
      </DialogContent>
    </Dialog>
  </div>;
};
export default Spectate;
