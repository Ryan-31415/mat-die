export function createSceneTarget(gl: WebGL2RenderingContext, width: number, height: number) {
  const color = gl.createTexture();
  const framebuffer = gl.createFramebuffer();
  try {
    if (!color || !framebuffer) throw new Error('Unable to allocate the scene framebuffer');
    gl.bindTexture(gl.TEXTURE_2D, color);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, width, height);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0);
    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    if (status !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Incomplete scene framebuffer');
  } catch (error) {
    gl.deleteFramebuffer(framebuffer);
    gl.deleteTexture(color);
    if (gl.isContextLost()) throw error;
    // An optional effect must not take down the direct rendering path.
    return undefined;
  } finally {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  return {
    bind() { gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer); },
    present() {
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
    dispose() {
      gl.deleteFramebuffer(framebuffer);
      gl.deleteTexture(color);
    },
  };
}
