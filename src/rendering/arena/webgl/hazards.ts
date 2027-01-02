import { forEachPacketGlyph } from '../particles';
import { motionKey, type PlaybackClock } from '../playback';
import { bezier, pulse } from './timing';
import type { Sprite, SpriteRenderer } from './sprites';
import type { HazardZone } from '@/types/projectile';
import type { Artwork } from './artwork';
import { outerShadow, innerShadow } from './shadows';

type Shadow = readonly [blur: number, color: string, dy?: number];

const styles: Record<HazardZone['type'], {
  colors: string[];
  shadows: Shadow[];
  inset?: Shadow;
  radius?: number;
  border?: [number, string];
  period?: number;
}> = {
  'fire-pool': {
    colors: ['rgba(255,102,0,.7)', 'rgba(255,0,0,.4)'], shadows: [[15, 'rgba(255,102,0,.5)']], period: 500,
  },
  'toxic-pool': {
    colors: ['rgba(0,255,136,.7)', 'rgba(0,102,51,.4)'], shadows: [[15, 'rgba(0,255,136,.5)']], period: 800,
  },
  'tesla-coil': {
    colors: ['#556', '#334'], shadows: [[20, 'rgba(0,255,255,.8)']], radius: 4, border: [2, '#0ff'],
  },
  'electric-explosion': {
    colors: ['#fff', 'rgba(0,200,255,.8)', 'rgba(0,100,200,.3)', 'rgba(0,100,200,0)'],
    shadows: [[40, 'rgba(0,150,255,.9)'], [120, 'rgba(0,200,255,.8)'], [80, '#0ff']],
    inset: [40, '#fff'], border: [3, 'rgba(255,255,255,.9)'], period: 80,
  },
  'bear-trap': {
    colors: ['#4b5563', '#1f2937'], shadows: [[4, 'rgba(0,0,0,.5)', 2]], radius: 4, border: [2, '#374151'],
  },
  blizzard: {
    colors: ['rgba(200,230,255,.4)', 'rgba(100,180,255,.2)', 'rgba(100,180,255,0)'],
    shadows: [[20, 'rgba(135,206,235,.3)']], border: [1, 'rgba(255,255,255,.3)'],
  },
  'fire-ring': {
    colors: [], shadows: [[30, 'rgba(124,58,237,.9)']], inset: [30, 'rgba(91,33,182,.55)'],
    border: [6, 'rgba(167,139,250,.9)'], period: 300,
  },
  'packet-block-zone': {
    colors: ['rgba(0,0,0,.3)'], shadows: [[15, 'rgba(132,204,22,.4)']], radius: 0, border: [2, '#84cc16'],
  },
};

