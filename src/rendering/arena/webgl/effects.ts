import type { PlaybackClock } from '../playback';
import { stormArrow, stormLabel } from '../indicators';
import { outerShadow } from './shadows';
import { bezier, easeOut, pulse } from './timing';
import type { ArenaFrame } from '../frame';
import type { MapId } from '@/types/map';
import { makeEmberColors, makeSandParticles } from '../particles';
import type { Artwork } from './artwork';
import type { Sprite, SpriteRenderer } from './sprites';

const sand = makeSandParticles(731);
const embers = makeEmberColors(734);
const clamp = (n: number) => Math.max(0, Math.min(1, n));

export function createArenaEffects(sprites: SpriteRenderer, artwork: Artwork, clock: PlaybackClock, fontFamily: string) {
  let sandAtlas: Sprite | undefined;
  let sandSprites: Sprite[] = [];
  let roundId: number | undefined;
  const explosions = new Map<string, number>();
  let lastPresentation: number | undefined;

  // Wind indicators are part of the background. Fighters, projectiles and platforms can cross them.
  function drawStormIndicators(direction: 'left' | 'right', width: number, elapsed: number) {
    const arrow = artwork.get('storm-arrow/' + direction, 90, 90, ctx => {
      const circle = new Path2D();
      circle.arc(45, 45, 24.5, 0, Math.PI * 2);
      outerShadow(ctx, circle, 15, 'rgba(0,0,0,.10)', 10);
      outerShadow(ctx, circle, 6, 'rgba(0,0,0,.10)', 4);
      ctx.fillStyle = 'rgba(217,119,6,.6)';
      ctx.fill(circle);
      ctx.strokeStyle = 'rgba(251,191,36,.5)';
      ctx.stroke(circle);
      ctx.font = '24px ' + fontFamily;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff';
      ctx.fillText(stormArrow(direction), 45, 48);
    });
    const phase = (elapsed % 1000) / 500;
    const bounce = phase < 1 ? 1 - bezier(phase, .8, 0, 1, 1) : bezier(phase - 1, 0, 0, .2, 1);
    sprites.draw(arrow, direction === 'right' ? 12 : width - 102, 76 - bounce * 12.5);
    const notice = artwork.get('storm-notice', 256, 34, ctx => {
      ctx.font = 'bold 14px ' + fontFamily;
      ctx.letterSpacing = '1.4px';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const label = stormLabel.toUpperCase();
      const w = ctx.measureText(label).width + 33;
      ctx.beginPath();
      ctx.roundRect(128 - w / 2, .5, w, 33, 17);
      ctx.fillStyle = 'rgba(120,53,15,.4)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(245,158,11,.3)';
      ctx.stroke();
      ctx.fillStyle = '#fde68a';
      ctx.fillText(label, 127.5, 19);
    });
    sprites.draw(notice, (width - notice.width) / 2, 96);
  }

  return {
    explosions,
    ambient(frame: ArenaFrame, mapId: MapId, time: number, width: number, height: number) {
      if (roundId !== frame.combatVisual.roundId) {
        roundId = frame.combatVisual.roundId;
        explosions.clear();
      }
      if (mapId === 'wasteland') {
        const tint = artwork.get('wasteland-tint', 1, 1, ctx => {
          ctx.fillStyle = 'rgba(180,140,80,0.05)';
          ctx.fillRect(0, 0, 1, 1);
        });
        sprites.draw(tint, 0, 0, width, height, frame.sandstormActive ? 1 : 0.4);
        if (!frame.sandstormActive) return;
        const stormTime = clock.elapsed('storm');
        const wind = artwork.get('wind-line', 4, 1, ctx => {
          const gradient = ctx.createLinearGradient(0, 0, 4, 0);
          gradient.addColorStop(0, 'rgba(200,170,100,0)');
          gradient.addColorStop(0.25, 'rgba(200,170,100,.08)');
          gradient.addColorStop(1, 'rgba(200,170,100,0)');
          ctx.fillStyle = gradient;
          ctx.fillRect(0, 0, 4, 1);
        });
        const direction = frame.sandstormDirection === 'right' ? 1 : -1;
        const shift = Math.round((stormTime % 1000) / 10);
        for (let i = 40; i < width; i += 44) {
          const x = (i + shift) % width;
          sprites.draw(wind, direction > 0 ? x : width - x, 0, direction * 4, height);
        }
        const tileWidth = 12;
        const tileHeight = 10;
        const columns = 8;
        const rows = Math.ceil(sand.length / columns);
        const atlas = artwork.get('sand-atlas', columns * tileWidth, rows * tileHeight, ctx => {
          for (const [index, particle] of sand.entries()) {
            ctx.fillStyle = 'rgba(' + [particle.red, particle.green, particle.blue, particle.opacity].join(',') + ')';
            ctx.shadowColor = 'rgba(180,140,80,0.4)';
            ctx.shadowBlur = 4;
            ctx.beginPath();
            ctx.ellipse((index % columns + 0.5) * tileWidth, (Math.floor(index / columns) + 0.5) * tileHeight,
              particle.width / 2, particle.height / 2, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        });
        if (atlas !== sandAtlas) {
          sandAtlas = atlas;
          sandSprites = sand.map((_, index) => ({
            texture: atlas.texture,
            width: tileWidth,
            height: tileHeight,
            uv: [index % columns / columns, Math.floor(index / columns) / rows, 1 / columns, 1 / rows],
          }));
        }
        for (const [index, particle] of sand.entries()) {
          const elapsed = stormTime - particle.delay;
          if (elapsed < 0) continue;
          const phase = (elapsed % particle.duration) / particle.duration;
          const x = direction > 0 ? phase * 1200 - 200 : 1000 - phase * 1200;
          const alpha = Math.min(1, phase * 5, (1 - phase) * 5);
          sprites.draw(sandSprites[index], x + particle.x * width + particle.width / 2 - 6, particle.y * height + particle.height / 2 - 5,
            tileWidth, tileHeight, alpha, direction * phase * Math.PI * 2);
        }
        drawStormIndicators(frame.sandstormDirection, width, stormTime);
      } else if (mapId === 'volcano') {
        const glow = artwork.get('lava-glow/' + width, width, 80, ctx => {
          const scale = ctx.getTransform().a;
          ctx.shadowColor = 'rgba(255,69,0,.4)';
          ctx.shadowBlur = 30 * scale;
          ctx.shadowOffsetY = -10 * scale;
          const lava = ctx.createLinearGradient(0, 0, width, 0);
          lava.addColorStop(0, '#ff4500');
          lava.addColorStop(0.5, '#ff6347');
          lava.addColorStop(1, '#ff4500');
          ctx.fillStyle = lava;
          ctx.fillRect(0, 58, width, 22);
        });
        sprites.draw(glow, 0, height - 80, width, 80, pulse(time, 1500));
        for (const [index, green] of embers.entries()) {
          const elapsed = Math.max(0, time - index * 400);
          const duration = 2000 + index * 300;
          const fraction = bezier(elapsed % duration / duration, 0.42, 0, 0.58, 1);
          const sprite = artwork.get('ember-' + index, 6, 6, ctx => {
            ctx.fillStyle = 'rgb(255,' + green + ',50)';
            ctx.beginPath();
            ctx.arc(3, 3, 3, 0, Math.PI * 2);
            ctx.fill();
          });
          const size = 6 - fraction * 3;
          sprites.draw(sprite, (0.05 + index * 0.12) * width, height - 25 - size / 2 - fraction * 30, size, size, elapsed ? 0.64 * (1 - fraction) : 0.8);
        }
      }
    },
    impacts(frame: ArenaFrame, time: number, timeline = false) {
      const delta = lastPresentation === undefined ? 0 : Math.max(0, time - lastPresentation);
      lastPresentation = time;
      for (const id of explosions.keys()) {
        if (!frame.explosionEffects.some(effect => effect.id === id)) explosions.delete(id);
      }
      for (const effect of frame.explosionEffects) {
        const stored = explosions.get(effect.id);
        const age = !timeline && stored !== undefined && (frame.isPaused || frame.roundWinner)
          ? stored + (frame.isPaused ? 0 : delta) : Math.max(0, frame.now - effect.createdAt);
        explosions.set(effect.id, age);
        if (age >= effect.duration) continue;
        const color = effect.isMageUltimateEnhanced ? '270 100% 70%'
          : effect.type === 'electric-orb' ? '190 100% 60%' : effect.type === 'flask' ? '150 100% 55%' : '25 100% 55%';
        const tint = 'hsl(' + color + ')';
        const flash = artwork.get('flash-' + color, 128, 128, ctx => {
          const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, Math.hypot(64, 64));
          gradient.addColorStop(0, 'rgba(255,255,255,0.95)');
          gradient.addColorStop(0.35, tint);
          gradient.addColorStop(0.7, 'hsl(' + color + ' / 0)');
          ctx.fillStyle = gradient;
          ctx.fillRect(0, 0, 128, 128);
        });
        const r = effect.radius;
        const ringSize = 2 * (r + 24);
        const ring = artwork.get('ring-' + color + r, ringSize, ringSize, ctx => {
          const center = ringSize / 2;
          ctx.translate(center, center);
          const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, center);
          for (const [distance, alpha] of [[-20, 0], [-10, .12], [-2, .55], [0, .55], [10, .12], [22, 0]]) {
            glow.addColorStop(Math.max(0, (r + distance) / center), 'hsl(' + color + ' / ' + alpha + ')');
          }
          ctx.fillStyle = glow;
          ctx.fillRect(-center, -center, ringSize, ringSize);
          ctx.strokeStyle = tint;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, r - 1, 0, Math.PI * 2);
          ctx.stroke();
        });
        const spark = artwork.get('spark-' + color, 4, 12, ctx => {
          ctx.fillStyle = tint;
          ctx.roundRect(0, 0, 4, 12, 2);
          ctx.fill();
        });
        const phase = clamp(age / effect.duration);
        const u = easeOut(phase);
        const f = phase < .35 ? easeOut(phase / .35) : easeOut((phase - .35) / .65);
        const flashRadius = r * (phase < .35 ? .15 + .55 * f : .7 + .3 * f);
        const ringRadius = ringSize / 2 * (0.1 + 0.9 * u);
        sprites.draw(flash, effect.x - flashRadius, effect.y - flashRadius, flashRadius * 2, flashRadius * 2,
          phase < .35 ? 1 - .1 * f : .9 * (1 - f));
        sprites.draw(ring, effect.x - ringRadius, effect.y - ringRadius, ringRadius * 2, ringRadius * 2, 1 - u);
        for (let i = 0; i < 8; i++) {
          const angle = i * Math.PI / 4;
          sprites.draw(spark, effect.x + Math.sin(angle) * 40 * u - 2,
            effect.y - Math.cos(angle) * 40 * u - 6 * (1 - 0.7 * u), 4, 12 * (1 - 0.7 * u), 1 - u, angle);
        }
      }
    },
  };
}
