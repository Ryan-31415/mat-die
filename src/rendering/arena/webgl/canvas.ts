// Resizing an allocated WebGL drawing buffer can synchronously drain the GPU queue.
// Set both dimensions before getContext, then only write a dimension that actually changed.
export function sizeArenaCanvas(canvas: HTMLCanvasElement, cssWidth: number, cssHeight: number, dpr: number) {
  const width = Math.max(1, Math.round(cssWidth * dpr));
  const height = Math.max(1, Math.round(cssHeight * dpr));
  const changed = canvas.width !== width || canvas.height !== height;
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  return { width, height, changed };
}
