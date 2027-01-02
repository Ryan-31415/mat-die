import { sampleAnimation } from './visualClock';
import { motionKey } from '@/rendering/arena/playback';
import { CloneHealthBar, PlayerIndicators } from './arena/PlayerIndicators';
import { Player, Character, PLAYER_SIZE } from '@/types/game';
import { visualActorId, type BasicAttackVisual } from '@/types/combatVisual';
import WeaponVisual from './weapons/WeaponVisual';
import { weaponPose } from './weapons/weaponPose';

interface PlayerRendererProps {
  sampled?: boolean;
  now?: number;
  player: Player;
  character: Character;
  attack?: BasicAttackVisual;
  visualTime?: number;
  cloneIndex?: number;
}

const PlayerRenderer = ({ now = Date.now(), sampled, player, character, attack, visualTime = 0, cloneIndex }: PlayerRendererProps) => {
  const pose = weaponPose(character.id, attack ? visualTime - attack.startedAt : null, player);
  const trailPositions = player.trailPositions || [];

  return (
    <>
      {/* Reaper ultimate trail effects */}
      {player.isFlying && character.id === 'reaper' && trailPositions.length > 0 && (
        <>
          {trailPositions.map((trailPos, index) => {
            const age = now - trailPos.timestamp;
            const lifetime = 600;
            const progress = Math.min(1, age / lifetime);
            const opacity = (1 - progress) * 0.34;
            const scale = 2.2 * (1.04 + progress * 0.08);

            return (
              <div
                key={`trail-${index}-${trailPos.timestamp}`}
                className="absolute pointer-events-none rounded-full"
                style={{
                  left: trailPos.x - PLAYER_SIZE / 2,
                  top: trailPos.y - PLAYER_SIZE / 2,
                  width: PLAYER_SIZE,
                  height: PLAYER_SIZE,
                  opacity,
                  transform: `scale(${scale})`,
                  background: 'radial-gradient(circle, #94a3b8 0%, #475569 48%, #0f172a 100%)',
                  border: '1px solid rgba(203, 213, 225, 0.8)',
                  boxShadow: `0 0 ${22 * (1 - progress * 0.45)}px rgba(148, 163, 184, 0.8)`,
                  filter: `blur(${0.4 + progress * 1.1}px)`,
                  zIndex: 1,
                }}
              />
            );
          })}
        </>
      )}

      {/* Mage ultimate fire particles */}
      {player.mageUltimateDuration > 0 && character.id === 'mage' && (
        <>
          {[...Array(8)].map((_, i) => {
            const angle = (i / 8) * Math.PI * 2 + (now / 300);
            const radius = 30 + Math.sin(now / 200 + i) * 8;
            const offsetX = Math.cos(angle) * radius;
            const offsetY = Math.sin(angle) * radius;
            return (
              <div
                key={`fire-particle-${i}`}
                className="absolute rounded-full"
                style={{
                  left: player.x + PLAYER_SIZE / 2 + offsetX - 4,
                  top: player.y + PLAYER_SIZE / 2 + offsetY - 4,
                  width: 8 + Math.sin(now / 100 + i) * 3,
                  height: 8 + Math.sin(now / 100 + i) * 3,
                  background: `radial-gradient(circle, rgba(255, ${150 + Math.sin(now / 100 + i) * 50}, 0, 1), rgba(255, 50, 0, 0.6))`,
                  boxShadow: '0 0 8px rgba(255, 100, 0, 0.8)',
                  zIndex: 5,
                }}
              />
            );
          })}
        </>
      )}

      <div
        className="absolute"
        style={{
          left: player.x,
          top: player.y,
          width: PLAYER_SIZE,
          height: PLAYER_SIZE,
          opacity: player.isClone ? 0.4 : (player.isInvisible ? 0.3 : (player.isFlying ? 0.6 : 1)),
        }}
      >
        <CloneHealthBar player={player} />
        {/* Character body */}
        <div
          data-arena-motion={motionKey.actor(visualActorId(player, cloneIndex))}
          className={`w-full h-full border-2 border-foreground/50 ${player.isUsingSkill || player.isChargingSkill || player.isUsingUltimate
            ? 'animate-pulse'
            : ''
            } ${player.isStunned ? 'opacity-50' : ''} ${player.isFlying ? 'rounded-full' : 'rounded-lg'}`}
          style={{
            ...(sampled ? sampleAnimation(visualTime) : {}),
            backgroundColor: player.isFlying ? '#1e293b' : character.color,
            background: player.isFlying ? 'radial-gradient(circle, #475569 0%, #0f172a 100%)' : character.color,
            boxShadow: (player.buffDuration > 0 || player.isFlying)
              ? `0 0 ${player.isFlying ? '40px' : '20px'} ${player.isFlying ? '#4b5563' : character.color}`
              : undefined,
            transform: (player.isFlying && character.id === 'reaper') ? 'scale(2.2)' : `scaleX(${player.facingRight ? 1 : -1}) rotate(${pose.bodyAngle}deg)`,
            borderColor: player.isFlying ? '#64748b' : undefined,
          }}
        >
          {/* Face */}
          {!player.isFlying && (
            <div
              className="absolute flex gap-1 justify-center"
              style={{
                top: PLAYER_SIZE * 0.25,
                left: 0,
                right: 0,
              }}
            >
              {/* Eyes */}
              <div className="w-2 h-2 bg-background rounded-full" />
              <div className="w-2 h-2 bg-background rounded-full" />
            </div>
          )}

          {/* Dash trail for ninja */}
          {player.isDashing && (
            <>
              {[34, 20, 8].map((offset, index) => (
                <div
                  key={`ninja-dash-afterimage-${offset}`}
                  className="absolute inset-0 rounded-lg pointer-events-none"
                  style={{
                    background: `linear-gradient(90deg, ${character.color} 0%, ${character.color}cc 55%, ${character.color}00 100%)`,
                    border: `1px solid ${character.color}99`,
                    boxShadow: `0 0 ${12 - index * 2}px ${character.color}88`,
                    opacity: 0.12 + index * 0.07,
                    filter: `blur(${2 - index * 0.5}px)`,
                    transform: `translateX(-${offset}px) scaleX(${1.08 - index * 0.03})`,
                  }}
                />
              ))}
            </>
          )}
        </div>

        {/* Shield occupies its own front layer; labels stay outside direction transforms. */}
        {player.isShielding && (
          <svg aria-hidden="true" focusable="false" className="absolute pointer-events-none"
            width={22} height={64} viewBox="0 0 22 64"
            style={{
              [player.facingRight ? 'left' : 'right']: PLAYER_SIZE - 10,
              top: PLAYER_SIZE / 2,
              transform: 'translateY(-50%)',
              zIndex: 5,
            }}>
            <g transform={player.facingRight ? undefined : 'translate(22 0) scale(-1 1)'}
              stroke="#172033" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round">
              <path d="M9 24 H12 V40 H9 Q4 40 4 35 V29 Q4 24 9 24Z" fill="#6b3d2a" />
              <path d="M8 5 L12 2 L15 6 V56 L12 62 L8 58Z" fill="#d8aa51" />
              <path d="M12 4 L17 8 V54 L12 60Z" fill="#b8c8d9" />
              <path d="M14 10 V29" stroke="#f1f5f9" strokeWidth="1" />
              <path d="M14 36 V53" stroke="#71869b" strokeWidth="1" />
            </g>
          </svg>
        )}

        <PlayerIndicators player={player} character={character} now={now} />
      </div>
      <WeaponVisual player={player} attack={attack} visualTime={visualTime} />
    </>
  );
};

export default PlayerRenderer;
