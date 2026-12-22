import { motionKey, type PlaybackClock } from '../playback';
import { PLAYER_SIZE } from '@/types/game';
import type { ArenaFrame } from '../frame';
import type { Artwork } from './artwork';
import { createIndicatorDrawing } from './labels';
import { bezier } from './timing';
import { visualActorId } from '@/types/combatVisual';
import { weaponPose } from '@/components/game/weapons/weaponPose';
import { WEAPONS } from '@/engine/weaponDefinitions';
import { weaponTextureKey } from '../textureAssets';
import type { Sprite, SpriteRenderer } from './sprites';
import { createActorDecorations } from './actors';

const radians = (degrees: number) => degrees * Math.PI / 180;

export function createCharacterDrawing(sprites: SpriteRenderer, artwork: Artwork, clock: PlaybackClock, style: CSSStyleDeclaration,
  weapons: ReadonlyMap<string, HTMLImageElement>) {
  const indicators = createIndicatorDrawing(sprites, artwork, style);
  const weaponSprites = new Map<string, Sprite>();
  const actorEffects = createActorDecorations(sprites, artwork);
  const themeBackground = style.getPropertyValue('--background').trim() || '222 47% 11%';
  const themeForeground = style.getPropertyValue('--foreground').trim() || '210 40% 98%';

  return (frame: ArenaFrame, origin: { x: number; y: number; dpr: number },
    paintPackets: (frame: ArenaFrame) => void) => {
    // CSS opacity creates a stacking context for the body, shield and labels of translucent actors.
    // Weapon elements are siblings and stay in their own layers, even for clones.
    const actors = [...frame.players, ...frame.clones].map((player, index) => {
      const actor = visualActorId(player, Math.max(0, index - 2));
      const attack = frame.combatVisual.attacks[actor];
      const active = player.isUsingSkill || player.isChargingSkill || player.isUsingUltimate;
      const phase = active ? (clock.elapsed(motionKey.actor(actor)) % 2000) / 1000 : 0;
      const bodyAlpha = player.isStunned ? .5 : active ? 1 - .5 * bezier(phase > 1 ? 2 - phase : phase, .4, 0, .6, 1)
        : 1;
      const pose = player.character && weaponPose(player.character.id, attack ? frame.combatVisual.time - attack.startedAt : null, player);
      const color = player.character?.color ?? '#64748b';
      const opacity = player.isClone ? 0.4 : player.isInvisible ? 0.3 : player.isFlying ? 0.6 : 1;
      const size = player.isFlying && player.character?.id === 'reaper' ? PLAYER_SIZE * 2.2 : PLAYER_SIZE;
      const offset = (size - PLAYER_SIZE) / 2;
      const glow = player.isFlying ? 88 : player.buffDuration > 0 ? 20 : 0;
      if (glow) {
        const aura = artwork.get('aura/' + color + glow, size + glow * 2, size + glow * 2, ctx => {
          ctx.shadowColor = player.isFlying ? '#4b5563' : color;
          ctx.shadowBlur = glow * ctx.getTransform().a;
          ctx.fillStyle = ctx.shadowColor;
          ctx.beginPath();
          ctx.roundRect(glow, glow, size, size, player.isFlying ? size / 2 : 8);
          ctx.fill();
          ctx.globalCompositeOperation = 'destination-out';
          ctx.shadowBlur = 0;
          ctx.fill();
        });
        sprites.draw(aura, player.x - offset - glow, player.y - offset - glow, aura.width, aura.height, opacity * bodyAlpha);
      }
      const body = artwork.get(['body', color, player.isFlying, size].join('/'), size, size, ctx => {
        ctx.beginPath();
        ctx.roundRect(0, 0, size, size, player.isFlying ? size / 2 : 8);
        const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size * Math.SQRT1_2);
        gradient.addColorStop(0, '#475569');
        gradient.addColorStop(1, '#0f172a');
        ctx.fillStyle = player.isFlying ? gradient : color;
        ctx.fill();
        ctx.strokeStyle = player.isFlying ? '#64748b' : 'hsl(' + themeForeground + ' / .5)';
        ctx.clip();
        ctx.lineWidth = player.isFlying ? size * .1 : 4;
        ctx.stroke();
        if (!player.isFlying) {
          ctx.fillStyle = 'hsl(' + themeBackground + ')';
          for (const x of [14, 26]) {
            ctx.beginPath();
            ctx.arc(x, 16, 4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      });
      const angle = pose && !player.isFlying ? radians(pose.bodyAngle) * (player.facingRight ? 1 : -1) : 0;
      const pixelX = Math.round(player.x * origin.dpr + origin.x) / origin.dpr;
      const pixelY = Math.round(player.y * origin.dpr + origin.y) / origin.dpr;
      sprites.draw(body, pixelX - offset, pixelY - offset, size, size, opacity * bodyAlpha, angle);
      if (player.isDashing) actorEffects.dash(player, color, opacity * bodyAlpha);
      if (opacity < 1) {
        actorEffects.shield(player, opacity);
        indicators(player, frame.now, opacity, pixelX, pixelY);
      }
      return { player, attack, pose, opacity, pixelX, pixelY };
    });

    for (const { player } of actors) actorEffects.trail(player, frame.now);
    for (const { player, attack, pose, opacity } of actors) {
      actorEffects.sweep(player, attack, (pose?.trailOpacity ?? 0) * opacity);
    }
    for (const { player, attack, pose, opacity, pixelX, pixelY } of actors) {
      if (!player.character || !pose || (player.character.id === 'reaper' && player.isFlying)) continue;
      const id = player.character.id;
      const spec = WEAPONS[id];
      const elapsed = attack ? frame.combatVisual.time - attack.startedAt : null;
      const facing = (pose.attacking && attack ? attack.facingRight : player.facingRight) ? 1 : -1;
      const poison = pose.attacking && attack ? attack.poison : player.poisonArrowsRemaining > 0;
      const napalm = pose.attacking && attack ? attack.napalm : player.napalmDuration > 0;
      const released = id === 'archer' && (pose.active || (player.archerBurstRemaining > 0 && player.archerBurstCooldown > 45));
      if (id === 'scientist' && player.isChargingSkill) {
        const charge = artwork.get('scientist-charge', 32, 18, ctx => {
          ctx.strokeStyle = '#172033';
          for (const [d, fill, width] of [
            ['M2 5 H23 V12 H14 L12 17 H7 V12 H2 Z', '#536779', 1.5],
            ['M20 7 H30 V10 H20', '#7dd3fc', 1],
          ] as const) {
            const shape = new Path2D(d);
            ctx.lineWidth = width;
            ctx.fillStyle = fill;
            ctx.fill(shape);
            ctx.stroke(shape);
          }
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(10, 8, 2, 0, 2 * Math.PI);
          ctx.fill();
        });
        sprites.draw(charge, pixelX + (facing > 0 ? 25 : 15), pixelY + 30, 32 * facing, 18, opacity);
        continue;
      }
      if (id === 'scientist' && pose.attacking && elapsed !== null && elapsed >= 25 && elapsed < 140) continue;

      const key = weaponTextureKey(id, poison, released, napalm, player.buffDuration > 0);
      let sprite = weaponSprites.get(key);
      if (!sprite) {
        const image = weapons.get(key);
        if (!image) throw new Error('Missing arena weapon texture: ' + key);
        sprite = sprites.upload(image, spec.width, spec.height);
        weaponSprites.set(key, sprite);
      }

      const handX = spec.hand.x + pose.offsetX;
      const handY = spec.hand.y + pose.offsetY;
      const x = facing > 0 ? pixelX + handX - spec.grip.x : pixelX + PLAYER_SIZE - handX + spec.grip.x;
      sprites.draw(sprite, x, pixelY + handY - spec.grip.y, spec.width * facing, spec.height,
        opacity, radians(pose.angle) * facing, spec.grip.x * facing, spec.grip.y);
      if (id === 'rocketeer' && pose.flash > 0) {
        const flame = artwork.get('exhaust', 8, 10, ctx => {
          ctx.fillStyle = '#fb923c';
          ctx.fill(new Path2D('M7 1 L0 5 L7 9'));
        });
        sprites.draw(flame, x - 5 * facing, pixelY + handY - spec.grip.y + 6, 8 * facing, 10,
          opacity * pose.flash * .6, radians(pose.angle) * facing, (spec.grip.x + 5) * facing, spec.grip.y - 6);
      }
      if (pose.flash > 0 && spec.muzzle && id !== 'archer' && id !== 'scientist') {
        const tint = id === 'hunter' && (pose.attacking && attack ? attack.focused : player.hunterFocusedDuration > 0)
          ? '#7dd3fc' : spec.color;
        const flash = artwork.get('muzzle/' + tint, 14, 12, ctx => {
          ctx.translate(6, 6);
          ctx.fillStyle = tint;
          ctx.fill(new Path2D('M-4 0 L0 -5 L2 -2 L7 0 L2 2 L0 5 Z'));
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.arc(0, 0, 2, 0, Math.PI * 2);
          ctx.fill();
        });
        const [, , viewWidth, viewHeight] = spec.viewBox.split(' ').map(Number);
        const dx = spec.muzzle.x * spec.width / viewWidth - spec.grip.x;
        const dy = spec.muzzle.y * spec.height / viewHeight - spec.grip.y;
        const angle = radians(pose.angle);
        const muzzleX = x + spec.grip.x * facing + facing * (dx * Math.cos(angle) - dy * Math.sin(angle));
        const muzzleY = pixelY + handY + dx * Math.sin(angle) + dy * Math.cos(angle);
        sprites.draw(flash, muzzleX - 6 * facing, muzzleY - 6, flash.width * facing, flash.height,
          opacity * pose.flash, angle * facing, 6 * facing, 6);
      }
    }
    // Ties at z-index 5 follow DOM order, before the labels at 8.
    paintPackets(frame);
    for (const { player, opacity } of actors) {
      actorEffects.fire(player, frame.now);
      if (opacity === 1) actorEffects.shield(player, opacity);
    }
    for (const { player, opacity, pixelX, pixelY } of actors) {
      if (opacity === 1) indicators(player, frame.now, opacity, pixelX, pixelY);
    }
  };
}
