import { EMPTY_INPUT, type KeyboardState } from '@/engine/input';

// Same 14-bit little-endian layout as benchmark schema 1.
export const KEY_BITS = ['a', 'd', 'w', 's', 'f', 'g', 'h', 'arrowLeft', 'arrowRight', 'arrowUp', 'arrowDown', 'enter', 'shift', 'backslash'] as const;
export function keyMask(keys: KeyboardState): number {
  return KEY_BITS.reduce((mask, key, i) => mask | (keys[key] ? 1 << i : 0), 0);
}
export function maskKeys(mask: number): KeyboardState {
  const keys = { ...EMPTY_INPUT };
  KEY_BITS.forEach((key, i) => { keys[key] = !!(mask & (1 << i)); });
  return keys;
}
export function packMasks(masks: readonly number[]): string {
  const bytes = new Uint8Array(Math.ceil(masks.length * 14 / 8));
  let bit = 0;
  for (const mask of masks) for (let i = 0; i < 14; i++, bit++) if (mask & (1 << i)) bytes[bit >> 3] |= 1 << (bit & 7);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(binary);
}
export function unpackMasks(packed: string, ticks: number): Uint16Array {
  const bytes = atob(packed);
  if (!Number.isSafeInteger(ticks) || ticks < 0 || bytes.length !== Math.ceil(ticks * 14 / 8)) throw new Error('잘못된 입력 기록입니다.');
  const result = new Uint16Array(ticks);
  let bit = 0;
  for (let tick = 0; tick < ticks; tick++) for (let i = 0; i < 14; i++, bit++) {
    if (bytes.charCodeAt(bit >> 3) & (1 << (bit & 7))) result[tick] |= 1 << i;
  }
  return result;
}