export function createHazardDrawing(sprites: SpriteRenderer, artwork: Artwork, clock: PlaybackClock) {
  let glyphs: Sprite[] = [];
  const color = (key: string, fill: string) => artwork.get(key, 1, 1, ctx => {
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, 1, 1);
  });

  function draw(zone: HazardZone, now: number) {
    const time = clock.elapsed(motionKey.zone(zone.id), now - zone.createdAt);
    const { x, y, width, height, type } = zone;
    const style = styles[type];
    const age = Math.max(0, now - zone.createdAt);
    const fading = type === 'bear-trap' && age > 1500;
    const opacity = fading ? 1 - bezier((age - 1500) / 500, .42, 0, .58, 1)
      : style.period ? pulse(time, style.period) : 1;
    if (opacity <= 0) return;
    const pad = type === 'electric-explosion' ? 150 : type === 'fire-ring' ? 45 : 28;
    const sprite = artwork.get([type, width, height, fading].join('/'), width + 2 * pad, height + 2 * pad, ctx => {
      ctx.translate(pad, pad);
      const path = new Path2D();
      if (style.radius === undefined) path.ellipse(width / 2, height / 2, width / 2, height / 2, 0, 0, Math.PI * 2);
      else path.roundRect(0, 0, width, height, style.radius);
      if (!fading) {
        for (const [blur, color, dy] of style.shadows) outerShadow(ctx, path, blur, color, dy);
      }

      if (style.colors.length) {
        const r = (width + height) / 4;
        const gradient = type === 'bear-trap'
          ? ctx.createLinearGradient(width / 2 - r, height / 2 + r, width / 2 + r, height / 2 - r)
          : style.radius !== undefined ? ctx.createLinearGradient(0, 0, 0, height)
            : ctx.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, Math.hypot(width, height) / 2);
        style.colors.forEach((color, i) => gradient.addColorStop(
          type === 'blizzard' && i === 1 ? .6 : i / Math.max(1, style.colors.length - 1), color));
        ctx.fillStyle = gradient;
        ctx.fill(path);
      }
      if (style.inset) {
        const inset = new Path2D();
        const edge = style.border?.[0] ?? 0;
        inset.ellipse(width / 2, height / 2, width / 2 - edge, height / 2 - edge, 0, 0, Math.PI * 2);
        innerShadow(ctx, inset, style.inset[0], style.inset[1]);
      }
      if (style.border) {
        ctx.clip(path);
        ctx.strokeStyle = style.border[1];
        ctx.lineWidth = style.border[0] * 2;
        ctx.stroke(path);
      }
    });
    sprites.draw(sprite, x - pad, y - pad, sprite.width, sprite.height, opacity);

    if (type === 'packet-block-zone') {
      // Match the original 10px columns, 10% black fade and simultaneous first wave.
      const step = Math.floor(time * .06);
      const columns = Math.floor(width / 10);
      const rows = Math.floor(height / 10);
      const atlas = artwork.get('packet-glyphs', 120, 80, ctx => {
        ctx.fillStyle = '#84cc16';
        ctx.font = '10px monospace';
        for (let i = 0; i < 96; i++) {
          ctx.fillText(String.fromCharCode(0x30a0 + i), i % 12 * 10, Math.floor(i / 12) * 10 + 10);
        }
      });
      if (glyphs[0]?.texture !== atlas.texture) {
        glyphs = Array.from({ length: 96 }, (_, i) => ({
          texture: atlas.texture, width: 10, height: 10,
          uv: [i % 12 / 12, Math.floor(i / 12) / 8, 1 / 12, 1 / 8],
        }));
      }
      const cw = (width - 4) * 10 / width;
      const ch = (height - 4) * 10 / height;
      sprites.draw(color('packet-dark', '#000'), x + 2, y + 2, width - 4, height - 4, .5 * (1 - .9 ** (step + 1)));
      forEachPacketGlyph(step, rows, columns, (col, row, index, alpha) => {
        sprites.draw(glyphs[index], x + 2 + col * cw, y + 2 + row * ch, cw, ch, .5 * alpha);
      });
    } else if (type === 'tesla-coil') {
      if (zone.maxHealth && zone.health) {
        const bar = artwork.get('coil-track/' + width, width - 4, 8, ctx => {
          ctx.fillStyle = '#f1f5f9';
          ctx.beginPath();
          ctx.roundRect(0, 0, width - 4, 8, 4);
          ctx.fill();
        });
        const filled = artwork.get('coil-health/' + width, width - 4, 8, ctx => {
          ctx.fillStyle = '#22d3ee';
          ctx.beginPath();
          ctx.roundRect(0, 0, width - 4, 8, 4);
          ctx.fill();
        });
        const ratio = Math.max(0, Math.min(1, zone.health / zone.maxHealth));
        sprites.draw(bar, x + 2, y - 10);
        sprites.draw({ ...filled, uv: [0, 0, ratio, 1] }, x + 2, y - 10, filled.width * ratio, 8);
      }
      const range = zone.attackRange || 150;
      const circle = artwork.get('coil-range/' + range, range * 2, range * 2, ctx => {
        ctx.strokeStyle = 'rgba(6,182,212,.3)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(range, range, range - 1, 0, Math.PI * 2);
        ctx.stroke();
      });
      sprites.draw(circle, x + width / 2 - range, y + height / 2 - range);
      const core = artwork.get('coil-core', 28, 28, ctx => {
        ctx.fillStyle = '#22d3ee';
        ctx.shadowColor = '#0ff';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(14, 14, 4, 0, Math.PI * 2);
        ctx.fill();
      });
      sprites.draw(core, x + width / 2 - 14, y - 8, 28, 28, pulse(time, 200));
    }
  }

  function arcs(zones: HazardZone[], now: number) {
    for (const zone of zones) {
      if (zone.type !== 'tesla-coil' || !zone.lastAttack || !zone.lastAttackTarget) continue;
      const age = now - zone.lastAttack;
      if (age >= 200) continue;
      const ox = zone.x + zone.width / 2 + 2;
      const oy = zone.y + zone.height / 2 + 2;
      const dx = zone.lastAttackTarget.x + 27 - ox;
      const dy = zone.lastAttackTarget.y + 27 - oy;
      const length = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx);
      const dash = color('arc', '#0ff');
      for (let i = -(100 * (1 - age / 200) % 15); i < length; i += 15) {
        const start = Math.max(0, i);
        const end = Math.min(length, i + 10);
        if (end <= start) continue;
        sprites.draw(dash, ox + start, oy - 1.5, end - start, 3, 1 - age / 200, angle, -start, 1.5);
      }
      const line = artwork.get('arc-light', 1, 13, ctx => {
        ctx.fillStyle = '#fff';
        ctx.shadowColor = '#0ff';
        ctx.shadowBlur = 5;
        ctx.fillRect(-8, 6, 17, 1);
      });
      sprites.draw(line, ox, oy - 6.5, length, 13, 1, angle, 0, 6.5);
    }
  }
  return { draw, arcs };
}
