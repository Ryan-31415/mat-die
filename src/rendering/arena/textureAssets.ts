import type { CharacterType } from '@/types/game';

export function weaponTextureKey(id: CharacterType, poison: boolean, released: boolean, napalm: boolean, buff = false) {
  if (id === 'gladiator' && buff) return id + '-buff';
  if (id === 'archer') return id + (released ? '-released' : poison ? '-poison' : '');
  if (id === 'rocketeer' && napalm) return id + '-napalm';
  return id;
}

export async function loadArenaTextures(element: HTMLElement): Promise<ReadonlyMap<string, HTMLImageElement>> {
  const serializer = new XMLSerializer();
  const entries = await Promise.all(Array.from(element.querySelectorAll<SVGSVGElement>('[data-arena-texture]'), async svg => {
    const image = new Image();
    const scaled = svg.cloneNode(true) as SVGSVGElement;
    // Preserve fine strokes at the common DPR 2 while keeping the original viewBox.
    for (const dimension of ['width', 'height']) {
      scaled.setAttribute(dimension, String(Math.round(Number(svg.getAttribute(dimension)) * 2)));
    }
    const url = URL.createObjectURL(new Blob([serializer.serializeToString(scaled)], { type: 'image/svg+xml' }));
    try {
      image.src = url;
      await image.decode();
      return [svg.dataset.arenaTexture!, image] as const;
    } finally {
      URL.revokeObjectURL(url);
    }
  }));
  return new Map(entries);
}
