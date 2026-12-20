import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, relative } from 'node:path';
import { build } from 'esbuild';
import { createHash } from 'node:crypto';

const edge = process.env.ENGINE_BROWSER ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const revision = process.env.ENGINE_BASELINE ?? '40c99f10208d';
const single = process.env.ENGINE_BROWSER_MODE === 'single';
const condition = process.env.AI_MODEL_CONDITION ?? 'rules';
const preset = process.env.ENGINE_AI_PRESET ?? 'perfect';
const opponent = process.env.ENGINE_AI_CHARACTER ?? 'mage';
assert(['rules', 'timing', 'strategy', 'both'].includes(condition));
assert(['easy', 'medium', 'hard', 'expert', 'perfect'].includes(preset));
assert(single || condition === 'rules', 'Model comparison requires single-player mode');
const weights = condition === 'rules' ? null : await readFile(process.env.AI_MODEL_FILE, 'utf8');
const modelHash = weights && createHash('sha256').update(weights).digest('hex');
const samples = Number(process.argv[2] ?? 5);
const sampleMs = Number(process.argv[3] ?? 3000);
const inputProbes = Number(process.env.ENGINE_INPUT_PROBES ?? 0);
assert(Number.isInteger(samples) && samples > 0 && sampleMs >= 1000);
assert(Number.isInteger(inputProbes) && inputProbes >= 0);
const working = await mkdtemp(join(tmpdir(), 'mat-die-browser-'));
const builtAssets = resolve(process.env.ENGINE_BROWSER_ASSETS ?? 'dist/engine-final/assets');
const css = await readFile(join(builtAssets, (await readdir(builtAssets)).find(name => name.endsWith('.css'))), 'utf8');

for (const variant of ['before', 'after']) {
  const withModel = !!weights && variant === 'after';
  const entry = `
    import React from 'react';
    import { createRoot } from 'react-dom/client';
    import GameArena from './src/components/game/GameArena';
    import { CHARACTERS, PLAYER_SIZE } from './src/types/game';
    ${single ? "import { createAISettings } from './src/types/ai';" : ''}
    ${withModel ? "import { loadModels, selectModels } from './src/hooks/ai/ml/network';" : ''}
    const cancel = () => {};
    const models = ${withModel ? 'selectModels(loadModels(JSON.parse(' + JSON.stringify(weights) + ')) ?? {}, ' + JSON.stringify(condition) + ')' : 'undefined'};
    if (${withModel} && !models) throw new Error('Invalid model file');
    const opponent = CHARACTERS[${JSON.stringify(opponent)}];
    if (!opponent) throw new Error('Invalid opponent');
    let seed = 731;
    if (${single}) Date.now = () => 10000;
    Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
    const root = createRoot(document.querySelector('main'));
    window.dispose = () => root.unmount();
    root.render(<GameArena player1Character={CHARACTERS.archer}
      player2Character={opponent} settings={{maxRounds:3,roundTimeLimit:30,soundEnabled:false,
        ai:${single ? 'createAISettings(' + JSON.stringify(preset) + ')' : 'undefined'}}} assistance={models}
      scores={[0,0]} onRoundEnd={cancel} onMatchEnd={cancel} onReturnToMenu={cancel}
      gameMode="${single ? 'single' : 'multi'}" isOvertime={false} roundsCompleted={0} mapId="jungle" />);
    const send = (key, down) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', {key}));
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
    const playerElement = () => [...document.querySelectorAll('div.absolute')].find(
      node => node.className === 'absolute' && node.style.width === PLAYER_SIZE + 'px'
         && node.style.height === PLAYER_SIZE + 'px' && node.style.left !== '',
    );
    window.measure = async (ms, warmupMs) => {
      await new Promise(r => setTimeout(r, warmupMs));
      const player = playerElement();
      if (!player) throw new Error('Initial player element was not rendered');
      const initialLeft = player.style.left;
      let domMovementMs;
      const inputAt = performance.now();
      const observeStyle = new MutationObserver(() => {
        if (player.style.left === initialLeft) return;
        domMovementMs = performance.now() - inputAt;
        observeStyle.disconnect();
      });
      observeStyle.observe(player, { attributes: true, attributeFilter: ['style'] });
      send('d',true); send('ArrowLeft',true);
      setTimeout(() => { send('d',false); send('ArrowLeft',false); send('f',true); send('Shift',true); send('h',true); }, 300);
      return new Promise(resolve => {
        let start, previous, inputLatency;
        const frames = [];
        const step = at => {
          if (start === undefined) start = at;
          if (previous !== undefined) frames.push(at - previous);
          if (inputLatency === undefined && player.style.left !== initialLeft) {
            inputLatency = performance.now() - inputAt;
          }
          previous = at;
          if (at - start < ms) requestAnimationFrame(step);
          else {
            observeStyle.disconnect();
            resolve({ frames, inputLatency, domMovementMs, arena: !!document.querySelector('canvas, .min-h-screen'), hidden: document.hidden });
          }
        };
        requestAnimationFrame(step);
      });
    };
    window.measureInput = async (count, run) => {
      await wait(400);
      const player = playerElement();
      if (!player) throw new Error('Initial player element was not rendered');
      const samples = [];
      for (let trial = 0; trial < count; trial++) {
        // Vary the phase relative to both fixed ticks and browser frames.
        await wait(35 + (trial * 11 + run * 7) % 23);
        const key = trial % 2 === 0 ? 'd' : 'a';
        const start = parseFloat(player.style.left);
        const at = performance.now();
        let domMs = null;
        const moved = () => (parseFloat(player.style.left) - start) * (key === 'd' ? 1 : -1) > 0;
        const observer = new MutationObserver(() => {
          if (domMs === null && moved()) domMs = performance.now() - at;
        });
        observer.observe(player, { attributes: true, attributeFilter: ['style'] });
        send(key, true);
        let frameMs = null;
        for (let frame = 0; frame < 4; frame++) {
          await new Promise(resolve => requestAnimationFrame(resolve));
          if (moved()) {
            frameMs = performance.now() - at;
            break;
          }
        }
        observer.disconnect();
        send(key, false);
        samples.push({ domMs, frameMs });
      }
      return samples;
    };
    window.checkPause = async () => {
      const isPaused = () => [...document.querySelectorAll('h2')].some(node => node.textContent === '일시 정지');
      const wait = () => new Promise(resolve => setTimeout(resolve, 100));
      const stall = duration => {
        const end = performance.now() + duration;
        while (performance.now() < end) { /* Simulate a blocked main thread. */ }
      };
      stall(100);
      await wait();
      const shortPause = isPaused();
      stall(300);
      await wait();
      return { shortPause, longPause: isPaused() };
    };
  `;
  const plugins = [];
  if (variant === 'before') {
    plugins.push({ name: 'git-baseline', setup(builder) {
      builder.onLoad({ filter: /\.[tj]sx?$/ }, args => {
        const path = relative(process.cwd(), args.path).replaceAll('\\', '/');
        if (!path.startsWith('src/')) return;
        return { contents: execFileSync('git', ['show', revision + ':' + path], { encoding: 'utf8' }),
          loader: path.endsWith('.tsx') ? 'tsx' : 'ts' };
      });
    } });
  }
  const out = await build({
    stdin: { contents: entry, resolveDir: process.cwd(), loader: 'tsx' },
    alias: { '@': resolve('src') }, jsx: 'automatic', bundle: true, write: false, minify: true,
    define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env.MODE': '"production"' },
    plugins,
  });
  await writeFile(join(working, variant + '.js'), out.outputFiles[0].text);
}

