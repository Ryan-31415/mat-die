import type { Sprite, SpriteRenderer } from './sprites';

export type Paint = (context: CanvasRenderingContext2D) => void;

export function createArtwork(renderer: SpriteRenderer) {
  const cache = new Map<string, Sprite>();
  let dpr = 1;
  return {
    setScale(scale: number) {
      if (dpr === scale) return;
      dpr = scale;
      for (const sprite of cache.values()) renderer.release(sprite);
      cache.clear();
    },
    get(key: string, width: number, height: number, paint: Paint, minimumScale = 1): Sprite {
      const existing = cache.get(key);
      if (existing) return existing;
      const source = document.createElement('canvas');
      const scale = Math.max(dpr, minimumScale);
      source.width = Math.max(1, Math.ceil(width * scale));
      source.height = Math.max(1, Math.ceil(height * scale));
      const context = source.getContext('2d');
      if (!context) throw new Error('Unable to rasterize arena artwork');
      context.setTransform(source.width / width, 0, 0, source.height / height, 0, 0);
      paint(context);
      const sprite = renderer.upload(source, width, height);
      // Dynamic keys such as status combinations must not retain unbounded GPU resources.
      if (cache.size >= 256) {
        const oldest = cache.keys().next().value!;
        renderer.release(cache.get(oldest)!);
        cache.delete(oldest);
      }
      cache.set(key, sprite);
      return sprite;
    },
  };
}

export type Artwork = ReturnType<typeof createArtwork>;
