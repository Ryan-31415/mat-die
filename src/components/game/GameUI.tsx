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
  spectator?: boolean;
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
  spectator,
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
      <div className={spectator ? "flex items-center justify-between gap-2 sm:col-start-2 sm:row-start-1" : "flex items-center justify-between"}>
        <Button variant="ghost" size="icon" aria-label="메인 메뉴" onClick={onReturnToMenu}>
          <Home className="h-5 w-5" />
        </Button>

        <div className={spectator ? "flex flex-1 flex-col items-center gap-0.5 text-center" : "text-center"}>
          <div className={spectator ? "text-sm font-bold" : "text-lg font-bold"}>
            {isOvertime ? (
              <span className="text-destructive motion-safe:animate-pulse">연장전 (데미지 2x + 마나 2x)</span>
            ) : (
              <span className="whitespace-nowrap">라운드 {currentRound} / {maxRounds}</span>
            )}
          </div>
          <div className={spectator ? "text-3xl font-mono font-bold tabular-nums text-primary leading-none" : "text-2xl font-mono font-bold text-primary"}>
            {formatTime(timeRemaining)}
          </div>
        </div>

        {spectator ? <span aria-hidden="true" className="w-10 shrink-0"/> : <Button variant="ghost" size="icon" aria-label={isPaused ? "관전 재개" : "경기 일시 정지"} disabled={pauseDisabled} onClick={onPause}>
          {isPaused ? <Play className="h-5 w-5" /> : <Pause className="h-5 w-5" />}
        </Button>}
      </div>

      {/* Score display */}
      <div className={spectator ? "flex justify-center gap-3 font-bold tabular-nums sm:col-start-2 sm:row-start-2" : "flex justify-center gap-4 text-xl font-bold"}>
        <span className={spectator ? "text-slate-700 dark:text-slate-200" : "text-primary"}>P1: {firstScore}</span>
        <span className="text-muted-foreground">-</span>
        <span className={spectator ? "text-red-700 dark:text-red-300" : "text-destructive"}>P2: {secondScore}</span>
      </div>
    </>
  );
});

export default function GameUI({ players, scores, currentRound, maxRounds, timeRemaining, isOvertime,
  onPause, onReturnToMenu, isPaused, pauseDisabled, spectator, playerLabels }: GameUIProps) {
  // Engine objects can be mutated between ticks. Compare independent snapshots of visible fields.
  return (
    <div className={spectator ? "w-full grid gap-2 mb-2 rounded-xl border bg-card p-1.5 shadow-sm sm:grid-cols-[minmax(0,1fr)_minmax(184px,0.46fr)_minmax(0,1fr)] sm:items-center sm:content-center" : "w-full max-w-4xl mb-4 space-y-2 min-h-fit"}>
      <RoundInfo spectator={spectator} currentRound={currentRound} maxRounds={maxRounds} firstScore={scores[0]} secondScore={scores[1]}
        timeRemaining={Math.floor(timeRemaining)} isOvertime={isOvertime} isPaused={isPaused} pauseDisabled={pauseDisabled}
        onPause={onPause} onReturnToMenu={onReturnToMenu} />
      <div className={spectator ? "grid grid-cols-2 gap-2 sm:contents" : "flex justify-between gap-4"}>
        <PlayerStats compact={spectator} player={snapshot(players[0])} label={playerLabels?.[0]} isPlayer1 />
        <PlayerStats compact={spectator} player={snapshot(players[1])} label={playerLabels?.[1]} isPlayer1={false} />
      </div>
    </div>
  );
}

interface PlayerStatsProps {
  compact?: boolean;
  player: DisplayStats;
  isPlayer1: boolean;
  label?: string;
}

