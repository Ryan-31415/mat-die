// CSS box shadows use the border box silhouette, regardless of the alpha of the interior.
// Paint only outside that silhouette so transparent rings and translucent fields stay clear.
export function outerShadow(ctx: CanvasRenderingContext2D, shape: Path2D, blur: number, color: string, dy = 0) {
  const scale = ctx.getTransform().a;
  const outside = new Path2D(shape);
  const extent = (ctx.canvas.width + ctx.canvas.height) / scale;
  outside.rect(-extent, -extent, extent * 2, extent * 2);
  ctx.save();
  ctx.clip(outside, 'evenodd');
  ctx.shadowBlur = blur * scale;
  ctx.shadowColor = color;
  ctx.shadowOffsetY = dy * scale;
  // Offset the solid source entirely outside the drawing surface. Otherwise the
  // antialiased clip admits a dark fringe at the edge of a translucent field.
  ctx.shadowOffsetX = extent * scale;
  ctx.translate(-extent, 0);
  ctx.fillStyle = '#000';
  ctx.fill(shape);
  ctx.restore();
}

export function innerShadow(ctx: CanvasRenderingContext2D, shape: Path2D, blur: number, color: string) {
  const scale = ctx.getTransform().a;
  const outside = new Path2D(shape);
  const extent = (ctx.canvas.width + ctx.canvas.height) / scale;
  outside.rect(-extent, -extent, extent * 2, extent * 2);
  ctx.save();
  ctx.clip(shape);
  ctx.shadowBlur = blur * scale;
  ctx.shadowColor = color;
  ctx.shadowOffsetX = 2 * extent * scale;
  ctx.translate(-2 * extent, 0);
  ctx.fillStyle = '#fff';
  ctx.fill(outside, 'evenodd');
  ctx.restore();
}
