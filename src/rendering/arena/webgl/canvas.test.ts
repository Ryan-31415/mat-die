import { describe, expect, it, vi } from 'vitest';
import { sizeArenaCanvas } from './canvas';

describe('WebGL drawing buffer', () => {
  it('allocates the actual inner area once and leaves unchanged dimensions alone', () => {
    const canvas = document.createElement('canvas');
    const width = vi.spyOn(canvas, 'width', 'set');
    const height = vi.spyOn(canvas, 'height', 'set');
    expect(sizeArenaCanvas(canvas, 792, 492, 1.25)).toEqual({ width: 990, height: 615, changed: true });
    expect(sizeArenaCanvas(canvas, 792, 492, 1.25).changed).toBe(false);
    expect(sizeArenaCanvas(canvas, 792, 490, 1.25).changed).toBe(true);
    expect(width).toHaveBeenCalledOnce();
    expect(height).toHaveBeenCalledTimes(2);
  });
});
