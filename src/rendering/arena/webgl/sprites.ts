export interface Sprite {
  texture: WebGLTexture;
  width: number;
  height: number;
  uv?: readonly [u: number, v: number, width: number, height: number];
}

export function createSpriteRenderer(gl: WebGL2RenderingContext, program: WebGLProgram) {
  const vao = gl.createVertexArray();
  const quad = gl.createBuffer();
  const instances = gl.createBuffer();
  if (!vao || !quad || !instances) {
    gl.deleteVertexArray(vao);
    gl.deleteBuffer(quad);
    gl.deleteBuffer(instances);
    throw new Error('Unable to allocate sprite buffers');
  }
  const fieldsPerSprite = 12;
  let data = new Float32Array(fieldsPerSprite * 32);
  let count = 0;
  let instanceCapacity = 0;
  let texture: WebGLTexture | undefined;
  const textures = new Set<WebGLTexture>();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, instances);
  for (let attribute = 1; attribute <= 3; attribute++) {
    gl.enableVertexAttribArray(attribute);
    gl.vertexAttribPointer(attribute, 4, gl.FLOAT, false, fieldsPerSprite * 4, (attribute - 1) * 16);
    gl.vertexAttribDivisor(attribute, 1);
  }

  function flush() {
    if (!count || !texture) return;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    if (instanceCapacity < data.byteLength) {
      instanceCapacity = data.byteLength;
      gl.bufferData(gl.ARRAY_BUFFER, instanceCapacity, gl.STREAM_DRAW);
    }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * fieldsPerSprite);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    count = 0;
  }

  // This context belongs to one sprite pipeline. The optional blit only changes
  // framebuffer bindings, so these settings stay valid across submissions.
  gl.useProgram(program);
  gl.activeTexture(gl.TEXTURE0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.clearColor(0, 0, 0, 0);
  return {
    setViewport(width: number, height: number) {
      // A constant vertex attribute avoids a synchronous getUniformLocation round-trip on a cold GPU.
      gl.vertexAttrib2f(4, width, height);
    },
    flush,
    upload(source: HTMLCanvasElement | HTMLImageElement, width: number, height: number): Sprite {
      flush();
      const image = gl.createTexture();
      if (!image) throw new Error('Unable to allocate a sprite texture');
      textures.add(image);
      gl.bindTexture(gl.TEXTURE_2D, image);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      return { texture: image, width, height };
    },
    draw(sprite: Sprite, x: number, y: number, width = sprite.width, height = sprite.height,
      opacity = 1, angle = 0, pivotX = width / 2, pivotY = height / 2) {
      if (texture !== sprite.texture) {
        flush();
        texture = sprite.texture;
      }
      const offset = count * fieldsPerSprite;
      if (offset === data.length) {
        const larger = new Float32Array(data.length * 2);
        larger.set(data);
        data = larger;
      }
      data[offset] = x;
      data[offset + 1] = y;
      data[offset + 2] = width;
      data[offset + 3] = height;
      data[offset + 4] = pivotX;
      data[offset + 5] = pivotY;
      data[offset + 6] = angle;
      data[offset + 7] = opacity;
      data[offset + 8] = sprite.uv?.[0] ?? 0;
      data[offset + 9] = sprite.uv?.[1] ?? 0;
      data[offset + 10] = sprite.uv?.[2] ?? 1;
      data[offset + 11] = sprite.uv?.[3] ?? 1;
      count++;
    },
    release(sprite: Sprite) {
      flush();
      textures.delete(sprite.texture);
      gl.deleteTexture(sprite.texture);
    },
    dispose() {
      count = 0;
      for (const owned of textures) gl.deleteTexture(owned);
      textures.clear();
      gl.deleteBuffer(instances);
      gl.deleteBuffer(quad);
      gl.deleteVertexArray(vao);
    },
  };
}

export type SpriteRenderer = ReturnType<typeof createSpriteRenderer>;
