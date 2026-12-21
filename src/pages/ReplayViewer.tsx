import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { createRound, type GameEngineState } from '@/engine/round';
import { CHARACTERS, type CharacterType } from '@/types/game';
import type { MapId } from '@/types/map';
import ArenaView from '@/components/game/ArenaView';

interface ReplayFile {
  schemaVersion: number;
  matchId: number;
  map: MapId;
  ticks: number;
  startTime: number;
  environmentSeed: number;
  seconds: number;
  winner: 1 | 2 | 'draw' | null;
  termination: string;
  finalHealth: [number, number];
  p1: { difficulty: string; character: CharacterType; seed: number; version: string };
  p2: { difficulty: string; character: CharacterType; seed: number; version: string };
  p1Inputs: string;
  p2Inputs: string;
}

const KEY_BITS = ['a', 'd', 'w', 's', 'f', 'g', 'h',
  'arrowLeft', 'arrowRight', 'arrowUp', 'arrowDown', 'enter', 'shift', 'backslash'] as const;

function unpackInputs(packed: string, ticks: number): Uint8Array[] {
  const bytes = Uint8Array.from(atob(packed), c => c.charCodeAt(0));
  const inputs: Uint8Array[] = [];
  let bit = 0;
  for (let tick = 0; tick < ticks; tick++) {
    const row = new Uint8Array(KEY_BITS.length);
    for (let key = 0; key < KEY_BITS.length; key++) {
      row[key] = (bytes[bit >> 3] >> (bit & 7)) & 1;
      bit++;
    }
    inputs.push(row);
  }
  return inputs;
}

function inputsToKeys(bits: Uint8Array) {
  const keys = { a: false, d: false, w: false, s: false, space: false, f: false, g: false, h: false,
    arrowLeft: false, arrowRight: false, arrowUp: false, arrowDown: false, enter: false, shift: false, backslash: false };
  KEY_BITS.forEach((name, index) => { if (bits[index]) keys[name] = true; });
  return keys;
}

const SPEEDS = [0.5, 1, 2, 4];

