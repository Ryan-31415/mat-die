import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { createRound, LOGIC_TICK_MS, type GameEngineState } from '@/engine/round';
import { CHARACTERS, type CharacterType } from '@/types/game';
import { AI_PRESET_IDS, createAISettings, type AIPreset } from '@/types/ai';
import { MAPS, type MapId } from '@/types/map';
import { createSeededEngineRandom } from '@/engine/random';
import { createDifficultyRuntime, createDifficultySession, stepDifficulty } from '@/ai/difficulty/difficulty';
import type { EngineController } from '@/types/engineRuntime';
import ArenaView from '@/components/game/ArenaView';

interface SpectateConfig {
  p1: CharacterType; p2: CharacterType; difficulty: AIPreset; map: MapId; seed: number; seconds: number;
}

/** Same difficulty pipeline as gameplay; independent AI seeds per side. */
function aiController(difficulty: AIPreset, seed: number, side: 1 | 2): EngineController {
  const settings = createAISettings(difficulty);
  return {
    initial: () => createDifficultyRuntime(createDifficultySession(seed)),
    reset: previous => createDifficultyRuntime(previous.session),
    step: (world, previous) => {
      const state = stepDifficulty(world, settings, previous, side);
      return { keys: state.keys, state };
    },
  };
}

const Spectate = () => {
  const [config, setConfig] = useState<SpectateConfig>({
    p1: 'gladiator', p2: 'archer', difficulty: 'hard', map: 'default', seed: 731, seconds: 60,
  });
  const [running, setRunning] = useState(false);
  const [state, setState] = useState<GameEngineState | null>(null);
  const gameRef = useRef<ReturnType<typeof createRound> | null>(null);

  const start = useCallback(() => {
    const game = createRound({
      players: [CHARACTERS[config.p1], CHARACTERS[config.p2]],
      gameMode: 'multi', mapId: config.map, roundTimeLimit: config.seconds,
      seed: config.seed, startTime: 10_000, collectDiagnostics: false,
      runtime: {
        random: createSeededEngineRandom(config.seed),
        controllers: {
          1: aiController(config.difficulty, (config.seed ^ 0x9e3779b1) >>> 0, 1),
          2: aiController(config.difficulty, (config.seed ^ 0x85ebca6b) >>> 0, 2),
        },
      },
    });
    gameRef.current = game;
    setState(game.state);
    setRunning(true);
  }, [config]);

  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    let carry = 0;
    let raf = 0;
    const frame = (now: number) => {
      carry += now - last;
      last = now;
      const game = gameRef.current!;
      while (carry >= LOGIC_TICK_MS && game.state.isRoundActive) {
        carry -= LOGIC_TICK_MS;
        game.step({ a: false, d: false, w: false, s: false, space: false, f: false, g: false, h: false,
          arrowLeft: false, arrowRight: false, arrowUp: false, arrowDown: false, enter: false, shift: false, backslash: false });
      }
      setState(game.state);
      if (!game.state.isRoundActive) { setRunning(false); return; }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [running]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-b from-background to-muted p-4 gap-4">
      <div className="flex items-center gap-4">
        <h1 className="text-2xl font-bold">AI 관전</h1>
        <Link to="/" className="text-sm text-muted-foreground underline">메인 메뉴로</Link>
      </div>

      {!running && !state && (
        <div className="flex flex-col gap-3 border rounded-lg p-6 bg-card">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <label className="flex flex-col gap-1">
              플레이어 1
              <select className="border rounded p-1" value={config.p1}
                onChange={event => setConfig({ ...config, p1: event.target.value as CharacterType })}>
                {Object.keys(CHARACTERS).map(id => <option key={id} value={id}>{CHARACTERS[id].nameKo}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              플레이어 2
              <select className="border rounded p-1" value={config.p2}
                onChange={event => setConfig({ ...config, p2: event.target.value as CharacterType })}>
                {Object.keys(CHARACTERS).map(id => <option key={id} value={id}>{CHARACTERS[id].nameKo}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              난이도
              <select className="border rounded p-1" value={config.difficulty}
                onChange={event => setConfig({ ...config, difficulty: event.target.value as AIPreset })}>
                {AI_PRESET_IDS.map(id => <option key={id} value={id}>{id}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              맵
              <select className="border rounded p-1" value={config.map}
                onChange={event => setConfig({ ...config, map: event.target.value as MapId })}>
                {Object.keys(MAPS).map(id => <option key={id} value={id}>{MAPS[id].nameKo}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              시드
              <input className="border rounded p-1" type="number" value={config.seed}
                onChange={event => setConfig({ ...config, seed: Number(event.target.value) || 0 })} />
            </label>
            <label className="flex flex-col gap-1">
              라운드 시간(초)
              <input className="border rounded p-1" type="number" min={5} max={600} value={config.seconds}
                onChange={event => setConfig({ ...config, seconds: Number(event.target.value) || 60 })} />
            </label>
          </div>
          <button className="mt-2 px-4 py-2 rounded bg-primary text-primary-foreground font-semibold" onClick={start}>
            관전 시작
          </button>
          <p className="text-xs text-muted-foreground">두 AI가 같은 난이도로 맞붙습니다. 같은 시드면 같은 경기가 재현됩니다.</p>
        </div>
      )}

      {state && (
        <>
          <ArenaView state={state} mapId={config.map}
            player1Character={CHARACTERS[config.p1]} player2Character={CHARACTERS[config.p2]}>
            {!state.isRoundActive && (
              <div className="absolute inset-0 bg-background/80 flex items-center justify-center">
                <div className="text-center">
                  <h2 className="text-3xl font-bold mb-2">경기 종료</h2>
                  <p className="text-xl text-primary font-bold">
                    {state.roundWinner === 'draw' ? '무승부' : `플레이어 ${state.roundWinner} 승리`}
                  </p>
                  <button className="mt-3 px-4 py-2 rounded border" onClick={() => { setState(null); }}>설정으로</button>
                </div>
              </div>
            )}
          </ArenaView>
          {state.isRoundActive && (
            <button className="px-3 py-1 rounded border" onClick={() => setRunning(value => !value)}>
              {running ? '일시 정지' : '계속'}
            </button>
          )}
        </>
      )}
    </div>
  );
};

export default Spectate;
