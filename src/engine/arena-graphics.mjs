// Isolated diagnostic bundle only. The normal performance runs do not patch WebGL.
export function observeGraphics() {
  const api = WebGL2RenderingContext.prototype;
  const buffers = new Map();
  const textures = new Map();
  let buffer, texture;
  let submissions = 0, calls = 0, instances = 0, uploads = 0, uploadBytes = 0, streamBytes = 0;
  let resident = 0, peakBytes = 0;
  function resize(items, id, bytes) {
    resident += bytes - (items.get(id) ?? 0);
    if (bytes) items.set(id, bytes);
    else items.delete(id);
    peakBytes = Math.max(peakBytes, resident);
  }
  function wrap(name, observe) {
    const original = api[name];
    api[name] = function(...args) {
      const result = original.apply(this, args);
      observe(...args);
      return result;
    };
  }
  wrap('bindBuffer', (_, id) => { buffer = id; });
  wrap('bufferData', (_, data) => resize(buffers, buffer, data.byteLength ?? data));
  wrap('bufferSubData', (_, offset, data, start, count) => {
    streamBytes += count === undefined ? data.byteLength : count * data.BYTES_PER_ELEMENT;
  });
  wrap('deleteBuffer', id => resize(buffers, id, 0));
  wrap('bindTexture', (_, id) => { texture = id; });
  wrap('texImage2D', (...args) => {
    // Sprite sources use the RGBA8 canvas / image overload, without mipmaps.
    const source = args[5];
    const bytes = (source.naturalWidth || source.width) * (source.naturalHeight || source.height) * 4;
    resize(textures, texture, bytes);
    uploads++;
    uploadBytes += bytes;
  });
  wrap('texStorage2D', (target, levels, format, width, height) => resize(textures, texture, width * height * 4));
  wrap('deleteTexture', id => resize(textures, id, 0));
  wrap('drawArraysInstanced', (mode, first, vertices, count) => {
    calls++;
    instances += count;
  });

  let tracking = false;
  let extension, context;
  let active;
  let invalid = 0;
  const pending = [], gpuMs = [];
  function collect() {
    if (!extension || !pending.length) return;
    const gl = context;
    const disjoint = gl.getParameter(extension.GPU_DISJOINT_EXT);
    while (pending.length) {
      const query = pending[0];
      if (!disjoint && !gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) break;
      if (disjoint) invalid++;
      else gpuMs.push(gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6);
      gl.deleteQuery(query);
      pending.shift();
    }
  }
  const total = map => [...map.values()].reduce((n, bytes) => n + bytes, 0);
  const snapshot = () => ({
    submissions, calls, instances, uploads, uploadBytes, streamBytes, peakBytes,
    bufferBytes: total(buffers), textureBytes: total(textures),
    buffers: buffers.size, textures: textures.size,
  });
  return {
    begin(gl) {
      context = gl;
      if (!tracking || !extension) return;
      collect();
      active = gl.createQuery();
      if (active) gl.beginQuery(extension.TIME_ELAPSED_EXT, active);
      else invalid++;
    },
    end() {
      submissions++;
      if (!active) return;
      context.endQuery(extension.TIME_ELAPSED_EXT);
      pending.push(active);
      active = null;
    },
    start() {
      if (!context) throw new Error('No WebGL submission');
      extension = context.getExtension('EXT_disjoint_timer_query_webgl2');
      const startup = snapshot();
      submissions = calls = instances = uploads = uploadBytes = streamBytes = 0;
      peakBytes = resident;
      tracking = true;
      return startup;
    },
    async stop() {
      tracking = false;
      const measurement = snapshot();
      for (let i = 0; i < 30 && pending.length; i++) {
        await new Promise(requestAnimationFrame);
        collect();
      }
      invalid += pending.length;
      for (const query of pending) context.deleteQuery(query);
      return { ...measurement, timerSupported: !!extension, gpuMs, invalid };
    },
    snapshot,
  };
}
