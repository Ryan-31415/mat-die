import { scientistCharge, statusLabels } from '@/rendering/arena/indicators';
import type { Character, Player } from '@/types/game';

export function CloneHealthBar({ player }: { player: Player }) {
  return (
    <>
      {/* Mini Health Bar for Clones */}
      {player.isClone && (
        <div style={{ zIndex: 8 }} className="absolute -top-8 left-0 right-0 h-1.5 bg-muted rounded-full overflow-hidden border border-background">
          <div
            className="h-full bg-red-500 transition-all duration-200"
            style={{ width: `${(player.health / player.maxHealth) * 100}%` }}
          />
        </div>
      )}
    </>
  );
}

export function PlayerIndicators({ player, character, now }: { player: Player; character: Character; now: number }) {
  const statusEffects = statusLabels(player, character);
  const charge = scientistCharge(player, character, now);

  return (
    <>
      {/* Scientist Charge Bar */}
      {charge && (
        <div style={{ zIndex: 8 }} className="absolute -top-10 left-1/2 -translate-x-1/2 w-12 h-2 bg-gray-700/80 rounded-full overflow-hidden border border-white/30">
          <div
            className="h-full transition-all duration-75"
            role="progressbar"
            aria-label="전자총 충전"
            aria-valuenow={charge.ratio * 100}
            style={{ width: `${charge.ratio * 100}%`, backgroundColor: charge.color }}
          />
        </div>
      )}

      {/* Player indicator */}
      {!player.isClone && (
        <div
          className={`absolute -top-6 left-1/2 -translate-x-1/2 text-xs font-bold px-2 py-0.5 rounded ${player.id === 1
            ? 'bg-primary text-primary-foreground'
            : 'bg-destructive text-destructive-foreground'
            }`}
          style={{ zIndex: 8 }}
        >
          P{player.id}
        </div>
      )}

      {/* Status effects */}
      {statusEffects.length > 0 && (
        <div
          className="absolute -bottom-5 left-1/2 -translate-x-1/2 flex gap-0.5 text-xs"
          style={{ zIndex: 8 }}
        >
          {statusEffects.map((effect, i) => (
            <span key={i} className="whitespace-nowrap">{effect}</span>
          ))}
        </div>
      )}
    </>
  );
}
