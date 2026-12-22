import { memo } from 'react';
import { Player } from '@/types/game';
import { Button } from '@/components/ui/button';
import { Pause, Play, Home } from 'lucide-react';

// Restrict the HUD to its visible inputs. Movement alone should never rebuild the status panels.
type DisplayStats = ReturnType<typeof snapshot>;

interface GameUIProps {
  players: [Player, Player];
  currentRound: number;
  maxRounds: number;
  scores: [number, number];
  timeRemaining: number;
  isPaused: boolean;
  onPause: () => void;
  onReturnToMenu: () => void;
  isOvertime?: boolean;
  playerLabels?: [string, string];
  pauseDisabled?: boolean;
}

type RoundInfoProps = Omit<GameUIProps, 'players' | 'scores' | 'playerLabels'> & {
  firstScore: number;
  secondScore: number;
};

const RoundInfo = memo(function RoundInfo({
  currentRound,
  maxRounds,
  firstScore,
  secondScore,
  timeRemaining,
  onPause,
  onReturnToMenu,
  isOvertime,
  isPaused,
  pauseDisabled,
}: RoundInfoProps) {
  const formatTime = (seconds: number) => {
    if (seconds >= 999) return '∞';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <>
      {/* Top bar: Round info and timer */}
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="icon" aria-label="메인 메뉴" onClick={onReturnToMenu}>
          <Home className="h-5 w-5" />
        </Button>

        <div className="text-center">
          <div className="text-lg font-bold">
            {isOvertime ? (
              <span className="text-destructive animate-pulse">연장전 (데미지 2x + 마나 2x)</span>
            ) : (
              `라운드 ${currentRound} / ${maxRounds}`
            )}
          </div>
          <div className="text-2xl font-mono font-bold text-primary">
            {formatTime(timeRemaining)}
          </div>
        </div>

        <Button variant="ghost" size="icon" aria-label={isPaused ? "관전 재개" : "경기 일시 정지"} disabled={pauseDisabled} onClick={onPause}>
          {isPaused ? <Play className="h-5 w-5" /> : <Pause className="h-5 w-5" />}
        </Button>
      </div>

      {/* Score display */}
      <div className="flex justify-center gap-4 text-xl font-bold">
        <span className="text-primary">P1: {firstScore}</span>
        <span className="text-muted-foreground">-</span>
        <span className="text-destructive">P2: {secondScore}</span>
      </div>
    </>
  );
});

export default function GameUI({ players, scores, currentRound, maxRounds, timeRemaining, isOvertime,
  onPause, onReturnToMenu, isPaused, pauseDisabled, playerLabels }: GameUIProps) {
  // Engine objects can be mutated between ticks. Compare independent snapshots of visible fields.
  return (
    <div className="w-full max-w-4xl mb-4 space-y-2 min-h-fit">
      <RoundInfo currentRound={currentRound} maxRounds={maxRounds} firstScore={scores[0]} secondScore={scores[1]}
        timeRemaining={Math.floor(timeRemaining)} isOvertime={isOvertime} isPaused={isPaused} pauseDisabled={pauseDisabled}
        onPause={onPause} onReturnToMenu={onReturnToMenu} />
      <div className="flex justify-between gap-4">
        <PlayerStats player={snapshot(players[0])} label={playerLabels?.[0]} isPlayer1 />
        <PlayerStats player={snapshot(players[1])} label={playerLabels?.[1]} isPlayer1={false} />
      </div>
    </div>
  );
}

interface PlayerStatsProps {
  player: DisplayStats;
  isPlayer1: boolean;
  label?: string;
}