const browser = spawn(edge, ['--headless=new', '--disable-gpu', '--disable-background-timer-throttling',
  '--disable-renderer-backgrounding', '--no-first-run', '--remote-debugging-port=0',
  '--user-data-dir=' + join(working, 'profile'), '--window-size=1280,900', 'about:blank'],
  { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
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
  const cmd = (method, params = {}) => new Promise((ok, fail) => {
    const id = ++nextId;
    pending.set(id, { ok, fail });
    socket.send(JSON.stringify({ id, method, params }));
  });
  await cmd('Runtime.enable');
  await cmd('Performance.enable');
  async function evaluate(expression) {
    const r = await cmd('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    assert(!r.exceptionDetails, JSON.stringify(r.exceptionDetails));
    return r.result.value;
  }
  const task = async () => (await cmd('Performance.getMetrics')).metrics.find(m => m.name === 'TaskDuration').value;
  const values = { before: [], after: [] };
  const input = { before: [], after: [] };
  let pauseCheck;
  for (let i = -1; i < samples; i++) for (const variant of i % 2 ? ['after', 'before'] : ['before', 'after']) {
    await cmd('Page.stopLoading');
    const { frameTree } = await cmd('Page.getFrameTree');
    await cmd('Page.setDocumentContent', {
      frameId: frameTree.frame.id,
      html: '<!doctype html><meta charset=utf-8><style>' + css + '</style><main></main>',
    });
    const script = await readFile(join(working, variant + '.js'), 'utf8');
    assert(await evaluate(script + '\n;typeof window.measure === "function"'),
      variant + ' failed to load. ' + diagnostics.slice(-4000));
    const start = await task();
    const run = await evaluate('window.measure(' + sampleMs + ', ' + (400 + (i + 1) * 4) + ')');
    const cpuMs = (await task() - start) * 1000;
    assert(run.arena && !run.hidden && run.frames.length > 10);
    const sorted = [...run.frames].sort((a,b) => a-b);
    const percentile = q => sorted[Math.ceil(sorted.length*q)-1];
    const data = { frames: sorted.length, fps: 1000 * sorted.length / sorted.reduce((a,b) => a+b, 0),
      p50: percentile(.50), p95: percentile(.95), p99: percentile(.99), maxMs: sorted.at(-1), above25ms: sorted.filter(x => x > 25).length,
      mainThreadTaskMs: cpuMs, firstMovementMs: run.inputLatency, domMovementMs: run.domMovementMs };
    if (i >= 0) values[variant].push(data);
    if (inputProbes && i >= 0) {
      await evaluate('window.dispose()');
      await cmd('Page.setDocumentContent', {
        frameId: frameTree.frame.id,
        html: '<!doctype html><meta charset=utf-8><style>' + css + '</style><main></main>',
      });
      assert(await evaluate(script + '\n;typeof window.measureInput === "function"'));
      input[variant].push(...await evaluate('window.measureInput(' + inputProbes + ', ' + i + ')'));
    }
    if (variant === 'after' && i === samples - 1) {
      pauseCheck = await evaluate('window.checkPause()');
      assert.deepEqual(pauseCheck, { shortPause: false, longPause: true });
    }
    await evaluate('window.dispose()');
  }
  socket.close();
  const fraction = results => results.reduce((n, r) => n + r.above25ms, 0) / results.reduce((n, r) => n + r.frames, 0);
  const above25 = { before: fraction(values.before), after: fraction(values.after) };
  const deltaPp = (above25.after - above25.before) * 100;
  console.log(JSON.stringify({ baseline: revision, browser: browserInfo.Browser, sampleMs, single, preset, opponent,
    condition, modelHash, above25, deltaPp, values, input, pauseCheck }, null, 2));
} finally {
  browser.kill();
}
