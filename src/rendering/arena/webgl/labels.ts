import type { Player } from '@/types/game';
import { PLAYER_SIZE } from '@/types/game';
import { chargeColor, scientistCharge, statusLabels } from '../indicators';
import type { Artwork } from './artwork';
import type { Sprite, SpriteRenderer } from './sprites';

// These labels participate in arena stacking, including lightning and impacts in front of them.
export function createIndicatorDrawing(sprites: SpriteRenderer, artwork: Artwork, style: CSSStyleDeclaration) {
  const font = '12px ' + style.fontFamily;
  const textColor = style.color;
  const theme = (name: string) => 'hsl(' + style.getPropertyValue('--' + name).trim() + ')';
  const badges = [theme('primary'), theme('destructive')];
  const badgeText = [theme('primary-foreground'), theme('destructive-foreground')];
  const muted = theme('muted');
  const background = theme('background');
  const measure = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (!measure) throw new Error('Unable to measure arena labels');
  measure.font = font;
  const textWidths = new Map<string, number>();
  function textWidth(text: string) {
    let width = textWidths.get(text);
    if (width === undefined) {
      width = measure!.measureText(text).width;
      textWidths.set(text, width);
    }
    return width;
  }

  function roundBar(key: string, width: number, height: number, fill: string, border: string) {
    return artwork.get(key, width, height, ctx => {
      ctx.beginPath();
      ctx.roundRect(0, 0, width, height, height / 2);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.clip();
      ctx.lineWidth = 2;
      ctx.strokeStyle = border;
      ctx.stroke();
    });
  }

  let palette: Sprite[] = [];
  function chargeFill(ratio: number, warning: boolean, overcharge: number) {
    // One immutable palette for the entire charge cycle, including the flashing warning.
    const atlas = artwork.get('charge-colors', 103, 1, ctx => {
      for (let i = 0; i < 103; i++) {
        ctx.fillStyle = i === 0 ? '#22c55e' : i === 1 ? '#ef4444' : chargeColor((i - 2) / 100);
        ctx.fillRect(i, 0, 1, 1);
      }
    });
    if (palette[0]?.texture !== atlas.texture) {
      palette = Array.from({ length: 103 }, (_, i) => ({
        texture: atlas.texture, width: 1, height: 1, uv: [(i + .5) / 103, .5, 0, 0],
      }));
    }
    return palette[ratio < 1 ? 0 : warning ? 1 : 2 + Math.round(overcharge * 100)];
  }

  return (player: Player, now: number, opacity: number, x: number, y: number) => {
    const { character } = player;
    if (!character) return;
    const center = x + PLAYER_SIZE / 2;
    if (player.isClone) {
      const bar = roundBar('clone-track', PLAYER_SIZE, 6, muted, background);
      const ratio = Math.min(1, Math.max(0, player.health / player.maxHealth));
      const health = artwork.get('clone-health', 1, 1, ctx => {
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(0, 0, 1, 1);
      });
      sprites.draw(bar, x, y - 32, PLAYER_SIZE, 6, opacity);
      sprites.draw(health, x + 1, y - 31, (PLAYER_SIZE - 2) * ratio, 4, opacity);
    }

    const charge = scientistCharge(player, character, now);
    if (charge) {
      const bar = roundBar('charge-track', 48, 8, 'rgba(55,65,81,.8)', 'rgba(255,255,255,.3)');
      sprites.draw(bar, center - 24, y - 40, 48, 8, opacity);
      sprites.draw(chargeFill(charge.ratio, charge.warning, charge.overcharge),
        center - 23, y - 39, 46 * charge.ratio, 6, opacity);
    }

    if (!player.isClone) {
      const label = 'P' + player.id;
      const badge = artwork.get('badge/' + label, 30, 20, ctx => {
        ctx.beginPath();
        ctx.roundRect(0, 0, 30, 20, 4);
        ctx.fillStyle = badges[player.id - 1];
        ctx.fill();
        ctx.font = 'bold ' + font;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = badgeText[player.id - 1];
        ctx.fillText(label, 15, 11);
      });
      sprites.draw(badge, center - 15, y - 24, 30, 20, opacity);
    }
    const effects = statusLabels(player, character);
    if (effects.length) {
      const width = Math.ceil(effects.reduce((total, label) => total + textWidth(label) + 2, -2));
      const row = artwork.get('status/' + effects.join('/'), width + 4, 20, ctx => {
        ctx.font = font;
        ctx.fillStyle = textColor;
        ctx.textBaseline = 'middle';
        let left = 2;
        for (const label of effects) {
          ctx.fillText(label, left, 10);
          left += textWidth(label) + 2;
        }
      });
      sprites.draw(row, center - Math.floor(row.width / 2), y + PLAYER_SIZE + 3, row.width, row.height, opacity);
    }
  };
}
