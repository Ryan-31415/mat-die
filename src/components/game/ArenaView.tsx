import { ARENA, type Character } from '@/types/game';
import { MAPS, type MapId } from '@/types/map';
import type { GameEngineState } from '@/engine/round';
import { visualActorId } from '@/types/combatVisual';
import PlayerRenderer from './PlayerRenderer';
import ProjectileRenderer from './ProjectileRenderer';
import ExplosionRenderer from './ExplosionRenderer';
import HazardRenderer from './HazardRenderer';
import PlatformRenderer from './PlatformRenderer';
import MapEffectsRenderer from './MapEffectsRenderer';
import { sampleAnimation } from './visualClock';

/** Presentational arena shared by replay playback and AI spectating. */
const ArenaView = ({ state, mapId, player1Character, player2Character, children }: {
  state: GameEngineState;
  mapId: MapId;
  player1Character: Character;
  player2Character: Character;
  children?: React.ReactNode;
}) => {
  const map = MAPS[mapId];
  return (
    <div
      className={`relative border-4 border-primary/50 rounded-lg overflow-hidden bg-gradient-to-b ${map.bgGradient}`}
      style={{ width: ARENA.width, height: ARENA.height, ...map.arenaStyle }}
    >
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute border-2 border-dashed border-primary/20"
          style={{ left: ARENA.padding, top: ARENA.padding, right: ARENA.padding, bottom: ARENA.padding }} />
      </div>

      <div className="absolute left-0 right-0 h-1" style={{
        bottom: ARENA.padding,
        background: map.groundStyle?.background || undefined,
        boxShadow: map.groundStyle?.boxShadow as string || undefined,
        ...(map.hasLavaFloor ? {
          height: '20px', bottom: 0,
          background: map.groundStyle?.background,
          boxShadow: map.groundStyle?.boxShadow as string,
          animation: 'pulse 1s infinite',
          ...sampleAnimation(state.combatVisual.time),
        } : {}),
      }} />

      <MapEffectsRenderer now={state.now} visualTime={state.combatVisual.time} mapId={mapId} players={state.players}
        isRoundActive={state.isRoundActive}
        sandstormActive={state.sandstormActive} sandstormDirection={state.sandstormDirection}
        lightningStrikes={state.lightningStrikes} soulZones={state.soulZones}
        vineShields={state.vineShields} fallingLeaves={state.fallingLeaves} />

      {state.platforms.map(platform => (
        <PlatformRenderer key={platform.id} platform={platform} mapId={mapId} />
      ))}
      {state.hazardZones.map(zone => (
        <HazardRenderer now={state.now} key={zone.id} zone={zone} />
      ))}
      {state.projectiles.map(projectile => (
        <ProjectileRenderer now={state.now} key={projectile.id} projectile={projectile} />
      ))}
      <PlayerRenderer now={state.now} player={state.players[0]} character={player1Character}
        attack={state.combatVisual.attacks[visualActorId(state.players[0])]}
        visualTime={state.combatVisual.time} />
      <PlayerRenderer now={state.now} player={state.players[1]} character={player2Character}
        attack={state.combatVisual.attacks[visualActorId(state.players[1])]}
        visualTime={state.combatVisual.time} />
      {state.clones.map((clone, index) => (
        <PlayerRenderer now={state.now} key={visualActorId(clone, index)} player={clone}
          character={clone.character!}
          attack={state.combatVisual.attacks[visualActorId(clone, index)]}
          visualTime={state.combatVisual.time} />
      ))}
      {state.explosionEffects.map(effect => (
        <ExplosionRenderer key={effect.id} effect={effect} now={state.now} />
      ))}
      {children}
    </div>
  );
};

export default ArenaView;
