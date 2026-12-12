import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

export const sha = value => createHash('sha256').update(value).digest('hex');
export function encode(value) {
  if (value === undefined) return ['undefined'];
  if (value === null) return ['null'];
  if (typeof value === 'number') return ['number', Object.is(value, -0) ? '-0' : Number.isFinite(value) ? value : String(value)];
  if (typeof value === 'boolean' || typeof value === 'string') return [typeof value, value];
  if (Array.isArray(value)) return ['array', Array.from({ length: value.length }, (_, i) =>
    Object.prototype.hasOwnProperty.call(value, i) ? encode(value[i]) : ['hole'])];
  if (ArrayBuffer.isView(value)) return ['typed', value.constructor.name,
    Buffer.from(value.buffer, value.byteOffset, value.byteLength).toString('base64')];
  if (typeof value === 'object') {
    assert([Object.prototype, null].includes(Object.getPrototypeOf(value)), 'Unsupported object prototype');
    return [Object.getPrototypeOf(value) === null ? 'null-object' : 'object', Object.keys(value).map(k => [k, encode(value[k])])];
  }
  throw Error('Unsupported value');
}
export function decode(value) {
  assert(Array.isArray(value), 'Invalid encoded value');
  const [tag, data] = value;
  if (tag === 'undefined') { assert.equal(value.length, 1); return undefined; }
  if (tag === 'null') { assert.equal(value.length, 1); return null; }
  if (tag === 'number') {
    if (typeof data === 'number') { assert(Number.isFinite(data)); return data; }
    assert(['-0', 'Infinity', '-Infinity', 'NaN'].includes(data)); return Number(data);
  }
  if (tag === 'string' || tag === 'boolean') { assert.equal(typeof data, tag); return data; }
  if (tag === 'array') {
    assert(Array.isArray(data)); const result = new Array(data.length);
    data.forEach((v, i) => { if (!(Array.isArray(v) && v.length === 1 && v[0] === 'hole')) result[i] = decode(v); });
    return result;
  }
  if (tag === 'object' || tag === 'null-object') {
    assert(Array.isArray(data)); const result = tag === 'object' ? {} : Object.create(null);
    for (const pair of data) {
      assert(Array.isArray(pair) && pair.length === 2 && typeof pair[0] === 'string');
      assert(!Object.prototype.hasOwnProperty.call(result, pair[0]), 'Duplicate encoded property');
      Object.defineProperty(result, pair[0], { value: decode(pair[1]), enumerable: true, writable: true, configurable: true });
    }
    return result;
  }
  if (tag === 'typed') {
    const bytes = Buffer.from(value[2], 'base64');
    const constructors = { Uint8Array, Uint8ClampedArray, Int8Array, Uint16Array, Int16Array, Uint32Array, Int32Array,
      Float32Array, Float64Array, BigInt64Array, BigUint64Array };
    if (data === 'Buffer') return bytes;
    if (data === 'DataView') return new DataView(Uint8Array.from(bytes).buffer);
    assert(Object.prototype.hasOwnProperty.call(constructors, data), 'Unsupported typed array');
    const Constructor = constructors[data]; assert.equal(bytes.length % Constructor.BYTES_PER_ELEMENT, 0);
    return new Constructor(Uint8Array.from(bytes).buffer);
  }
  throw Error('Invalid encoding tag');
}
export const digest = value => sha(JSON.stringify(encode(value)));