const ReplayViewer = () => {
  const [replay, setReplay] = useState<ReplayFile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [tick, setTick] = useState(0);
  const gameRef = useRef<ReturnType<typeof createRound> | null>(null);
  const inputsRef = useRef<{ p1: Uint8Array[]; p2: Uint8Array[] } | null>(null);
  const tickRef = useRef(0);
  const [state, setState] = useState<GameEngineState | null>(null);

  const loadFile = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as ReplayFile;
        if (parsed.schemaVersion !== 1 || !parsed.p1Inputs || !parsed.p2Inputs) {
          throw new Error('지원하지 않는 리플레이 형식입니다.');
        }
        if (!CHARACTERS[parsed.p1.character] || !CHARACTERS[parsed.p2.character]) {
          throw new Error('리플레이의 캐릭터를 찾을 수 없습니다.');
        }
        const game = createRound({
          players: [CHARACTERS[parsed.p1.character], CHARACTERS[parsed.p2.character]],
          gameMode: 'multi', mapId: parsed.map, roundTimeLimit: parsed.seconds,
          seed: parsed.environmentSeed, startTime: parsed.startTime, collectDiagnostics: false,
        });
        gameRef.current = game;
        inputsRef.current = { p1: unpackInputs(parsed.p1Inputs, parsed.ticks), p2: unpackInputs(parsed.p2Inputs, parsed.ticks) };
        setReplay(parsed);
        setTick(0);
        setPlaying(false);
        setState(game.state);
        setError(null);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : '리플레이를 읽을 수 없습니다.');
      }
    };
    reader.readAsText(file);
  }, []);

  useEffect(() => {
    if (!playing || !gameRef.current || !inputsRef.current) return;
    let last = performance.now();
    let carry = 0;
    let raf = 0;
    const frame = (now: number) => {
      carry += (now - last) * speed;
      last = now;
      const game = gameRef.current!;
      const inputs = inputsRef.current!;
      while (carry >= 1000 / 60 && tickRef.current < inputs.p1.length) {
        carry -= 1000 / 60;
        const first = inputsToKeys(inputs.p1[tickRef.current]);
        const second = inputsToKeys(inputs.p2[tickRef.current]);
        const merged: Record<string, boolean> = {};
        for (const key of Object.keys(first)) merged[key] = first[key] || second[key];
        game.step(merged as typeof first);
        tickRef.current++;
      }
      setTick(tickRef.current);
      setState(game.state);
      if (tickRef.current >= inputs.p1.length || !game.state.isRoundActive) {
        setPlaying(false);
        return;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed]);

  useEffect(() => { tickRef.current = tick; }, [tick]);

  const restart = () => {
    if (!replay) return;
    loadFile(new File([JSON.stringify(replay)], 'replay.json', { type: 'application/json' }));
  };

  const seek = (target: number) => {
    if (!replay || !gameRef.current) return;
    // Fast-forward a fresh round to the requested tick.
    const game = createRound({
      players: [CHARACTERS[replay.p1.character], CHARACTERS[replay.p2.character]],
      gameMode: 'multi', mapId: replay.map, roundTimeLimit: replay.seconds,
      seed: replay.environmentSeed, startTime: replay.startTime, collectDiagnostics: false,
    });
    const inputs = inputsRef.current!;
    const limit = Math.min(target, inputs.p1.length);
    for (let index = 0; index < limit; index++) {
      const first = inputsToKeys(inputs.p1[index]);
      const second = inputsToKeys(inputs.p2[index]);
      const merged: Record<string, boolean> = {};
      for (const key of Object.keys(first)) merged[key] = first[key] || second[key];
      game.step(merged as typeof first);
    }
    gameRef.current = game;
    tickRef.current = limit;
    setTick(limit);
    setState(game.state);
  };

  const characters: [CharacterType, CharacterType] | null = replay ? [replay.p1.character, replay.p2.character] : null;

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-b from-background to-muted p-4 gap-4">
      <div className="flex items-center gap-4">
        <h1 className="text-2xl font-bold">벤치마크 리플레이</h1>
        <Link to="/" className="text-sm text-muted-foreground underline">메인 메뉴로</Link>
      </div>

      {!replay && (
        <div className="flex flex-col items-center gap-3 border-2 border-dashed border-primary/40 rounded-lg p-10">
          <p className="text-muted-foreground">벤치마크 결과 폴더의 <code>replays/&lt;경기&gt;.json</code> 파일을 선택하세요.</p>
          <input type="file" accept="application/json,.json" aria-label="리플레이 파일"
            onChange={event => { const file = event.target.files?.[0]; if (file) loadFile(file); }} />
          {error && <p className="text-destructive text-sm">{error}</p>}
        </div>
      )}

      {replay && characters && state && (
        <>
          <div className="flex items-center gap-6 text-sm">
            <span className="font-semibold text-primary">P1 {replay.p1.character} ({replay.p1.difficulty})</span>
            <span>vs</span>
            <span className="font-semibold text-destructive">P2 {replay.p2.character} ({replay.p2.difficulty})</span>
            <span className="text-muted-foreground">맵 {replay.map} · 시드 {replay.environmentSeed}</span>
          </div>

          <ArenaView state={state} mapId={replay.map} player1Character={CHARACTERS[characters[0]]} player2Character={CHARACTERS[characters[1]]}>
            {!state.isRoundActive && (
              <div className="absolute inset-0 bg-background/80 flex items-center justify-center">
                <div className="text-center">
                  <h2 className="text-3xl font-bold mb-2">경기 종료</h2>
                  <p className="text-xl text-primary font-bold">
                    {replay.winner === 'draw' ? '무승부' : `플레이어 ${replay.winner} 승리`}
                  </p>
                </div>
              </div>
            )}
          </ArenaView>

          <div className="flex items-center gap-3">
            <button className="px-3 py-1 rounded border" onClick={() => setPlaying(value => !value)}>
              {playing ? '일시 정지' : '재생'}
            </button>
            <button className="px-3 py-1 rounded border" onClick={restart}>처음부터</button>
            {SPEEDS.map(value => (
              <button key={value} className={`px-2 py-1 rounded border ${speed === value ? 'bg-primary text-primary-foreground' : ''}`}
                onClick={() => setSpeed(value)}>{value}x</button>
            ))}
            <span className="text-sm text-muted-foreground">{tick} / {replay.ticks} 틱</span>
          </div>
          <input type="range" min={0} max={replay.ticks} value={Math.min(tick, replay.ticks)}
            aria-label="재생 위치" className="w-96"
            onChange={event => { setPlaying(false); seek(Number(event.target.value)); }} />
        </>
      )}
    </div>
  );
};

export default ReplayViewer;