const PlayerStats = memo(function PlayerStats({ player, isPlayer1, label }: PlayerStatsProps) {
  const character = player.character;
  if (!character) return null;

  const healthPercent = (player.health / player.maxHealth) * 100;
  const manaPercent = (player.mana / player.maxMana) * 100;
  const skillCooldownPercent = character.skill.cooldown > 0
    ? ((character.skill.cooldown - player.skillCooldownRemaining) / character.skill.cooldown) * 100
    : 100;
  const skillUnavailable = player.skillCooldownRemaining > 0 || player.mana < character.skill.manaCost;

  return (
    <div className={`flex-1 min-w-0 p-3 rounded-lg border ${isPlayer1 ? 'border-primary/50' : 'border-destructive/50'}`}>
      <div className="flex items-center justify-between mb-2">
        <span
          className={`font-bold ${isPlayer1 ? 'text-primary' : 'text-destructive'}`}
        >
          P{player.id} - {character.nameKo}{label && <span className="ml-2 text-xs font-medium text-muted-foreground">{label}</span>}
        </span>
        <div
          className="w-6 h-6 rounded"
          style={{ backgroundColor: character.color }}
        />
      </div>

      {/* Health bar */}
      <div className="space-y-1 mb-2">
        <div className="flex justify-between text-xs">
          <span>체력</span>
          <span>{Math.floor(player.health)} / {player.maxHealth}</span>
        </div>
        <div className="h-3 bg-muted rounded-full overflow-hidden">
          <div
            className="h-full bg-red-500 transition-all duration-100"
            style={{ width: `${healthPercent}%` }}
          />
        </div>
      </div>

      {/* Mana bar */}
      <div className="space-y-1 mb-2">
        <div className="flex justify-between text-xs">
          <span>마나</span>
          <span>{Math.floor(player.mana)} / {player.maxMana}</span>
        </div>
        <div className="h-3 bg-muted rounded-full overflow-hidden">
          <div
            className="h-full bg-blue-500"
            style={{ width: `${manaPercent}%` }}
          />
        </div>
      </div>

      {/* Skill cooldown */}
      <div className="flex gap-2">
        <div className="flex-1">
          <div className="text-xs mb-1">스킬 ({character.skill.manaCost}%)</div>
          <div className="h-2 bg-muted rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-100 ${skillUnavailable ? 'bg-muted-foreground' : 'bg-violet-500'
                }`}
              style={{ width: `${skillCooldownPercent}%` }}
            />
          </div>
        </div>

        <div className="flex-1">
          <div className="text-xs mb-1">궁극기 (100%)</div>
          <div className="h-2 bg-muted rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-100 ${Math.floor(player.mana) >= 100 ? 'bg-amber-500' : 'bg-amber-500/50'
                }`}
              style={{ width: `${manaPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Reserve two rows even when empty so effects never move the arena. */}
      <div
        role="region"
        aria-label={`P${player.id} 상태 효과`}
        tabIndex={0}
        className="mt-2 h-12 overflow-y-auto flex flex-wrap content-start gap-1 [&>span]:shrink-0 [&>span]:whitespace-nowrap"
      >
        {player.isSilenced && (
          <span className="text-xs px-1.5 py-0.5 bg-gray-500/20 text-gray-400 rounded">
            침묵 {(player.silenceDuration / 1000).toFixed(1)}s
          </span>
        )}
        {player.isHacked && (
          <span className="text-xs px-1.5 py-0.5 bg-lime-500/20 text-lime-500 rounded animate-pulse">
            해킹 {(player.hackedDuration / 1000).toFixed(1)}s
          </span>
        )}
        {player.isFrozen && (
          <span className="text-xs px-1.5 py-0.5 bg-sky-500/20 text-sky-500 rounded animate-pulse">
            빙결 {(player.frozenDuration / 1000).toFixed(1)}s
          </span>
        )}
        {player.freezeGauge > 0 && !player.isFrozen && (
          <span className="text-xs px-1.5 py-0.5 bg-sky-500/20 text-sky-400 rounded">
            결빙 {player.freezeGauge} / 5
          </span>
        )}
        {player.buffDuration > 0 && (
          <span className="text-xs px-1.5 py-0.5 bg-amber-500/20 text-amber-500 rounded">
            버프 {(player.buffDuration / 1000).toFixed(1)}s
          </span>
        )}
        {player.isPoisoned && (
          <span className="text-xs px-1.5 py-0.5 bg-green-500/20 text-green-500 rounded">
            독 {(player.poisonDuration / 1000).toFixed(1)}s
          </span>
        )}
        {player.isSlowed && (
          <span className="text-xs px-1.5 py-0.5 bg-blue-500/20 text-blue-500 rounded">
            둔화 {(player.slowDuration / 1000).toFixed(1)}s
          </span>
        )}
        {player.isStunned && (
          <span className="text-xs px-1.5 py-0.5 bg-yellow-500/20 text-yellow-500 rounded">
            기절 {(player.stunDuration / 1000).toFixed(1)}s
          </span>
        )}
        {player.isInvisible && (
          <span className="text-xs px-1.5 py-0.5 bg-purple-500/20 text-purple-500 rounded">
            은신 {(player.invisibleDuration / 1000).toFixed(1)}s
          </span>
        )}
        {player.regenDuration > 0 && (
          <span className="text-xs px-1.5 py-0.5 bg-pink-400/20 text-pink-400 rounded animate-pulse">
            재생 {(player.regenDuration / 1000).toFixed(1)}s
          </span>
        )}
        {player.isBurning && (
          <span className="text-xs px-1.5 py-0.5 bg-red-500/20 text-red-500 rounded">
            화상 {(player.burnDuration / 1000).toFixed(1)}s
          </span>
        )}
        {player.napalmDuration > 0 && (
          <span className="text-xs px-1.5 py-0.5 bg-orange-500/20 text-orange-500 rounded">
            네이팜 {(player.napalmDuration / 1000).toFixed(1)}s
          </span>
        )}
        {player.mageUltimateDuration > 0 && (
          <span className="text-xs px-1.5 py-0.5 bg-amber-500/20 text-amber-500 rounded">
            각성 {(player.mageUltimateDuration / 1000).toFixed(1)}s
          </span>
        )}
        {player.isMarked && (
          <span className="text-xs px-1.5 py-0.5 bg-red-500/20 text-red-500 rounded">
            표식 {(player.markDuration / 1000).toFixed(1)}s
          </span>
        )}
        {player.hunterFocusedDuration > 0 && (
          <span className="text-xs px-1.5 py-0.5 bg-amber-500/20 text-amber-500 rounded">
            집중 {(player.hunterFocusedDuration / 1000).toFixed(1)}s
          </span>
        )}
        {player.dodgesRemaining > 0 && (
          <span className="text-xs px-1.5 py-0.5 bg-gray-500/20 text-gray-500 rounded">
            회피 x {player.dodgesRemaining}
          </span>
        )}
        {player.invulnerableDuration > 0 && (
          <span className="text-xs px-1.5 py-0.5 bg-black-500/20 text-black-500 rounded">
            무적 {(player.invulnerableDuration / 1000).toFixed(1)}s
          </span>
        )}
        {player.poisonArrowsRemaining > 0 && (
          <span className="text-xs px-1.5 py-0.5 bg-green-500/20 text-green-500 rounded">
            독화살 x {player.poisonArrowsRemaining}
          </span>
        )}
      </div>
    </div>
  );
}, (previous, next) => {
  if (previous.isPlayer1 !== next.isPlayer1 || previous.label !== next.label) return false;
  for (const field in previous.player) {
    const key = field as keyof DisplayStats;
    if (previous.player[key] !== next.player[key]) return false;
  }
  return true;
});

function snapshot(player: Player) {
  return {
    character: player.character,
    health: player.health,
    maxHealth: player.maxHealth,
    mana: player.mana,
    maxMana: player.maxMana,
    skillCooldownRemaining: player.skillCooldownRemaining,
    id: player.id,
    isSilenced: player.isSilenced,
    silenceDuration: player.silenceDuration,
    isHacked: player.isHacked,
    hackedDuration: player.hackedDuration,
    isFrozen: player.isFrozen,
    frozenDuration: player.frozenDuration,
    freezeGauge: player.freezeGauge,
    buffDuration: player.buffDuration,
    isPoisoned: player.isPoisoned,
    poisonDuration: player.poisonDuration,
    isSlowed: player.isSlowed,
    slowDuration: player.slowDuration,
    isStunned: player.isStunned,
    stunDuration: player.stunDuration,
    isInvisible: player.isInvisible,
    invisibleDuration: player.invisibleDuration,
    regenDuration: player.regenDuration,
    isBurning: player.isBurning,
    burnDuration: player.burnDuration,
    napalmDuration: player.napalmDuration,
    mageUltimateDuration: player.mageUltimateDuration,
    isMarked: player.isMarked,
    markDuration: player.markDuration,
    hunterFocusedDuration: player.hunterFocusedDuration,
    dodgesRemaining: player.dodgesRemaining,
    invulnerableDuration: player.invulnerableDuration,
    poisonArrowsRemaining: player.poisonArrowsRemaining,
  };
}
