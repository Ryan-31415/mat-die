import type { EngineRuntimeOptions } from '@/types/engineRuntime';

export function createSeededEngineRandom(seed: number): NonNullable<EngineRuntimeOptions['random']> {
  return (stream, scope, now, index) => {
    let value = seed >>> 0;
    const key = stream + ':' + scope + ':' + now + ':' + index;
    for (let i = 0; i < key.length; i++) value = Math.imul(value ^ key.charCodeAt(i), 16777619) >>> 0;
    value ^= value >>> 16; value = Math.imul(value, 0x7feb352d);
    value ^= value >>> 15; value = Math.imul(value, 0x846ca68b);
    return ((value ^ value >>> 16) >>> 0) / 4294967296;
  };
}
