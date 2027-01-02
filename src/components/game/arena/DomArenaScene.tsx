import { sampleAnimation } from '../visualClock';
import { useLayoutEffect, useRef } from 'react';
import { motionKey, visitArenaMotion, type ArenaPlayback } from '@/rendering/arena/playback';
import type { GameEngineState } from '@/engine/round';
import { ARENA, type Character } from '@/types/game';
import { MAPS, type MapId } from '@/types/map';
import { visualActorId } from '@/types/combatVisual';
import PlayerRenderer from '../PlayerRenderer';
import ProjectileRenderer from '../ProjectileRenderer';
import ExplosionRenderer from '../ExplosionRenderer';
import HazardRenderer from '../HazardRenderer';
import PlatformRenderer from '../PlatformRenderer';
import MapEffectsRenderer from '../MapEffectsRenderer';

export interface ArenaSceneProps {
  timeline?: boolean;
  gameState: GameEngineState;
  mapId: MapId;
  player1Character: Character;
  player2Character: Character;
}

export default function DomArenaScene({ timeline, gameState, mapId, player1Character, player2Character, resumeAt, resume }:
  ArenaSceneProps & { resumeAt?: number; resume?: ArenaPlayback }) {
  const visualTime = timeline ? gameState.combatVisual.time : undefined;
  const map = MAPS[mapId];
  const boundary = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    // Seek existing CSS animations once on handoff. Their normal delays, iteration
    // counts and pause behavior are then owned by CSS, including effects created later.
    if (!resume?.size) return;
    visitArenaMotion(boundary.current?.parentElement, (key, animation) => {
      const age = resume.get(key);
      if (age !== undefined) animation.currentTime = age;
    });
  }, [resume]);
  return (
    <>
      {/* Arena boundary markers */}
      <div ref={boundary} className="absolute inset-0 pointer-events-none">
        <div
          className="absolute border-2 border-dashed border-primary/20"
          style={{
            left: ARENA.padding,
            top: ARENA.padding,
            right: ARENA.padding,
            bottom: ARENA.padding,
          }}
        />
      </div>

      {/* Ground line */}
      <div
        className="absolute left-0 right-0 h-1" data-arena-motion="ambient"
        style={{
          bottom: ARENA.padding,
          background: map.groundStyle?.background || undefined,
          boxShadow: map.groundStyle?.boxShadow as string || undefined,
          ...(map.hasLavaFloor ? {
            height: '20px',
            bottom: 0,
            background: map.groundStyle?.background,
            boxShadow: map.groundStyle?.boxShadow as string,
            animation: 'pulse 1s infinite',
            ...(timeline ? sampleAnimation(gameState.combatVisual.time) : {}),
          } : {}),
        }}
      />

      {/* Map environment effects */}
      <MapEffectsRenderer visualTime={visualTime} now={gameState.now}
        mapId={mapId}
        players={gameState.players}
        isRoundActive={gameState.isRoundActive}
        sandstormActive={gameState.sandstormActive}
        sandstormDirection={gameState.sandstormDirection}
        lightningStrikes={gameState.lightningStrikes}
        soulZones={gameState.soulZones}
        vineShields={gameState.vineShields}
        fallingLeaves={gameState.fallingLeaves}
      />

      {/* Platforms */}
      {gameState.platforms.map(platform => (
        <PlatformRenderer key={platform.id} platform={platform} mapId={mapId} />
      ))}

      {/* Hazard zones */}
      {gameState.hazardZones.map(zone => (
        <HazardRenderer sampled={timeline} now={gameState.now} key={zone.id} zone={zone} resumeMs={resume?.get(motionKey.zone(zone.id))} />
      ))}

      {/* Projectiles */}
      {gameState.projectiles.map(projectile => (
        <ProjectileRenderer sampled={timeline} now={gameState.now} key={projectile.id} projectile={projectile} />
      ))}

      {/* Players */}
      <PlayerRenderer sampled={timeline}
        now={gameState.now}
        player={gameState.players[0]}
        character={player1Character}
        attack={gameState.combatVisual.attacks[visualActorId(gameState.players[0])]}
        visualTime={gameState.combatVisual.time}
      />
      <PlayerRenderer sampled={timeline}
        now={gameState.now}
        player={gameState.players[1]}
        character={player2Character}
        attack={gameState.combatVisual.attacks[visualActorId(gameState.players[1])]}
        visualTime={gameState.combatVisual.time}
      />

      {/* Clones */}
      {gameState.clones.map((clone, index) => (
        <PlayerRenderer sampled={timeline}
          now={gameState.now}
          key={visualActorId(clone, index)}
          cloneIndex={index}
          player={clone}
          character={clone.character!}
          attack={gameState.combatVisual.attacks[visualActorId(clone, index)]}
          visualTime={gameState.combatVisual.time}
        />
      ))}

      {/* Projectile impact effects */}
      {gameState.explosionEffects.map(effect => {
        if (timeline) return <ExplosionRenderer key={effect.id} effect={effect} now={gameState.now} />;
        const age = resume?.get(motionKey.impact(effect.id));
        if (age !== undefined && age >= effect.duration) return null;
        return <ExplosionRenderer key={effect.id} effect={effect} isPaused={gameState.isPaused}
          resumeAt={age === undefined ? resumeAt : effect.createdAt + age} />;
      })}
    </>
  );
}
