import { innerShadow, outerShadow } from './shadows';
import { pulse } from './timing';
import type { Projectile } from '@/types/projectile';
import { getProjectileStyle } from '@/components/game/projectiles/projectileStyle';
import type { Artwork } from './artwork';
import type { Sprite, SpriteRenderer } from './sprites';

const degrees = Math.PI / 180;

function box(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, radius: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
}

function gradient(ctx: CanvasRenderingContext2D, colors: string[], width: number, height: number, pad: number) {
  const x = width / 2 + pad;
  const y = height / 2 + pad;
  const result = ctx.createRadialGradient(x, y, 0, x, y, Math.hypot(width, height) / 2);
  colors.forEach((color, index) => result.addColorStop(index / Math.max(1, colors.length - 1), color));
  return result;
}

export function createProjectileDrawing(sprites: SpriteRenderer, artwork: Artwork, assets: ReadonlyMap<string, HTMLImageElement>) {
  const svgSprites = new Map<string, Sprite>();
  return (projectile: Projectile, now: number, elapsed: number) => {
    const { type, x, y, width, height, velocityX, velocityY } = projectile;
    const centerX = x + width / 2;
    const centerY = y + height / 2;
    const movementAngle = Math.atan2(velocityY, velocityX);
    if (type === 'rocket' || type === 'homing-rocket' || type === 'bat') {
      const key = type + (projectile.isNapalm ? '-napalm' : '');
      let sprite = svgSprites.get(key);
      if (!sprite) {
        const image = assets.get(key);
        if (!image) throw new Error('Missing projectile artwork: ' + key);
        sprite = sprites.upload(image, image.naturalWidth / 2, image.naturalHeight / 2);
        svgSprites.set(key, sprite);
      }
      const rocket = type !== 'bat';
      const scale = Math.min(width / (rocket ? 36 : 50), height / (rocket ? 24 : 50));
      const spriteWidth = sprite.width * scale;
      const spriteHeight = sprite.height * scale;
      sprites.draw(sprite, centerX - spriteWidth / 2, centerY - spriteHeight / 2, spriteWidth, spriteHeight,
        rocket ? 1 : 0.75 + 0.25 * Math.cos(elapsed * Math.PI / 1000), movementAngle + (rocket ? 0 : Math.PI / 2));
      return;
    }

    const arrow = type === 'arrow' || type === 'poison-arrow';
    const w = arrow ? 48 : width;
    const h = arrow ? 6 : height;
    const style = getProjectileStyle(projectile, now);
    // Leave a transparent gutter on rotated arrows for linear filtering at the edges.
    const pad = type === 'poison-arrow' ? 12 : type === 'arrow' ? 2
      : type === 'snowball' || type === 'large-snowball' || type === 'blizzard-stone' ? 24
      : style.boxShadow ? (style.boxShadow.includes(', inset') ? 80 : 16) : 0;
    const key = [type, w, h, projectile.isMageUltimateEnhanced, projectile.isSwapMissile, (projectile.chargeLevel ?? 0) >= 1].join('/');
    const sprite = artwork.get(key, w + pad * 2, h + pad * 2, ctx => {
      const colors = String(style.background ?? '').match(/#[a-f\d]{3,8}\b/gi);
      const radiusValue = String(style.borderRadius ?? 2);
      const radius = radiusValue.endsWith('%') ? parseFloat(radiusValue) / 100 * Math.min(w, h) : parseFloat(radiusValue);
      const fill = arrow ? type === 'arrow' ? '#8b4513' : '#22c55e'
        : colors?.length ? gradient(ctx, colors, w, h, pad) : String(style.backgroundColor ?? style.background ?? '#fff');
      const shadows = type === 'poison-arrow' ? '0 0 8px #22c55e' : String(style.boxShadow ?? '');
      const layers = Array.from(shadows.matchAll(/(inset )?0 0 (\d+)px (#[\da-f]+|rgba\([^)]+\))/gi)).reverse();
      const shape = new Path2D();
      shape.roundRect(pad, pad, w, h, Math.min(w / 2, h / 2, radius));
      for (const [, inset, blur, color] of layers) {
        if (!inset) outerShadow(ctx, shape, Number(blur), color);
      }
      ctx.fillStyle = fill;
      ctx.fill(shape);
      const border = typeof style.border === 'string' ? parseFloat(style.border) || 0 : 0;
      const inside = new Path2D();
      inside.roundRect(pad + border, pad + border, w - 2 * border, h - 2 * border, Math.max(0, radius - border));
      for (const [, inset, blur, color] of layers) {
        if (inset) innerShadow(ctx, inside, Number(blur), color);
      }
      if (type === 'net') {
        ctx.save();
        ctx.clip(inside);
        ctx.fillStyle = '#8b4513';
        for (let y = pad + border + 4; y < h + pad; y += 8) {
          for (let x = pad + border + 4; x < w + pad; x += 8) {
            ctx.beginPath();
            ctx.arc(x, y, 1, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
        box(ctx, pad + 1, pad + 1, w - 2, h - 2, radius - 1);
        ctx.strokeStyle = '#8b4513';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (typeof style.border === 'string' && style.border.endsWith('#fff')) {
        const lineWidth = parseFloat(style.border);
        box(ctx, pad + lineWidth / 2, pad + lineWidth / 2, w - lineWidth, h - lineWidth, Math.max(0, radius - lineWidth / 2));
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = lineWidth;
        ctx.stroke();
      }
    }, type === 'net' || arrow ? 2 : 1);
    const rotatesWithVelocity = arrow || type === 'bullet' || type === 'super-bullet';
    const angle = rotatesWithVelocity ? movementAngle
      : typeof style.transform === 'string' ? Number.parseFloat(style.transform.slice(7)) * degrees : 0;
    const opacity = type === 'electric-orb'
      ? pulse(elapsed, (projectile.chargeLevel ?? 0) >= 1 ? 50 : 80)
      : 1;
    sprites.draw(sprite, centerX - sprite.width / 2, centerY - sprite.height / 2, sprite.width, sprite.height, opacity, angle);
  };
}
