import { memo } from 'react';
import ArenaScene, { type ArenaPreview } from './arena/ArenaScene';
import type { MatchProgress } from '@/engine/match';
import { Character, ARENA } from '@/types/game';
import { MapId, MAPS } from '@/types/map';
import { useGameMatch } from '@/hooks/useGameEngine';
import { useKeyboard } from '@/hooks/useKeyboard';
import GameUI from './GameUI';
import type { AILearningSession } from '@/ai/difficulty/state';
import type { AISettings } from '@/types/ai';

interface GameArenaProps {
  player1Character: Character;
  player2Character: Character;
  settings: {
    maxRounds: number;
    roundTimeLimit: number;
    soundEnabled: boolean;
    ai?: AISettings;
  };
  onMatchEnd: (progress: MatchProgress) => void;
  onReturnToMenu: () => void;
  gameMode: 'single' | 'multi';
  mapId: MapId;
  aiSessionRef?: React.MutableRefObject<AILearningSession>;
  renderPreview?: ArenaPreview;
}

const developmentPreview: ArenaPreview | undefined =
  import.meta.env.DEV && new URLSearchParams(window.location.search).get('renderer') === 'dom'
    ? { backend: 'dom' }
    : undefined;

const GameArena = ({
  player1Character,
  player2Character,
  settings,
  onMatchEnd,
  onReturnToMenu,
  gameMode,
  mapId,
  aiSessionRef,
  renderPreview,
}: GameArenaProps) => {
  const map = MAPS[mapId];
  const input = useKeyboard();
  const { gameState, togglePause, matchProgress } = useGameMatch({
    players: [player1Character, player2Character],
    settings,
    gameMode,
    mapId,
    input,
    learningSessionRef: aiSessionRef,
    onMatchEnd,
  });

  const displayedRoundNumber = gameState.combatVisual.roundId;
  const scores = matchProgress.scores;
  const isFinalRoundDraw = gameState.roundWinner === 'draw' && !gameState.isOvertime && matchProgress.isOvertime;

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-b from-background to-muted p-4">
      <GameUI
        players={gameState.players}
        currentRound={displayedRoundNumber}
        maxRounds={settings.maxRounds}
        scores={scores}
        timeRemaining={gameState.roundTimeRemaining}
        isPaused={gameState.isPaused}
        onPause={togglePause}
        onReturnToMenu={onReturnToMenu}
        isOvertime={gameState.isOvertime}
      />

      {/* Arena */}
      <div
        className={`arena-frame relative border-4 border-primary/50 rounded-lg overflow-hidden bg-gradient-to-b ${map.bgGradient}`}
        style={{
          width: ARENA.width,
          height: ARENA.height,
          ...map.arenaStyle,
        }}
      >
        <ArenaScene preview={renderPreview ?? developmentPreview} gameState={gameState} mapId={mapId}
          player1Character={player1Character} player2Character={player2Character} />

        {/* Round winner overlay */}
        {gameState.roundWinner && (
          <div className="absolute inset-0 bg-background/80 flex items-center justify-center">
            <div className="text-center animate-scale-in">
              <h2 className="text-4xl font-bold mb-2">
                {gameState.isOvertime ? '연장전 종료!' : `라운드 ${displayedRoundNumber} 종료!`}
              </h2>
              <p className="text-2xl text-primary font-bold">
                {gameState.roundWinner === 'draw' ? (gameState.isOvertime ? '경기 종료 (무승부)' : '무승부!') : `플레이어 ${gameState.roundWinner} 승리!`}
              </p>
              {isFinalRoundDraw && (
                <p className="text-xl text-destructive mt-2 animate-pulse">
                  곧 연장전이 시작됩니다!
                </p>
              )}
            </div>
          </div>
        )}

        {/* Pause overlay */}
        {gameState.isPaused && (
          <div className="absolute inset-0 bg-background/80 flex items-center justify-center">
            <div className="text-center">
              <h2 className="text-4xl font-bold mb-4">일시 정지</h2>
              <p className="text-muted-foreground">일시 정지 버튼을 다시 눌러 계속하기</p>
            </div>
          </div>
        )}
      </div>

      <ControlReminder gameMode={gameMode} />
    </div>
  );
};

const ControlReminder = memo(function ControlReminder({ gameMode }: Pick<GameArenaProps, 'gameMode'>) {
  return (
    <div className="mt-4 flex gap-8 text-sm text-muted-foreground">
      <div>
        <span className="font-semibold text-primary">P1:</span> WASD 이동, F 공격, G 스킬, H 궁극기
      </div>
      {gameMode === 'multi' && (
        <div>
          <span className="font-semibold text-destructive">P2:</span> 화살표키 이동, Shift 평타, Enter 스킬, \ 궁극기
        </div>
      )}
      {gameMode === 'single' && (
        <div>
          <span className="font-semibold text-destructive">P2 (AI):</span> 컴퓨터 자동 조작
        </div>
      )}
    </div>
  );
});

export default GameArena;
