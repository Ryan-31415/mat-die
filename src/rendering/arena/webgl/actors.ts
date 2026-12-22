import type { Player } from '@/types/game';
import type { BasicAttackVisual } from '@/types/combatVisual';
import type { Artwork } from './artwork';
import type { SpriteRenderer } from './sprites';

export function createActorDecorations(sprites: SpriteRenderer, artwork: Artwork) {
  return {
    trail(player: Player, now: number) {
      if (!player.isFlying || player.character?.id !== 'reaper') return;
      const sprite = artwork.get('reaper-trail', 104, 104, ctx => {
        const gradient = ctx.createRadialGradient(52, 52, 0, 52, 52, 44);
        gradient.addColorStop(0, '#94a3b8');
        gradient.addColorStop(0.48, '#475569');
        gradient.addColorStop(1, '#0f172a');
        ctx.fillStyle = gradient;
        ctx.strokeStyle = 'rgba(203,213,225,.8)';
        ctx.shadowColor = 'rgba(148,163,184,.8)';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(52, 52, 44, 0, 2 * Math.PI);
        ctx.fill();
        ctx.stroke();
      });
      for (const point of player.trailPositions ?? []) {
        const progress = Math.max(0, Math.min(1, (now - point.timestamp) / 600));
        const size = sprite.width * (1.04 + progress * 0.08);
        sprites.draw(sprite, point.x - size / 2, point.y - size / 2, size, size, (1 - progress) * 0.34);
      }
    },
    dash(player: Player, color: string, opacity: number) {
      const blur = artwork.get('dash/' + color, 48, 48, ctx => {
        const trail = ctx.createLinearGradient(4, 0, 44, 0);
        trail.addColorStop(0, color);
        trail.addColorStop(0.55, color + 'cc');
        trail.addColorStop(1, color + '00');
        ctx.fillStyle = trail;
        ctx.shadowBlur = 8;
        ctx.shadowColor = color;
        ctx.beginPath();
        ctx.roundRect(4, 4, 40, 40, 8);
        ctx.fill();
      });
      const direction = player.facingRight ? 1 : -1;
      for (const [index, offset] of [34, 20, 8].entries()) {
        const x = player.x - direction * offset;
        sprites.draw(blur, direction > 0 ? x - 4 : x + 44, player.y - 4, direction * 48, 48,
          opacity * (0.12 + index * 0.07));
      }
    },
    sweep(player: Player, attack: BasicAttackVisual | undefined, opacity: number) {
      if (!attack?.melee || !opacity) return;
      const { x, y, width, height } = attack.melee;
      const ninja = player.character?.id === 'ninja';
      const color = ninja ? '#e2e8f0' : player.character?.id === 'reaper' ? '#a5b4fc' : '#fcd34d';
      const sprite = artwork.get(['sweep', color, width, height].join('/'), width, height, ctx => {
        ctx.strokeStyle = color;
        ctx.lineWidth = ninja ? 2 : 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(width * 0.55, 3);
        ctx.quadraticCurveTo(width * 1.1, height * 0.5, width * 0.55, height - 3);
        ctx.stroke();
      });
      sprites.draw(sprite, attack.facingRight ? x : x + width, y, attack.facingRight ? width : -width, height, opacity);
    },
    shield(player: Player, opacity: number) {
      if (!player.isShielding) return;
      const sprite = artwork.get('shield', 22, 64, ctx => {
        ctx.strokeStyle = '#172033';
        ctx.lineWidth = 1.5;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        for (const [shape, color] of [
          ['M9 24 H12 V40 H9 Q4 40 4 35 V29 Q4 24 9 24Z', '#6b3d2a'],
          ['M8 5 L12 2 L15 6 V56 L12 62 L8 58Z', '#d8aa51'],
          ['M12 4 L17 8 V54 L12 60Z', '#b8c8d9'],
        ]) {
          const path = new Path2D(shape);
          ctx.fillStyle = color;
          ctx.fill(path);
          ctx.stroke(path);
        }
        ctx.lineWidth = 1;
        ctx.strokeStyle = '#f1f5f9';
        ctx.stroke(new Path2D('M14 10 V29'));
        ctx.strokeStyle = '#71869b';
        ctx.stroke(new Path2D('M14 36 V53'));
      });
      sprites.draw(sprite, player.facingRight ? player.x + 30 : player.x + 10,
        player.y - 12, player.facingRight ? 22 : -22, 64, opacity);
    },
    fire(player: Player, now: number) {
      if (player.character?.id !== 'mage' || player.mageUltimateDuration <= 0) return;
      const sprite = artwork.get('mage-orbit', 32, 32, ctx => {
        const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 4 * Math.SQRT2);
        gradient.addColorStop(0, '#ff9600');
        gradient.addColorStop(1, 'rgba(255,50,0,.6)');
        ctx.fillStyle = gradient;
        ctx.shadowBlur = 8 * ctx.getTransform().a;
        ctx.shadowColor = 'rgba(255,100,0,.8)';
        ctx.beginPath();
        ctx.arc(16, 16, 4, 0, 2 * Math.PI);
        ctx.fill();
      });
      for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4 + now / 300;
        const radius = 30 + Math.sin(now / 200 + i) * 8;
        const diameter = 8 + Math.sin(now / 100 + i) * 3;
        const size = diameter * 4;
        sprites.draw(sprite, player.x + 16 + Math.cos(angle) * radius - diameter * 1.5,
          player.y + 16 + Math.sin(angle) * radius - diameter * 1.5, size, size);
      }
    },
  };
}
