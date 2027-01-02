import { createPlaybackClock, motionKey, type ArenaPlayback } from '../playback';
import { sizeArenaCanvas } from './canvas';
import { pulse } from './timing';
import { ARENA } from '@/types/game';
import { MAPS, type MapId } from '@/types/map';
import type { ArenaFrame, ArenaRenderer } from '../frame';
import { createArtwork, type Paint } from './artwork';
import { createSpriteRenderer } from './sprites';
import { createSceneTarget } from './target';
import { createArenaEffects } from './effects';
import { createProjectileDrawing } from './projectiles';
import { createHazardDrawing } from './hazards';
import { createMapEnvironmentDrawing } from './environment';
import { createCharacterDrawing } from './characters';

const palettes: Record<Exclude<MapId, 'default'>, readonly [string, string, string]> = {
  wasteland: ['#b45309', '#92400e', '#d97706'],
  graveyard: ['#334155', '#1e293b', '#64748b'],
  jungle: ['#15803d', '#166534', '#22c55e'],
  volcano: ['#44403c', '#292524', '#ea580c'],
};

interface SceneOptions {
  target: ReturnType<typeof createSceneTarget>;
  weapons: ReadonlyMap<string, HTMLImageElement>;
  onResize: () => void;
  initial: ArenaPlayback;
}

export function createArenaRenderer(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext, program: WebGLProgram,
  options: SceneOptions): ArenaRenderer {
  const sprites = createSpriteRenderer(gl, program);
  try {
    return initializeScene(canvas, gl, sprites, options);
  } catch (error) {
    sprites.dispose();
    throw error;
  }
}

