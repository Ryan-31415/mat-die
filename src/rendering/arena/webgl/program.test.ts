import { afterEach, describe, expect, it, vi } from 'vitest';
import { prepareSpriteProgram } from './program';

function driver(parallel: boolean) {
  let complete = false;
  let frame: FrameRequestCallback;
  const sync = {};
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frame = callback;
    return 7;
  });
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  const gl = {
    VERTEX_SHADER: 1, FRAGMENT_SHADER: 2, LINK_STATUS: 3,
    SYNC_GPU_COMMANDS_COMPLETE: 5, TIMEOUT_EXPIRED: 6, ALREADY_SIGNALED: 7, WAIT_FAILED: 8,
    fenceSync: vi.fn(() => sync), flush: vi.fn(), deleteSync: vi.fn(),
    clientWaitSync: vi.fn(() => 7),
    getExtension: () => parallel ? { COMPLETION_STATUS_KHR: 4 } : null,
    createProgram: () => ({}), createShader: () => ({}), attachShader: vi.fn(),
    compileShader: vi.fn(), shaderSource: vi.fn(), linkProgram: vi.fn(),
    getProgramParameter: vi.fn((_program, key) => key === 4 ? complete : true),
    deleteProgram: vi.fn(), deleteShader: vi.fn(), isContextLost: () => false,
  };
  const controller = new AbortController();
  const ready = prepareSpriteProgram(gl as unknown as WebGL2RenderingContext, controller.signal);
  return { gl, controller, ready, sync, step: (done = false) => { complete = done; frame(0); } };
}

describe('arena shader readiness', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('checks link status only after the nonblocking completion query succeeds', async () => {
    const { gl, ready, step } = driver(true);
    expect(gl.getProgramParameter).not.toHaveBeenCalled();
    step();
    expect(gl.getProgramParameter.mock.calls.map(call => call[1])).toEqual([4]);
    step(true);
    await expect(ready).resolves.toBeDefined();
    expect(gl.getProgramParameter.mock.calls.map(call => call[1])).toEqual([4, 4, 3]);
    expect(gl.deleteShader).toHaveBeenCalledTimes(2);
  });

  it('releases the pending program and frame when the scene is unmounted', async () => {
    const { gl, controller, ready } = driver(true);
    controller.abort();
    await expect(ready).rejects.toThrow('disposed');
    expect(cancelAnimationFrame).toHaveBeenCalledWith(7);
    expect(gl.deleteProgram).toHaveBeenCalledTimes(1);
    expect(gl.deleteSync).toHaveBeenCalledTimes(1);
  });

  it('does not make a blocking query while the cold command queue is pending', async () => {
    const { gl, sync, ready, step } = driver(true);
    gl.clientWaitSync.mockReturnValueOnce(gl.TIMEOUT_EXPIRED);
    step(true);
    expect(gl.fenceSync).toHaveBeenCalledWith(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    expect(gl.flush).toHaveBeenCalledOnce();
    expect(gl.clientWaitSync).toHaveBeenCalledWith(sync, 0, 0);
    expect(gl.getProgramParameter).not.toHaveBeenCalled();
    expect(gl.deleteSync).not.toHaveBeenCalled();
    step(true);
    await expect(ready).resolves.toBeDefined();
    expect(gl.deleteSync).toHaveBeenCalledExactlyOnceWith(sync);
  });

  it('disposes the queue marker and program on a failed wait', async () => {
    const { gl, ready, step } = driver(true);
    gl.clientWaitSync.mockReturnValueOnce(gl.WAIT_FAILED);
    step();
    await expect(ready).rejects.toThrow('initialization failed');
    expect(gl.deleteProgram).toHaveBeenCalledOnce();
    expect(gl.deleteSync).toHaveBeenCalledOnce();
    expect(gl.getProgramParameter).not.toHaveBeenCalled();
  });

  it('also waits for the command queue without the shader extension', async () => {
    const { gl, ready, step } = driver(false);
    expect(gl.getProgramParameter).not.toHaveBeenCalled();
    step();
    await expect(ready).resolves.toBeDefined();
    expect(gl.getProgramParameter.mock.calls.map(call => call[1])).toEqual([3]);
  });
});
