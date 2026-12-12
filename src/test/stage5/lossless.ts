import { createHash } from 'node:crypto';

/** Preserve undefined, nonfinite numbers, sparse arrays, key order and typed bytes. */
export function encode(value: unknown): unknown {
  if (value === undefined) return ['undefined'];
  if (value === null) return ['null'];
  if (typeof value === 'number') return ['number', Object.is(value, -0) ? '-0' : Number.isFinite(value) ? value : String(value)];
  if (typeof value === 'string' || typeof value === 'boolean') return [typeof value, value];
  if (ArrayBuffer.isView(value)) return ['typed', value.constructor.name,
    Buffer.from(value.buffer, value.byteOffset, value.byteLength).toString('base64')];
  if (Array.isArray(value)) return ['array', Array.from({ length: value.length }, (_, index) =>
    Object.prototype.hasOwnProperty.call(value, index) ? encode(value[index]) : ['hole'])];
  if (typeof value === 'object') {
    if (![Object.prototype, null].includes(Object.getPrototypeOf(value))) throw new Error('Unsupported non-plain evaluation object');
    return ['object', Object.keys(value).map(key => [key, encode(Reflect.get(value, key))])];
  }
  throw new Error('Unsupported evaluation value: ' + typeof value);
}
export const digest = (value: unknown) => createHash('sha256').update(JSON.stringify(encode(value))).digest('hex');
