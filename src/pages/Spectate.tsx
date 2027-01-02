import { characterIcons } from '@/components/game/characterIcons';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useBlocker, useNavigate } from 'react-router-dom';
import { Home, Dices, Copy, Maximize, Minimize, RotateCcw, Download, StepBack, StepForward, Play, Pause, Radio, History, FileVideo, ArrowRightToLine } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { CHARACTERS, type CharacterType } from '@/types/game';
import { AI_PRESET_IDS, AI_PRESET_LABELS, AI_PRESET_COLORS, AI_TRAIT_LABELS, selectAIPreset, type AISettings, type AIPreset, type AITrait } from '@/types/ai';
import { MAPS, type MapId } from '@/types/map';
import ArenaView from '@/components/game/ArenaView';
import GameUI from '@/components/game/GameUI';
import AIDifficultySelect from '@/components/game/AIDifficultySelect';
import ScaledArena from '@/components/game/ScaledArena';
import SpectateStats from '@/components/game/SpectateStats';
import SpectateSpeedControl from '@/components/game/SpectateSpeedControl';
import './spectate.css';
import StagnationTimeline from '@/components/game/StagnationTimeline';
import { STAGNATION_LABELS } from '@/engine/spectate/stagnation';
import { useSpectateMatch } from '@/hooks/useSpectateMatch';
import { defaultConfig, loadConfig, saveConfig, randomSeed, validSeed, ROUND_COUNTS, TIME_LIMITS, SPEEDS, type SpectateConfig } from '@/engine/spectate/config';
import { aiSeeds, preview, type SpectateReplay } from '@/engine/spectate/session';
import { parseReplay, type PlaybackFile } from '@/engine/spectate/playback';
import { readPlaybackStats } from '@/engine/spectate/stats';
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
  const [traitsOpen, setTraitsOpen] = useState<[boolean, boolean]>([false, false]);
  const [helpOpen, setHelpOpen] = useState(false);
  const [dragTick, setDragTick] = useState<number | null>(null);
  const [dragMax, setDragMax] = useState<number | null>(null);
  const dragging = useRef<{ round: number; file: PlaybackFile | null } | null>(null);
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
  const setPlaybackSpeed = playback.setSpeed;
  useEffect(() => { setPlaybackSpeed(config.speed); }, [config.speed, setPlaybackSpeed]);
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
  const setup = ready && !replayFile;
  const replayMatchEnded = replayFile?.complete && playback.index === replayFile.rounds.length - 1;
  const replayWinner = replayMatchEnded ? replayFile.winner : state.roundWinner;
  const replayStats = replayFile && config.showStats ? readPlaybackStats(state, ...(total ? replayFile.rounds.slice(0, playback.index).flatMap(round => round.statistics ? [round.statistics] : []) : [])) : undefined;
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
  const reset = () => {
    if (!confirmDiscard()) return;
    if (focus) void exitFocus();
    stopPreload();
    game.reset();
    setSaved(false);
    setNotice('');
  };
  const goHome = () => navigate('/');
  const exitFocus = async () => {
    setFocus(false);
    if (document.fullscreenElement === root.current) await document.exitFullscreen().catch(() => undefined);
  };
  const toggleFocus = async () => {
    if (setup) return;
    if (focus) {
      await exitFocus();
    } else {
      setFocus(true);
      root.current?.scrollTo?.(0, 0);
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

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.isComposing || advanced !== null || helpOpen || target?.closest('input, select, textarea, button, summary, a, [contenteditable="true"], [role="button"], [role="slider"], [role="dialog"]')) return;
      if (event.repeat && [' ', 'k', 'f', 's'].includes(event.key.toLowerCase())) return;
      const key = event.key.toLowerCase();
      const round = replayFile ? playback.index : liveRound - 1;
      const current = replayFile ? playback.seekTarget ?? playback.tick : liveTick;
      const rounds = replayFile?.rounds ?? availableRounds;
      const move = (position: number) => {
        const tick = Math.max(0, Math.min(rounds[round].ticks, position));
        if (replayFile) playback.seek(tick);
        else watchRecording(round, tick);
      };
      if ((key === ' ' || key === 'k') && (replayFile || (!ready && !finished))) {
        if (playback.seeking) return;
        if (replayFile) playback.toggle();
        else game.pause();
      }
      else if (key === ',' && replayFile) playback.stepBack();
      else if (key === '.' && replayFile && !playback.playing && !playback.seeking) playback.step();
      else if (key === ',' && paused && !playback.seeking && (liveTick > 0 || liveRound > 1)) {
        if (liveTick > 0) watchRecording(liveRound - 1, liveTick - 1);
        else watchRecording(liveRound - 2, game.session.current?.replay().rounds[liveRound - 2].ticks ?? 0);
      }
      else if (key === '.' && paused && !playback.seeking) game.singleStep();
      else if (key === 'arrowleft' && (replayFile || !ready)) move(current - 300);
      else if (key === 'arrowright' && (replayFile || !ready)) move(current + 300);
      else if (key === 'home' && (replayFile || !ready)) move(0);
      else if (key === 'end' && (replayFile || !ready)) move(rounds[round].ticks);
      else if (/^[0-9]$/.test(key) && (replayFile || !ready)) move(Math.floor(rounds[round].ticks * Number(key) / 10));
      else if (key === '[' || key === ']') patch({ speed: SPEEDS[Math.max(0, Math.min(SPEEDS.length - 1, SPEEDS.indexOf(config.speed as typeof SPEEDS[number]) + (key === '[' ? -1 : 1)))] });
      else if (key === 'f') void toggleFocus();
      else if (key === 's') patch({ showStats: !config.showStats });
      else if (key === '?') setHelpOpen(true);
      else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  });

  const actual = replayFile ? playback.actualSpeed : game.actualSpeed;
  const duration = replayFile ? replayFile.rounds[playback.index].ticks : currentMaxTick;
  const position = replayFile ? playback.tick : liveTick;
  const previewTick = dragTick ?? playback.seekTarget;
  const timelineIndex = dragging.current?.round ?? (replayFile ? playback.index : liveRound - 1);
  const timelineDuration = dragMax ?? duration;
  // A saved file is entirely recorded. For a live match, only ticks already
  // simulated by the live session are recorded; the worker may offer future ticks.
  const recordedTicks = replaySource === 'file' || timelineIndex < liveRound - 1
    ? timelineDuration : timelineIndex === liveRound - 1 ? Math.min(timelineDuration, liveTick) : 0;
  const timelinePercent = (tick: number) => Math.min(100, Math.max(0, tick / Math.max(1, timelineDuration) * 100));
  const recordedPercent = timelinePercent(recordedTicks);
  const selectedPercent = timelinePercent(previewTick ?? position);
  const futureAvailable = recordedTicks < timelineDuration;
  const futurePlayback = replaySource === 'live' && !!replayFile &&
    (playback.index > liveRound - 1 || (playback.index === liveRound - 1 && playback.tick > liveTick));
  const modeLabel = replaySource === 'file' ? '파일 리플레이' : replayFile
    ? (futurePlayback ? '사전 계산 재생' : '기록 재생') : '실시간 관전';
  const ModeIcon = replaySource === 'file' ? FileVideo : replayFile ? History : Radio;
  const clearDrag = () => {
    dragging.current = null;
    setDragTick(null);
    setDragMax(null);
  };
  const sidePanel = (i: 0 | 1) => {
    const ai = liveConfig.ai[i];
    const updateTraitsOpen = (open: boolean) => setTraitsOpen(previous => {
      if (previous[i] === open) return previous;
      const next: [boolean, boolean] = [...previous];
      next[i] = open;
      return next;
    });
    const source = replayFile ?? liveConfig;
    const traits = replayFile ? replayFile.traits : game.session.current?.traits;
    const settings = replayFile ? replayFile.config : liveConfig;
    const difficulty = replayFile?.difficulties[i] ?? ai.difficulty;
    const stats = replayStats ?? (total ? game.statistics.total : game.statistics.round);
    const recorded = total ? replayFile?.statistics : replayFile?.rounds[playback.index].statistics;
    const complete = total ? replayFile?.complete : replayFile?.rounds[playback.index]?.winner != null;
    const character = CHARACTERS[source.characters[i]];
    const { reactionMin, reactionMax } = ai.parameters;
    const color = AI_PRESET_COLORS[ai.difficulty];
    const memory = state.evaluationState?.controllers[i === 0 ? 1 : 2]?.memory;
    const stagnation = memory?.stagnation;
    return <section aria-label={'P' + (i + 1) + ' 패널'} className={'min-w-0 rounded-xl border bg-card p-4 space-y-2 shadow-sm ' + (i === 0 ? 'border-slate-300 dark:border-slate-600' : 'border-red-200 dark:border-red-700')}>
      <h2 className={'font-bold ' + (i === 0 ? 'text-slate-700 dark:text-slate-200' : 'text-red-700 dark:text-red-300')}>{`P${i + 1} ${setup ? '설정' : character.nameKo}`}</h2>
      {setup ? <>
        <div className="flex items-center gap-3">
          <span aria-hidden className="rounded-lg text-white p-3" style={{ backgroundColor: character.color }}>{characterIcons[character.id]}</span>
          <label className="block flex-1 min-w-0 text-sm space-y-1">캐릭터
            <select className={selectClass} value={config.characters[i]} aria-label={'P' + (i + 1) + ' 캐릭터'} onChange={e => {
              const characters: [CharacterType, CharacterType] = [...config.characters]; characters[i] = e.target.value as CharacterType; patch({ characters });
            }}>{Object.values(CHARACTERS).map(c => <option value={c.id} key={c.id}>{c.nameKo}</option>)}</select>
          </label>
        </div>
        <p className="text-xs text-muted-foreground">{character.skill.name} · {character.ultimate.name}</p>
        <label className="block text-sm space-y-1">난이도
          <select aria-label={'P' + (i + 1) + ' 난이도'} className={selectClass} value={ai.difficulty} onChange={e => changeAI(i, selectAIPreset(ai, e.target.value as AIPreset))}>
            {AI_PRESET_IDS.map(id => <option value={id} key={id}>{AI_PRESET_LABELS[id]}</option>)}
            {ai.difficulty === 'custom' && <option value="custom" disabled>사용자 지정</option>}
          </select>
        </label>
        <p className="flex items-center gap-2 text-xs tabular-nums">
          <span className="rounded-full w-2 h-2" style={{ background: color }}/>
          {AI_PRESET_LABELS[ai.difficulty]} · 반응 시간 {reactionMin}~{reactionMax}ms
        </p>
        <Button variant="outline" className="w-full" onClick={() => setAdvanced(i)}>AI 세부 설정</Button>
      </> : <>
        <p className="text-sm font-medium">{AI_PRESET_LABELS[difficulty as AIPreset] ?? (difficulty || '기록 없음')}</p>
        <details className="text-xs" open={traitsOpen[i]} onToggle={event => updateTraitsOpen(event.currentTarget.open)}>
          <summary className="cursor-pointer">적용된 AI 성격</summary>
          {traits ? <dl className="space-y-1 mt-2">{(Object.keys(AI_TRAIT_LABELS) as AITrait[]).map(k => <div className="flex justify-between gap-1" key={k}>
            <dt>{AI_TRAIT_LABELS[k]}</dt><dd>{traits[i][k].toFixed(2)}배{settings?.ai[i].traits[k].automatic ? ' (자동)' : ''}</dd>
          </div>)}</dl> : <p>기록 없음</p>}
        </details>
        {config.showStats && !replayFile && stagnation && <details className="text-xs space-y-1 border rounded p-2"><summary className="cursor-pointer">AI 전술 진단</summary>
          <p>전술 진단: {STAGNATION_LABELS[stagnation.kind]} ({(stagnation.ageMs / 1000).toFixed(1)}초)</p>
          <p>기본 전략: {memory.strategy} · 해소 압력: {Math.round((stagnation.pressure ?? 0) * 100)}%</p>
          {stagnation.target && <p>대체 교전 위치 검토 중</p>}
        </details>}
        {config.showStats && <div className="space-y-2">
          <h3 className="text-sm font-semibold">{total ? '전체 경기 누적 통계' : '현재 라운드 통계'}</h3>
          {replayFile && <p className="text-xs">현재 {playback.tick}틱 · 현재 누적 AI 판단·관측 통계 기록 없음</p>}
          <SpectateStats stats={stats[i]}/>
          {replayFile && <details>
            <summary className="cursor-pointer">{complete ? (total ? '경기 최종 통계' : '라운드 최종 통계') : '기록 종료 시점 통계'}</summary>
            {recorded ? <SpectateStats stats={recorded[i]}/> : <p>기록 없음</p>}
          </details>}
        </div>}
      </>}
    </section>;
  };

  return <div ref={root} className={'min-h-screen bg-muted/30 p-2 text-foreground sm:px-4 sm:py-3 ' + (focus ? 'h-screen overflow-auto' : '')}>
    <input ref={fileInput} type="file" accept="application/json,.json" aria-label="리플레이 파일" tabIndex={-1} className="sr-only" onChange={e => { const source = e.target.files?.[0]; if (source) loadFile(source); e.target.value = ''; }}/>
    {startInReplay && !replayFile && <p className="text-sm">리플레이 열기를 눌러 파일을 선택하세요.</p>}
    <main className={'mx-auto min-w-0 ' + (setup ? 'max-w-5xl' : 'spectate-stage ' + (focus ? 'spectate-stage-focus' : ''))}>
      {setup ? <>
        <header className="flex items-center justify-between rounded-xl border bg-card shadow-sm p-2 mb-3">
          <Button variant="ghost" size="icon" aria-label="메인 메뉴" title="메인 메뉴" onClick={goHome}><Home className="h-5 w-5" /></Button>
          <h1 className="text-xl font-bold">대전 준비</h1>
          <Button variant="ghost" onClick={() => { const c = defaultConfig(); setConfig(c); setSeedText(String(c.seed)); }}><RotateCcw className="w-4 h-4 mr-1"/>기본값</Button>
        </header>
        <div className="grid gap-3 md:grid-cols-2">
          {sidePanel(0)}
          {sidePanel(1)}
        </div>
        <section aria-label="경기 설정" className="mt-3 grid gap-4 rounded-xl border bg-card p-4 md:grid-cols-[3fr_2fr]">
          <div className="min-w-0">
            <ScaledArena preview>
              <ArenaView state={initial} mapId={config.map} player1Character={CHARACTERS[config.characters[0]]} player2Character={CHARACTERS[config.characters[1]]}>
                <span className="absolute left-4 top-4 rounded bg-background/90 px-3 py-1 text-lg font-bold">{MAPS[config.map].nameKo}</span>
              </ArenaView>
            </ScaledArena>
            <p className="mt-2 text-sm text-muted-foreground">{MAPS[config.map].description}</p>
          </div>
          <div className="min-w-0 space-y-2">
            <h2 className="font-bold text-lg">경기 설정</h2>
            <label className="block text-sm space-y-1">맵<select aria-label="맵" className={selectClass} value={config.map} onChange={e => patch({ map: e.target.value as MapId })}>{Object.values(MAPS).map(m => <option value={m.id} key={m.id}>{m.nameKo}</option>)}</select></label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-sm space-y-1">라운드 수<select aria-label="라운드 수" className={selectClass} value={config.maxRounds} onChange={e => patch({ maxRounds: Number(e.target.value) })}>{ROUND_COUNTS.map(n => <option key={n} value={n}>{n} 라운드</option>)}</select></label>
              <label className="block text-sm space-y-1">라운드 제한 시간<select aria-label="라운드 제한 시간" className={selectClass} value={config.seconds} onChange={e => patch({ seconds: Number(e.target.value) })}>{TIME_LIMITS.map(n => <option key={n} value={n}>{n ? n + '초' : '무제한'}</option>)}</select></label>
            </div>
            <div>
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
            </div>
            <Button className="w-full text-base" disabled={!valid} onClick={() => start()}>관전 시작</Button>
            <Button variant="outline" className="w-full" onClick={() => fileInput.current?.click()}>리플레이 열기</Button>
          </div>
        </section>
      </> : <>
        <h1 className="sr-only">{replaySource === 'file' ? '리플레이' : replayFile ? '경기 다시 보기' : 'AI 관전'}</h1>
        <GameUI spectator players={state.players} currentRound={state.combatVisual.roundId} maxRounds={replayFile?.maxRounds ?? liveConfig.maxRounds} scores={replayFile ? scores : game.progress.scores} timeRemaining={state.roundTimeRemaining}
          isPaused={replayFile ? !playback.playing : paused} onPause={replayFile ? playback.toggle : game.pause} onReturnToMenu={goHome} isOvertime={state.isOvertime} pauseDisabled={playback.seeking || (!replayFile && (ready || finished))} playerLabels={replayFile ? replayFile.difficulties.map(d => AI_PRESET_LABELS[d as AIPreset] ?? d) as [string, string] : liveConfig.ai.map(a => AI_PRESET_LABELS[a.difficulty]) as [string, string]}/>
        <ScaledArena focus={focus}>
          <ArenaView state={displayed} mapId={replayFile?.map ?? liveConfig.map} player1Character={CHARACTERS[replayFile?.characters[0] ?? liveConfig.characters[0]]} player2Character={CHARACTERS[replayFile?.characters[1] ?? liveConfig.characters[1]]}>
            {playback.seeking && <div role="status" className="absolute z-10 bottom-4 right-4 rounded bg-background/80 px-2 py-1 text-sm font-semibold pointer-events-none">탐색 중</div>}
            {replayFile && !state.isRoundActive && <div className="absolute inset-0 bg-background/80 flex items-center justify-center">
              <div className="text-center"><h2 className="text-3xl font-bold">{replayMatchEnded ? '경기 종료' : '라운드 종료'}</h2>
              <p className="text-xl font-bold text-primary">{replayWinner === 'draw' ? '무승부' : '플레이어 ' + replayWinner + ' 승리'}</p></div>
            </div>}
            {!replayFile && paused && state.isRoundActive && <div className="absolute top-4 right-4 px-2 py-1 rounded bg-background/80 text-sm font-semibold pointer-events-none">일시 정지됨</div>}
            {!replayFile && (!state.isRoundActive || finished) && <div className="absolute inset-0 bg-background/80 flex items-center justify-center">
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
        <div className="w-full mt-2 rounded-t-xl bg-card shadow-sm border border-b-0 px-3 pt-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm">
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-semibold ${replayFile ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200' : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'}`}><ModeIcon className="h-3.5 w-3.5" aria-hidden="true"/>{modeLabel}</span>
          <span className="text-xs text-muted-foreground">{finished && !replayFile ? '경기 종료됨' : (replayFile ? !playback.playing : paused) ? '정지' : '진행 중'}</span>
          <label className="text-sm">라운드 <select aria-label="라운드" className="border rounded bg-background p-1" value={dragging.current?.round ?? (replayFile ? playback.index : liveRound - 1)} disabled={dragMax !== null} onChange={e => {
            const index = Number(e.target.value);
            if (replayFile) playback.chooseRound(index);
            else watchRecording(index, 0);
          }}>{(replayFile?.rounds ?? availableRounds).map((round, i) => <option value={i} key={i}>{round.overtime ? '연장전' : round.number}</option>)}</select></label>
          <span className="font-medium tabular-nums">{(position / 60).toFixed(1)}초 / {(duration / 60).toFixed(1)}초</span>
          <span className="text-muted-foreground tabular-nums">{replayFile ? playback.tick : liveTick} / {replayFile ? replayFile.rounds[playback.index].ticks : currentMaxTick} 틱</span>
          <div className="ml-auto flex flex-wrap items-center gap-2">
          {futureAvailable && <span className="flex items-center gap-2 text-[11px] text-muted-foreground"><span className="flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-slate-400" aria-hidden="true"/>기록</span><span className="flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-blue-200" aria-hidden="true"/>사전 계산</span></span>}
          {replaySource === 'live' && replayFile && <Button size="sm" className="h-7 gap-1 px-2 text-xs" onClick={() => { if (ready && focus) void exitFocus(); playback.close(); clearDiagnostics(); setReplaySource(null); if (startInReplay) navigate('/spectate', { replace: true }); }}><ArrowRightToLine className="h-3.5 w-3.5" aria-hidden="true"/>현재 시점으로</Button>}
          </div>
          </div>
          <div className="relative">
            {previewTick !== null && <output className="absolute bottom-full z-10 -translate-x-1/2 rounded bg-primary px-2 py-1 text-primary-foreground text-xs whitespace-nowrap tabular-nums pointer-events-none" style={{ left: 'clamp(5rem, ' + 100 * previewTick / Math.max(1, dragMax ?? duration) + '%, calc(100% - 5rem))' }}>목표 {(previewTick / 60).toFixed(1)}초 · {previewTick}틱</output>}
          <input type="range" min={0} max={dragMax ?? duration} value={previewTick ?? position} aria-label="재생 위치" aria-valuetext={`${((previewTick ?? position) / 60).toFixed(1)}초 · ${previewTick ?? position}틱`} className="spectate-timeline block w-full h-7 cursor-pointer" style={{ '--current': `${selectedPercent}%`, '--recorded': `${Math.max(selectedPercent, recordedPercent)}%` } as CSSProperties} onPointerDown={e => {
            e.currentTarget.setPointerCapture?.(e.pointerId);
            dragging.current = { round: replayFile ? playback.index : liveRound - 1, file: replayFile };
            setDragMax(Number(e.currentTarget.max));
            setDragTick(Number(e.currentTarget.value));
          }} onPointerUp={e => {
            const drag = dragging.current;
            if (!drag) return;
            const tick = Number(e.currentTarget.value);
            clearDrag();
            // The live round may have advanced while the pointer was held.
            // If the replay itself was replaced, discard the obsolete gesture.
            if (drag.file !== replayFile) return;
            if (drag.file) playback.seek(tick, drag.file, drag.round);
            else watchRecording(drag.round, tick);
          }} onPointerCancel={clearDrag} onLostPointerCapture={clearDrag} onChange={e => {
            const tick = Number(e.target.value);
            if (dragging.current) { setDragTick(tick); return; }
            if (replayFile) playback.seek(tick);
            else watchRecording(liveRound - 1, tick);
          }}/>
          {futureAvailable && recordedPercent > 0 && <span aria-hidden="true" title="실시간 기록 끝" className="pointer-events-none absolute top-1/2 -translate-y-1/2 h-4 w-px bg-slate-600 dark:bg-slate-100" style={{ left: `clamp(7.5px, ${recordedPercent}%, calc(100% - 7.5px))` }}/>}
          </div>
        </div>
        <div role="group" aria-label="재생 조작" className="flex flex-wrap items-center justify-center sm:justify-between gap-2 w-full rounded-b-xl border bg-card px-3 py-2 shadow-sm">
          <div className="flex flex-wrap items-center justify-center gap-1.5 [&>button]:px-2.5 [&>button]:text-xs sm:[&>button]:text-sm">
          {replayFile ? <>
            <Button className="min-w-20 gap-1.5" onClick={playback.toggle} disabled={playback.seeking}>{playback.playing ? <Pause aria-hidden="true"/> : <Play aria-hidden="true"/>}{playback.playing ? '일시 정지' : '재생'}</Button>
            <Button variant="outline" disabled={playback.playing || playback.seeking || (playback.index === 0 && playback.tick === 0)} onClick={playback.stepBack}><StepBack aria-hidden="true"/>한 틱 뒤로</Button>
            <Button variant="outline" disabled={playback.playing || playback.seeking} onClick={playback.step}><StepForward aria-hidden="true"/>한 틱 진행</Button>
          </> : !finished && <>
            <Button className="min-w-20 gap-1.5" disabled={playback.seeking} onClick={game.pause}>{paused ? <Play aria-hidden="true"/> : <Pause aria-hidden="true"/>}{paused ? '계속' : '일시 정지'}</Button>
            <Button variant="outline" disabled={playback.seeking || !paused || (liveRound === 1 && liveTick === 0)} onClick={() => liveTick > 0 ? watchRecording(liveRound - 1, liveTick - 1) : watchRecording(liveRound - 2, game.session.current?.replay().rounds[liveRound - 2].ticks ?? 0)}><StepBack aria-hidden="true"/>한 틱 뒤로</Button>
            <Button variant="outline" disabled={playback.seeking || !paused} onClick={game.singleStep}><StepForward aria-hidden="true"/>한 틱 진행</Button>
          </>}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
          <SpectateSpeedControl target={config.speed} actual={actual} onChange={speed => patch({ speed })}/>
          <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm">단축키</Button>
            </DialogTrigger>
            <DialogContent container={document.fullscreenElement === root.current ? root.current : undefined} className="max-h-[90vh] max-w-sm overflow-y-auto" aria-describedby={undefined}>
              <DialogHeader><DialogTitle>관전 단축키</DialogTitle></DialogHeader>
              <dl className="divide-y text-sm">
                {[
                  ['재생 / 일시 정지', 'Space', 'K'],
                  ['한 틱 뒤로 / 앞으로', ',', '.'],
                  ['5초 뒤로 / 앞으로', '←', '→'],
                  ['라운드 처음 / 끝', 'Home', 'End'],
                  ['라운드 위치 (0~90%)', '0~9'],
                  ['배속 낮추기 / 높이기', '[', ']'],
                  ['전체 화면 전환', 'F'],
                  ['통계 표시 / 숨기기', 'S'],
                  ['단축키 열기', '?'],
                  ['닫기', 'Esc'],
                ].map(([action, ...keys]) => (
                  <div key={action} className="flex items-center justify-between gap-2 py-2">
                    <dt>{action}</dt>
                    <dd className="flex gap-1">
                      {keys.map(key => (
                        <kbd key={key} className="min-w-7 rounded border border-b-2 bg-muted px-2 py-1 text-center font-mono text-xs font-semibold">{key}</kbd>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </DialogContent>
          </Dialog>
          <Button variant="outline" onClick={toggleFocus}>{focus ? <Minimize className="w-4 h-4 mr-1"/> : <Maximize className="w-4 h-4 mr-1"/>}{focus ? '전체 화면 종료' : '전체 화면'}</Button>
          </div>
        </div>
        <div role="group" aria-label="경기 관리" className="flex flex-wrap justify-center gap-1 mt-1 [&>button]:h-9 [&>button]:text-xs">
          {replayFile && <>
            <Button variant="outline" onClick={playback.restart}>처음부터</Button>
            {replaySource === 'live' && preloadedReplay.current && (preloadedReplay.current.rounds.length > replayFile.rounds.length || (preloadedReplay.current.rounds[playback.index]?.ticks ?? 0) > replayFile.rounds[playback.index].ticks) &&
              <Button variant="outline" onClick={() => {
                try { playback.open(parseReplay(preloadedReplay.current!), playback.index, playback.tick); }
                catch { setNotice('미리 계산한 경기를 불러오지 못했습니다.'); }
              }}>미리 계산 갱신</Button>}
            {replaySource !== 'live' && <Button variant="outline" onClick={() => { if (ready && focus) void exitFocus(); playback.close(); clearDiagnostics(); setReplaySource(null); if (startInReplay) navigate('/spectate', { replace: true }); }}>관전으로 돌아가기</Button>}
          </>}
          {!replayFile && !finished && <><Button variant="outline" onClick={download}><Download className="w-4 h-4 mr-1"/>리플레이 저장</Button><Button variant="outline" onClick={reset}>설정으로 돌아가기</Button></>}
        </div>
        <div className="w-full space-y-2 mt-1 text-muted-foreground">
          {!replayFile && preloadedRounds.length > 0 && <p className="text-xs text-center text-muted-foreground">미리 계산된 경기 구간까지 탐색할 수 있습니다.</p>}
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
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 mt-2 rounded-lg border bg-card px-2 py-1.5">
          <Button size="sm" aria-expanded={config.showStats} variant="ghost" onClick={() => patch({ showStats: !config.showStats })}>{config.showStats ? '통계 숨기기' : '통계 표시'}</Button>
          <Button size="sm" variant={!total ? 'default' : 'outline'} aria-pressed={!total} onClick={() => setTotal(false)}>{!total && <span aria-hidden="true">✓ </span>}현재 라운드</Button>
          <Button size="sm" variant={total ? 'default' : 'outline'} aria-pressed={total} onClick={() => setTotal(true)}>{total && <span aria-hidden="true">✓ </span>}전체 경기</Button>
          <span className="text-xs self-center text-center text-muted-foreground">시드 {replayFile?.seed ?? liveConfig.seed} · {MAPS[replayFile?.map ?? liveConfig.map].nameKo} · {replayFile?.maxRounds ?? liveConfig.maxRounds}라운드 · {(replayFile?.seconds ?? liveConfig.seconds) ? `${replayFile?.seconds ?? liveConfig.seconds}초` : '시간 무제한'}</span>
        </div>
        <div className="grid gap-3 mt-3 sm:grid-cols-2">
          {sidePanel(0)}
          {sidePanel(1)}
        </div>
      </>}
        {fileError && <p role="alert" className="text-xs text-destructive mt-2">{fileError}</p>}
        {notice && <p role="status" className="text-xs text-muted-foreground mt-2">{notice}</p>}
    </main>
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
