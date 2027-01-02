import { readArenaMotion, type ArenaPlayback } from '@/rendering/arena/playback';
import { sizeArenaCanvas } from '@/rendering/arena/webgl/canvas';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { createSceneTarget } from '@/rendering/arena/webgl/target';
import { prepareSpriteProgram } from '@/rendering/arena/webgl/program';
import type { ArenaRenderer } from '@/rendering/arena/frame';
import type { ArenaPreview } from './ArenaScene';
import DomArenaScene, { type ArenaSceneProps } from './DomArenaScene';
import { rocketLabel, scientistCharge, statusLabels, stormArrow, stormLabel } from '@/rendering/arena/indicators';
import { visualActorId } from '@/types/combatVisual';
import { ArenaTextures } from './WeaponTextures';
import { loadArenaTextures } from '@/rendering/arena/textureAssets';

interface Props extends ArenaSceneProps {
  preview: ArenaPreview;
  onFailure: (resume: ArenaPlayback) => void;
}

export default function WebGLArenaScene({ preview, onFailure, ...scene }: Props) {
  const { gameState, mapId } = scene;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const artworkRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<ArenaRenderer>();
  const loadingAt = useRef(0);
  const [ready, setReady] = useState(false);
  const [viewportVersion, setViewportVersion] = useState(0);

  const fallback = useCallback((cause: unknown) => {
    if (import.meta.env.DEV) console.warn('WebGL2 전투 화면을 DOM으로 전환합니다.', cause);
    onFailure(rendererRef.current?.snapshot() ??
      readArenaMotion(canvasRef.current?.parentElement, performance.now() - loadingAt.current));
  }, [onFailure]);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const artwork = artworkRef.current;
    if (!canvas || !artwork) return;
    loadingAt.current = performance.now();
    const controller = new AbortController();
    let program: WebGLProgram | undefined;
    const lose = (event: Event) => {
      event.preventDefault();
      controller.abort();
      fallback(event);
    };
    canvas.addEventListener('webglcontextlost', lose);
    // This synchronous driver call can take hundreds of milliseconds on cold GPU startup.
    // Run it before useGameEngine starts the match clock in its passive effect.
    let gl: WebGL2RenderingContext | null;
    let pendingTarget: ReturnType<typeof createSceneTarget>;
    try {
      sizeArenaCanvas(canvas, canvas.clientWidth, canvas.clientHeight, window.devicePixelRatio);
      gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
      // Checking framebuffer completeness can also block on a cold GPU.
      if (gl && preview.passThrough) pendingTarget = createSceneTarget(gl, canvas.width, canvas.height);
    } catch (error) {
      canvas.removeEventListener('webglcontextlost', lose);
      fallback(error);
      return;
    }
    if (!gl) {
      canvas.removeEventListener('webglcontextlost', lose);
      fallback('WebGL2 context unavailable');
      return;
    }
    const context = gl;
    const { signal } = controller;
    const compiled = prepareSpriteProgram(context, signal).then(linked => {
      if (signal.aborted) context.deleteProgram(linked);
      else program = linked;
      return linked;
    });
    void Promise.all([import('@/rendering/arena/webgl/renderer'), loadArenaTextures(artwork), compiled]).then(([module, textures, linked]) => {
      if (signal.aborted) return;
      rendererRef.current = module.createArenaRenderer(canvas, context, linked, {
        target: pendingTarget,
        weapons: textures,
        onResize: () => setViewportVersion(version => version + 1),
        initial: readArenaMotion(canvas.parentElement, performance.now() - loadingAt.current),
      });
      pendingTarget = undefined; // The renderer owns the target after successful initialization.
      setReady(true);
    }).catch(error => {
      if (!signal.aborted) fallback(error);
    });
    return () => {
      controller.abort();
      canvas.removeEventListener('webglcontextlost', lose);
      pendingTarget?.dispose();
      rendererRef.current?.dispose();
      rendererRef.current = undefined;
      if (program) context.deleteProgram(program);
    };
  }, [fallback, preview.passThrough]);

  useLayoutEffect(() => {
    if (!ready || !rendererRef.current) return;
    let animationFrame = 0;
    const render = (time: number) => rendererRef.current?.draw(gameState, mapId, time, scene.timeline);
    try {
      render(performance.now());
      preview.onPaint?.({
        backend: 'webgl2',
        x: gameState.players[0].x,
        roundId: gameState.combatVisual.roundId,
      });
    } catch (error) {
      fallback(error);
      return;
    }
    const animateWithoutTicks = gameState.isPaused || !!gameState.roundWinner;
    if (!animateWithoutTicks) return;
    const hasDecorations = mapId !== 'default' || gameState.hazardZones.length > 0 ||
      gameState.projectiles.some(p => p.type === 'bat' || p.type === 'electric-orb') ||
      [...gameState.players, ...gameState.clones].some(p => p.isUsingSkill || p.isChargingSkill || p.isUsingUltimate) ||
      (!gameState.isPaused && gameState.explosionEffects.length > 0);
    if (scene.timeline || !hasDecorations) {
      // A scale-only change may dispatch neither resize nor a media query change.
      // Static paused scenes have no next draw on which to notice the new DPR.
      const scale = window.devicePixelRatio;
      const monitor = window.setInterval(() => {
        if (scale !== window.devicePixelRatio) setViewportVersion(version => version + 1);
      }, 500);
      return () => window.clearInterval(monitor);
    }

    let lastPaint = performance.now();
    const animate = (time: number) => {
      if (!rendererRef.current) return;
      if (time - lastPaint >= 1000 / 60 - 1) {
        try {
          render(time);
          lastPaint = time;
        } catch (error) {
          fallback(error);
          return;
        }
      }
      animationFrame = requestAnimationFrame(animate);
    };
    animationFrame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationFrame);
  }, [scene.timeline, gameState, mapId, preview, fallback, ready, viewportVersion]);

  return <>
    {!ready && <DomArenaScene {...scene} />}
    <canvas ref={canvasRef} className="absolute inset-0 h-full w-full pointer-events-none"
      style={ready ? undefined : { visibility: 'hidden' }} aria-hidden="true" data-arena-webgl={ready ? 'ready' : 'loading'} />
    {ready && <div className="sr-only">
      {mapId === 'wasteland' && gameState.sandstormActive && <>
        <span>{stormArrow(gameState.sandstormDirection)}</span><span>{stormLabel}</span>
      </>}
      {[...gameState.players, ...gameState.clones].map((player, index) => {
        if (!player.character) return null;
        const charge = scientistCharge(player, player.character, gameState.now);
        return <span key={visualActorId(player, Math.max(0, index - 2))}>
          {!player.isClone && 'P' + player.id}
          {statusLabels(player, player.character).join(' ')}
          {charge && <span role="progressbar" aria-label="전자총 충전" aria-valuenow={charge.ratio * 100} />}
        </span>;
      })}
      {gameState.projectiles.map(projectile => {
        const label = rocketLabel(projectile);
        return label && <span key={projectile.id} aria-label={label} />;
      })}
    </div>}
    {!ready && <div ref={artworkRef} hidden aria-hidden="true"><ArenaTextures /></div>}
  </>;
}
