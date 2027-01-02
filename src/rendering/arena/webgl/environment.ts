import { motionKey, type PlaybackClock } from '../playback';
import { outerShadow } from './shadows';
import { bezier, pulse } from './timing';
import type { MapId } from '@/types/map';
import type { ArenaFrame } from '../frame';
import type { Artwork } from './artwork';
import type { SpriteRenderer } from './sprites';

const leafShape = 'M0 0 Q9 -8 22 -17 Q24 1 12 5 Q5 6 0 0';
const canopyLeaf = 'M0 0 Q-18 -10 -27 3 Q-15 19 0 0 Q15 22 29 8 Q21 -8 0 0';
const radians = Math.PI / 180;

export function createMapEnvironmentDrawing(sprites: SpriteRenderer, artwork: Artwork, clock: PlaybackClock) {
  function jungle(frame: ArenaFrame, width: number, reducedMotion: boolean) {
    const canopy = artwork.get('canopy', 800, 64, ctx => {
      const shade = ctx.createLinearGradient(0, 0, 0, 64);
      shade.addColorStop(0, 'rgba(0,80,0,.1)');
      shade.addColorStop(1, 'rgba(0,80,0,0)');
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, 800, 64);
      ctx.strokeStyle = '#203b1c';
      ctx.lineWidth = 15;
      ctx.lineCap = 'round';
      ctx.stroke(new Path2D('M-20 2 Q120 24 250 6 T510 10 T820 0'));
      ctx.strokeStyle = '#46612b';
      ctx.lineWidth = 5;
      ctx.stroke(new Path2D('M-20 0 Q120 19 250 3 T510 7 T820 -3'));
      for (let i = 0; i < 18; i++) {
        ctx.save();
        ctx.translate(i * 47, 10 + (i % 3) * 4);
        ctx.rotate(((i % 5) * 13 - 26) * radians);
        ctx.fillStyle = i % 2 ? '#305f2b' : '#3d7131';
        ctx.fill(new Path2D(canopyLeaf));
        ctx.restore();
      }
    });
    sprites.draw(canopy, 0, 0, width, 64);
    for (const vine of frame.vineShields) {
      if (vine.hp <= 0 && vine.destroyedAt === undefined) continue;
      const { x, y, width: vineWidth, height } = vine;
      const pattern = Math.floor(x) % 5;
      const vineSprite = artwork.get(['vine', vineWidth, height, pattern].join('/'), vineWidth, height, ctx => {
        ctx.scale(vineWidth / 48, 1);
        ctx.lineCap = 'round';
        const stem = (center: number) => new Path2D('M' + center + ' -8 C' + (center - 14) + ' ' + height * 0.18 + ' ' +
          (center + 14) + ' ' + height * 0.3 + ' ' + center + ' ' + height * 0.48 + ' S' +
          (center - 12) + ' ' + height * 0.78 + ' ' + center + ' ' + (height - 4));
        ctx.strokeStyle = '#294d20';
        ctx.lineWidth = 8;
        ctx.stroke(stem(24));
        ctx.strokeStyle = '#6b8c3b';
        ctx.lineWidth = 2.5;
        ctx.stroke(stem(23));
        for (let i = 0; i < Math.floor(height / 30); i++) {
          const leafY = 24 + i * 29;
          const scale = 0.75 + ((i * 7 + pattern) % 5) * 0.05;
          ctx.save();
          ctx.translate(24 - 5 * Math.sin(leafY / height * Math.PI * 3), leafY);
          ctx.scale(i % 2 === 0 ? -scale : scale, scale);
          ctx.rotate(((i % 3) * 9 - 8) * radians);
          ctx.fillStyle = i % 3 === 0 ? '#659d3d' : '#448333';
          ctx.strokeStyle = '#2c5b25';
          ctx.lineWidth = 1;
          ctx.fill(new Path2D(leafShape));
          ctx.stroke(new Path2D(leafShape));
          ctx.globalAlpha = 0.65;
          ctx.strokeStyle = '#9fbe65';
          ctx.lineWidth = 0.8;
          ctx.stroke(new Path2D('M0 0 Q10 -3 20 -14 M9 -4 L10 -10 M13 -7 L19 -5'));
          if (i % 3 === 1) {
            ctx.globalAlpha = 1;
            ctx.strokeStyle = '#6b8c3b';
            ctx.lineWidth = 1.4;
            ctx.stroke(new Path2D('M0 2 Q-14 6 -9 17 Q-3 23 -2 15'));
          }
          ctx.restore();
        }
      });
      const elapsed = clock.elapsed(motionKey.vine(vine.id, vine.destroyedAt), frame.now - (vine.destroyedAt ?? vine.createdAt));
      let dy = 0, scale = 1, angle = 0, opacity = 1;
      if (!reducedMotion && vine.destroyedAt !== undefined) {
        const progress = elapsed / 700;
        const first = progress < .28;
        const f = bezier(first ? progress / .28 : (progress - .28) / .72, .4, 0, .85, .35);
        angle = first ? 5 * f : 5 + 15 * f;
        dy = first ? 4 * f : 4 + 30 * f;
        scale = first ? 1 - .03 * f : .97 - .25 * f;
        opacity = first ? 1 : 1 - f;
      } else if (!reducedMotion && elapsed < 1250) {
        const t = elapsed / 1250;
        const lower = (u: number) => bezier(u, .2, .72, .28, 1);
        const f = lower(t < .72 ? t / .72 : t < .88 ? (t - .72) / .16 : (t - .88) / .12);
        dy = t < .72 ? -34 + 39 * f : t < .88 ? 5 - 7 * f : -2 + 2 * f;
        scale = t < .72 ? .02 + .995 * f : t < .88 ? 1.015 - .02 * f : .995 + .005 * f;
        opacity = lower(t / .72);
      } else if (!reducedMotion) {
        const phase = (elapsed - 1250) % 4800 / 2400;
        angle = -1 + 2.2 * bezier(phase < 1 ? phase : 2 - phase, .42, 0, .58, 1);
      }
      const rotation = angle * radians;
      sprites.draw(vineSprite, x - dy * Math.sin(rotation), y + dy * Math.cos(rotation),
        vineWidth, height * scale, opacity, rotation, vineWidth / 2, 0);
    }
    if (frame.fallingLeaves.length) {
      const leaf = artwork.get('falling-leaf', 20, 20, ctx => {
        ctx.font = '14px sans-serif';
        ctx.fillText('🍃', 0, 16);
      });
      for (const p of frame.fallingLeaves) sprites.draw(leaf, p.x, p.y, 20, 20, 0.7, p.rotation * radians);
    }
  }

  function graveyard(frame: ArenaFrame, width: number, height: number, time: number) {
    const fog = artwork.get('fog', 1, 96, ctx => {
      const gradient = ctx.createLinearGradient(0, 0, 0, 96);
      gradient.addColorStop(0, 'rgba(100,100,180,0)');
      gradient.addColorStop(1, 'rgba(100,100,180,.12)');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 1, 96);
    });
    sprites.draw(fog, 0, height - 96, width, 96);
    const ghost = artwork.get('ghost-light', 8, 8, ctx => {
      ctx.fillStyle = 'rgba(180,180,255,.5)';
      ctx.beginPath();
      ctx.arc(4, 4, 4, 0, Math.PI * 2);
      ctx.fill();
    });
    for (let i = 0; i < 4; i++) {
      const phase = (1 - Math.cos(Math.max(0, time - i * 700) * Math.PI / (3000 + i * 500))) / 2;
      sprites.draw(ghost, (0.15 + i * 0.22) * width, (0.25 + i % 3 * 0.2) * height - 20 * phase, 8 + phase * 1.6, 8 + phase * 1.6, 0.3 + phase * 0.3);
    }
    for (const zone of frame.soulZones) {
      const soul = artwork.get('soul/' + zone.width + '/' + zone.height, zone.width + 40, zone.height + 40, ctx => {
        ctx.translate(20, 20);
        const x = zone.width / 2;
        const y = zone.height / 2;
        const gradient = ctx.createRadialGradient(x, y, 0, x, y, Math.hypot(x, y));
        gradient.addColorStop(0, 'rgba(150,200,255,.3)');
        gradient.addColorStop(0.6, 'rgba(100,150,255,.1)');
        gradient.addColorStop(1, 'rgba(100,150,255,0)');
        const shape = new Path2D();
        shape.ellipse(x, y, x, y, 0, 0, Math.PI * 2);
        outerShadow(ctx, shape, 15, 'rgba(150,200,255,.2)');
        ctx.fillStyle = gradient;
        ctx.strokeStyle = 'rgba(150,200,255,.3)';
        ctx.beginPath();
        ctx.ellipse(x, y, x - 0.5, y - 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.globalAlpha = 0.4;
        ctx.font = '18px sans-serif';
        ctx.fillText('👻', x, y);
      });
      const phase = (clock.elapsed(motionKey.soul(zone.id), frame.now - zone.createdAt) % 2000) / 1000;
      sprites.draw(soul, zone.x - 20, zone.y - 20, soul.width, soul.height,
        1 - .5 * bezier(phase > 1 ? 2 - phase : phase, .42, 0, .58, 1));
    }
  }

  return {
    draw(frame: ArenaFrame, mapId: MapId, width: number, height: number, time: number, reducedMotion: boolean) {
      if (mapId === 'jungle') jungle(frame, width, reducedMotion);
      if (mapId === 'graveyard') graveyard(frame, width, height, time);
    },
    lightning(frame: ArenaFrame, height: number, striking: boolean) {
      for (const strike of frame.lightningStrikes) {
        const age = frame.now - strike.warningStart;
        if (!striking && age < 1500) {
          const fill = artwork.get('warning-fill', 1, 1, ctx => {
            ctx.fillStyle = '#ffff64';
            ctx.fillRect(0, 0, 1, 1);
          });
          const strength = age > 1000 ? pulse(clock.elapsed(motionKey.warning(strike.id), age - 1000), 200) : 1;
          sprites.draw(fill, strike.x - 20, 0, 40, height, (.1 + age / 7500) * strength);
          const warning = artwork.get('lightning-warning/' + height, 40, height, ctx => {
            ctx.strokeStyle = 'rgba(255,255,0,.5)';
            ctx.lineWidth = 2;
            ctx.setLineDash([6, 4]);
            for (const x of [1, 39]) {
              ctx.beginPath();
              ctx.moveTo(x, 0);
              ctx.lineTo(x, height);
              ctx.stroke();
            }
          });
          sprites.draw(warning, strike.x - 20, 0, 40, height, strength);
        } else if (striking && age >= 1500 && age < 1700) {
          const bolt = artwork.get('lightning-bolt/' + height, 126, height, ctx => {
            const scale = ctx.getTransform().a;
            ctx.fillStyle = 'rgba(255,255,255,.95)';
            for (const blur of [40, 20]) {
              ctx.shadowColor = blur === 40 ? 'rgba(255,255,0,.5)' : 'rgba(255,255,100,.8)';
              ctx.shadowBlur = blur * scale;
              ctx.fillRect(60, 0, 6, height);
            }
          });
          sprites.draw(bolt, strike.x - 63, 0);
        }
      }
    },
  };
}