const PlayerStats = memo(function PlayerStats({ compact, player, isPlayer1, label }: PlayerStatsProps) {
  const character = player.character;
  if (!character) return null;

  const healthPercent = (player.health / player.maxHealth) * 100;
  const manaPercent = (player.mana / player.maxMana) * 100;
  const skillCooldownPercent = character.skill.cooldown > 0
    ? ((character.skill.cooldown - player.skillCooldownRemaining) / character.skill.cooldown) * 100
    : 100;
  const skillUnavailable = player.skillCooldownRemaining > 0 || player.mana < character.skill.manaCost;

  return (
    <div className={`flex-1 min-w-0 ${compact ? "p-2 text-sm bg-muted/30 sm:row-start-1 sm:row-span-2 " + (isPlayer1 ? "border-slate-300 dark:border-slate-600" : "border-red-200 dark:border-red-700") : "p-3 " + (isPlayer1 ? "border-primary/50" : "border-destructive/50")} rounded-lg border`}>
      <div className={compact ? "flex items-center justify-between mb-1" : "flex items-center justify-between mb-2"}>
        <span
          className={`font-bold ${isPlayer1 ? 'text-primary' : 'text-destructive'}`}
        >
          {compact ? <><span className={`inline-block rounded px-1.5 py-0.5 mr-1.5 text-[11px] font-bold text-white ${isPlayer1 ? 'bg-slate-700' : 'bg-red-600'}`}>P{player.id}</span><span className="text-foreground">{character.nameKo}</span></> : <>P{player.id} - {character.nameKo}</>}{label && <span className="ml-1.5 text-xs font-medium text-muted-foreground">{label}</span>}
        </span>
        <div
          className={compact ? "w-4 h-4 rounded-sm shrink-0 border" : "w-6 h-6 rounded"}
          title={compact ? "캐릭터 색상" : undefined}
          style={{ backgroundColor: character.color }}
        />
      </div>

      <div className={compact ? "sm:grid sm:grid-cols-2 sm:gap-2" : undefined}>
      {/* Health bar */}
      <div className={compact ? "mb-1" : "space-y-1 mb-2"}>
        <div className="flex justify-between text-xs">
          <span>체력</span>
          <span>{Math.floor(player.health)} / {player.maxHealth}</span>
        </div>
        <div className={`${compact ? "h-2" : "h-3"} bg-muted rounded-full overflow-hidden`}>
          <div
            className={`h-full motion-safe:transition-all duration-100 ${compact ? (isPlayer1 ? "bg-slate-600 dark:bg-slate-300" : "bg-red-500") : "bg-red-500"}`}
            style={{ width: `${healthPercent}%` }}
          />
        </div>
      </div>

      {/* Mana bar */}
      <div className={compact ? "mb-1" : "space-y-1 mb-2"}>
        <div className="flex justify-between text-xs">
          <span>마나</span>
          <span>{Math.floor(player.mana)} / {player.maxMana}</span>
        </div>
        <div className={`${compact ? "h-2" : "h-3"} bg-muted rounded-full overflow-hidden`}>
          <div
            className="h-full bg-blue-500"
            style={{ width: `${manaPercent}%` }}
          />
        </div>
      </div>

      </div>
      {/* Skill cooldown */}
      <div className="flex gap-2">
        <div className="flex-1">
          <div className="text-xs mb-1">{compact ? <span className="grid leading-4"><span className="font-medium whitespace-nowrap text-[10px] sm:text-xs">스킬 <span className="text-muted-foreground">마나 {character.skill.manaCost}%</span></span><span className="tabular-nums text-muted-foreground text-[10px] sm:text-xs">{player.skillCooldownRemaining > 0 ? `쿨타임 ${(player.skillCooldownRemaining / 1000).toFixed(1)}초` : player.mana < character.skill.manaCost ? '마나 부족' : '쿨타임 완료'}</span></span> : `스킬 (${character.skill.manaCost}%)`}</div>
          <div className="h-2 bg-muted rounded-full overflow-hidden">
            <div
              className={`h-full motion-safe:transition-all duration-100 ${skillUnavailable ? 'bg-muted-foreground' : 'bg-violet-500'
                }`}
              style={{ width: `${skillCooldownPercent}%` }}
            />
          </div>
        </div>

        <div className="flex-1">
          <div className="text-xs mb-1">{compact ? <span className="grid leading-4"><span className="font-medium whitespace-nowrap text-[10px] sm:text-xs">궁극기 <span className="text-muted-foreground">마나 100%</span></span><span className="tabular-nums text-muted-foreground text-[10px] sm:text-xs">{Math.floor(player.mana) >= 100 ? '충전 완료' : `충전 ${Math.floor(manaPercent)}%`}</span></span> : '궁극기 (100%)'}</div>
          <div className="h-2 bg-muted rounded-full overflow-hidden">
            <div
              className={`h-full motion-safe:transition-all duration-100 ${Math.floor(player.mana) >= 100 ? 'bg-amber-500' : 'bg-amber-500/50'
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
        className={`${compact ? "mt-1 h-6" : "mt-2 h-12"} overflow-y-auto flex flex-wrap content-start gap-1 [&>span]:shrink-0 [&>span]:whitespace-nowrap`}
      >
        {player.isSilenced && (
          <span className="text-xs px-1.5 py-0.5 bg-gray-500/20 text-gray-400 rounded">
            침묵 {(player.silenceDuration / 1000).toFixed(1)}s
          </span>
        )}
        {player.isHacked && (
          <span className="text-xs px-1.5 py-0.5 bg-lime-500/20 text-lime-500 rounded motion-safe:animate-pulse">
            해킹 {(player.hackedDuration / 1000).toFixed(1)}s
          </span>
        )}
        {player.isFrozen && (
          <span className="text-xs px-1.5 py-0.5 bg-sky-500/20 text-sky-500 rounded motion-safe:animate-pulse">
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
          <span className="text-xs px-1.5 py-0.5 bg-pink-400/20 text-pink-400 rounded motion-safe:animate-pulse">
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
