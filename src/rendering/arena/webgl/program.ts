const vertexSource = `#version 300 es
layout(location=0) in vec2 corner;
layout(location=1) in vec4 rect;
layout(location=2) in vec4 pose;
layout(location=3) in vec4 source;
layout(location=4) in vec2 viewport;
out vec2 uv;
out float opacity;
void main() {
  vec2 p = corner * rect.zw - pose.xy;
  float c = cos(pose.z), s = sin(pose.z);
  vec2 world = rect.xy + pose.xy + mat2(c,s,-s,c) * p;
  gl_Position = vec4(world / viewport * vec2(2.,-2.) + vec2(-1.,1.), 0., 1.);
  uv = source.xy + corner * source.zw;
  opacity = pose.w;
}`;

const fragmentSource = `#version 300 es
precision mediump float;
uniform sampler2D artwork;
in vec2 uv;
in float opacity;
out vec4 color;
void main() { color = texture(artwork, uv) * opacity; }
`;

// Shader compilation and the GL command queue can finish at different times.
// Poll both without stalling the DOM match on the first uniform or buffer query.
export function prepareSpriteProgram(gl: WebGL2RenderingContext, signal: AbortSignal) {
  return new Promise<WebGLProgram>((resolve, reject) => {
    if (signal.aborted) throw new Error('Arena disposed before shader preparation');
    const program = gl.createProgram();
    if (!program) throw new Error('Unable to allocate a sprite program');
    let poll = 0;
    let fence: WebGLSync | null = null;
    const cleanup = () => {
      signal.removeEventListener('abort', abort);
      cancelAnimationFrame(poll);
      if (fence) gl.deleteSync(fence);
    };
    const fail = (error: unknown) => {
      cleanup();
      gl.deleteProgram(program);
      reject(error);
    };
    const abort = () => fail(new Error('Arena disposed during shader preparation'));
    signal.addEventListener('abort', abort, { once: true });
    try {
      const extension = gl.getExtension('KHR_parallel_shader_compile');
      for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]] as const) {
        const shader = gl.createShader(type);
        if (!shader) throw new Error('Unable to allocate a sprite shader');
        try {
          gl.shaderSource(shader, source);
          gl.compileShader(shader);
          gl.attachShader(program, shader);
        } finally {
          gl.deleteShader(shader);
        }
      }
      gl.linkProgram(program);
      fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!fence) throw new Error('Unable to track arena initialization');
      gl.flush();
      const check = () => {
        if (signal.aborted) return;
        try {
          if (gl.isContextLost()) throw new Error('Arena context lost during initialization');
          if (fence) {
            const status = gl.clientWaitSync(fence, 0, 0);
            if (status === gl.WAIT_FAILED) throw new Error('Arena initialization failed');
            if (status === gl.TIMEOUT_EXPIRED) {
              poll = requestAnimationFrame(check);
              return;
            }
            gl.deleteSync(fence);
            fence = null;
          }
          if (extension && !gl.getProgramParameter(program, extension.COMPLETION_STATUS_KHR)) {
            poll = requestAnimationFrame(check);
            return;
          }
          if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
            throw new Error(gl.getProgramInfoLog(program) || 'Arena shader linking failed');
          }
          cleanup();
          resolve(program);
        } catch (error) {
          fail(error);
        }
      };
      poll = requestAnimationFrame(check);
    } catch (error) {
      fail(error);
    }
  });
}
