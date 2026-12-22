import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Use a fresh, isolated browser profile. No other Edge windows or saved profiles are touched.
export async function withBrowser({ graphicsMode, deviceScaleFactor }, run) {
  const working = await mkdtemp(join(tmpdir(), 'mat-die-browser-'));
  const edge = process.env.ENGINE_BROWSER ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
  const graphicsArguments = graphicsMode === 'disabled' ? ['--headless=new', '--disable-gpu']
    : graphicsMode === 'software' ? ['--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
    : graphicsMode === 'headless' ? ['--headless=new'] : [];
  const browser = spawn(edge, [...graphicsArguments, '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0',
    '--user-data-dir=' + join(working, 'profile'), '--window-size=1280,900', 'about:blank'],
    { windowsHide: graphicsMode !== 'windowed', stdio: ['ignore', 'ignore', 'pipe'] });
  let diagnostics = '';
  browser.stderr?.on('data', bytes => { diagnostics += bytes; });
  try {
    let port;
    for (let i = 0; i < 60 && !port; i++) {
      try { port = (await readFile(join(working, 'profile', 'DevToolsActivePort'), 'utf8')).split('\n')[0].trim(); }
      catch { await new Promise(r => setTimeout(r, 100)); }
    }
    assert(port, diagnostics || 'Browser debugging port unavailable');
    const address = 'http://127.0.0.1:' + port;
    const browserInfo = await (await fetch(address + '/json/version')).json();
    const target = await (await fetch(address + '/json/new?about:blank', { method: 'PUT' })).json();
    const socket = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((ok, fail) => { socket.addEventListener('open', ok, { once: true }); socket.addEventListener('error', fail, { once: true }); });
    let nextId = 0;
    const pending = new Map();
    socket.addEventListener('message', event => {
      const m = JSON.parse(event.data);
      if (m.method === 'Runtime.exceptionThrown') diagnostics += JSON.stringify(m.params) + '\n';
      if (!pending.has(m.id)) return;
      const { ok, fail } = pending.get(m.id);
      pending.delete(m.id);
      if (m.error) fail(new Error(m.error.message));
      else ok(m.result);
    });
    socket.addEventListener('close', () => {
      for (const { fail } of pending.values()) fail(new Error('Browser session closed'));
      pending.clear();
    });
    const cmd = (method, params = {}) => new Promise((ok, fail) => {
      if (socket.readyState !== WebSocket.OPEN) {
        fail(new Error('Browser session closed before ' + method));
        return;
      }
      const id = ++nextId;
      pending.set(id, { ok, fail });
      try {
        socket.send(JSON.stringify({ id, method, params }));
      } catch (error) {
        pending.delete(id);
        fail(error);
      }
    });
    await cmd('Page.bringToFront');
    await cmd('Runtime.enable');
    await cmd('Performance.enable');
    await cmd('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor, mobile: false });
    async function evaluate(expression) {
      // A tab hidden mid-sample can stop scheduling frames entirely. Bound the test
      // without changing the game's pause thresholds or the document's visibility.
      let timeout;
      const deadline = new Promise((_, reject) => {
        timeout = setTimeout(() => reject(new Error('Benchmark timed out while waiting for the browser')), 60000);
      });
      const r = await Promise.race([cmd('Runtime.evaluate', {
        expression, awaitPromise: true, returnByValue: true,
      }), deadline]).finally(() => clearTimeout(timeout));
      assert(!r.exceptionDetails, JSON.stringify(r.exceptionDetails));
      return r.result.value;
    }
    try {
      if (graphicsMode === 'windowed') {
        // Chrome can still be opening its first window when the debugging port responds.
        // Let it settle before mounting the match. Never resume a paused sample.
        await new Promise(resolve => setTimeout(resolve, 500));
        await cmd('Page.bringToFront');
        const ready = 'document.visibilityState === "visible" && document.hasFocus()';
        for (let i = 0; i < 40 && !await evaluate(ready); i++) {
          await new Promise(resolve => setTimeout(resolve, 100));
        }
        assert(await evaluate(ready), 'Browser was not in the foreground before mounting');
      }
      return await run({ browserInfo, cmd, evaluate, diagnostics: () => diagnostics });
    } finally {
      if (socket.readyState === WebSocket.OPEN) {
        await cmd('Browser.close').catch(() => {});
        socket.close();
      }
    }
  } finally {
    if (browser.exitCode === null) {
      await Promise.race([new Promise(ok => browser.once('exit', ok)), new Promise(ok => setTimeout(ok, 1500))]);
      if (browser.exitCode === null) browser.kill();
    }
    await rm(working, { recursive: true, force: true, maxRetries: 4 }).catch(error => console.warn(error.message));
  }
}