function initializeScene(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext, sprites: ReturnType<typeof createSpriteRenderer>,
  { target, weapons, onResize, initial }: SceneOptions): ArenaRenderer {
  const clock = createPlaybackClock(initial);
  const artwork = createArtwork(sprites);
  const drawProjectile = createProjectileDrawing(sprites, artwork, weapons);
  const drawHazard = createHazardDrawing(sprites, artwork, clock);
  const mapEffects = createMapEnvironmentDrawing(sprites, artwork, clock);
  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const arenaStartedAt = performance.now() - (initial.get('ambient') ?? 0);
  const container = canvas.parentElement;
  if (!container) throw new Error('Arena canvas is detached');
  const style = getComputedStyle(container);
  const effects = createArenaEffects(sprites, artwork, clock, style.fontFamily);
  const paintActors = createCharacterDrawing(sprites, artwork, clock, style, weapons);
  const backgroundColor = style.backgroundColor;
  const themeBackground = style.getPropertyValue('--background').trim() || '222 47% 11%';
  const primary = style.getPropertyValue('--primary').trim();
  const primaryText = style.getPropertyValue('--primary-foreground').trim();
  const themeMuted = style.getPropertyValue('--muted').trim() || themeBackground;
  const topColor = style.getPropertyValue('--tw-gradient-from').trim();
  const bottomColor = style.getPropertyValue('--tw-gradient-to').trim();
  let pageTop = 0;
  let pageHeight = 0;
  let cssWidth = 0;
  let cssHeight = 0;
  let disposed = false;
  let dirty = true;
  let dpr = 0;
  // DOM pixel snapping happens in page coordinates. A centered arena can start on a half-pixel.
  const origin = { x: 0, y: 0, dpr: 1 };
  const resize = () => {
    dirty = true;
    onResize();
  };
  const resizeObserver = new ResizeObserver(() => {
    if (cssWidth !== canvas.clientWidth || cssHeight !== canvas.clientHeight || dpr !== window.devicePixelRatio) resize();
  });
  resizeObserver.observe(canvas);
  window.addEventListener('resize', resize);

  function drawSprite(key: string, width: number, height: number, paint: Paint, x: number, y: number,
    opacity = 1, angle = 0) {
    const sprite = artwork.get(key, width, height, paint);
    sprites.draw(sprite, x, y, width, height, opacity, angle);
  }

  function paintWorld(frame: ArenaFrame, mapId: MapId, time: number) {
    const map = MAPS[mapId];
    const storm = mapId === 'wasteland' && frame.sandstormActive ? frame.sandstormDirection : undefined;
    const backgroundWidth = storm ? 128 : 1;
    const background = artwork.get(['arena-background', cssHeight, pageTop, pageHeight, !!storm].join('/'), backgroundWidth, cssHeight, ctx => {
      // Include the page gradient behind translucent maps, including in postprocessing.
      const page = ctx.createLinearGradient(0, -pageTop, 0, pageHeight - pageTop);
      page.addColorStop(0, 'hsl(' + themeBackground + ')');
      page.addColorStop(1, 'hsl(' + themeMuted + ')');
      ctx.fillStyle = page;
      ctx.fillRect(0, 0, backgroundWidth, cssHeight);
      ctx.fillStyle = backgroundColor;
      ctx.fillRect(0, 0, backgroundWidth, cssHeight);
      const gradient = ctx.createLinearGradient(0, 0, 0, cssHeight);
      // Tailwind includes the gradient stop's position after the CSS color.
      for (const [stop, color] of [[0, topColor], [1, bottomColor]] as const) {
        const normalized = color.replace(/\s+[\d.]+%$/, '');
        gradient.addColorStop(stop, CSS.supports('color', normalized) ? normalized : 'transparent');
      }
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, backgroundWidth, cssHeight);
      if (storm) {
        ctx.globalCompositeOperation = 'overlay';
        const sand = ctx.createLinearGradient(0, 0, backgroundWidth, 0);
        sand.addColorStop(0, 'rgba(180,140,60,.4)');
        sand.addColorStop(0.5, 'rgba(200,160,80,.2)');
        sand.addColorStop(1, 'rgba(180,140,60,.4)');
        ctx.fillStyle = sand;
        ctx.fillRect(0, 0, backgroundWidth, cssHeight);
      }
    });
    sprites.draw(background, 0, 0, cssWidth, cssHeight);
    // Cache each complete side instead of building hundreds of identical quads every tick.
    const inset = ARENA.padding;
    const w = cssWidth - 2 * inset;
    const h = cssHeight - 2 * inset;
    function edge(length: number, horizontal: boolean) {
      return artwork.get('boundary/' + horizontal + length, horizontal ? length : 2, horizontal ? 2 : length, ctx => {
        ctx.fillStyle = 'hsl(' + primary + ' / .2)';
        const gaps = Math.max(1, Math.round((length - 6) / 10));
        const stride = (length - 6) / gaps;
        for (let i = 0; i <= gaps; i++) {
          const x = Math.round(i * stride);
          ctx.fillRect(horizontal ? x : 0, horizontal ? 0 : x, horizontal ? 6 : 2, horizontal ? 2 : 6);
        }
      });
    }
    const horizontal = edge(w, true);
    const vertical = edge(h, false);
    sprites.draw(horizontal, inset, inset);
    sprites.draw(horizontal, inset, inset + h - 2);
    sprites.draw(vertical, inset, inset);
    sprites.draw(vertical, inset + w - 2, inset);
    if (map.groundStyle?.background) {
      const lava = map.hasLavaFloor;
      drawSprite('ground-' + mapId + cssWidth, cssWidth, lava ? 52 : 4, ctx => {
        const colors = String(map.groundStyle?.background ?? '').match(/#[a-f\d]{6}\b/gi);
        if (!colors?.length) return;
        const gradient = ctx.createLinearGradient(0, 0, cssWidth, 0);
        colors.forEach((color, index) => gradient.addColorStop(index / Math.max(1, colors.length - 1), color));
        ctx.fillStyle = gradient;
        if (lava) {
          ctx.shadowColor = 'rgba(255,69,0,.6)';
          ctx.shadowBlur = 20 * ctx.getTransform().a;
        }
        ctx.fillRect(0, lava ? 32 : 0, cssWidth, lava ? 20 : 4);
      }, 0, cssHeight - (lava ? 52 : ARENA.padding + 4), lava ? pulse(time, 1000) : 1);
    }
  }

  function paintPlatforms(frame: ArenaFrame, mapId: MapId) {
    const [top, bottom, line] = mapId === 'default'
      ? ['hsl(' + primary + ' / .7)', 'hsl(' + primary + ' / .5)', 'hsl(' + primary + ')']
      : [palettes[mapId][0] + 'b3', palettes[mapId][1] + '80', palettes[mapId][2]];
    for (const platform of frame.platforms) {
      if (platform.id === 'ground') continue;
      const { x, y, width, height, type } = platform;
      drawSprite(['platform', mapId, width, height, type].join('/'), width, height, ctx => {
        const gradient = ctx.createLinearGradient(0, 2, 0, height);
        gradient.addColorStop(0, top);
        gradient.addColorStop(1, bottom);
        ctx.beginPath();
        ctx.roundRect(0, 0, width, height, 4);
        ctx.clip();
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, width, height);
        ctx.globalAlpha = 1;
        ctx.fillStyle = line;
        ctx.fillRect(0, 0, width, 2);
        ctx.fillStyle = 'hsl(' + primaryText + ' / .2)';
        ctx.beginPath();
        ctx.roundRect(8, 2, width - 16, 4, 2);
        ctx.fill();
      }, x, y);
    }
  }

  function paintPackets(frame: ArenaFrame) {
    for (const zone of frame.hazardZones) {
      if (zone.type === 'packet-block-zone') drawHazard.draw(zone, frame.now);
    }
  }

  return {
    draw(frame, mapId, presentationMs, timeline = false) {
      if (disposed || gl.isContextLost()) return;
      if (dirty || dpr !== window.devicePixelRatio) {
        dirty = false;
        dpr = window.devicePixelRatio;
        const page = canvas.parentElement?.parentElement;
        if (!page) throw new Error('Arena page is detached');
        const bounds = canvas.getBoundingClientRect();
        pageTop = bounds.top - page.getBoundingClientRect().top;
        origin.dpr = dpr;
        origin.x = bounds.left * dpr - Math.round(bounds.left * dpr);
        origin.y = bounds.top * dpr - Math.round(bounds.top * dpr);
        pageHeight = page.clientHeight;
        cssWidth = canvas.clientWidth;
        cssHeight = canvas.clientHeight;
        if (!cssWidth || !cssHeight) return;
        const { width, height, changed } = sizeArenaCanvas(canvas, cssWidth, cssHeight, dpr);
        gl.viewport(0, 0, width, height);
        sprites.setViewport(cssWidth, cssHeight);
        artwork.setScale(dpr);
        if (target && changed) {
          target.dispose();
          target = createSceneTarget(gl, width, height);
        }
      }
      if (!cssWidth || !cssHeight) return;
      target?.bind();
      gl.clear(gl.COLOR_BUFFER_BIT);
      const time = timeline ? frame.combatVisual.time : presentationMs - arenaStartedAt;
      clock.begin(time, frame.combatVisual.roundId, timeline);
      paintWorld(frame, mapId, time);
      mapEffects.draw(frame, mapId, cssWidth, cssHeight, time, motionPreference.matches);
      mapEffects.lightning(frame, cssHeight, false);
      effects.ambient(frame, mapId, time, cssWidth, cssHeight);
      paintPlatforms(frame, mapId);
      for (const zone of frame.hazardZones) {
        if (zone.type !== 'electric-explosion' && zone.type !== 'packet-block-zone') drawHazard.draw(zone, frame.now);
      }
      for (const projectile of frame.projectiles) {
        const animated = projectile.type === 'bat' || projectile.type === 'electric-orb';
        drawProjectile(projectile, frame.now, animated ? clock.elapsed(motionKey.projectile(projectile.id), frame.now - projectile.createdAt) : 0);
      }
      paintActors(frame, origin, paintPackets);
      mapEffects.lightning(frame, cssHeight, true);
      drawHazard.arcs(frame.hazardZones, frame.now);
      effects.impacts(frame, presentationMs, timeline);
      for (const zone of frame.hazardZones) {
        if (zone.type === 'electric-explosion') drawHazard.draw(zone, frame.now);
      }
      sprites.flush();
      target?.present();
      clock.end();
    },
    snapshot: () => clock.snapshot(effects.explosions),
    dispose() {
      if (disposed) return;
      disposed = true;
      resizeObserver.disconnect();
      window.removeEventListener('resize', resize);
      sprites.dispose();
      target?.dispose();
    },
  };
}
